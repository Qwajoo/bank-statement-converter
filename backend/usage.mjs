const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const capacities={professional:{pages:1000,batches:100,reports:100,files:10,pagesPerFile:100,bytes:25*1024*1024,presets:10},practice:{pages:3000,batches:300,reports:300,files:30,pagesPerFile:200,bytes:50*1024*1024,presets:50}};
async function entitlement(env,user){
 const sub=await env.DB.prepare("SELECT * FROM subscriptions WHERE user_id=? AND status IN ('active','trialing') AND period_end>? ORDER BY period_end DESC LIMIT 1").bind(user.id,new Date().toISOString()).first();
 if(!sub||!capacities[sub.plan_id])return {plan:'free',period:null,limits:{pages:0,batches:0,reports:0,files:1,pagesPerFile:20,bytes:10485760,presets:0},remaining:{pages:0,batches:0,reports:0},features:{batch:false,presets:false,reconciliationReport:false}};
 const cap=capacities[sub.plan_id];const used=await env.DB.prepare("SELECT COALESCE(SUM(pages),0) pages,COALESCE(SUM(batches),0) batches,COALESCE(SUM(reports),0) reports FROM usage_reservations WHERE user_id=? AND period_start=? AND (status='committed' OR (status='reserved' AND expires_at>?))").bind(user.id,sub.period_start,new Date().toISOString()).first();
 return {plan:sub.plan_id,period:{start:sub.period_start,end:sub.period_end},limits:cap,remaining:{pages:Math.max(0,cap.pages-used.pages),batches:Math.max(0,cap.batches-used.batches),reports:Math.max(0,cap.reports-used.reports)},features:{batch:true,presets:true,reconciliationReport:true}};
}
export async function usage(request,env,user){
 const url=new URL(request.url);if(!user)return reply({data:null,error:'unauthorized'},401);
 const current=await entitlement(env,user);
 if(url.pathname==='/api/entitlements')return reply({data:current,error:null});
 if(request.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(request.headers.get('Origin')!==url.origin)return reply({error:'forbidden'},403);
 let b;try{b=await request.json();}catch{return reply({error:'invalid_request'},400);}
 if(url.pathname==='/api/usage/reserve'){
  if(!['batch','report'].includes(b.operation)||!Array.isArray(b.files)||!b.files.length||b.files.some(f=>!Number.isInteger(f.pages)||f.pages<1||!Number.isInteger(f.bytes)||f.bytes<1)||typeof b.idempotencyKey!=='string'||!b.idempotencyKey||b.idempotencyKey.length>160)return reply({error:'invalid_request'},400);
  if(current.plan==='free')return reply({data:{plan:'free'},error:'plan_required'},403);
  const pages=b.files.reduce((n,f)=>n+f.pages,0),batches=b.operation==='batch'?1:0,reports=b.operation==='report'?1:0;
  const old=await env.DB.prepare('SELECT * FROM usage_reservations WHERE user_id=? AND idempotency_key=?').bind(user.id,b.idempotencyKey).first();if(old)return reply({data:{reservationId:old.id,expiresAt:old.expires_at,remaining:current.remaining},error:null});
  if(b.files.length>current.limits.files||b.files.some(f=>f.pages>current.limits.pagesPerFile||f.bytes>current.limits.bytes))return reply({data:{plan:current.plan,remaining:current.remaining},error:'file_limit'},413);
  const id=crypto.randomUUID(),now=new Date().toISOString(),expires=new Date(Date.now()+900000).toISOString(),start=current.period.start;
  // A single conditional INSERT makes quota comparison and reservation atomic in D1.
  const result=await env.DB.prepare(`INSERT INTO usage_reservations (id,user_id,idempotency_key,operation,pages,batches,reports,status,period_start,expires_at) SELECT ?,?,?,?,?,?,?,'reserved',?,? WHERE (SELECT COALESCE(SUM(pages),0) FROM usage_reservations WHERE user_id=? AND period_start=? AND (status='committed' OR(status='reserved' AND expires_at>?)))+?<=? AND (SELECT COALESCE(SUM(batches),0) FROM usage_reservations WHERE user_id=? AND period_start=? AND (status='committed' OR(status='reserved' AND expires_at>?)))+?<=? AND (SELECT COALESCE(SUM(reports),0) FROM usage_reservations WHERE user_id=? AND period_start=? AND (status='committed' OR(status='reserved' AND expires_at>?)))+?<=?`).bind(id,user.id,b.idempotencyKey,b.operation,pages,batches,reports,start,expires,user.id,start,now,pages,current.limits.pages,user.id,start,now,batches,current.limits.batches,user.id,start,now,reports,current.limits.reports).run();
  if(!result.meta.changes)return reply({data:{plan:current.plan,remaining:current.remaining},error:'quota_exceeded'},429);
  return reply({data:{reservationId:id,expiresAt:expires,remaining:(await entitlement(env,user)).remaining},error:null});
 }
 if(!['/api/usage/commit','/api/usage/release'].includes(url.pathname))return reply({error:'not_found'},404);
 const row=await env.DB.prepare('SELECT * FROM usage_reservations WHERE id=? AND user_id=?').bind(b.reservationId||'',user.id).first();if(!row)return reply({error:'reservation_not_found'},404);
 const commit=url.pathname.endsWith('/commit');
 if(commit){
  if(!b.success||!Number.isInteger(b.processedPages)||b.processedPages<1||b.processedPages>row.pages)return reply({error:'invalid_request'},400);
  if(row.status!=='committed'&&(row.status!=='reserved'||row.expires_at<new Date().toISOString()))return reply({error:'reservation_expired'},409);
  await env.DB.prepare("UPDATE usage_reservations SET status='committed',pages=?,committed_at=? WHERE id=? AND user_id=? AND status='reserved'").bind(b.processedPages,new Date().toISOString(),row.id,user.id).run();
 }else await env.DB.prepare("UPDATE usage_reservations SET status='released' WHERE id=? AND user_id=? AND status='reserved'").bind(row.id,user.id).run();
 return reply({data:{committed:commit,released:!commit,remaining:(await entitlement(env,user)).remaining},error:null});
}
