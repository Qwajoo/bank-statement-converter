import type {NativeRouteProps} from './registry';
import {HeroTool,Section} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';
export default function HomePage({content,config}:NativeRouteProps){return <><a className="skip-link" href="#main">Skip to content</a><SiteHeader config={config}/><main id="main"><HeroTool title={content.h1}><StatementTool s={uiStringsFor(config.language)}/></HeroTool>{content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}><p>{renderCopy(s.body)}</p>{s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}</Section>)}</main><SiteFooter config={config}/></>}
