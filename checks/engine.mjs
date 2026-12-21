import assert from 'node:assert/strict';import {parseStatement,cents,decimal,safeCell,csvBytes,balanceCheck} from '../lib/statement-engine.ts';
assert.equal(decimal(cents('0.10')+cents('0.20')),'0.30');assert.equal(decimal(cents('999,999,999,999.99')+1n),'1000000000000.00');assert.equal(safeCell('-12.30'),'-12.30');assert.equal(safeCell(' =HYPERLINK("x")'),'\' =HYPERLINK("x")');for(const text of ['=1+1','+CMD','-CMD','@SUM(A1)','\t=1+1'])assert(safeCell(text).startsWith("'"));assert(csvBytes([{date:'2026-01-01',description:'a,"b"\nc',debit:'0.10',credit:'0.00',balance:null,page:1,snippet:'',flags:[]}]).includes('"a,""b""\nc"'));assert.equal(balanceCheck([{text:'Opening Balance 0.10',page:1},{text:'Closing Balance 0.30',page:1}],[{credit:'0.20',debit:'0.00'}]),'Balance check: Matched');console.log('Exact cents, CSV injection/negative numbers/quotes/newlines, reconciliation passed');

assert.deepEqual(parseStatement([{text:'INVOICE',page:1},{text:'2026-01-01 Consultancy 100.00 100.00',page:1}]),[]);
assert.equal(cents('27.45-'),-2745n);
const directionRows=parseStatement([
  {text:'Opening Balance 100.00',page:1},
  {text:'Date Description Debit Credit Balance',page:1},
  {text:'2026-01-01 Grocery (21.45) 78.55',page:1},
  {text:'2026-01-02 Payroll 142.50 CR 221.05',page:1},
  {text:'2026-01-03 Services 27.45- 193.60',page:1},
]);
assert.deepEqual(directionRows.map(({debit,credit,balance})=>({debit,credit,balance})),[
  {debit:'21.45',credit:'0.00',balance:'78.55'},
  {debit:'0.00',credit:'142.50',balance:'221.05'},
  {debit:'27.45',credit:'0.00',balance:'193.60'},
]);
assert.deepEqual(parseStatement([
  {text:'Date Description Debit Credit',page:1},
  {text:'2026-01-01 Purchase 10.00 0.00',page:1},
  {text:'2026-01-02 Deposit 0.00 25.00',page:1},
]).map(({debit,credit})=>({debit,credit})),[
  {debit:'10.00',credit:'0.00'},
  {debit:'0.00',credit:'25.00'},
]);
