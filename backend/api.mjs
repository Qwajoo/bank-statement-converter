import { pancake } from "./pancake.mjs";
import { authApi, currentSession } from "./auth.mjs";
import { usage } from "./usage.mjs";
import { cleanEvent } from "../lib/event-contract.mjs";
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
  try {
    if (
      request.method === "POST" &&
      path !== "/api/pancake/webhook" &&
      request.headers.get("Origin") !== url.origin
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
    if (
      path === "/api/entitlements" ||
      path.startsWith("/api/entitlements/") ||
      path.startsWith("/api/usage/")
    )
      return await usage(request, env, await currentSession(request, env));
    if (path === "/api/_site/events" && request.method === "POST") {
      const b = await request.json();
      if (["checkout_started", "purchase"].includes(b.name))
        return json({ error: "server_event_only" }, 403);
      const props = cleanEvent(b.name, b.props);
      if (!props) return json({ error: "invalid_event" }, 400);
      if (!env.DB) return json({ error: "configuration_unavailable" }, 503);
      await env.DB.prepare(
        "INSERT INTO shipsite_events(id,name,path,props,sid,created_at) VALUES(?,?,?,?,NULL,?)",
      )
        .bind(
          crypto.randomUUID(),
          b.name,
          "/",
          JSON.stringify(props),
          new Date().toISOString(),
        )
        .run();
      return json({ ok: true });
    }
    if (path === "/api/_site/contact")
      return json({ error: "support_configuration_required" }, 503);
    return json({ error: "not_found" }, 404);
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
