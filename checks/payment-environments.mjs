import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync,sign} from 'node:crypto';
import config from '../config/approved.json' with {type:'json'};
import {environmentReady,paymentEnvironment,productFor,paymentClient,pancake} from '../backend/pancake.mjs';
import {usage} from '../backend/usage.mjs';

const offer=config.tiers.find(t=>t.id==='pack_200').billing_options[0];
const originalProd=structuredClone(config.pancake_environments.prod);
config.pancake_environments.prod.enabled=false;
assert.equal(paymentEnvironment({PANCAKE_ENV:'live'}),'prod');
assert.equal(environmentReady({PANCAKE_ENV:'test',SHIPSITE_ENVIRONMENT:'production'}),false);
assert.equal(environmentReady({PANCAKE_ENV:'live',SHIPSITE_ENVIRONMENT:'preview'}),false);
assert.equal(environmentReady({PANCAKE_ENV:'unknown'}),false);
assert.equal(environmentReady({PANCAKE_ENV:'live',SHIPSITE_ENVIRONMENT:'production'}),false);
assert.equal(productFor({PANCAKE_ENV:'live'},offer),null);
assert.equal(productFor({PANCAKE_ENV:'test'},offer),offer.pancake_offer_id);
for(const [id,product] of Object.entries(config.pancake_environments.prod.products)) {
  assert(product);
  assert.notEqual(product,config.pancake_environments.test.products[id]);
}
const originalFetch=globalThis.fetch;
const rsa=generateKeyPairSync('rsa',{modulusLength:2048});
const env={PANCAKE_ENV:'live',SHIPSITE_ENVIRONMENT:'production',PANCAKE_STORE_ID:'store-local',PANCAKE_MERCHANT_ID:'MER_'+'A'.repeat(22),PANCAKE_PRIVATE_KEY:rsa.privateKey.export({type:'pkcs8',format:'pem'}),PANCAKE_WEBHOOK_PUBLIC_KEY:rsa.publicKey.export({type:'spki',format:'pem'})};
try {
  config.pancake_environments.prod={...structuredClone(originalProd),enabled:true,store_id:env.PANCAKE_STORE_ID};
  assert(environmentReady(env));
  assert.equal(productFor(env,offer),originalProd.products[offer.offer_id]);
  assert.equal(environmentReady({...env,PANCAKE_STORE_ID:'other'}),false);
  delete config.pancake_environments.prod.products[offer.offer_id];
  assert.equal(environmentReady(env),false);
  config.pancake_environments.prod.products[offer.offer_id]=originalProd.products[offer.offer_id];
  globalThis.fetch=async()=>Response.json({data:{}},{headers:{'x-waffo-environment':'test'}});
  await assert.rejects(()=>paymentClient(env).graphql.query({query:'{ stores { id } }'}),/pancake_environment_mismatch/);
  globalThis.fetch=async()=>Response.json({data:{}},{headers:{'x-waffo-environment':'prod'}});
  await paymentClient(env).graphql.query({query:'{ stores { id } }'});

  const db=new DatabaseSync(':memory:');
  for(const name of fs.readdirSync('migrations').filter(n=>n.endsWith('.sql')).sort())db.exec(fs.readFileSync('migrations/'+name,'utf8'));
  env.DB={prepare(sql){let args=[];return {bind(...a){args=a;return this},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)||null},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}},async batch(ss){db.exec('BEGIN');try{for(const s of ss)await s.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};
  const signed=(mode)=>{const raw=JSON.stringify({mode,storeId:env.PANCAKE_STORE_ID,eventType:'unhandled',eventId:'local-only'}),t=String(Date.now());return new Request('https://bankstatementconverteronline.com/api/pancake/webhook',{method:'POST',headers:{'X-Waffo-Signature':`t=${t},v1=${sign('RSA-SHA256',Buffer.from(t+'.'+raw),rsa.privateKey).toString('base64')}`},body:raw});};
  assert.equal((await pancake(signed('prod'),env)).status,200);
  assert.equal((await pancake(signed('test'),env)).status,400);
  db.prepare('INSERT INTO bsc_subscriptions VALUES(?,?,?,?,?,?)').run('local-pack','local-user','pack_200','active',new Date().toISOString(),new Date(Date.now()+86400000).toISOString());
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  env.ENTITLEMENT_SIGNING_KEY=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey));
  const r=await usage(new Request('https://bankstatementconverteronline.com/api/entitlements/reserve',{method:'POST',headers:{Origin:'https://bankstatementconverteronline.com','Content-Type':'application/json'},body:JSON.stringify({action:'qbo',pages:1,files:1,idempotency_key:'local-live-alias-test'})}),env,{user_id:'local-user'});
  assert.equal(r.status,200);const {data}=await r.json();assert(!data.publicKey.d);
  const [payload,sig]=data.permit.split('.');const key=await crypto.subtle.importKey('jwk',data.publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,Buffer.from(sig,'base64url'),new TextEncoder().encode(payload)));
  assert.equal(JSON.parse(Buffer.from(payload,'base64url')).user_id,'local-user');
  db.close();
} finally {config.pancake_environments.prod=originalProd;globalThis.fetch=originalFetch;}
console.log('Live/prod normalization, Preview isolation, disabled/incomplete/foreign-store catalogue rejection, gateway and webhook mode checks, and ENTITLEMENT_SIGNING_KEY ES256 permit verification passed; fixtures local only.');
