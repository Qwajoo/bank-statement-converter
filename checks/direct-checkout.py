"""Orca browser regression; fetch fixtures never contact checkout or a database.

Run after build/local: python checks/direct-checkout.py http://127.0.0.1:8791 local
Success destinations are intercepted in the compiled component harness; no payment.
"""
import os, subprocess, json, pathlib, sys

root = pathlib.Path.cwd()
cli = os.environ['ORCA_CLI_COMMAND']
origin, label = sys.argv[1:3]
out = root / 'implementation-evidence/direct-checkout'
out.mkdir(parents=True, exist_ok=True)

def call(*args):
    p = subprocess.run([cli, *args, '--json'], capture_output=True, encoding='utf-8', timeout=75)
    d = json.loads(p.stdout)
    assert d.get('ok'), d.get('error', {}).get('code')
    return d['result']

def ev(js):
    r = call('eval', '--page', page, '--expression', js)['result']
    return json.loads(r) if isinstance(r, str) else r

page = call('tab', 'create', '--url', origin + '/pricing/')['browserPageId']
call('wait', '--page', page, '--load', 'load')
call('snapshot', '--page', page, '--interactive')
rows = []
try:
    # Real built page, with session and checkout responses replaced in this tab only.
    ev("""JSON.stringify((window.__original=fetch,window.__posts=[],window.__mode='error',window.fetch=async(...a)=>a[0]==='/api/auth/session'?Response.json({user:{email:'fixture@example.invalid'},csrf_token:'fixture'}):a[0]==='/api/entitlements'?Response.json({data:{plan:'free'}}):a[0]==='/api/account/orders'?Response.json({orders:[]}):a[0]==='/api/pancake/checkout'?(window.__posts.push(JSON.parse(a[1].body)),await new Promise(r=>setTimeout(r,350)),window.__mode==='error'?Response.json({error:'fixture'},{status:503}):Response.json({url:window.__mode})):window.__original(...a),window.dispatchEvent(new Event('pageshow')),true))""")
    for yearly, selector, offer in [(False,'[data-action*="200-page"]','pack_200_once_v2'),(False,'#cta-plus','plus_monthly_v3'),(True,'#cta-plus','plus_yearly_v2'),(False,'#cta-studio','studio_monthly_v2'),(True,'#cta-studio','studio_yearly_v2')]:
        call('click','--page',page,'--selector','#btn-yearly' if yearly else '#btn-monthly')
        ev('JSON.stringify((window.__posts=[],true))')
        # Same event turn repeated clicks exercises the synchronous lock.
        state = ev("JSON.stringify((()=>{let b=document.querySelector("+json.dumps(selector)+");b.click();b.click();return {busy:b.getAttribute('aria-busy'),disabled:b.getAttribute('aria-disabled'),modal:document.querySelector('.modal-backdrop').classList.contains('is-open')}})())")
        assert state == {'busy':'true','disabled':'true','modal':False}, state
        call('wait','--page',page,'--text','Checkout unavailable. Please try again.')
        result = ev("JSON.stringify({posts:window.__posts,status:document.querySelector("+json.dumps(selector)+").nextElementSibling.getAttribute('role'),enabled:!document.querySelector("+json.dumps(selector)+").disabled})")
        assert result == {'posts':[{'offer_id':offer}],'status':'status','enabled':True}, result
        rows.append({'offer':offer, 'singleRequest':True,'noModal':True,'errorRetryEnabled':True})
    for target in ['http://pancake.waffo.ai/x','https://pancake.waffo.ai.evil.invalid/x','https://evil.invalid/x','https://user@pancake.waffo.ai/x','https://pancake.waffo.ai:444/x','malformed']:
        ev('JSON.stringify((window.__mode='+json.dumps(target)+',true))')
        call('click','--page',page,'--selector','#cta-plus')
        call('wait','--page',page,'--text','Checkout unavailable. Please try again.')
        assert ev('JSON.stringify(location.origin)') == origin
    call('click','--page',page,'--selector','.account-trigger')
    call('wait','--page',page,'--text','No orders yet')
    assert ev("JSON.stringify(!document.querySelector('#header-account-menu').hidden)")
    call('mouse','click','--page',page,'--x','8','--y','850')
    assert ev("JSON.stringify(document.querySelector('#header-account-menu').hidden)")
    layout=[]
    for width in [1440,390]:
        call('viewport','--page',page,'--width',str(width),'--height','900')
        r=ev("JSON.stringify((()=>{let t=document.querySelector('.account-trigger'),a=[...document.querySelectorAll('#primary-nav a')];return {overflow:document.documentElement.scrollWidth>innerWidth,touch:t.getBoundingClientRect().height,gap:a[1].getBoundingClientRect().left-a[0].getBoundingClientRect().right,share:document.body.innerText.includes('Share this tool')}})())")
        assert not r['overflow'] and not r['share'] and r['touch']>=44 and r['gap']>=16, r
        layout.append({'width':width,**r})
    report={'origin':origin,'scope':'browser fetch fixtures; no provider checkout or real login','offers':rows,'untrustedUrlsRejected':6,'menuOutsideClose':True,'recentOrders':True,'layout':layout}
    (out/(label+'.json')).write_text(json.dumps(report,indent=2))
    print(json.dumps(report))
finally:
    ev('JSON.stringify((window.fetch=window.__original,true))')
    call('reload','--page',page)
