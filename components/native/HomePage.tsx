import homeCopy from '@/content/home.json';
const example = homeCopy.verificationExample;
import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq,Cards} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';
export default function HomePage({content,config}:NativeRouteProps){return <><a className="skip-link" href="#main">{uiStringsFor(config.language).skip}</a><SiteHeader config={config}/><main id="main"><HeroTool title={content.h1}><StatementTool s={uiStringsFor(config.language)}/></HeroTool><p><time dateTime={example.updatedDate}>{example.updatedLabel}</time></p>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.id==='review-and-limits' && <TransactionExample/>}{s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}{s.id==='return-to-tool' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}{s.id==='return-to-tool' ? <a className="ss-button" href="#statement-convert">{uiStringsFor(config.language).convert}</a> : null}</Section>)}</main><SiteFooter config={config}/></>}

function TransactionExample(){return <article aria-labelledby="transaction-example-title">
<h3 id="transaction-example-title">{example.title}</h3>
<p>{example.intro}</p>
<Cards>
<article><h4>{example.originalTitle}</h4><p>{example.originalNote}</p><div className="ss-scroll"><table><caption>Statement line</caption><thead><tr><th>Date</th><th>Description</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody><tr><td>2026-12-01</td><td>Grocery store</td><td>45.50</td><td>0.00</td><td>954.50</td></tr></tbody></table></div><p>{example.previousBalance}</p></article>
<article><h4>{example.exportTitle}</h4><p>{example.exportNote}</p><div className="ss-scroll"><table><caption>One exported transaction</caption><thead><tr><th scope="col">Column</th><th scope="col">Value</th></tr></thead><tbody>{[['Date','2026-12-01'],['Description','Grocery store'],['Debit','45.50'],['Credit','0.00'],['Balance','954.50'],['Source page','2'],['Original text','2026-12-01 Grocery store 45.50 0.00 954.50']].map(([field,value])=><tr key={field}><th scope="row">{field}</th><td>{value}</td></tr>)}</tbody></table></div></article>
</Cards>
<p><strong>{example.arithmeticTitle}</strong> {example.arithmetic}</p>
<p>{example.check} <a href="#statement-convert">{example.cta}</a>.</p>
</article>}
