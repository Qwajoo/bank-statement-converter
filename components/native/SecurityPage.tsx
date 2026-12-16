import type {NativeRouteProps} from './registry';
import {Container,Section} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {renderCopy} from '@/components/site/Copy';
export default function SecurityPage({config,content}:NativeRouteProps){return <><a className="skip-link" href="#main">Skip to content</a><SiteHeader config={config}/><main id="main" className="policy-page security-page"><Container className="policy-heading"><h1>{content.h1}</h1><p>{renderCopy(content.heroText)}</p>{content.ctas?.map((cta,i)=><a key={i} href={cta.href}>{cta.label}</a>)}</Container><Container className="security-document">{content.sections.map(section=><Section key={section.id} id={section.id} title={section.title}><p>{renderCopy(section.body)}</p>{section.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}</Section>)}</Container></main><SiteFooter config={config}/></>}
