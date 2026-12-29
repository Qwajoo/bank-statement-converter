import { geoResponse } from './geo.mjs';
import { pancake } from "./pancake.mjs";
import { accountApi } from "./account.mjs";
import { authApi, currentSession } from "./auth.mjs";
import { usage } from "./usage.mjs";
import { cleanEvent, cleanEventPath } from "../lib/event-contract.mjs";
import config from "../config/approved.json" with { type: "json" };
const json = (v, status = 200) =>
  Response.json(v, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function handleApi(request, env) {
  const url = new URL(request.url),
    path = url.pathname;
  if (!path.startsWith("/api/")) return null;
  if (path === "/api/geo") return request.method === "GET" ? geoResponse(request) : json({error:"method_not_allowed"},405);
  try {
    const requestOrigin = request.headers.get("Origin");
    if (
      request.method === "POST" &&
      path !== "/api/pancake/webhook" &&
      (requestOrigin ? requestOrigin !== url.origin : path !== "/api/_site/events")
    )
      return json({ error: "forbidden" }, 403);
    if (path.startsWith("/api/pancake/"))
      return await pancake(
        request,
        env,
        path.endsWith("webhook") ? null : await currentSession(request, env),
      );
    const auth = await authApi(request, env, url);
    if (auth) return auth;
    if (path === '/api/account/orders' || path === '/api/account/billing')
      return await accountApi(request,env,await currentSession(request,env));
    if (
      path === "/api/entitlements" ||
      path.startsWith("/api/entitlements/") ||
      path.startsWith("/api/usage/")
    )
      return await usage(request, env, await currentSession(request, env));
    if (path === "/api/_site/events" && request.method === "POST") {
      const b = await request.json().catch(() => null);
      if (!b || typeof b !== "object" || typeof b.name !== "string")
        return json({ error: "invalid_event" }, 400);
      if (["checkout_started", "checkout_start", "begin_checkout", "purchase", "first_paid_use"].includes(b.name))
        return json({ error: "server_event_only" }, 403);
      const props = cleanEvent(
        b.name,
        b.props && typeof b.props === "object" ? b.props : {},
      );
      if (!props) return json({ error: "invalid_event" }, 400);
      const eventPath = cleanEventPath(b.path);
      if (
        request.headers.get("x-shipsite-probe") === "1" ||
        request.headers.has("x-shipsite-qa-visit")
      )
        props.probe = 1;
      if (!env.DB) return json({ error: "configuration_unavailable" }, 503);
      const id =
        "evt_" +
        Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) =>
          n.toString(16).padStart(2, "0"),
        ).join("");
      await env.DB.prepare(
        "INSERT INTO shipsite_events(id,name,path,props,sid,created_at) VALUES(?,?,?,?,NULL,?)",
      )
        .bind(
          id,
          b.name,
          eventPath,
          JSON.stringify(props),
          new Date().toISOString(),
        )
        .run();
      return json({ ok: true });
    }
    if (path === "/api/_site/contact") {
      if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
      if (!env.DB || !config.SUPPORT_EMAIL_OR_FORM_ENDPOINT)
        return json({ error: "support_configuration_required" }, 503);
      const b = await request.json().catch(() => null);
      if (!b || typeof b.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email) || b.email.length > 254 || typeof b.message !== "string" || !b.message.trim() || b.message.length > 5000 || typeof b.subject !== "string" || b.subject.length > 120)
        return json({ error: "invalid_request" }, 400);
      const id = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO contact_messages(id,created_at,email,subject,message,page_url) VALUES(?,?,?,?,?,?)")
        .bind(id, new Date().toISOString(), b.email, b.subject, b.message.trim(), url.origin + "/contact/").run();
      return json({ received: true, id }, 201);
    }
    return json({ error: "not_found" }, 404);
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
