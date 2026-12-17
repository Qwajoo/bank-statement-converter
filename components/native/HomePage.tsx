import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {ReadingItems} from '@/components/site/ReadingItems';
import {renderCopy} from '@/components/site/Copy';
export default function HomePage({content,config}:NativeRouteProps){return <><a className="skip-link" href="#main">{uiStringsFor(config.language).skip}</a><SiteHeader config={config}/><main id="main"><HeroTool title={content.h1}><StatementTool s={uiStringsFor(config.language)}/></HeroTool>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.items?.length ? <ReadingItems items={s.items}/> : null}{s.id==='return-to-tool' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}{s.id==='return-to-tool' ? <a className="ss-button" href="#statement-convert">{uiStringsFor(config.language).convert}</a> : null}</Section>)}</main><SiteFooter config={config}/></>}
