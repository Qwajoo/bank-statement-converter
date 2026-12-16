export type Transaction = { date: string; description: string; debit: number; credit: number; balance: number | null; page: number; snippet: string };
export type SourceLine = { text: string; page: number };
const money = (s: string) => Number(s.replace(/[$£€,()]/g, '')) * (s.includes('(') ? -1 : 1);
export function parseStatement(lines: SourceLine[]): Transaction[] {
 const text = lines.map(l => l.text).join('\n');
 if (!/\b(statement|account activity|transaction history)\b/i.test(text) || /\binvoice\b/i.test(text.slice(0,300))) return [];
 const rows: Transaction[] = [];
 for (const line of lines) for (const raw of line.text.split(/\r?\n/)) {
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?|\d{1,2}\s+[A-Za-z]{3}(?:\s+\d{4})?)\s+(.+)$/); if (!match) continue;
  const rest = match[2]; const nums = [...rest.matchAll(/(?:^|\s)([-+]?[$£€]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{2})?|\([\d,.]+\))(?=\s|$)/g)];
  if (!nums.length) continue;
  const columns = nums.length >= 3 ? nums.slice(-3) : nums;
  const description = rest.slice(0,columns[0].index).trim();
  if (!description || /opening|closing|brought forward|carried forward/i.test(description)) continue;
  const values = columns.map(n=>money(n[1])); let debit = 0, credit = 0, balance: number|null = null;
  if (values.length >= 3) [debit,credit,balance] = values.slice(-3);
  else { const amount = values[0]; balance = values.length > 1 ? values[1] : null; if (/salary|deposit|credit|interest|refund/i.test(description) || amount>0 && /\+/.test(nums[0][1])) credit=Math.abs(amount); else debit=Math.abs(amount); }
  let date=match[1];
  if (!/^\d{4}-/.test(date)) { const year=text.match(/\b20\d{2}\b/)?.[0] || String(new Date().getFullYear()); const d=new Date(`${date}${/\d{4}/.test(date)?'':'/'+year}`); if (!Number.isNaN(d.valueOf())) date=d.toISOString().slice(0,10); }
  rows.push({date,description,debit,credit,balance,page:line.page,snippet:raw.trim()});
 }
 return rows;
}
export async function readStatement(file: File, progress:(page:number,total:number)=>void, cancelled:()=>boolean) {
 const pdfjs=await import('pdfjs-dist'); pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
 const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise; const lines:SourceLine[]=[];
 try { for(let page=1;page<=pdf.numPages;page++) {
  if(cancelled()) throw new Error('cancelled');
  const content=await(await pdf.getPage(page)).getTextContent(); const groups=new Map<number,{x:number;text:string}[]>();
  for(const item of content.items) if('str' in item) {const y=Math.round(item.transform[5]/3)*3;const list=groups.get(y)||[]; list.push({x:item.transform[4],text:item.str});groups.set(y,list);}
  for(const [,words] of [...groups].sort((a,b)=>b[0]-a[0])) lines.push({page,text:words.sort((a,b)=>a.x-b.x).map(w=>w.text).join(' ')});
  progress(page,pdf.numPages);
 } return {rows:parseStatement(lines),lines,pages:pdf.numPages}; } finally {await pdf.cleanup();}
}
export function csvBytes(rows:Transaction[]) {return '\ufeff'+[['Date','Description','Debit','Credit','Balance','Source page','Original text'],...rows.map(r=>[r.date,r.description,r.debit,r.credit,r.balance??'',r.page,r.snippet])].map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
