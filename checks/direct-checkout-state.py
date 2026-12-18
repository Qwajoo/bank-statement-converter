"""Isolated DOM harness for the actual component, with navigation captured in memory."""
import pathlib, subprocess, json, re, threading, http.server, os

root=pathlib.Path.cwd()
out=root/'implementation-evidence/direct-checkout'
out.mkdir(parents=True,exist_ok=True)
cli=os.environ['ORCA_CLI_COMMAND']
html=re.sub(r'<script\b[^>]*>.*?</script>','',(root/'dist/pricing/index.html').read_text(encoding='utf-8'),flags=re.S)
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(html.encode())
    def log_message(self,*a): pass
server=http.server.HTTPServer(('127.0.0.1',8792),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
def call(*args):
    d=json.loads(subprocess.run([cli,*args,'--json'],capture_output=True,encoding='utf-8',timeout=75).stdout)
    assert d.get('ok'),d.get('error',{}).get('code')
    return d['result']
page=call('tab','create','--url','http://127.0.0.1:8792/pricing/')['browserPageId']
def ev(js):
    r=call('eval','--page',page,'--expression',js)['result'];return json.loads(r) if isinstance(r,str) else r
helpers=(root/'lib/account-flow.mjs').read_text(encoding='utf-8').replace('export ','')
helpers+=(root/'lib/payment-url.mjs').read_text(encoding='utf-8').replace('export ','')
config=(root/'config/approved.json').read_text(encoding='utf-8')
def install(old=False,query='',mode='ok'):
    call('goto','--page',page,'--url','http://127.0.0.1:8792/pricing/'+query)
    source=subprocess.check_output(['git','show','ac0b50a234a4036a7eddf166c38b1b05216464d6:components/FrozenInteractions.tsx'],text=True,encoding='utf-8') if old else (root/'components/FrozenInteractions.tsx').read_text(encoding='utf-8')
    source=re.sub(r'^import .*?;\s*$','',source,flags=re.M).replace('export default ','').replace('location.assign(', 'window.__navigate(')
    compiled=subprocess.run(['node','-e',"let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',()=>process.stdout.write(require('typescript').transpile(s,{target:99})))"],input=source,text=True,encoding='utf-8',capture_output=True,check=True).stdout
    ev("JSON.stringify((()=>{window.__posts=[];window.__dest=[];window.__mode="+json.dumps(mode)+";window.__navigate=u=>window.__dest.push(u);window.fetch=async(path,opts)=>{if(path==='/api/auth/session'){if(window.__mode==='loading')await new Promise(r=>window.__release=r);if(window.__mode==='session-error')throw Error();return Response.json({user:window.__mode==='anon'?null:{email:'fixture@example.invalid'}})}if(path==='/api/pancake/checkout'){window.__posts.push(JSON.parse(opts.body));return window.__mode==='expired'?Response.json({},{status:401}):Response.json({url:'https://pancake.waffo.ai/fixture-only'})}return Response.json({data:{plan:'free'},orders:[]})};const useEffect=f=>window.__cleanup=f(),event=()=>{},config="+config+";"+helpers+compiled+";FrozenInteractions();return true})())")
def state():
    return ev("JSON.stringify({posts:window.__posts,dest:window.__dest.map(u=>u.startsWith('https:')?'trusted-host':decodeURIComponent(u)),modal:document.querySelector('.modal-backdrop').classList.contains('is-open'),busy:document.querySelector('#cta-plus').getAttribute('aria-busy'),error:document.querySelector('.checkout-status')?.textContent||'',query:location.search})")
rows=[]
try:
    install(old=True)
    call('click','--page',page,'--selector','#cta-plus')
    before=state();assert before['modal'] and not before['posts'];rows.append({'baselineConfirmationReproduced':True})
    for yearly,selector,offer in [(False,'[data-action*="200-page"]','pack_200_once_v2'),(False,'#cta-plus','plus_monthly_v3'),(True,'#cta-plus','plus_yearly_v2'),(False,'#cta-studio','studio_monthly_v2'),(True,'#cta-studio','studio_yearly_v2')]:
        install()
        call('click','--page',page,'--selector','#btn-yearly' if yearly else '#btn-monthly')
        call('click','--page',page,'--selector',selector)
        r=state();assert r['posts']==[{'offer_id':offer}] and r['dest']==['trusted-host'] and not r['modal'],r
        rows.append({'offer':offer,'capturedTrustedNavigation':True,'singlePost':True})
    for mode in ['loading','session-error','anon','expired']:
        install(mode=mode)
        ev("JSON.stringify((document.querySelector('#cta-plus').click(),document.querySelector('#cta-plus').click(),true))")
        if mode=='loading':
            r=state();assert not r['posts'] and not r['modal'] and r['busy']=='true',r
            ev("JSON.stringify((window.__release(),true))")
        r=state()
        if mode=='session-error':assert not r['dest'] and not r['posts'] and 'try again' in r['error'] and not r['busy'],r
        elif mode in ['anon','expired']:
            assert len(r['dest'])==1 and 'checkout_offer=plus_monthly_v3' in r['dest'][0] and not r['modal'],r
            assert len(r['posts'])==(1 if mode=='expired' else 0),r
        else:assert len(r['posts'])==1 and len(r['dest'])==1,r
        rows.append({'session':mode,'passed':True})
    install(query='?checkout_offer=studio_yearly_v2&billing=yearly')
    r=state();assert r['posts']==[{'offer_id':'studio_yearly_v2'}] and 'checkout_offer' not in r['query'] and not r['modal'],r
    ev("JSON.stringify((window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})),true))")
    r=state();assert len(r['posts'])==1 and not r['busy'],r
    rows.append({'returnAutoCheckoutOnce':True,'backRestoresButtonsWithoutPost':True})
    (out/'state-harness.json').write_text(json.dumps({'scope':'actual component transpiled into isolated DOM; all fetch and navigation mocked; no external payment', 'checks':rows},indent=2))
    print(json.dumps(rows))
finally:
    ev("JSON.stringify((window.__cleanup?.(),true))")
    call('goto','--page',page,'--url','about:blank')
    server.shutdown()


