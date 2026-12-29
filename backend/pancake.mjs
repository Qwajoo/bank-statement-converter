import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import { trustedCheckoutUrl, checkoutOrigin } from "../lib/payment-url.mjs";
import config from "../config/approved.json" with { type: "json" };
const json = (v, status = 200) =>
  Response.json(v, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const offerFor = (id) =>
  config.tiers
    .flatMap((t) => t.billing_options.map((o) => ({ ...o, tier: t.id })))
    .find((o) => o.offer_id === id);
const checkoutSources = new Set(["home", "pricing", "quota", "batch", "reuse", "site"]);
export const paymentEnvironment = (env) => env.PANCAKE_ENV === "live" ? "prod" : env.PANCAKE_ENV;
export const productFor = (env, o) => {
  const catalogue = config.pancake_environments?.[paymentEnvironment(env)];
  if (catalogue) return catalogue.enabled ? catalogue.products[o?.offer_id] : null;
  const name = o?.pancake_offer_id?.match(/^\{\{CONFIG:(\w+)\}\}$/)?.[1];
  return name ? env[name] : o?.pancake_offer_id;
};
function addMonths(date, n) {
  const d = new Date(date),
    day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(
    Math.min(
      day,
      new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  );
  return d.toISOString();
}
export function environmentReady(env) {
  const mode = paymentEnvironment(env);
  if (!["test", "prod"].includes(mode) ||
      (env.SHIPSITE_ENVIRONMENT === "production" && mode !== "prod") ||
      (env.SHIPSITE_ENVIRONMENT === "preview" && mode !== "test")) return false;
  const catalogue = config.pancake_environments?.[mode];
  if (!catalogue) return mode === config.pancake_environment;
  return catalogue.enabled === true && (mode !== "prod" ||
    (catalogue.store_id === env.PANCAKE_STORE_ID && !!catalogue.store_id &&
      config.tiers.filter(t => t.id !== "free").every(t =>
        t.billing_options.every(o => !!catalogue.products[o.offer_id]))));
}
export async function settleVerified(env, order, o, event, paid, revoked) {
    // One-time packs never renew or replace their original grant window.
    if (paid && o.tier === "pack_200" && !["order.completed", "checkout.session.completed"].includes(event.eventType)) return;
    const data = event.data;
    const now = data.paidAt || new Date().toISOString(),
      provided =
        data.currentPeriodEnd ||
        data.nextBillingAt ||
        data.periodEnd ||
        data.validUntil;
    let end = provided
      ? new Date(
          typeof provided === "number" && provided < 1e12
            ? provided * 1000
            : provided,
        ).toISOString()
      : addMonths(now, o.validity_months || (o.period === "yearly" ? 12 : 1));
    const id = order.id,
      status = paid ? "active" : "revoked";
    const statements = [
      env.DB.prepare(
        "INSERT INTO bsc_subscriptions(id,user_id,tier,status,period_start,period_end) SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM pancake_orders WHERE id=? AND status='refunded') AND NOT EXISTS(SELECT 1 FROM pancake_events WHERE id=?) AND (?='subscription.renewed' OR NOT EXISTS(SELECT 1 FROM bsc_subscriptions WHERE id=?)) ON CONFLICT(id) DO UPDATE SET status=excluded.status,period_start=excluded.period_start,period_end=excluded.period_end",
      ).bind(
        id,
        order.user_id,
        o.tier,
        status,
        now,
        end,
        id,
        event.eventId,
        event.eventType,
        id,
      ),
    ];
    if (revoked)
      statements.push(
        env.DB.prepare(
          "UPDATE bsc_subscriptions SET status='revoked' WHERE id=? AND NOT EXISTS(SELECT 1 FROM pancake_events WHERE id=?)",
        ).bind(id, event.eventId),
      );
    statements.push(
      env.DB.prepare(
        "UPDATE pancake_orders SET status=? WHERE id=? AND status<>'refunded' AND NOT EXISTS(SELECT 1 FROM pancake_events WHERE id=?)",
      ).bind(paid ? "paid" : "refunded", id, event.eventId),
    );
    if (paid)
      statements.push(
        env.DB.prepare(
          "INSERT INTO shipsite_events(id,name,path,props,sid,created_at) SELECT ?,'purchase','/',?,NULL,? WHERE NOT EXISTS(SELECT 1 FROM pancake_orders WHERE id=? AND status='refunded') AND NOT EXISTS(SELECT 1 FROM pancake_events WHERE id=?) AND (?='subscription.renewed' OR (NOT EXISTS(SELECT 1 FROM pancake_events WHERE order_id=?) AND NOT EXISTS(SELECT 1 FROM shipsite_events WHERE name='purchase' AND json_extract(props,'$.order_id')=?)))",
        ).bind(
          crypto.randomUUID(),
          JSON.stringify({
            offer_id: o.offer_id,
            plan_id: o.tier || o.offer_id,
            order_id: id,
            provider: "pancake",
            currency: "USD",
            amount:
              event.eventType === "subscription.renewed"
                ? o.recurring_amount
                : o.first_charge_amount,
          }),
          now,
          id,
          event.eventId,
          event.eventType,
          id,
          id,
        ),
      );
    if (paid)
      statements.push(
        env.DB.prepare(
          "INSERT INTO shipsite_events(id,name,path,props,sid,created_at) SELECT ?,'first_paid_use','/',?,NULL,? WHERE NOT EXISTS(SELECT 1 FROM pancake_orders WHERE id=? AND status='refunded') AND NOT EXISTS(SELECT 1 FROM shipsite_events WHERE name='first_paid_use' AND json_extract(props,'$.order_id')=?)",
        ).bind(
          crypto.randomUUID(),
          JSON.stringify({
            plan_id: o.tier || o.offer_id,
            offer_id: o.offer_id,
            order_id: id,
            provider: "pancake",
          }),
          now,
          id,
          id,
        ),
      );
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO pancake_events(id,order_id,created_at) VALUES(?,?,?)",
      ).bind(event.eventId, id, now),
    );
    await env.DB.batch(statements);
}
export async function pancake(request, env, user) {
  const path = new URL(request.url).pathname;
  if (path === "/api/pancake/webhook") {
    if (request.method !== "POST")
      return json({ error: "method_not_allowed" }, 405);
    if (!env.PANCAKE_WEBHOOK_PUBLIC_KEY || !env.PANCAKE_STORE_ID || !environmentReady(env))
      return json({ error: "configuration_unavailable" }, 503);
    const raw = await request.text();
    if (raw.length > 64000) return json({ error: "payload_too_large" }, 413);
    const signature =
      request.headers.get("X-Waffo-Signature") ||
      request.headers.get("X-Signature") ||
      "";
    if (!signature) return json({ error: "invalid_signature" }, 401);
    let event;
    try {
      event = verifyWebhook(
        raw,
        signature,
        {
          publicKey: env.PANCAKE_WEBHOOK_PUBLIC_KEY.replace(/\\n/g, "\n"),
          environment: paymentEnvironment(env),
        },
      );
    } catch {
      return json({ error: "invalid_signature" }, 401);
    }
    if (!event || typeof event !== "object")
      return json({ error: "invalid_signature" }, 401);
    if (event.mode !== paymentEnvironment(env) || event.storeId !== env.PANCAKE_STORE_ID)
      return json({ error: "webhook_scope_mismatch" }, 400);
    const paid = [
        "order.completed",
        "checkout.session.completed",
        "subscription.activated",
        "subscription.renewed",
        "subscription.recovered",
      ].includes(event.eventType),
      revoked = [
        "refund.succeeded",
        "refund.completed",
        "subscription.revoked",
      ].includes(event.eventType);
    if (!paid && !revoked) return json({ received: true });
    const data = event.data,
      ref =
        data?.orderMerchantExternalId ||
        data?.metadata?.oid ||
        data?.sessionId ||
        data?.orderId;
    if (!ref || !event.eventId) return json({ error: "invalid_event" }, 400);
    const order = await env.DB.prepare(
      "SELECT * FROM pancake_orders WHERE id=? OR session_id=?",
    )
      .bind(ref, ref)
      .first();
    if (!order) return json({ error: "unknown_order" }, 404);
    const o = offerFor(order.offer_id);
    if (!o) return json({ error: "unapproved_offer" }, 400);
    if (data.productId && data.productId !== productFor(env, o))
      return json({ error: "product_mismatch" }, 400);
    if (data.currency && data.currency !== "USD")
      return json({ error: "currency_mismatch" }, 400);
    if (paid) {
      const expected = event.eventType === "subscription.renewed"
        ? o.recurring_amount : o.first_charge_amount;
      // Compare the pre-tax catalogue amount; collected tax is not plan revenue.
      const amount = data.listPrice?.subtotal ?? data.planPrice?.subtotal ??
        (data.amount != null && data.taxAmount != null
          ? (Number(data.amount) - Number(data.taxAmount)).toFixed(2) : null);
      if (amount == null || Number(amount) !== expected)
        return json({ error: "amount_mismatch" }, 400);
    }
    await settleVerified(env, order, o, event, paid, revoked);
    return json({ received: true });
  }
  if (path !== "/api/pancake/checkout")
    return json({ error: "not_found" }, 404);
  if (request.method !== "POST")
    return json({ error: "method_not_allowed" }, 405);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (!environmentReady(env))
    return json({ error: "environment_mismatch" }, 503);
  const origin = checkoutOrigin(request, env.SHIPSITE_ENVIRONMENT);
  if (!origin) return json({ error: "untrusted_origin" }, 403);
  const b = await request.json().catch(() => null),
    o = offerFor(b?.offer_id),
    product = productFor(env, o);
  const source = typeof b?.source === "string" && checkoutSources.has(b.source) ? b.source : "pricing";
  if (!o || o.tier === "free") return json({ error: "invalid_offer" }, 400);
  if (!product || !env.PANCAKE_MERCHANT_ID || !env.PANCAKE_PRIVATE_KEY)
    return json({ error: "configuration_unavailable" }, 503);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO pancake_orders(id,user_id,offer_id,created_at) VALUES(?,?,?,?)",
  )
    .bind(id, user.user_id, o.offer_id, new Date().toISOString())
    .run();
  try {
  const client = paymentClient(env);
  // Merchant credentials use the provider's product price, not priceSnapshot
  // (which the SDK reserves for API-key authentication).
  const field = o.period === "one_time" ? "onetimeProduct" : "subscriptionProduct";
  const catalogue = await client.graphql.query({
    query: `query ($id: String!) { ${field}(id: $id) { storeId ${o.period === "one_time" ? "" : "billingPeriod"} prices { currency priceInfo { amount } } } }`,
    variables: { id: product },
  });
  const price = catalogue.data?.[field]?.prices?.find((p) => p.currency === "USD");
  const entry = catalogue.data?.[field];
  if (!price || entry.storeId !== env.PANCAKE_STORE_ID ||
      (o.period !== "one_time" && entry.billingPeriod !== o.period) ||
      Number(price.priceInfo?.amount) !== o.first_charge_amount)
    return json({ error: "product_price_mismatch" }, 503);
  const session = await client.checkout.authenticated.create({
    buyerIdentity: user.user_id,
    productId: product,
    currency: "USD",
    withTrial: false,
    buyerEmail: user.email,
    successUrl: origin + "/?payment=verification_pending",
    orderMerchantExternalId: id,
    metadata: { oid: id, offer_id: o.offer_id },
  });
  const target = trustedCheckoutUrl(session.checkoutUrl);
  if (!target) return json({ error: "invalid_checkout_url" }, 502);
  await env.DB.prepare("UPDATE pancake_orders SET session_id=? WHERE id=?")
    .bind(session.sessionId || session.id || id, id)
    .run();
  await env.DB.prepare(
    "INSERT INTO shipsite_events(id,name,path,props,sid,created_at) VALUES(?,'checkout_started','/pricing/',?,NULL,?)",
  )
    .bind(
      crypto.randomUUID(),
      JSON.stringify({
        offer_id: o.offer_id,
        plan_id: o.tier || o.offer_id,
        order_id: id,
        provider: "pancake",
        moment: "pricing",
        currency: "USD",
        source,
      }),
      new Date().toISOString(),
    )
    .run();
  return json({ url: target.href });
  } catch (error) {
    const code = error?.message === "pancake_environment_mismatch" ? "provider_environment_mismatch"
      : ({401:"provider_authentication_failed",403:"provider_access_denied",429:"provider_rate_limited"})[error?.status] || "provider_unavailable";
    return json({ error: code }, 503);
  }
}

export function paymentClient(env) {
  return new WaffoPancake({
    merchantId: env.PANCAKE_MERCHANT_ID,
    privateKey: env.PANCAKE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    fetch: async (url, options) => {
      const response = await fetch(url, { ...options, signal: options?.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) });
      if (response.ok && response.headers.get("x-waffo-environment") !== paymentEnvironment(env))
        throw new Error("pancake_environment_mismatch");
      return response;
    },
  });
}
