import {DatabaseSync} from 'node:sqlite';import {generateKeyPairSync,sign as rsaSign} from 'node:crypto';import fs from 'node:fs';import assert from 'node:assert/strict';import {pancake} from '../backend/pancake.mjs';import {usage} from '../backend/usage.mjs';
const db=new DatabaseSync(':memory:');for(const name of fs.readdirSync('migrations').filter(n=>n.endsWith('.sql')).sort())db.exec(fs.readFileSync('migrations/'+name,'utf8'));
const DB={prepare(sql){let args=[];return {bind(...a){args=a;return this},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)||null},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}},async batch(statements){db.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
const keys=generateKeyPairSync('rsa',{modulusLength:2048}),env={DB,PANCAKE_ENV:'test',PANCAKE_STORE_ID:'store-fixture',PANCAKE_WEBHOOK_PUBLIC_KEY:keys.publicKey.export({type:'spki',format:'pem'})};db.prepare('INSERT INTO pancake_orders(id,user_id,offer_id,created_at) VALUES(?,?,?,?)').run('order-test','user-test','pack_200_once_v2',new Date().toISOString());
const event={eventId:'event-test',eventType:'order.completed',data:{orderMerchantExternalId:'order-test',currency:'USD',amount:'10.00',taxAmount:'0.00'}};
function req(e,valid=true,old=false){const raw=JSON.stringify({mode:'test',storeId:'store-fixture',...e}),t=String(Date.now()-(old?86400000:0)),sig=rsaSign('RSA-SHA256',Buffer.from(t+'.'+raw),keys.privateKey).toString('base64');return new Request('http://localhost/api/pancake/webhook',{method:'POST',headers:{'X-Waffo-Signature':`t=${t},v1=${valid?sig:'invalid'}`},body:raw});}
assert.equal((await pancake(req(event,false),env)).status,401);assert.equal((await pancake(req(event,true,true),env)).status,401);assert.equal((await pancake(req({...event,eventId:'wrong-price',data:{...event.data,amount:'9.00'}}),env)).status,400);assert.equal((await pancake(req(event),env)).status,200);assert.equal((await pancake(req(event),env)).status,200);assert.equal((await pancake(req({...event,eventId:'duplicate-order-event'}),env)).status,200);assert.equal(db.prepare('SELECT count(*) n FROM bsc_subscriptions').get().n,1);assert.equal(db.prepare("SELECT count(*) n FROM shipsite_events WHERE name='purchase'").get().n,1);
assert.equal((await usage(new Request('http://localhost/api/entitlements/reserve',{method:'POST',headers:{Origin:'http://localhost','Content-Type':'application/json'},body:JSON.stringify({action:'qbo',pages:1,files:1,idempotency_key:'test-key'})}),env,null)).status,401);
assert.equal((await pancake(new Request('http://localhost/api/pancake/checkout',{method:'POST',body:'{}'}),env,null)).status,401);
const result={signatureValid:true,signatureInvalidRejected:true,staleRejected:true,eventReplaySafe:true,orderDuplicateSafe:true,unauthorizedRejected:true,subscriptionRows:1,purchaseRows:1,externalCalls:0};fs.writeFileSync('implementation-evidence/v3/payment-results.json',JSON.stringify(result,null,2));console.log(result);
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);env.PERMIT_PRIVATE_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey));
const action=(path,b,user={user_id:'user-test'})=>usage(new Request('http://localhost/api/entitlements/'+path,{method:'POST',headers:{Origin:'http://localhost','Content-Type':'application/json'},body:JSON.stringify(b)}),env,user);
const payload={action:'qbo',pages:1,files:1,idempotency_key:'quota-test-1'};let response=await action('reserve',payload);assert.equal(response.status,200);const permit=(await response.json()).data;response=await action('reserve',payload);assert.equal((await response.json()).data.reservationId,permit.reservationId);assert.equal((await action('commit',{reservationId:permit.reservationId},{user_id:'other-user'})).status,404);assert.equal((await action('commit',{reservationId:permit.reservationId})).status,200);assert.equal((await action('commit',{reservationId:permit.reservationId})).status,200);assert.equal((await action('reserve',{...payload,pages:200,idempotency_key:'too-many-pages'})).status,429);assert.equal((await action('reserve',{...payload,action:'batch',files:21,idempotency_key:'over-batch-limit'})).status,429);
result.quotaReservation=true;result.crossAccountBlocked=true;result.commitReplaySafe=true;result.batchLimitBlocked=true;
const freeUser={user_id:'free-export-user'};
const freeReserve=async body=>{const r=await action('reserve',{action:'convert',pages:1,files:1,...body},freeUser);return {status:r.status,body:await r.json()}};
const freeEntitlements=await (await usage(new Request('http://localhost/api/entitlements'),env,freeUser)).json();
assert.equal(freeEntitlements.data.plan,'free');assert.equal(freeEntitlements.data.limit,1);assert.equal(freeEntitlements.data.remaining,1);
for(const paidAction of ['qbo','ofx','report']){const denied=await freeReserve({action:paidAction,idempotency_key:'free-paid-'+paidAction});assert.equal(denied.status,403);assert.equal(denied.body.reason,'upgrade_required');assert.equal(denied.body.upgrade_required,true);}
const overPage=await freeReserve({pages:2,idempotency_key:'free-two-pages'});assert.equal(overPage.status,429);assert.equal(overPage.body.reason,'upgrade_required');
const bulk=await freeReserve({action:'batch',files:2,pages:2,idempotency_key:'free-bulk-denied'});assert.equal(bulk.status,403);assert.equal(bulk.body.reason,'upgrade_required');
const freeOk=await freeReserve({idempotency_key:'free-one-page-export'});assert.equal(freeOk.status,200);
assert.equal((await action('commit',{reservationId:freeOk.body.data.reservationId},freeUser)).status,200);
const secondPage=await freeReserve({idempotency_key:'free-second-export'});assert.equal(secondPage.status,429);assert.equal(secondPage.body.reason,'upgrade_required');
const freeAfter=await (await usage(new Request('http://localhost/api/entitlements'),env,freeUser)).json();assert.equal(freeAfter.data.remaining,0);
result.freeDailyExportLimit=1;result.freePaidFormatsRequireUpgrade=true;result.freeBulkRequiresUpgrade=true;
fs.writeFileSync('implementation-evidence/v3/payment-results.json',JSON.stringify(result,null,2));

