import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
const origin=process.env.SHIPSITE_URL;
assert(origin,'SHIPSITE_URL is required');
const browser=await (process.env.SHIPSITE_BROWSER==='webkit'?webkit:chromium).launch();
const report={controls:[],downloads:[],overflow:[],consoleErrors:[],failedRequests:[]};
const record=(name,detail)=>report.controls.push({name,ok:true,detail});
// Full month of synthetic, non-private banking transactions; not a public demo.
const lines=['Example Bank Statement','Statement period January 2026','Date Description Debit Credit Balance','Opening balance 1000.00'];
for(let i=1;i<=30;i++)lines.push(`2026-01-${String(i).padStart(2,'0')} Grocery purchase ${i} 10.00 0.00 ${(1000-i*10).toFixed(2)}`);
const stream='BT /F1 10 Tf 40 780 Td 20 TL\n'+lines.map((l,i)=>(i?'T* ':'')+'('+l+') Tj').join('\n')+'\nET';
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
let pdf='%PDF-1.4\n';const offsets=[];for(const [i,obj] of objects.entries()){offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;}
const xref=Buffer.byteLength(pdf);pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
const file={name:'month-statement.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdf)};
function watch(page){page.on('console',msg=>{if(msg.type()==='error'&&!/report.only/i.test(msg.text()))report.consoleErrors.push(msg.text());});page.on('pageerror',e=>report.consoleErrors.push(e.message));page.on('requestfailed',r=>{if(r.url().startsWith(origin)&&!r.failure()?.errorText.includes('ABORT'))report.failedRequests.push(r.url());});page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)report.failedRequests.push(`${r.status()} ${r.url()}`);});}
async function overflow(page){const dims=await page.evaluate(()=>({actual:document.documentElement.scrollWidth,width:innerWidth}));if(dims.actual>dims.width+1)report.overflow.push({path:new URL(page.url()).pathname,...dims});}
async function core(page,phone=false){
 await page.goto(origin+'/');await page.waitForLoadState('networkidle');await page.locator('[data-tool-primary]').waitFor();
 await page.locator('[data-tool-primary]').click({force:true});await page.getByRole('alert').filter({hasText:'Choose a PDF'}).waitFor();record('missing input','action explains missing PDF');
 await page.locator('input[type=file]').setInputFiles(file);await page.locator('[data-tool-primary]').focus();await page.keyboard.press('Enter');
 await page.locator('[data-tool-output]').waitFor({timeout:60000});assert.match(await page.locator('[data-tool-output]').innerText(),/30 transactions/);
 assert.equal(await page.locator('tbody tr').count(),30);
 await page.locator('tbody tr').first().getByRole('button').click();assert.match(await page.locator('.statement-result blockquote').innerText(),/2026-01-01 Grocery purchase 1/);
 await page.locator('tbody tr').first().getByRole('button').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.statement-result blockquote').count(),0);record(phone?'phone conversion':'convert and trace','30 rows with original text');
 if(!phone){for(const selector of ['input[type=file]','[data-tool-primary]','[data-tool-output]','.result-actions']){const bounds=await page.locator(selector).boundingBox();assert(bounds&&bounds.y+bounds.height<=900,`${selector} outside first screen`);}}
 for(const [label,kind] of [['Download CSV','csv'],['Download Excel','xlsx']]){
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:label,exact:true}).click();const download=await pending;const bytes=await fs.readFile(await download.path());assert(bytes.length>100);
 if(kind==='csv'){const text=bytes.toString('utf8').replace(/^\uFEFF/,'');assert(text.startsWith('"Date","Description"'));assert.equal(text.split('\r\n').length,31);assert(text.includes('"2026-01-30","Grocery purchase 30","10","0","700"'));}
 else{assert.equal(bytes.subarray(0,2).toString(),'PK');const archive=unzipSync(bytes);const sheet=strFromU8(archive['xl/worksheets/sheet1.xml']);assert.equal((sheet.match(/<row /g)||[]).length,31);assert(sheet.includes('<c r="C31"><v>10</v></c>'));assert(sheet.includes('<c r="E31"><v>700</v></c>'));assert(sheet.includes('Grocery purchase 30'));}
 report.downloads.push({name:kind,ok:true,type:kind==='csv'?'UTF-8 CSV':'ZIP/OOXML',bytes:bytes.length});}
 await overflow(page);await page.getByRole('button',{name:'Start again',exact:true}).click();assert.equal(await page.locator('[data-tool-output]').count(),0);record('start again','result and file cleared');
 await page.locator('input[type=file]').setInputFiles(file);
 // Observe the real working state, then stop synchronously after React paints.
 await page.evaluate(async()=>{document.querySelector('[data-tool-primary]').click();await new Promise(resolve=>requestAnimationFrame(resolve));const cancel=[...document.querySelectorAll('button')].find(b=>b.textContent==='Cancel');if(!cancel)throw Error('Cancel unavailable during processing');cancel.click();});
 await page.waitForTimeout(500);assert.equal(await page.locator('[data-tool-output]').count(),0);assert.equal(await page.locator('[data-state=ready]').count(),1);record('cancel','processing stopped without stale result');
}
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});const page=await context.newPage();watch(page);await core(page);
 for(const route of ['/pricing/','/about/','/contact/','/privacy/','/terms/','/security/','/refunds/','/cookies/','/refund/']){const response=await page.goto(origin+route);assert.equal(response.status(),200);await page.waitForLoadState('networkidle');await overflow(page);}
 await page.goto(origin+'/contact/');await page.locator('input[name=email]').fill('verification@example.com');await page.locator('textarea[name=message]').fill('Automated site verification: confirm the support form stores this message. No bank data is included.');const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/_site/contact')&&r.request().method()==='POST');await page.locator('[data-shipsite-contact] button[type=submit]').click();const response=await responsePromise;assert.equal(response.status(),200);assert.equal((await response.json()).stored,true);await page.locator('[data-shipsite-status]').filter({hasText:'Your message was saved'}).waitFor();record('contact','Worker confirms persisted message');
 if(process.env.SHIPSITE_BROWSER!=='webkit'){const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});await mobile.addInitScript(()=>{delete Navigator.prototype.gpu;});const phone=await mobile.newPage();watch(phone);await core(phone,true);for(const route of ['/pricing/','/contact/','/security/']){await phone.goto(origin+route);await overflow(phone);}await mobile.close();}
 assert.deepEqual(report.overflow,[]);assert.deepEqual(report.consoleErrors,[]);assert.deepEqual(report.failedRequests,[]);
 console.log('VERIFY_LIVE '+JSON.stringify(report));
}finally{await browser.close();}
