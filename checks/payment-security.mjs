import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync } from "node:crypto";
import { trustedCheckoutUrl, checkoutOrigin } from "../lib/payment-url.mjs";
import { reconcilePending } from "../backend/reconcile.mjs";
import { pancake, settleVerified } from "../backend/pancake.mjs";
import { handleApi } from "../backend/api.mjs";
import { cleanEvent } from "../lib/event-contract.mjs";
import config from "../config/approved.json" with { type: "json" };
assert(trustedCheckoutUrl("https://pancake.waffo.ai/checkout#test"));
for (const url of [null, {}, "http://pancake.waffo.ai", "https://pancake.waffo.ai.evil.test", "https://evil.waffo.ai", "https://pancake.waffo.ai.", "https://user:pass@pancake.waffo.ai", "https://pancake.waffo.ai:8443", "https://pancake.waffo.ai\\@evil.test", " https://pancake.waffo.ai", "javascript:alert(1)"]) assert.equal(trustedCheckoutUrl(url), null);
const preview = "https://bank-statement-converter-preview.ltao-litao.workers.dev";
assert.equal(checkoutOrigin(new Request(preview), "preview"), preview);
assert.equal(checkoutOrigin(new Request("https://bankstatementconverteronline.com"), "production"), "https://bankstatementconverteronline.com");
for (const origin of ["http://localhost", "https://evil.test", "https://bankstatementconverteronline.com", preview+".evil.test"]) assert.equal(checkoutOrigin(new Request(origin), "preview"), null);
const db = new DatabaseSync(":memory:");
for (const file of fs.readdirSync("migrations").filter(f => f.endsWith(".sql")).sort()) db.exec(fs.readFileSync("migrations/"+file,"utf8"));
const DB = {prepare(sql) {let args=[]; return {bind(...a){args=a;return this},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)},run(){return db.prepare(sql).run(...args)}}},async batch(ss){db.exec("BEGIN");try{for(const s of ss)s.run();db.exec("COMMIT")}catch(e){db.exec("ROLLBACK");throw e}}};
const key=generateKeyPairSync("rsa",{modulusLength:2048}).privateKey.export({type:"pkcs8",format:"pem"});
const env={DB,PANCAKE_ENV:"test",SHIPSITE_ENVIRONMENT:"preview",PANCAKE_STORE_ID:"store",PANCAKE_MERCHANT_ID:"MER_"+"B".repeat(22),PANCAKE_PRIVATE_KEY:key};
const offer={...config.tiers.find(t=>t.id==="pack_200").billing_options[0],tier:"pack_200"};
const row={id:"local-order",user_id:"owner",offer_id:offer.offer_id};
db.prepare("INSERT INTO pancake_orders(id,user_id,offer_id,created_at)VALUES(?,?,?,?)").run(row.id,row.user_id,row.offer_id,new Date().toISOString());
const good={id:"remote-order",storeId:"store",status:"completed",currency:"USD",testMode:true,merchantProvidedBuyerIdentity:"owner",orderMerchantExternalId:row.id,productVersion:{productId:offer.pancake_offer_id},payments:[{id:"payment",orderId:"remote-order",status:"succeeded",testMode:true,createdAt:"2026-12-18T01:00:00.000Z",isFullyRefunded:false,refundStatus:"none",refundedAmount:{amount:"0"},amount:{amount:"1000",currency:"USD"},snapshotAmountDetails:{currency:"USD",subtotal:"10.00",total:"10.00",discountAmount:"0.00"}}]};
let remote=structuredClone(good),calls=0,query;
const original=globalThis.fetch;
globalThis.fetch=async(_url,opts)=>{calls++;query=JSON.parse(opts.body);return Response.json({data:{onetimeOrders:[remote]}},{headers:{"x-waffo-environment":"test"}})};
try {
  await reconcilePending(env,{user_id:"stranger"});assert.equal(calls,0);
  for(const mutate of [r=>r.status="pending",r=>r.testMode=false,r=>r.storeId="other",r=>r.merchantProvidedBuyerIdentity="other",r=>r.orderMerchantExternalId="other",r=>r.productVersion.productId="other",r=>r.currency="EUR",r=>r.payments[0].snapshotAmountDetails.subtotal="100",r=>r.payments[0].status="pending",r=>r.payments[0].refundStatus="refunded",r=>r.payments[0].orderId="other",r=>r.payments.push(structuredClone(r.payments[0]))]){
    remote=structuredClone(good);mutate(remote);await reconcilePending(env,{user_id:"owner"});assert.equal(db.prepare("SELECT COUNT(*) n FROM bsc_subscriptions").get().n,0);
  }
  remote=structuredClone(good);
  await Promise.all([reconcilePending(env,{user_id:"owner"}),reconcilePending(env,{user_id:"owner"})]);
  assert.equal(query.variables.filter.merchantProvidedBuyerIdentity.eq,"owner");
  const sub=db.prepare("SELECT * FROM bsc_subscriptions").get();assert.equal(sub.tier,"pack_200");assert.equal(sub.period_start,"2026-12-18T01:00:00.000Z");assert.equal(sub.period_end,"2027-12-18T01:00:00.000Z");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM shipsite_events WHERE name='purchase'").get().n,1);
  const purchaseProps=JSON.parse(db.prepare("SELECT props FROM shipsite_events WHERE name='purchase'").get().props);
  assert.deepEqual({plan_id:purchaseProps.plan_id,order_id:purchaseProps.order_id,provider:purchaseProps.provider},{plan_id:offer.tier,order_id:row.id,provider:"pancake"});
  assert.deepEqual(cleanEvent("purchase",purchaseProps),purchaseProps);
  for (const name of ["checkout_started","purchase","first_paid_use"]) {
    const response=await handleApi(new Request("https://bankstatementconverteronline.com/api/_site/events",{method:"POST",headers:{Origin:"https://bankstatementconverteronline.com","Content-Type":"application/json"},body:JSON.stringify({name,props:{plan_id:offer.tier,order_id:row.id,provider:"pancake"},path:"/"})}),{...env,SHIPSITE_ENVIRONMENT:"production"});
    assert.equal(response.status,403,name);
  }
  assert.equal(db.prepare("SELECT COUNT(*) n FROM shipsite_events WHERE name IN ('checkout_started','first_paid_use')").get().n,1);
  const useProps=JSON.parse(db.prepare("SELECT props FROM shipsite_events WHERE name='first_paid_use'").get().props);
  assert.deepEqual(useProps,{plan_id:offer.tier,offer_id:offer.offer_id,order_id:row.id,provider:"pancake"});
  assert.deepEqual(cleanEvent("first_paid_use",useProps),useProps);
  await settleVerified(env,row,offer,{eventId:"webhook-repeat",eventType:"order.completed",data:{}},true,false);
  await settleVerified(env,row,offer,{eventId:"webhook-repeat-2",eventType:"checkout.session.completed",data:{}},true,false);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM shipsite_events WHERE name='purchase'").get().n,1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM shipsite_events WHERE name='first_paid_use'").get().n,1);
  const keys=generateKeyPairSync("rsa",{modulusLength:2048});
  const webhookEnv={...env,PANCAKE_WEBHOOK_PUBLIC_KEY:keys.publicKey.export({type:"spki",format:"pem"})};
  for (const signature of [null,"invalid-signature"]) {
    const headers={"Content-Type":"application/json"};
    if (signature) headers["X-Waffo-Signature"]=signature;
    const response=await pancake(new Request("https://bankstatementconverteronline.com/api/pancake/webhook",{method:"POST",headers,body:JSON.stringify({id:"forged",type:"order.completed"})}),webhookEnv,null);
    assert.equal(response.status,401);
  }
  await settleVerified(env,row,offer,{eventId:"refund",eventType:"refund.succeeded",data:{}},false,true);
  await settleVerified(env,row,offer,{eventId:"late-paid",eventType:"subscription.renewed",data:{}},true,false);
  assert.equal(db.prepare("SELECT status FROM bsc_subscriptions").get().status,"revoked");
  assert.equal(db.prepare("SELECT status FROM pancake_orders").get().status,"refunded");
  const before=calls;await reconcilePending({...env,SHIPSITE_ENVIRONMENT:"production"},{user_id:"owner"});assert.equal(calls,before);
} finally {globalThis.fetch=original;db.close()}
console.log("Payment URL/origin, reconciliation ownership/amount/refund, atomic replay and production isolation checks passed");