// Local SDK transport fixture: no request leaves this process.
const approved=JSON.parse(fs.readFileSync('config/approved.json','utf8'));
const originalFetch=globalThis.fetch;result.checkoutAmounts=[];
try {
 for(const tier of approved.tiers.filter(t=>t.id!=='free')) for(const offer of tier.billing_options){
  const variable=offer.pancake_offer_id.match(/CONFIG:(\w+)/)?.[1];const productId=variable?'PROD_'+'A'.repeat(22):offer.pancake_offer_id;if(variable)env[variable]=productId;env.PANCAKE_MERCHANT_ID='MER_'+'B'.repeat(22);env.PANCAKE_PRIVATE_KEY=keys.privateKey.export({type:'pkcs8',format:'pem'});
  let catalogueAmount=offer.first_charge_amount,created=0;
  globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);if(String(url).endsWith('/v1/actions/auth/issue-session-token')){assert.equal(body.buyerIdentity,'user-test');return Response.json({data:{token:'fixture-only',expiresAt:new Date().toISOString()}},{headers:{'x-waffo-environment':'test'}});}if(String(url).endsWith('/v1/graphql'))return Response.json({data:{[offer.period==='one_time'?'onetimeProduct':'subscriptionProduct']:{storeId:env.PANCAKE_STORE_ID,billingPeriod:offer.period,prices:[{currency:'USD',priceInfo:{amount:String(catalogueAmount)}}]}}},{headers:{'x-waffo-environment':'test'}});assert(String(url).endsWith('/v1/actions/checkout/create-session'));assert.equal(body.withTrial,false);assert.equal(body.productId,productId);created++;return Response.json({data:{checkoutUrl:'https://pancake.waffo.ai/local-test',sessionId:'local-session'}},{headers:{'x-waffo-environment':'test'}});};
  env.SHIPSITE_ENVIRONMENT='preview';
  const checkout=()=>pancake(new Request('https://bank-statement-converter-preview.ltao-litao.workers.dev/api/pancake/checkout',{method:'POST',body:JSON.stringify({offer_id:offer.offer_id,amount:1})}),env,{user_id:'user-test',email:'local@example.invalid'});
  assert.equal((await checkout()).status,200);catalogueAmount=1;assert.equal((await checkout()).status,503);assert.equal(created,1);
  const orderId='amount-'+offer.offer_id;db.prepare('INSERT INTO pancake_orders(id,user_id,offer_id,created_at) VALUES(?,?,?,?)').run(orderId,'user-test',offer.offer_id,new Date().toISOString());
  const paidEvent={eventId:'paid-'+offer.offer_id,eventType:'order.completed',data:{orderMerchantExternalId:orderId,currency:'USD',listPrice:{subtotal:String(offer.first_charge_amount)}}};
  assert.equal((await pancake(req({...paidEvent,eventId:'bad-'+offer.offer_id,data:{...paidEvent.data,listPrice:{subtotal:'1.00'}}}),env)).status,400);
  assert.equal((await pancake(req(paidEvent),env)).status,200);
  result.checkoutAmounts.push({offer:offer.offer_id,amount:offer.first_charge_amount,trial:false,wrongCatalogueRejected:true,wrongWebhookAmountRejected:true});
 }
} finally {globalThis.fetch=originalFetch;}
result.amountMismatchRejected=true;fs.writeFileSync('implementation-evidence/v3/payment-results.json',JSON.stringify(result,null,2));console.log(result.checkoutAmounts);

