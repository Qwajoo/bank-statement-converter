import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';

// Tool variant page for "bank statement to qbo": the homepage's local
// in-browser PDF parser (StatementTool) is the hero and operable in the first
// screen on desktop and mobile, so the CSV download is the first half of the
// workflow and the single link to /csv-to-qbo-converter/ finishes it as a QBO
// file. Answers, the worked example and the FAQ sit below the tool and come
// from content/guides/bank-statement-to-qbo.json. The 1 page/day free CSV/XLSX
// export allowance and the paid-format upgrade flow are carried by StatementTool
// and the pricing page; this page changes neither.

const EXAMPLE_ROWS = [
  {date:"2026-11-03",description:"Client invoice payment",debit:"0.00",credit:"450.00",balance:"1,650.00"},
  {date:"2026-11-06",description:"Office supplies purchase",debit:"86.40",credit:"0.00",balance:"1,563.60"},
  {date:"2026-11-12",description:"Bank service fee",debit:"12.00",credit:"0.00",balance:"1,551.60"},
];

function EditableExample(){
  return (
    <div className="qbo-editable-example" data-clarity-mask="true">
      <h3>Editable worked example</h3>
      <p>
        Illustrative USD checking figures — not output from your file. Edit any cell to try your own
        numbers, then repeat the sum by hand: opening balance plus credits minus debits must equal
        the closing balance.
      </p>
      <label>
        Opening balance{" "}
        <input aria-label="Example opening balance" defaultValue="1,200.00" />
      </label>
      <div className="tx-table-wrap">
        <table className="tx-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Debit</th>
              <th>Credit</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {EXAMPLE_ROWS.map((row,i)=>(
              <tr key={i}>
                <td><input aria-label={`Example date row ${i+1}`} defaultValue={row.date} /></td>
                <td><input aria-label={`Example description row ${i+1}`} defaultValue={row.description} /></td>
                <td><input aria-label={`Example debit row ${i+1}`} defaultValue={row.debit} /></td>
                <td><input aria-label={`Example credit row ${i+1}`} defaultValue={row.credit} /></td>
                <td><input aria-label={`Example balance row ${i+1}`} defaultValue={row.balance} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Check: 1,200.00 + 450.00 − 86.40 − 12.00 = 1,551.60, a difference of 0.00 against the printed
        closing balance.
      </p>
    </div>
  );
}

export default function BankStatementToQboPage({content,config}:NativeRouteProps){
  const t=uiStringsFor(config.language);
  return <>
    <a className="skip-link" href="#main">{t.skip}</a>
    <SiteHeader config={config}/>
    <main id="main">
      <HeroTool title={content.h1}>
        <p className="tool-helper-line">Convert and preview free; download CSV within the 1 page/day free allowance, then finish as QBO with paid options on the next page.</p>
        <StatementTool s={t}/>
      </HeroTool>
      {content.sections.map(s=>
        <Section key={s.id} id={s.id} title={s.title}>
          <p>{renderCopy(s.body)}</p>
          {s.table ? <div className="tx-table-wrap"><table className="tx-table"><thead><tr>{s.table.columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{s.table.rows.map((r,i)=><tr key={i}>{r.cells.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div> : null}
          {s.steps?.map((step,i)=><article key={i}><h3>{step.title}</h3><p>{renderCopy(step.body)}</p></article>)}
          {s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}
          {s.id==='worked-example' ? <EditableExample/> : null}
          {s.id==='handoff' ? <p>Prefer to keep the delimited file itself? You can also download your <a href="/bank-statement-to-csv/">bank statement to csv</a> from the preview and open it in a spreadsheet or another importer. If you would rather go straight to the QuickBooks file, the <a href="/csv-to-qbo-converter">CSV to QBO converter</a> parses the same statement locally and exports it as a Web Connect QBO download.</p> : null}
          {s.id==='handoff' ? <a className="ss-button" href="/csv-to-qbo-converter/">Open the CSV to QBO converter</a> : null}
          {s.id==='related-guides' && content.faq?.length ? <Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/> : null}
          {s.id==='related-guides' ? <a className="ss-button" href="#tool">{t.convert}</a> : null}
        </Section>
      )}
    </main>
    <SiteFooter config={config}/>
  </>;
}
