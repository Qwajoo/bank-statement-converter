'use client';
import type { SiteConfig } from '@/lib/site-config';
import { usePathname } from 'next/navigation';
import { Header, Footer } from '@/components/Layout';
export function SiteHeader({config,currentPath,path}:{config:SiteConfig;currentPath?:string;path?:string}){
 const pathname=usePathname();
 const activePath=pathname||currentPath||path||'/';
 return <Header brand={<a className="brand" href="/">{config.brandLogo ? <img src={config.brandLogo} width="32" height="32" alt=""/> : null}{config.brandName}</a>} links={config.nav.map(n=><a key={n.href} href={n.href} aria-current={activePath===n.href?'page':undefined}>{n.label}</a>)}/>;
}
export function SiteFooter({config}:{config:SiteConfig}){return <Footer smallprint={<><p>{config.footerNote}</p><a href="https://shipsite.ai">Built with ShipSite</a></>}><div className="footer-groups">{config.footerGroups?.map(g=><div key={g.title}><h2>{g.title}</h2>{g.links.map(l=><a key={l.href} href={l.href}>{l.label}</a>)}</div>)}</div></Footer>}
