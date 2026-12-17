const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const cookie = (name, value, age) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const token = () =>
  crypto.randomUUID() + crypto.randomUUID().replaceAll("-", "");
export async function digest(value) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  )
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export function readCookie(request, name) {
  return (
    request.headers
      .get("Cookie")
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(name + "="))
      ?.slice(name.length + 1) || ""
  );
}
export async function currentSession(request, env) {
  const value = readCookie(request, "bsc_session");
  if (!value || !env.DB) return null;
  return env.DB.prepare(
    "SELECT s.id,s.user_id,s.csrf_token,u.email,u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?",
  )
    .bind(await digest(value), new Date().toISOString())
    .first();
}
export function safeReturnPath(value, origin) {
  try {
    if (!value?.startsWith('/') || /[\\\u0000-\u0020]/.test(decodeURIComponent(value)) || decodeURIComponent(value).startsWith('//')) return '/';
    const target = new URL(value, origin);
    return target.origin === origin ? target.pathname + target.search + target.hash : '/';
  } catch { return '/'; }
}
export async function authApi(request, env, url) {
  const path = url.pathname;
  if (path === "/api/auth/config")
    return json({
      sign_in_ready: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    });
  if (path === "/api/auth/session") {
    const s = await currentSession(request, env);
    return json({
      user: s ? { id: s.user_id, email: s.email, name: s.name } : null,
      csrf_token: s?.csrf_token || null,
    });
  }
  if (path === "/api/auth/google" || path === "/api/auth/google/start") {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
      return request.headers.get("Accept")?.includes("text/html")
        ? Response.redirect(
            url.origin + "/?sign_in=google_auth_not_configured",
            302,
          )
        : json({ error: "google_auth_not_configured" }, 409);
    const state = token(),
      returnTo = url.searchParams.get("returnTo") || url.searchParams.get("return_to") || "/";
    const safeReturn = safeReturnPath(returnTo, url.origin);
    await env.DB.prepare(
      "INSERT INTO oauth_states(id,return_to,expires_at) VALUES(?,?,?)",
    )
      .bind(
        await digest(state),
        safeReturn,
        new Date(Date.now() + 600000).toISOString(),
      )
      .run();
    const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: url.origin + "/api/auth/google/callback",
      response_type: "code",
      scope: "openid email profile",
      state,
    }).toString();
    return new Response(null, {
      status: 302,
      headers: {
        Location: target.href,
        "Set-Cookie": cookie("bsc_oauth", state, 600),
        "Cache-Control": "no-store",
      },
    });
  }
  if (path === "/api/auth/google/callback") {
    const state = url.searchParams.get("state");
    if (
      !state ||
      state !== readCookie(request, "bsc_oauth") ||
      !env.GOOGLE_CLIENT_ID ||
      !env.GOOGLE_CLIENT_SECRET
    )
      return Response.redirect(url.origin + "/?sign_in=failed", 302);
    const saved = await env.DB.prepare(
      "DELETE FROM oauth_states WHERE id=? AND expires_at>? RETURNING return_to",
    )
      .bind(await digest(state), new Date().toISOString())
      .first();
    if (!saved || !url.searchParams.get("code"))
      return Response.redirect(url.origin + "/?sign_in=failed", 302);
    try {
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        body: new URLSearchParams({
          code: url.searchParams.get("code"),
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: url.origin + "/api/auth/google/callback",
          grant_type: "authorization_code",
        }),
      });
      const credentials = await response.json();
      if (!response.ok || !credentials.access_token) throw Error("token");
      const profileResponse = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        { headers: { Authorization: "Bearer " + credentials.access_token } },
      );
      const profile = await profileResponse.json();
      if (!profileResponse.ok || !profile.sub || !profile.email_verified)
        throw Error("profile");
      const userId = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO users(id,google_sub,email,name,created_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name",
      )
        .bind(userId, profile.sub, profile.email, profile.name || "")
        .run();
      const user = await env.DB.prepare(
        "SELECT id FROM users WHERE google_sub=?",
      )
        .bind(profile.sub)
        .first();
      const session = token();
      await env.DB.prepare(
        "INSERT INTO sessions(id,user_id,csrf_token,expires_at) VALUES(?,?,?,?)",
      )
        .bind(
          await digest(session),
          user.id,
          token(),
          new Date(Date.now() + 2592000000).toISOString(),
        )
        .run();
      const headers = new Headers({
        Location: url.origin + safeReturnPath(saved.return_to, url.origin),
        "Cache-Control": "no-store",
      });
      headers.append("Set-Cookie", cookie("bsc_session", session, 2592000));
      headers.append("Set-Cookie", cookie("bsc_oauth", "", 0));
      return new Response(null, { status: 302, headers });
    } catch {
      return Response.redirect(url.origin + "/?sign_in=failed", 302);
    }
  }
  if (path === "/api/auth/logout") {
    if (request.method !== "POST")
      return json({ error: "method_not_allowed" }, 405);
    const s = await currentSession(request, env);
    if (
      !s ||
      request.headers.get("Origin") !== url.origin ||
      request.headers.get("X-CSRF-Token") !== s.csrf_token
    )
      return json({ error: "forbidden" }, 403);
    await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(s.id).run();
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": cookie("bsc_session", "", 0),
        "Cache-Control": "no-store",
      },
    });
  }
  return null;
}
