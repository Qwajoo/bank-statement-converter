import type {NativeRouteProps} from './registry';
import {Container,Section,Plans,PlanCard,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {renderCopy} from '@/components/site/Copy';
import {uiStringsFor} from '@/lib/ui-strings';

// Pricing starts with the decision: three side-by-side plans, followed by
// the workload limits and billing questions. The converter remains one link away.
export default function PricingPage({content,config}:NativeRouteProps){
 const s=uiStringsFor(config.language);
 return <><a className="skip-link" href="#main">{s.skip}</a><SiteHeader config={config}/><main id="main"><Container className="inner-heading"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p></Container>{content.sections.map(section=><Section key={section.id} id={section.id} title={section.title}><p>{renderCopy(section.body)}</p>{section.id==='plans'?<div className="ss-stack">{[section.items?.slice(0,1),section.items?.slice(1,3),section.items?.slice(3,5)].map((items,group)=><Plans key={group}>{items?.map((item,index)=>{const split=item.body.indexOf('. ');return <PlanCard key={index} name={item.title} price={split>=0?item.body.slice(0,split):item.body} terms={split>=0?renderCopy(item.body.slice(split+2)):undefined}/>})}</Plans>)}</div>:section.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}{section.table?<div className="ss-scroll"><table><caption>{section.table.caption}</caption><thead><tr>{section.table.columns.map((column,i)=><th key={i} scope="col">{column}</th>)}</tr></thead><tbody>{section.table.rows.map((row,i)=><tr key={i}>{row.cells.map((cell,j)=>j===0?<th key={j} scope="row">{cell}</th>:<td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>:null}{section.id==='faq'?<Faq items={(content.faq??[]).map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/>:null}</Section>)}</main><SiteFooter config={config}/></>;
}
