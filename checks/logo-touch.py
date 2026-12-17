"""Browser regression via Orca: run against a built local preview or deployed URL."""
import json, os, pathlib, subprocess, sys
cli = os.environ.get('ORCA_CLI_COMMAND', 'orca')
origin = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787'
output = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else 'implementation-evidence/release-2026-12-17/logo-local.json')
def call(*args):
    result = subprocess.run([cli, *args, '--json'], capture_output=True, encoding='utf-8', errors='replace', timeout=75)
    data = json.loads(result.stdout)
    if not data.get('ok'):
        raise RuntimeError(data.get('error', {}).get('code', 'browser_error'))
    return data['result']
page = call('tab', 'create', '--url', origin)['browserPageId']
rows = []
for path in ['/', '/pricing/', '/methodology/', '/contact/', '/privacy/', '/terms/', '/security/', '/refunds/']:
    call('goto', '--page', page, '--url', origin + path + '?logo_touch=regression')
    call('wait', '--page', page, '--load', 'networkidle')
    call('wait', '--page', page, '--selector', '.brand-mark')
    for width in [1440, 390]:
        call('viewport', '--page', page, '--width', str(width), '--height', '900')
        raw = call('eval', '--page', page, '--expression', "JSON.stringify((()=>{const b=document.querySelector('.brand').getBoundingClientRect(),i=document.querySelector('.brand-mark').getBoundingClientRect(),a=[...document.querySelectorAll('#primary-nav a')].map(e=>e.getBoundingClientRect()),t=document.querySelector('.account-trigger').getBoundingClientRect();return {logo:{width:b.width,height:b.height},icon:{width:i.width,height:i.height},overlap:b.right>a[0].left||a[0].right>a[1].left||a[1].right>t.left,gap:a[1].left-a[0].right,accountGap:t.left-a[1].right,overflow:document.documentElement.scrollWidth>innerWidth,share:document.body.innerText.includes('Share this tool'),pending:document.documentElement.outerHTML.includes('Pending configuration'),targets:[...document.querySelectorAll('header a[href],header button')].filter(e=>e.getClientRects().length).map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}))}})())")['result']
        row = json.loads(raw) if isinstance(raw, str) else raw
        row.update(path=path, viewport=width)
        rows.append(row)
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps({'origin': origin, 'rows': rows}, indent=2), encoding='utf-8')
failures = [r for r in rows if r['logo']['width'] < 44 or r['logo']['height'] < 44 or r['icon'] != {'width':30, 'height':30} or r['overlap'] or r['overflow'] or r['share'] or r['pending'] or any(t['width'] < 43.99 or t['height'] < 43.99 for t in r['targets'])]
print(json.dumps({'measurements': len(rows), 'failures': [{'path':r['path'],'viewport':r['viewport'],'logo':r['logo']} for r in failures]}))
assert not failures, 'Logo/header touch target or layout regression'
