import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';

// Tool landing page for /convert-pdf-bank-statement-to-ofx-free/. It reuses
// the homepage's local in-browser parser (StatementTool) as the above-the-fold
// operable tool on desktop and mobile; StatementTool itself carries the
// 1 page/day free CSV/XLSX export pill, quota states and paid-format upgrade
// flow, so the free-tier boundary messaging stays consistent with the homepage.
export default function PdfToOfxPage({content,config}:NativeRouteProps){return <><a className="skip-link" href="#main">{uiStringsFor(config.language).skip}</a><SiteHeader config={config}/><main id="main"><HeroTool title={content.h1}><p className="tool-helper-line">{renderCopy(content.heroText)}</p><StatementTool s={uiStringsFor(config.language)}/></HeroTool>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.steps?.map((step,i)=><article key={i}><h3>{step.title}</h3><p>{renderCopy(step.body)}</p></article>)}{s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}{s.id==='related-guides' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}{s.id==='related-guides' ? <a className="ss-button" href="#tool">{uiStringsFor(config.language).convert}</a> : null}</Section>)}</main><SiteFooter config={config}/></>}
