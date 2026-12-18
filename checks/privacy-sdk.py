from pathlib import Path
from playwright.sync_api import sync_playwright
import mimetypes,json,gzip,zlib
root=Path(__file__).resolve().parents[1]; origin='https://bankstatementconverteronline.com';sentinel='SYNTHETIC_PRIVATE_7319';hits=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True);ctx=b.new_context()
 ctx.add_init_script("localStorage.setItem('bsc-analytics-consent-v1','granted');document.addEventListener('DOMContentLoaded',()=>{const e=document.createElement('div');e.setAttribute('data-clarity-mask','true');e.textContent='SYNTHETIC_PRIVATE_7319';document.body.append(e);});")
 def routing(r):
  u=r.request.url
  if '/api/geo' in u:r.fulfill(json={'country':'US','requiresConsent':False})
  elif '/api/auth/session' in u:r.fulfill(json={'user':None})
  elif u.startswith(origin):
   f=root/'dist'/u.split(origin,1)[1].split('?')[0].lstrip('/')
   if f.is_dir():f=f/'index.html'
   if f.exists():r.fulfill(body=f.read_bytes(),content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
   else:r.fulfill(status=404)
  else:r.continue_()
 ctx.route('**/*',routing)
 def request(req):
  if 'clarity.ms/' not in req.url:return
  raw=req.post_data_buffer or b'';decoded=raw;encoding='plain'
  if raw[:2]==b'\x1f\x8b':decoded=gzip.decompress(raw);encoding='gzip'
  elif req.headers.get('content-encoding')=='deflate':decoded=zlib.decompress(raw);encoding='deflate'
  hits.append({'kind':'collect' if '/collect' in req.url else 'tag_or_config','bytes':len(raw),'encoding':encoding,'sentinelLeak':sentinel.encode() in decoded or sentinel in req.url})
 ctx.on('request',request);page=ctx.new_page();page.goto(origin+'/methodology/');page.wait_for_timeout(10000)
 assert page.evaluate('!!window.bscClarityActive')
 assert hits and any(h['kind']=='collect' for h in hits), 'No live SDK collection observed'
 assert not any(h['sentinelLeak'] for h in hits)
 b.close()
out={'syntheticOnly':True,'actualMicrosoftSDK':True,'originDocument':'isolated built static document, mocked geography/session only','requests':hits,'maskedSentinelAbsent':True}
(root/'implementation-evidence/analytics-privacy/sdk.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out))
