"use client";
import { useRef, useState } from 'react';
import type { UiStrings } from '@/lib/ui-strings';
import { readStatement, csvBytes, type Transaction } from '@/lib/statement-engine';
import { xlsxBytes } from '@/lib/statement-xlsx';

export function StatementTool({s}:{s:UiStrings}) {
 const [file,setFile]=useState<File|null>(null),[rows,setRows]=useState<Transaction[]>([]),[state,setState]=useState('empty'),[error,setError]=useState(''),[progress,setProgress]=useState(0),[source,setSource]=useState<number|null>(null),[drag,setDrag]=useState(false);
 const input=useRef<HTMLInputElement>(null),cancel=useRef(false);
 function choose(f?:File){if(!f)return; cancel.current=true;setRows([]);setSource(null);setError(''); if(!f.name.toLowerCase().endsWith('.pdf')){setError(s.wrongType);setFile(null);setState('error');return;}setFile(f);setState('ready');}
 async function run(){if(!file){input.current?.focus();setState('error');setError(s.missing);return;}cancel.current=false;setState('working');setError('');setProgress(0);try{const result=await readStatement(file,(p,t)=>setProgress(Math.round(p/t*100)),()=>cancel.current);if(cancel.current)return;if(!result.rows.length){setState('error');setError(s.noRows);return;}setRows(result.rows);setState('success');}catch{if(!cancel.current){setState('error');setError(s.failed);}}}
 async function download(kind:'csv'|'xlsx'){const bytes=kind==='csv'?csvBytes(rows):await xlsxBytes(rows);const blob=new Blob([bytes as BlobPart],{type:kind==='csv'?'text/csv;charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`statement.${kind}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <div id="statement-convert" className="statement-tool" data-capability="statement-convert" data-operation="convert" data-state={state} data-error={error?'invalid_pdf':undefined}>
 <div className={`ss-drop statement-upload ${drag?'is-dragging':''}`} data-over={drag?'':undefined} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);choose(e.dataTransfer.files[0]);}}>
 <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M11 5h13l6 6v24H11zM23 5v8h7M16 21h9M16 26h9" stroke="currentColor" strokeWidth="2"/></svg>
 <label className="file-button ss-file ss-secondary">{s.choose}<input ref={input} data-primary-upload data-tool-input="source" data-input="source" type="file" accept="application/pdf,.pdf" onChange={e=>choose(e.target.files?.[0])}/></label>
 {file&&<p className="file-name">{file.name}</p>}<p>{s.hint}</p></div>
 {error&&<p role="alert" className="tool-error">{error}</p>}
 <button className="primary" data-tool-primary data-jtbd-action="convert" data-action="convert" disabled={state==='working'} aria-disabled={state==='working'} aria-busy={state==='working'} onClick={()=>{if(state!=='working')void run();}}>{state==='working'?`${s.reading} ${progress}%`:file?s.convert:s.missing}</button>
 {state==='working'&&<div className="working"><progress max="100" value={progress}/><button onClick={()=>{cancel.current=true;setState('ready');}}>{s.cancel}</button></div>}
 {rows.length>0&&<div className="statement-result" data-tool-output="statement-convert"><div className="result-head"><h2>{s.review}</h2><span>{rows.length} {s.rows}</span></div><div className="ss-scroll"><table><thead><tr>{[s.date,s.description,s.debit,s.credit,s.balance,s.source].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.date}</td><td>{r.description}</td><td>{r.debit.toFixed(2)}</td><td>{r.credit.toFixed(2)}</td><td>{r.balance?.toFixed(2)??'—'}</td><td><button onClick={()=>setSource(source===i?null:i)}>{s.page} {r.page}</button></td></tr>)}</tbody></table></div>{source!==null&&<blockquote><strong>{s.source} — {s.page} {rows[source].page}</strong><p>{rows[source].snippet}</p></blockquote>}<div className="result-actions"><button data-shipsite-export="csv" onClick={()=>void download('csv')}>{s.csv}</button><button data-shipsite-export="xlsx" onClick={()=>void download('xlsx')}>{s.xlsx}</button><button onClick={()=>{cancel.current=true;setFile(null);setRows([]);setState('empty');setSource(null);if(input.current)input.current.value='';}}>{s.reset}</button></div></div>}
 </div>;
}
