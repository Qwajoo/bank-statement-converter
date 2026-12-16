import {authApi,currentSession} from './auth.mjs';
import {usage} from './usage.mjs';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
export async function handleApi(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(!path.startsWith('/api/'))return null;
 const authResponse=await authApi(request,env,url);if(authResponse)return authResponse;
 if(path==='/api/entitlements'||path.startsWith('/api/usage/'))return usage(request,env,await currentSession(request,env));
 if(path==='/api/pay/status')return json({keysBound:false,mode:env.SHIPSITE_ENVIRONMENT==='production'?'live':'test',project:env.SHIPSITE_PROJECT_ID,products:[]});
 if(path==='/api/pay/plan')return json({plan:'free',publicSalesAllowed:false,plans:[{id:'free',limits:{monthlyConversions:100,pagesPerFile:20,mbPerFile:10}},{id:'professional',limits:{pages:1000,batches:100,reports:100,files:10,pagesPerFile:100,mbPerFile:25,presets:10}},{id:'practice',limits:{pages:3000,batches:300,reports:300,files:30,pagesPerFile:200,mbPerFile:50,presets:50}}]});
 if(path.startsWith('/api/pay/')){
  if(request.method==='GET'&&request.headers.get('Accept')?.includes('text/html'))return Response.redirect(url.origin+'/pricing/?payments=not-connected',302);
  return json({error:'payments_not_connected'},503);
 }
 if(path==='/api/_site/contact'&&request.method==='POST'){
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({error:'invalid_origin'},403);
  let body;try{body=await request.json();}catch{return json({error:'invalid_request'},400);}
  if(typeof body.email!=='string'||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)||typeof body.message!=='string'||!body.message.trim()||body.message.length>10000)return json({error:'invalid_request'},400);
  await env.DB.prepare('INSERT INTO contact_messages (id,created_at,email,subject,message,page_url,status) VALUES (?,?,?,?,?,?,?)').bind(crypto.randomUUID(),new Date().toISOString(),body.email.trim(),'Support request',body.message.trim(),url.origin+'/contact/','new').run();
  return json({ok:true,stored:true});
 }
 if(path==='/api/_site/events'&&request.method==='POST'){
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({error:'invalid_origin'},403);
  let body;try{body=await request.json();}catch{return json({error:'invalid_request'},400);}
  if(typeof body.name!=='string'||body.name.length>100)return json({error:'invalid_request'},400);
  const props=body.props&&typeof body.props==='object'?{...body.props}:{};
  const consented=typeof body.sid==='string'&&body.sid.length>0;
  if(!consented)for(const key of ['sid','attempt_id','checkout','checkout_id','checkout_reference'])delete props[key];
  await env.DB.prepare('INSERT INTO shipsite_events(id,name,path,props,sid,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),body.name,String(body.path||'/').slice(0,500),JSON.stringify(props).slice(0,10000),consented?body.sid.slice(0,200):null,new Date().toISOString()).run();
  return json({ok:true});
 }
 return json({error:'not_found'},404);
}