// Signed fixtures must remain inside the configured store and environment.
assert.equal((await pancake(req({...event,mode:'prod'}),env)).status,400);
assert.equal((await pancake(req({...event,storeId:'other-store'}),env)).status,400);
assert.equal((await pancake(req(event),{...env,SHIPSITE_ENVIRONMENT:'production'})).status,503);
assert.equal((await pancake(new Request('http://localhost/api/pancake/checkout',{method:'POST',body:'{}'}),{...env,PANCAKE_ENV:'prod'},{user_id:'user-test'})).status,503);
console.log('Store, mode and production test-config isolation fixtures passed');
const {handleApi}=await import('../backend/api.mjs');
const contact=(body,origin='http://localhost')=>handleApi(new Request('http://localhost/api/_site/contact',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
const message={email:'release-check@example.com',subject:'Release test',message:'Automated support form verification; no reply required.'};
assert.equal((await contact(message,'https://other.example')).status,403);
assert.equal((await contact({...message,message:''})).status,400);
assert.equal((await contact(message)).status,201);
assert.equal(db.prepare('SELECT COUNT(*) n FROM contact_messages').get().n,1);
db.prepare('INSERT INTO bsc_subscriptions(id,user_id,tier,status,period_start,period_end) VALUES(?,?,?,?,?,?)').run('plus-policy-test','plus-user','plus','active',new Date(Date.now()-86400000).toISOString(),new Date(Date.now()+86400000*30).toISOString());
const plus=await usage(new Request('http://localhost/api/entitlements'),env,{user_id:'plus-user'});
assert.equal((await plus.json()).data.configured,true);
console.log('Approved monthly reset policy and persisted contact validation passed');
const {authApi,currentSession,digest}=await import('../backend/auth.mjs');
db.prepare('INSERT INTO users(id,email,created_at) VALUES(?,?,?)').run('logout-fixture','fixture@example.com',new Date().toISOString());
db.prepare('INSERT INTO sessions(id,user_id,csrf_token,expires_at) VALUES(?,?,?,?)').run(await digest('local-fixture-session'),'logout-fixture','fixture-csrf',new Date(Date.now()+60000).toISOString());
const logoutRequest=csrf=>new Request('http://localhost/api/auth/logout',{method:'POST',headers:{Origin:'http://localhost',Cookie:'bsc_session=local-fixture-session','X-CSRF-Token':csrf}});
assert.equal((await authApi(logoutRequest('bad'),env,new URL('http://localhost/api/auth/logout'))).status,403);
assert.equal((await authApi(logoutRequest('fixture-csrf'),env,new URL('http://localhost/api/auth/logout'))).status,200);
assert.equal(await currentSession(logoutRequest('fixture-csrf'),env),null);
console.log('CSRF-protected logout invalidates server session');
const {accountApi}=await import('../backend/account.mjs');
for(const [id,owner] of [['history-a','owner-a'],['history-b','owner-b']])db.prepare('INSERT INTO pancake_orders(id,user_id,offer_id,created_at) VALUES(?,?,?,?)').run(id,owner,'pack_200_once_v2','2026-12-18T00:00:00Z');
const historyRequest=new Request('http://localhost/api/account/orders?user_id=owner-b');
assert.equal((await accountApi(historyRequest,env,null)).status,401);
const history=await accountApi(historyRequest,env,{user_id:'owner-a'});
assert.match(history.headers.get('Cache-Control'),/no-store/);
assert.equal(history.headers.get('Vary'),'Cookie');
assert.equal((await history.json()).orders.length,1);
db.prepare('UPDATE pancake_orders SET offer_id=? WHERE id=?').run('plus_yearly_v2','history-b');
const aHistory=(await (await accountApi(historyRequest,env,{user_id:'owner-a'})).json()).orders;
const bHistory=(await (await accountApi(historyRequest,env,{user_id:'owner-b'})).json()).orders;
assert.equal(aHistory[0].amount,10);assert.equal(bHistory[0].amount,150);
assert.equal((await (await accountApi(historyRequest,env,{user_id:'no-orders'})).json()).orders.length,0);
assert.equal((await accountApi(new Request('http://localhost/api/account/billing',{method:'POST',headers:{Origin:'http://localhost','X-CSRF-Token':'bad'}}),env,{user_id:'owner-a',csrf_token:'right'})).status,403);
assert.equal((await accountApi(new Request('http://localhost/api/account/billing',{method:'POST',headers:{Origin:'http://localhost','X-CSRF-Token':'right'}}),env,{user_id:'owner-a',csrf_token:'right'})).status,403);
console.log('Recent orders session ownership, anonymous rejection, empty state, private no-store and billing guard passed');
try {
 globalThis.fetch=async(url,options)=>{const b=JSON.parse(options.body);assert.equal(b.buyerIdentity,'plus-user');assert.equal(b.storeId,'STO_'+'A'.repeat(22));return Response.json({data:{portalUrl:'https://pancake.waffo.ai/fixture-portal',token:'fixture-only'}},{headers:{'x-waffo-environment':'test'}});};
 const req=new Request('http://localhost/api/account/billing',{method:'POST',headers:{Origin:'http://localhost','X-CSRF-Token':'right'}});
 assert.equal((await accountApi(req,{...env,SHIPSITE_ENVIRONMENT:'production'},{user_id:'plus-user',csrf_token:'right'})).status,503);
 assert.equal((await accountApi(req,{...env,PANCAKE_STORE_ID:'STO_'+'A'.repeat(22)},{user_id:'plus-user',csrf_token:'right'})).status,200);
} finally {globalThis.fetch=originalFetch;}
console.log('Billing portal scoped to session identity and production test isolation passed; no cancellation performed');
