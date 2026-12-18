from pathlib import Path
from playwright.sync_api import sync_playwright
import json, mimetypes
root=Path(__file__).resolve().parents[1]
origin='https://bankstatementconverteronline.com'
key='bsc-analytics-consent-v1'
countries='AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE GB CH'.split()
results=[]
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True)
 def run(country='DE',choice=None,path='/methodology/',fault=None,user=None):
  ctx=browser.new_context()
  if choice: ctx.add_init_script("if (!sessionStorage.getItem('privacy-test-seeded')) { localStorage.setItem('"+key+"', '"+choice+"'); sessionStorage.setItem('privacy-test-seeded','1'); }")
  hits=[]
  def route(r):
   u=r.request.url
   if 'clarity.ms/' in u:
    hits.append({'host':'clarity.ms','sentinelLeak':'SYNTHETIC_PRIVATE_7319' in (u+(r.request.post_data or ''))})
    r.fulfill(content_type='application/javascript',body='window.__clarityCalls=window.clarity.q;')
   elif '/api/geo' in u:
    if fault=='network': r.abort()
    elif fault=='malformed': r.fulfill(json={'bad':True})
    else: r.fulfill(json={'country':country,'requiresConsent':country in countries or country is None})
   elif '/api/auth/session' in u: r.fulfill(json={'user':user})
   elif '/api/' in u: r.fulfill(json={'data':{'plan':'free','remaining':5}})
   elif u.startswith(origin):
    rel=u.split(origin,1)[1].split('?')[0].split('#')[0]
    f=root/'dist'/rel.lstrip('/')
    if f.is_dir(): f=f/'index.html'
    if f.exists(): r.fulfill(body=f.read_bytes(),content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
    else: r.fulfill(status=404,body='missing')
   else: r.abort()
  ctx.route('**/*',route)
  page=ctx.new_page();page.goto(origin+path);page.wait_for_timeout(160)
  assert page.locator('body').get_attribute('data-clarity-mask')=='true'
  assert page.locator('[data-cookie-settings]').count()==1
  return ctx,page,hits
 for country in countries+['US','CA',None]:
  ctx,page,hits=run(country=country)
  assert not hits
  if country in countries: assert page.get_by_role('dialog',name='Cookie Settings').is_visible()
  results.append({'country':country,'beforeConsentRequests':len(hits)});ctx.close()
 for fault in ['network','malformed']:
  ctx,page,hits=run(choice='granted',fault=fault);assert not hits;ctx.close()
 for choice in ['denied','granted']:
  ctx,page,hits=run(choice=choice)
  assert len(hits)==(1 if choice=='granted' else 0)
  if choice=='granted':
   calls=page.evaluate('window.__clarityCalls');assert calls[0]==['consentv2',{'analytics_Storage':'granted','ad_Storage':'denied'}]
   page.locator('[data-cookie-settings]').click();page.get_by_role('button',name='Reject / withdraw analytics').click();page.wait_for_timeout(160)
   assert page.evaluate("localStorage.getItem('"+key+"')")=='denied'
   assert len(hits)==1
   page.reload();page.wait_for_timeout(160);assert len(hits)==1
  ctx.close()
 # Real consent UI, without SDK traffic outside this isolated browser route.
 ctx,page,hits=run();page.get_by_role('button',name='Allow analytics').click();page.wait_for_timeout(160);assert len(hits)==1;ctx.close()
 for path in ['/','/contact/','/pricing/?email=SYNTHETIC_PRIVATE_7319','/methodology/#SYNTHETIC_PRIVATE_7319']:
  ctx,page,hits=run(choice='granted',path=path);assert not hits
  page.evaluate("document.body.insertAdjacentHTML('beforeend','<div data-clarity-mask=\"true\">SYNTHETIC_PRIVATE_7319</div>')")
  assert not any(h['sentinelLeak'] for h in hits);ctx.close()
 ctx,page,hits=run(choice='granted',user={'email':'SYNTHETIC_PRIVATE_7319@example.test','name':'SYNTHETIC_PRIVATE_7319'});assert not hits
 assert page.locator('#header-account-email').evaluate('(e)=>!!e.closest(\'[data-clarity-mask="true"]\')');ctx.close()
 browser.close()
out={'geoCases':results,'faults':['network','malformed'],'rejectWithdrawPersist':True,'consentV2':True,'sensitivePathsExcluded':True,'authenticatedExcluded':True,'sdk':'intercepted fixture; no real Clarity data requests in this matrix'}
(root/'implementation-evidence/analytics-privacy').mkdir(parents=True,exist_ok=True)
(root/'implementation-evidence/analytics-privacy/browser.json').write_text(json.dumps(out,indent=2))
print('Privacy browser matrix passed: 32 restricted + US/CA/unknown, consent, reject, withdraw, faults, sensitive flow exclusion')
