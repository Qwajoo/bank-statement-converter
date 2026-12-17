// Run after npm run build: the signed-out header must work before hydration.
import fs from 'node:fs';
import assert from 'node:assert/strict';
for(const route of ['','pricing','methodology','contact','privacy','terms','security','refunds']){
 const html=fs.readFileSync('dist/'+(route?route+'/':'')+'index.html','utf8');
 const tag=html.match(/<a\b[^>]*class="account-trigger"[^>]*>/)?.[0];
 assert(tag,'Header sign in must be a native link: '+route);
 const href=tag.match(/href="([^"]+)"/)?.[1];
 const url=new URL(href,'https://bankstatementconverteronline.com');
 assert.equal(url.pathname,'/api/auth/google/start');
 assert.equal(url.searchParams.get('returnTo'),route?'/'+route+'/':'/');
 assert(!html.includes('Share this tool'));
}
console.log('Eight prerendered headers link directly to Google start with safe page return; no share control');
