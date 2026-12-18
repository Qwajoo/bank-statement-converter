import {mkdirSync, writeFileSync, existsSync, readFileSync} from 'node:fs';
import {localVars} from './local-vars.mjs';
const args = process.argv.slice(2);
if (args.some(a => !['--bing','--clarity','--submit','--days=1','--days=2','--days=3'].includes(a)) || (!args.includes('--bing') && !args.includes('--clarity')) || (args.includes('--submit') && !args.includes('--bing'))) {
  console.log('Select --bing and/or --clarity [--days=1|2|3]; Bing submission requires --bing --submit. Default: no submission.');
  process.exit(1);
}
const vars = localVars(), site = 'https://bankstatementconverteronline.com/';
const dir = new URL('../../.cache/ops/', import.meta.url);
mkdirSync(dir, {recursive:true});
const report = {at:new Date().toISOString(),site,results:[]};
const save = () => writeFileSync(new URL('summary.json',dir), JSON.stringify(report,null,2));
async function bing(method, body) {
  if (!vars.BING_WEBMASTER_API_KEY) {report.results.push({method,state:'missing_credential'}); return null;}
  const url = new URL('https://ssl.bing.com/webmaster/api.svc/json/' + method);
  url.searchParams.set('apikey',vars.BING_WEBMASTER_API_KEY);
  if (!body) url.searchParams.set('siteUrl',site);
  try {
    const r = await fetch(url,{method:body?'POST':'GET',redirect:'manual',signal:AbortSignal.timeout(30000),headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
    const j = await r.json().catch(()=>null);
    const ok = r.ok && j && Object.hasOwn(j,'d') && !j.ErrorCode && !j.Message && !j.d?.ErrorCode;
    const summary = {method,http:r.status,state:ok?'verified':'api_error'};
    if (ok && Array.isArray(j.d)) summary.rows = j.d.length;
    if (ok && method === 'GetUrlSubmissionQuota') summary.quota = {daily:j.d.DailyQuota,monthly:j.d.MonthlyQuota};
    if (ok && method === 'GetCrawlStats') summary.latest = j.d.length ? Object.fromEntries(['Code2xx','Code4xx','Code5xx','CrawledPages','InIndex','InLinks'].filter(k=>typeof j.d.at(-1)[k]==='number').map(k=>[k,j.d.at(-1)[k]])) : null;
    if (body) summary.accepted = ok && j.d === null;
    report.results.push(summary);save();return ok ? j.d : null;
  } catch {report.results.push({method,state:'transport_error'});save();return null;}
}
if (args.includes('--bing')) {
  await bing('GetCrawlStats');
  const quota = await bing('GetUrlSubmissionQuota');
  if (args.includes('--submit')) {
    await bing('SubmitFeed',{siteUrl:site,feedUrl:site+'sitemap.xml'});
    if (quota?.DailyQuota >= 3 && quota?.MonthlyQuota >= 3) await bing('SubmitUrlbatch',{siteUrl:site,urlList:[site,site+'pricing/',site+'methodology/']});
    else report.results.push({method:'SubmitUrlbatch',state:'quota_unverified_or_insufficient'});
  }
}
if (args.includes('--clarity')) {
  const marker = new URL('clarity-attempt.json',dir);
  const days = Number(args.find(a=>a.startsWith('--days='))?.slice(-1) || 3);
  if (existsSync(marker)) report.results.push({source:'clarity',state:'already_attempted',previous:JSON.parse(readFileSync(marker,'utf8'))});
  else if (!vars.CLARITY_API_TOKEN) report.results.push({source:'clarity',state:'missing_credential'});
  else {
    // Exclusive durable marker BEFORE HTTP; interruption consumes the allowance too.
    writeFileSync(marker,JSON.stringify({at:new Date().toISOString(),days,state:'attempted'}),{flag:'wx'});
    try {
      const r = await fetch('https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays='+days,{redirect:'manual',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+vars.CLARITY_API_TOKEN}});
      const j = await r.json().catch(()=>null);
      const valid = r.ok && Array.isArray(j);
      report.results.push({source:'clarity',http:r.status,days,state:valid?(j.length?'data':'empty_data'):'api_error',...(valid?{metricGroups:j.length,informationRows:j.reduce((n,m)=>n+(Array.isArray(m.information)?m.information.length:0),0)}:{})});
    } catch {report.results.push({source:'clarity',state:'transport_error',days});}
  }
}
save();console.log(JSON.stringify(report,null,2));
