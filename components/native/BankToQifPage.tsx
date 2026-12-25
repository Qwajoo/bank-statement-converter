import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';

// Tool landing page for "bank statement to qif": it embeds the homepage's
// local in-browser parser (StatementTool) as the hero, so the converter is
// operable in the first screen on desktop and mobile. StatementTool renders
// the "Free: 5 pages/day · Browser-local" plan pill and the quota messaging
// that guides to /pricing/, keeping the free-tier boundary consistent with
// the rest of the site. Article copy and FAQ come from
// content/guides/bank-statement-to-qif.json.
export default function BankToQifPage({content,config}:NativeRouteProps){
  const t=uiStringsFor(config.language);
  return <>
    <a className="skip-link" href="#main">{t.skip}</a>
    <SiteHeader config={config}/>
    <main id="main">
      <HeroTool title={content.h1} text={content.heroText} ctas={content.ctas}>
        <StatementTool s={t}/>
      </HeroTool>
      {content.sections.map(s=>
        <Section key={s.id} id={s.id} title={s.title}>
          <p>{renderCopy(s.body)}</p>
          {s.steps?.map((step,i)=><article key={i}><h3>{step.title}</h3><p>{renderCopy(step.body)}</p></article>)}
          {s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}
          {s.id==='return-to-tool' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}
          {s.id==='return-to-tool' ? <a className="ss-button" href="#tool">{t.convert}</a> : null}
        </Section>
      )}
    </main>
    <SiteFooter config={config}/>
  </>;
}
