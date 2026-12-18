import config from "../config/approved.json" with { type: "json" };
import { environmentReady, paymentClient, settleVerified } from "./pancake.mjs";
function usdMinor(value) {
  if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

// Query only pending orders owned by the authenticated application user.
export async function reconcilePending(env, user, orderIds) {
  if (!user || !environmentReady(env) || !env.PANCAKE_STORE_ID || !env.PANCAKE_PRIVATE_KEY || !env.PANCAKE_MERCHANT_ID) return;
  if(orderIds && (!Array.isArray(orderIds) || orderIds.length>2 || !orderIds.length)) throw Error('invalid_recovery_scope');
  const rows = orderIds
    ? await env.DB.prepare(`SELECT * FROM pancake_orders WHERE user_id=? AND status IN ('pending','paid') AND id IN (${orderIds.map(()=>'?').join(',')})`).bind(user.user_id,...orderIds).all()
    : await env.DB.prepare("SELECT * FROM pancake_orders WHERE user_id=? AND status='pending' ORDER BY created_at DESC LIMIT 5").bind(user.user_id).all();
  if (!rows.results.length) return;
  const verified=[];
  const client = paymentClient(env);
  for (const order of rows.results) {
    const tier = config.tiers.find(t => t.billing_options.some(o => o.offer_id === order.offer_id));
    const offer = tier?.billing_options.find(o => o.offer_id === order.offer_id);
    if (!offer) continue;
    const once = offer.period === "one_time", field = once ? "onetimeOrders" : "subscriptionOrders";
    const filterType = once ? "OnetimeOrderFilter" : "SubscriptionOrderFilter";
    const result = await client.graphql.query({
      query: `query($store:String!,$filter:${filterType}){${field}(storeId:$store,filter:$filter,limit:2){id storeId status currency testMode merchantProvidedBuyerIdentity orderMerchantExternalId createdAt productVersion{productId} ${once ? "" : "billingPeriod currentPeriodStart currentPeriodEnd isInTrial"} payments{id orderId status testMode createdAt isFullyRefunded refundStatus refundedAmount{amount} snapshotAmountDetails{currency subtotal total discountAmount} amount{amount currency}}}}`,
      variables: { store: env.PANCAKE_STORE_ID, filter: { orderMerchantExternalId: { eq: order.id }, merchantProvidedBuyerIdentity: { eq: user.user_id } } },
    });
    if (result.errors?.length) throw Error("reconciliation_unavailable");
    const matches = result.data?.[field];
    if (!Array.isArray(matches) || matches.length !== 1) continue;
    const remote = matches[0], test = env.PANCAKE_ENV === "test";
    const product = offer.pancake_offer_id.replace(/^\{\{CONFIG:(\w+)\}\}$/, (_, name) => env[name] || "");
    if (remote.storeId !== env.PANCAKE_STORE_ID || remote.testMode !== test || remote.merchantProvidedBuyerIdentity !== user.user_id || remote.orderMerchantExternalId !== order.id || remote.currency !== "USD" || remote.productVersion?.productId !== product || (once ? remote.status !== "completed" : remote.status !== "active" || remote.isInTrial || remote.billingPeriod !== offer.period)) continue;
    const payments = remote.payments.filter(p => p.status === "succeeded");
    // Fail closed on any refund, pending refund, or ambiguous successful payments.
    if (payments.length !== 1 || remote.payments.some(p => p.isFullyRefunded || p.refundStatus !== "none" || Number(p.refundedAmount?.amount) !== 0)) continue;
    const payment = payments[0], price = payment.snapshotAmountDetails;
    // Verified live: GraphQL Money.amount is minor units, snapshot amounts are display units.
    if (payment.orderId !== remote.id || payment.testMode !== test || price?.currency !== "USD" || usdMinor(price.subtotal) !== BigInt(Math.round(offer.first_charge_amount * 100)) || usdMinor(price.discountAmount) !== 0n || payment.amount?.currency !== "USD" || !/^\d+$/.test(payment.amount.amount) || BigInt(payment.amount.amount) !== usdMinor(price.total)) continue;
    const start = once ? payment.createdAt : remote.currentPeriodStart;
    if (!Number.isFinite(Date.parse(start)) || (!once && !Number.isFinite(Date.parse(remote.currentPeriodEnd)))) continue;
    await settleVerified(env, order, { ...offer, tier: tier.id }, {
      eventId: "reconcile:" + payment.id,
      eventType: once ? "order.completed" : "subscription.activated",
      data: { paidAt: new Date(start).toISOString(), ...(once ? {} : { currentPeriodEnd: remote.currentPeriodEnd }) },
    }, true, false);
    verified.push({orderId:order.id,paidAt:new Date(start).toISOString()});
  }
  return verified;
}
