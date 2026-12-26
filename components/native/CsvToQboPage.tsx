import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';

// The CSV-to-QBO tool page: same shape as the homepage, so the interactive
// local parser (StatementTool) is the hero and operable above the fold on
// desktop and mobile. The free-tier boundary (~5 pages/day) is carried by
// StatementTool's own plan pill and helper lines, guiding to paid options.
export default function CsvToQboPage({content,config}:NativeRouteProps){return <><a className="skip-link" href="#main">{uiStringsFor(config.language).skip}</a><SiteHeader config={config}/><main id="main"><HeroTool title={content.h1}><StatementTool s={uiStringsFor(config.language)}/></HeroTool>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.steps?.map((step,i)=><article key={i}><h3>{step.title}</h3><p>{renderCopy(step.body)}</p></article>)}{s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}{s.id==='related-guides' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}{s.id==='related-guides' ? <a className="ss-button" href="#tool">Convert to QBO now</a> : null}</Section>)}</main><SiteFooter config={config}/></>}
