"use client";

import {useState} from 'react';
import type {NativeRouteProps} from './registry';
import {HeroTool,Section,Faq} from '@/components/Layout';
import {SiteHeader,SiteFooter} from '@/components/site/SiteChrome';
import {StatementTool} from './StatementTool';
import {uiStringsFor} from '@/lib/ui-strings';
import {renderCopy} from '@/components/site/Copy';

type SampleRow={date:string;description:string;debit:string;credit:string};

const INITIAL_SAMPLE_ROWS:SampleRow[]=[
  {date:'2026-11-03',description:'Office supplies',debit:'120.50',credit:''},
  {date:'2026-11-08',description:'Client payment',debit:'',credit:'650.00'},
  {date:'2026-11-14',description:'Monthly bank fee',debit:'15.00',credit:''},
];

function amount(value:string){
  const parsed=Number(value);
  return Number.isFinite(parsed)?parsed:0;
}

function WorkedExample(){
  const [opening,setOpening]=useState('1000.00');
  const [sampleRows,setSampleRows]=useState<SampleRow[]>(INITIAL_SAMPLE_ROWS);
  let running=amount(opening);
  const calculated=sampleRows.map(row=>{
    running=running-amount(row.debit)+amount(row.credit);
    return {...row,balance:running.toFixed(2)};
  });
  const update=(index:number,key:keyof SampleRow,value:string)=>{
    setSampleRows(rows=>rows.map((row,i)=>i===index?{...row,[key]:value}:row));
  };

  return <div aria-label="Editable sample data worked example">
    <p><strong>Sample data — editable worked example, not a real bank statement.</strong></p>
    <label>Opening balance <input aria-label="Sample opening balance" inputMode="decimal" value={opening} onChange={e=>setOpening(e.target.value)} style={{maxWidth:'9rem',marginLeft:'0.5rem'}}/></label>
    <div style={{overflowX:'auto'}}>
      <table>
        <thead><tr><th>Date</th><th>Description</th><th>Debit</th><th>Credit</th><th>Computed balance</th></tr></thead>
        <tbody>{calculated.map((row,i)=><tr key={i}>
          <td><input aria-label={`Sample date row ${i+1}`} value={row.date} onChange={e=>update(i,'date',e.target.value)} style={{minWidth:'7.5rem'}}/></td>
          <td><input aria-label={`Sample description row ${i+1}`} value={row.description} onChange={e=>update(i,'description',e.target.value)} style={{minWidth:'10rem'}}/></td>
          <td><input aria-label={`Sample debit row ${i+1}`} inputMode="decimal" value={row.debit} onChange={e=>update(i,'debit',e.target.value)} style={{maxWidth:'7rem'}}/></td>
          <td><input aria-label={`Sample credit row ${i+1}`} inputMode="decimal" value={row.credit} onChange={e=>update(i,'credit',e.target.value)} style={{maxWidth:'7rem'}}/></td>
          <td>{row.balance}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>Recomputed closing balance: <strong>{running.toFixed(2)}</strong> (opening balance + credits − debits). Edit any debit, credit or opening balance to recalculate every following balance.</p>
  </div>;
}

// The CSV-to-QBO tool page keeps the interactive local parser first and puts
// the conversion guidance below it. The worked example above is separate from
// StatementTool's own editable transaction rows and export flow.
export default function CsvToQboPage({content,config}:NativeRouteProps){
  return <>
    <a className="skip-link" href="#main">{uiStringsFor(config.language).skip}</a>
    <SiteHeader config={config}/>
    <main id="main">
      <HeroTool title={content.h1}>
        <p style={{margin:'0 0 0.75rem'}}>{content.heroText}</p>
        <StatementTool s={uiStringsFor(config.language)}/>
      </HeroTool>
      {content.sections.map(s=><Section key={s.id} id={s.id} title={s.title}>
        <p>{renderCopy(s.body)}</p>
        {s.id==='worked-example'?<WorkedExample/>:null}
        {s.steps?.map((step,i)=><article key={i}><h3>{step.title}</h3><p>{renderCopy(step.body)}</p></article>)}
        {s.items?.map((item,i)=><article key={i}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}
        {s.id==='related-guides' && content.faq?.length?<Faq items={content.faq.map(item=>({question:item.question,answer:renderCopy(item.answer)}))}/>:null}
        {s.id==='related-guides'?<a className="ss-button" href="#tool">Convert to QBO now</a>:null}
      </Section>)}
    </main>
    <SiteFooter config={config}/>
  </>;
}
