import config from "../config/approved.json" with { type: "json" };
import {packSchema, packBalance, reservePacks, finishPacks} from "./packs.mjs";
import { reconcilePending } from "./reconcile.mjs";
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const FREE_PAGES_PER_DAY = 1;
const FREE_EXPORT_ACTIONS = new Set(["convert"]);
const upgradeReply = (status, cause, extra = {}) =>
  reply(
    {
      error: "upgrade_required",
      code: "upgrade_required",
      reason: "upgrade_required",
      upgrade_required: true,
      upgradeRequired: true,
      cause,
      ...extra,
    },
    status,
  );
const dailyWindow = (now = new Date()) => {
  const start = now.toISOString().slice(0, 10) + "T00:00:00.000Z";
  return {
    key: now.toISOString().slice(0, 10),
    start,
    end: new Date(Date.parse(start) + 86400000).toISOString(),
  };
};
const permitSigningKey = (env) => env.ENTITLEMENT_SIGNING_KEY || env.PERMIT_PRIVATE_JWK;
const enc = new TextEncoder();
const b64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
export async function entitlement(env, user) {
  if (!env.DB) throw Error("configuration_unavailable");
  const packs=await packBalance(env,user);
  const subscription=await env.DB.prepare("SELECT id FROM bsc_subscriptions WHERE user_id=? AND status='active' AND tier IN ('plus','studio') AND period_end>? LIMIT 1").bind(user.user_id,new Date().toISOString()).first();
  if(packs?.length && !subscription) return {plan:'pack_200',remaining:permitSigningKey(env)?packs.reduce((n,p)=>n+p.remaining,0):null,limit:packs.length*200,configured:!!permitSigningKey(env),files:config.PACK_MAX_BATCH_FILES,period:{start:'packs:v1',end:packs.find(p=>p.remaining>0)?.expires_at||packs[0].expires_at},packs};
  const sub = await env.DB.prepare(
    "SELECT * FROM bsc_subscriptions WHERE user_id=? AND status='active' AND tier IN ('pack_200','plus','studio') AND period_end>? ORDER BY CASE WHEN tier='pack_200' THEN 1 ELSE 0 END,period_end DESC LIMIT 1",
  )
    .bind(user.user_id, new Date().toISOString())
    .first();
  if (!sub) {
    const now = new Date(),
      day = dailyWindow(now);
    const used = await env.DB.prepare(
      "SELECT COALESCE(SUM(pages),0) n FROM bsc_reservations WHERE user_id=? AND period_start=? AND (status='committed' OR (status='reserved' AND expires_at>?))",
    )
      .bind(user.user_id, day.key, now.toISOString())
      .first();
    return {
      plan: "free",
      remaining: Math.max(0, FREE_PAGES_PER_DAY - (used?.n || 0)),
      limit: FREE_PAGES_PER_DAY,
      pages_per_day: FREE_PAGES_PER_DAY,
      period: { start: day.start, end: day.end },
      configured: false,
    };
  }
  // Subscription allowance windows remain monthly on annual billing.
  const anchor = new Date(sub.period_start),
    now = new Date();
  let cycle = new Date(anchor);
  const shift = (n) => {
    const d = new Date(anchor);
    d.setUTCDate(1);
    d.setUTCMonth(anchor.getUTCMonth() + n);
    const last = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
    ).getUTCDate();
    d.setUTCDate(Math.min(anchor.getUTCDate(), last));
    return d;
  };
  let n =
    (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 +
    now.getUTCMonth() -
    anchor.getUTCMonth();
  cycle = shift(n);
  if (cycle > now) cycle = shift(--n);
  const reset = new Date(
    Math.min(shift(n + 1).valueOf(), Date.parse(sub.period_end)),
  );
  if (sub.tier !== "pack_200") sub.period_start = cycle.toISOString();
  const tier = config.tiers.find((t) => t.id === sub.tier);
  const pages =
    tier.entitlements.pack_total_pages || tier.entitlements.monthly_page_quota;
  const files =
    config[
      { pack_200: "PACK", plus: "PLUS", studio: "STUDIO" }[sub.tier] +
        "_MAX_BATCH_FILES"
    ];
  const configured =
    !!permitSigningKey(env) &&
    (sub.tier === "pack_200" || config.QUOTA_ROLLOVER_POLICY === "no_rollover_monthly_reset");
  const used = await env.DB.prepare(
    "SELECT COALESCE(SUM(pages),0) n FROM bsc_reservations WHERE user_id=? AND period_start=? AND (status='committed' OR (status='reserved' AND expires_at>?))",
  )
    .bind(user.user_id, sub.period_start, new Date().toISOString())
    .first();
  return {
    plan: sub.tier,
    period: {
      start: sub.period_start,
      end: sub.tier === "pack_200" ? sub.period_end : reset.toISOString(),
    },
    remaining: configured ? Math.max(0, pages - used.n) : null,
    configured,
    limit: pages,
    files,
    ...(packs?.length?{packs}:{}),
  };
}
async function sign(env, row) {
  const jwk = JSON.parse(permitSigningKey(env));
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const payload = b64(
    enc.encode(
      JSON.stringify({
        user_id: row.user_id,
        action: row.action,
        idempotency_key: row.idempotency_key,
        reservationId: row.id,
        exp: Date.parse(row.expires_at),
      }),
    ),
  );
  const signature = b64(
    new Uint8Array(
      await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        key,
        enc.encode(payload),
      ),
    ),
  );
  const { d, ...publicKey } = jwk;
  return {
    permit: payload + "." + signature,
    publicKey: { ...publicKey, key_ops: ["verify"] },
    reservationId: row.id,
    expiresAt: row.expires_at,
  };
}
export async function usage(request, env, user) {
  if (!user) return reply({ error: "unauthorized" }, 401);
  const path = new URL(request.url).pathname;
  if (request.method === "GET" && path === "/api/entitlements") {
    try { await reconcilePending(env, user); } catch { /* Keep existing rights available; retry on the next read. */ }
  }
  const current = await entitlement(env, user);
  if (request.method === "GET" && path === "/api/entitlements")
    return reply({ data: current });
  if (request.method !== "POST")
    return reply({ error: "method_not_allowed" }, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin)
    return reply({ error: "forbidden" }, 403);
  const b = await request.json().catch(() => null);
  if (!b) return reply({ error: "invalid_request" }, 400);
  if (path.endsWith("/reserve")) {
    if (
      !["batch", "report", "settings", "qbo", "ofx", "convert"].includes(
        b.action,
      ) ||
      !Number.isSafeInteger(b.pages) ||
      b.pages < 1 ||
      !Number.isSafeInteger(b.files) ||
      b.files < 1 ||
      typeof b.idempotency_key !== "string" ||
      b.idempotency_key.length < 8 ||
      b.idempotency_key.length > 160
    )
      return reply({ error: "invalid_request" }, 400);
    const isFree = current.plan === "free",
      day = isFree ? dailyWindow() : null;
    if (isFree) {
      if (["qbo", "ofx", "report"].includes(b.action))
        return upgradeReply(403, "paid_format", {
          format: b.action,
          entitlement_required: "paid",
          paid_actions: ["qbo", "ofx", "report", "batch"],
        });
      if (b.action === "batch" || b.files > 1 || !FREE_EXPORT_ACTIONS.has(b.action))
        return upgradeReply(403, "bulk_export", {
          entitlement_required: "paid",
          limit: FREE_PAGES_PER_DAY,
        });
      if (b.pages > FREE_PAGES_PER_DAY)
        return upgradeReply(429, "daily_page_limit", {
          limit: FREE_PAGES_PER_DAY,
          pages_per_day: FREE_PAGES_PER_DAY,
          requested_pages: b.pages,
        });
      if (!permitSigningKey(env))
        return reply({ error: "configuration_unavailable" }, 503);
    } else if (!current.configured)
      return reply({ error: "configuration_unavailable" }, 503);
    if (b.action === "batch" && !Number.isInteger(current.files))
      return reply({ error: "batch_limit_unconfigured" }, 503);
    if (!isFree && Number.isInteger(current.files) && b.files > current.files)
      return reply({ error: "file_limit" }, 429);
    const periodStart = isFree ? day.key : current.period.start,
      periodEnd = isFree ? day.end : current.period.end,
      pageLimit = isFree ? FREE_PAGES_PER_DAY : current.limit;
    let row = await env.DB.prepare(
      "SELECT * FROM bsc_reservations WHERE user_id=? AND idempotency_key=?",
    )
      .bind(user.user_id, b.idempotency_key)
      .first();
    if (
      row &&
      (row.status !== "reserved" ||
        row.action !== b.action ||
        row.pages !== b.pages ||
        Date.parse(row.expires_at) <= Date.now())
    )
      return reply({ error: "reservation_conflict" }, 409);
    if (!row) {
      row = {
        id: crypto.randomUUID(),
        user_id: user.user_id,
        action: b.action,
        idempotency_key: b.idempotency_key,
        pages: b.pages,
        period_start: periodStart,
        expires_at: new Date(
          Math.min(Date.now() + 300000, Date.parse(periodEnd)),
        ).toISOString(),
      };
      const result = current.plan==='pack_200' && current.packs ? {meta:{changes:await reservePacks(env,user,row)?1:0}} : await env.DB.prepare(
        "INSERT INTO bsc_reservations(id,user_id,action,idempotency_key,pages,status,period_start,expires_at) SELECT ?,?,?,?,?,'reserved',?,? WHERE (SELECT COALESCE(SUM(pages),0) FROM bsc_reservations WHERE user_id=? AND period_start=? AND(status='committed' OR(status='reserved' AND expires_at>?)))+?<=?",
      )
        .bind(
          row.id,
          row.user_id,
          row.action,
          row.idempotency_key,
          row.pages,
          row.period_start,
          row.expires_at,
          user.user_id,
          row.period_start,
          new Date().toISOString(),
          b.pages,
          pageLimit,
        )
        .run();
      if (!result.meta.changes) {
        const retry=await env.DB.prepare("SELECT * FROM bsc_reservations WHERE user_id=? AND idempotency_key=?").bind(user.user_id,b.idempotency_key).first();
        if(!retry || retry.status!=='reserved' || retry.pages!==b.pages || retry.action!==b.action || Date.parse(retry.expires_at)<=Date.now()) {
          if (isFree)
            return upgradeReply(429, "daily_quota_exhausted", {
              limit: FREE_PAGES_PER_DAY,
              pages_per_day: FREE_PAGES_PER_DAY,
              remaining: 0,
            });
          return reply({error:"quota_exceeded"},429);
        }
        row=retry;
      }
    }
    try { return reply({ data: await sign(env, row) }); }
    catch(error) { if(current.plan==='pack_200' && current.packs) await finishPacks(env,user,row,'released',row.pages); throw error; }
  }
  if (!path.endsWith("/commit") && !path.endsWith("/release"))
    return reply({ error: "not_found" }, 404);
  const row = await env.DB.prepare(
    "SELECT * FROM bsc_reservations WHERE id=? AND user_id=?",
  )
    .bind(b.reservationId || "", user.user_id)
    .first();
  if (!row) return reply({ error: "reservation_not_found" }, 404);
  const allocated=row.period_start==='packs:v1' || (await packSchema(env) && !!await env.DB.prepare('SELECT reservation_id FROM bsc_pack_allocations WHERE reservation_id=? LIMIT 1').bind(row.id).first());
  const status = path.endsWith("/commit") ? "committed" : "released";
  if (row.status === status) return reply({ data: { status } });
  if (row.status !== "reserved" || (Date.parse(row.expires_at) <= Date.now() && !(allocated && status==='released')))
    return reply({ error: "reservation_conflict" }, 409);
  if (
    status === "committed" &&
    b.processedPages !== undefined &&
    (!Number.isSafeInteger(b.processedPages) ||
      b.processedPages < 1 ||
      b.processedPages > row.pages)
  )
    return reply({ error: "invalid_request" }, 400);
  if (status === "committed") {
    if (current.plan === "free") {
      if (!FREE_EXPORT_ACTIONS.has(row.action) || row.pages > FREE_PAGES_PER_DAY)
        return upgradeReply(403, "paid_format", {
          entitlement_required: "paid",
        });
    } else if (!current.configured)
      return reply({ error: "plan_required" }, 403);
  }
  if(allocated) {
    const ok=await finishPacks(env,user,row,status,status==='committed'?(b.processedPages??row.pages):row.pages);
    return ok?reply({data:{status}}):reply({error:'reservation_conflict'},409);
  }
  await env.DB.prepare(
    "UPDATE bsc_reservations SET status=?,pages=? WHERE id=? AND user_id=? AND status='reserved'",
  )
    .bind(
      status,
      status === "committed" ? (b.processedPages ?? row.pages) : row.pages,
      row.id,
      user.user_id,
    )
    .run();
  return reply({ data: { status } });
}
