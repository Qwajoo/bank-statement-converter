import type {NativeRouteProps} from './registry';
import {Container,Section,Points} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {renderCopy} from '@/components/site/Copy';
import {uiStringsFor} from '@/lib/ui-strings';

/** A reading-led introduction: purpose first, then scope and review responsibilities. */
export default function AboutPage({content,config}:NativeRouteProps){
 const s=uiStringsFor(config.language);
 return <><a className="skip-link" href="#main">{s.skip}</a><SiteHeader config={config}/><main id="main" className="about-page"><Container><header className="about-intro"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p>{content.ctas?.map((cta,i)=><a key={i} className={cta.primary?'ss-primary':'text-action'} href={cta.href}>{cta.label}</a>)}</header></Container>{content.sections.map(section=><Section key={section.id} id={section.id} title={section.title}><p>{renderCopy(section.body)}</p>{section.items?.length?<Points items={section.items.map((item,i)=>({key:String(i),title:item.title,text:renderCopy(item.body)}))}/>:null}</Section>)}</main><SiteFooter config={config}/></>;
}
