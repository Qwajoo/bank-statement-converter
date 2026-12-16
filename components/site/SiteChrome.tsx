import type { SiteConfig } from '@/lib/site-config';
import { Header, Footer } from '@/components/Layout';
import { AccountArea } from '@/components/AccountArea';
export function SiteHeader({config,path='/'}:{config:SiteConfig;path?:string}){return <Header brand={<a className="brand" href="/">{config.brandLogo ? <img src={config.brandLogo} width="32" height="32" alt=""/> : null}{config.brandName}</a>} links={config.nav.map(n=><a key={n.href} href={n.href} aria-current={path===n.href?'page':undefined}>{n.label}</a>)} actions={<AccountArea/>}/>}
export function SiteFooter({config}:{config:SiteConfig}){return <Footer smallprint={<><p>{config.footerNote}</p><a href="https://shipsite.ai">Built with ShipSite</a></>}><div className="footer-groups">{config.footerGroups?.map(g=><div key={g.title}><h2>{g.title}</h2>{g.links.map(l=><a key={l.href} href={l.href}>{l.label}</a>)}</div>)}</div></Footer>}
