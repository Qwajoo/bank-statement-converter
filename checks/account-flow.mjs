import assert from 'node:assert/strict';
import {authApi} from '../backend/auth.mjs';
let saved;
const env={GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture',DB:{prepare(){return {bind(...v){saved=v;return this},async run(){}}}}};
for(const value of ['/pricing/?checkout_offer=plus_yearly_v2','//evil.example','/\\evil.example','/%5cevil.example','https://evil.example']){
 const url=new URL('https://example.com/api/auth/google/start');url.searchParams.set('returnTo',value);
 const r=await authApi(new Request(url),env,url);
 assert.equal(r?.status,302,'Google start route must exist');
 assert.equal(saved[1],value.startsWith('/pricing/')?value:'/');
}
const {accountAction,offerForAction}=await import('../lib/account-flow.mjs');
assert.equal(accountAction(null,'plus_yearly_v2','/pricing/').kind,'google');
const a=accountAction(null,'plus_yearly_v2','/pricing/');
assert.equal(new URL(a.href,'https://example.com').pathname,'/api/auth/google/start');
assert.match(new URL(a.href,'https://example.com').searchParams.get('returnTo'),/checkout_offer=plus_yearly_v2/);
assert.equal(accountAction({email:'fixture@example.com'},'','/').kind,'account');
assert.equal(accountAction({email:'fixture@example.com'},'plus_yearly_v2','/').kind,'checkout');
assert.equal(offerForAction('openAccountModal()',false),'');
assert.equal(offerForAction("openCheckoutModal('Plus')",true),'plus_yearly_v2');
console.log('Google route, safe return, selected offer, anonymous and authenticated account regression passed');
