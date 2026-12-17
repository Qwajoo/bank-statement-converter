from pathlib import Path
import hashlib,json,re

root=Path('implementation-evidence/v3')
folders=['app','backend','components','lib','config','content','scripts','public','dist']
patterns={
    'oldPackPrice':r'\$19\b',
    'oldDailyQuota':r'3\s+(?:free\s+)?pages\s*/\s*day',
    'oldMonthlyVisual':r'90\s+pages',
    'introPrice':r'first\s+month.{0,30}\$9\b|\$9.{0,30}first\s+month|plus_monthly_intro',
    'oldProvider':r'\bstripe\b|stripe\.com|stripe[-_]',
}
hits=[];scanned=[];decorations=[];protocolReferences=[]
for folder in folders:
    for p in Path(folder).rglob('*'):
        if not p.is_file() or p.suffix not in ['.ts','.tsx','.mjs','.js','.json','.html','.txt','.css','.svg']:continue
        s=p.read_text(encoding='utf-8-sig',errors='ignore');scanned.append(str(p))
        for name,pattern in patterns.items():
            matches=list(re.finditer(pattern,s,re.I))
            if name=='oldPackPrice' and p.suffix=='.txt' and '__next.' in p.name:
                # React Flight hexadecimal chunk references are not USD prices.
                refs=list(re.finditer(r'"\$19"(?=[,\]])',s))
                if len(refs)==len(matches) and matches:
                    protocolReferences.append({'path':str(p),'count':len(refs),'reason':'React Flight chunk reference $19, not price text'})
                    matches=[]
            if matches:hits.append({'path':str(p),'kind':name})
        # HTML tags are checked in markup, not minified JS less-than expressions.
        if p.suffix in ['.html','.tsx'] and re.search(r'<(?:s|del)(?:\s[^>]*|)>',s,re.I):hits.append({'path':str(p),'kind':'strikethroughTag'})
        if 'line-through' in s:
            if str(p).replace('\\','/') in ['public/pdf.worker.min.mjs','dist/pdf.worker.min.mjs']:
                decorations.append({'path':str(p),'reason':'Unmodified PDF.js document text decoration renderer; not pricing'})
            else:hits.append({'path':str(p),'kind':'strikethroughStyle'})
before=json.loads((root/'protected-before.json').read_text())
changed=[p for p,h in before.items() if hashlib.sha256(Path(p).read_bytes()).hexdigest()!=h]
(root/'protected-after.json').write_text(json.dumps({'count':len(before),'changed':changed},indent=2))
report={'folders':folders,'files_scanned':len(scanned),'patterns':patterns,'hits':hits,'protocolReferences':protocolReferences,'thirdPartyDecorationExceptions':decorations,'excluded':['docs (all frozen inputs and historical Stitch versions)','qa originals','ops ledgers','historical implementation-evidence','node_modules','.next (unused by this distDir configuration)','binary files'],'protectedCount':len(before),'protectedChanged':changed}
(root/'scan-results.json').write_text(json.dumps(report,indent=2))
assert not hits,hits
assert not changed,changed
print(json.dumps(report,indent=2))
