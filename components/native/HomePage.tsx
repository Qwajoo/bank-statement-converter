import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';

// The "how-to-check-one-transaction" section renders its authored items as a
// responsive worked example: the sample statement line and the matching export
// row sit side by side in two grid columns on desktop and stack below 768px,
// while the opening balance equation is set on its own in monospace. Each
// boxed sample is pulled back out of the item's authored copy, so it can never
// drift from content/home.json; if the copy stops carrying one, only the prose
// renders.
function checkSampleLine(body:string):string|null{const m=body.match(/\b\d{2}\s+[A-Za-z]{3}\s+\d{4}\s+[^.:]*?\d[\d.,]*\s+\d[\d.,]*/);return m?m[0].trim():null}
function checkExportRow(body:string):string|null{const m=body.match(/\bDate\s+\d{4}-\d{2}-\d{2}[\s\S]*?Balance\s+[\d.,]+/);return m?m[0].trim():null}
function checkEquation(body:string):string|null{const m=body.match(/\bopening balance\s+[\d.,]+\s*[^=]*?=\s*closing balance\s+[\d.,]+/i);return m?m[0].trim():null}
function CheckExampleItem({item,index}:{item:{title:string;body:string};index:number}){
  const sample=index===0?checkSampleLine(item.body):index===1?checkExportRow(item.body):null;
  return <article><h3>{item.title}</h3><p>{renderCopy(item.body)}</p>{sample?<p className="txn-check-sample">{sample}</p>:null}</article>;
}
function CheckEquationItem({item}:{item?:{title:string;body:string}}){
  if(!item)return null;
  const equation=checkEquation(item.body);
  return <article className="txn-check-equation"><h3>{item.title}</h3><p>{renderCopy(item.body)}</p>{equation?<p className="txn-check-equation-line">{equation}</p>:null}</article>;
}
export default function HomePage({content,config}:NativeRouteProps){return <><a className="skip-link" href="#main">{uiStringsFor(config.language).skip}</a><SiteHeader config={config}/><main id="main"><HeroTool title={content.h1}><p className="tool-helper-line">{renderCopy(content.heroText)}</p><StatementTool s={uiStringsFor(config.language)}/></HeroTool>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.id==='format-comparison'?<p>Need a QuickBooks Web Connect file instead of a spreadsheet? Use our <a href="/bank-statement-to-qbo/">bank statement to QBO converter</a> after reviewing the extracted rows against your statement.</p>:null}{s.id==='how-to-check-one-transaction'?<>{s.items?.length?<div className="txn-check-grid">{s.items?.slice(0,2).map((item,i)=><CheckExampleItem key={i} item={item} index={i}/>)}</div>:null}<CheckEquationItem item={s.items?.[2]}/>{s.items?.slice(3).map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}</>:s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}{s.id==='return-to-tool' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}{s.id==='return-to-tool' ? <a className="ss-button" href="#statement-convert">{uiStringsFor(config.language).convert}</a> : null}</Section>)}</main><SiteFooter config={config}/></>}
