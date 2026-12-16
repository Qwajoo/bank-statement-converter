import type {NativeRouteProps} from './registry';
import {Section} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {renderCopy} from '@/components/site/Copy';
import {ContactForm} from './ContactForm';
import {uiStringsFor} from '@/lib/ui-strings';
// Support starts with a safe reply channel; the form is paired with guidance on what not to send.
export default function ContactPage({content,config}:NativeRouteProps){const s=uiStringsFor(config.language);return <><a className="skip-link" href="#main">{s.skip}</a><SiteHeader config={config}/><main id="main" className="contact-page"><Section><h1>{content.h1}</h1><p className="page-lede">{renderCopy(content.heroText)}</p><div className="contact-layout"><ContactForm s={s}/><div>{content.sections.map(section=><section key={section.id} id={section.id}><h2>{section.title}</h2><p>{renderCopy(section.body)}</p>{section.items?.map((item,index)=><div key={index}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></div>)}</section>)}</div></div></Section></main><SiteFooter config={config}/></>;}
