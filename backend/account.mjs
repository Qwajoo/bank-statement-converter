import config from '../config/approved.json' with {type:'json'};
import {WaffoPancake} from '@waffo/pancake-ts';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie'}});
export async function accountApi(request,env,user){
  if(!user)return json({error:'unauthorized'},401);
  const path=new URL(request.url).pathname;
  if(path==='/api/account/orders'){
    if(request.method!=='GET')return json({error:'method_not_allowed'},405);
    const rows=await env.DB.prepare("SELECT o.offer_id,o.created_at,o.status,s.status AS entitlement_status FROM pancake_orders o LEFT JOIN bsc_subscriptions s ON s.id=o.id AND s.user_id=o.user_id WHERE o.user_id=? ORDER BY o.created_at DESC,o.id DESC LIMIT 10").bind(user.user_id).all();
    return json({orders:rows.results.map(r=>{const tier=config.tiers.find(t=>t.billing_options.some(o=>o.offer_id===r.offer_id));const offer=tier?.billing_options.find(o=>o.offer_id===r.offer_id);return {date:r.created_at,plan:tier?.public_name||'Unknown plan',amount:offer?.first_charge_amount??null,currency:'USD',amount_kind:'plan_price',status:r.entitlement_status==='active'?'paid':r.entitlement_status==='revoked'?'revoked':r.status};})});
  }
  if(request.method!=='POST')return json({error:'method_not_allowed'},405);
  if(request.headers.get('Origin')!==new URL(request.url).origin||request.headers.get('X-CSRF-Token')!==user.csrf_token)return json({error:'forbidden'},403);
  const sub=await env.DB.prepare("SELECT id FROM bsc_subscriptions WHERE user_id=? AND tier IN ('plus','studio') AND status='active' AND period_end>? LIMIT 1").bind(user.user_id,new Date().toISOString()).first();
  if(!sub)return json({error:'subscription_required'},403);
  if(!['test','prod'].includes(env.PANCAKE_ENV)||env.PANCAKE_ENV!==config.pancake_environment||(env.PANCAKE_ENV==='test'&&env.SHIPSITE_ENVIRONMENT==='production'))return json({error:'environment_mismatch'},503);
  const client=new WaffoPancake({merchantId:env.PANCAKE_MERCHANT_ID,privateKey:env.PANCAKE_PRIVATE_KEY.replace(/\\n/g,'\n'),fetch:async(...args)=>{const r=await fetch(...args);if(r.ok&&r.headers.get('x-waffo-environment')!==env.PANCAKE_ENV)throw Error('environment_mismatch');return r;}});
  const {portalUrl}=await client.auth.createCustomerPortalLink({storeId:env.PANCAKE_STORE_ID,buyerIdentity:user.user_id});
  const target=new URL(portalUrl);if(target.protocol!=='https:'||target.hostname!=='pancake.waffo.ai')return json({error:'invalid_portal_url'},502);
  return json({url:target.href});
}
