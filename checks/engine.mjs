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

// Balance lines must not become transactions: integer amounts without
// decimals and b/f / c/d abbreviations used to fall through to 'Amount
// columns unresolved' rows, turning 3 real transactions into 5.
const balanceSampleRows=parseStatement([
  {text:'Account Statement January 2026',page:1},
  {text:'Date Description Debit Credit Balance',page:1},
  {text:'2026-01-01 Opening Balance 1,000',page:1},
  {text:'2026-01-02 Grocery 10.00 990.00',page:1},
  {text:'b/f 1,000',page:1},
  {text:'2026-01-03 Salary CR 500.00 1,490.00',page:1},
  {text:'2026-01-04 Rent 600.00 890.00',page:1},
  {text:'2026-01-31 Balance b/f 1,000',page:1},
  {text:'2026-01-31 Balance c/d 890',page:1},
]);
assert.equal(balanceSampleRows.length,3);
assert.equal(balanceSampleRows.map((r)=>r.description).join('|'),'Grocery|Salary|Rent');
for(const row of balanceSampleRows){
  assert(!/(opening balance|b\/f|c\/d)/i.test(row.description));
  assert(!/(opening balance|b\/f|c\/d)/i.test(row.snippet));
}
// Standard two-decimal balance lines stay skipped (no regression).
const decimalBalanceRows=parseStatement([
  {text:'Date Description Debit Credit Balance',page:1},
  {text:'2026-01-01 Opening Balance 1,000.00',page:1},
  {text:'2026-01-02 Grocery 10.00 990.00',page:1},
  {text:'2026-01-31 Closing Balance 990.00',page:1},
]);
assert.equal(decimalBalanceRows.length,1);
assert.equal(decimalBalanceRows[0].description,'Grocery');
assert.equal(decimalBalanceRows[0].debit,'10.00');
assert.equal(decimalBalanceRows[0].balance,'990.00');
// Existing balanceCheck scenario stays unchanged and matched.
assert.equal(balanceCheck([{text:'Opening Balance 0.10',page:1},{text:'Closing Balance 0.30',page:1}],[{credit:'0.20',debit:'0.00'}]),'Balance check: Matched');

// Credit card single-amount rows without a Balance column: payments, refunds and
// credit adjustments (minus, parentheses or CR) go to Credit; purchases go to Debit.
const cardRows=parseStatement([
  {text:'Credit Card Statement',page:1},
  {text:'Date Description Amount',page:1},
  {text:'2026-02-01 Coffee Shop Purchase 12.50',page:1},
  {text:'2026-02-02 Payment Thank You -100.00',page:1},
  {text:'2026-02-03 Merchant Refund (25.00)',page:1},
  {text:'2026-02-04 Billing Credit Adjustment 15.00 CR',page:1},
  {text:'2026-02-05 Online Purchase 40.00',page:1},
]);
assert.deepEqual(cardRows.map(({description,debit,credit,balance})=>({description,debit,credit,balance})),[
  {description:'Coffee Shop Purchase',debit:'12.50',credit:'0.00',balance:null},
  {description:'Payment Thank You',debit:'0.00',credit:'100.00',balance:null},
  {description:'Merchant Refund',debit:'0.00',credit:'25.00',balance:null},
  {description:'Billing Credit Adjustment',debit:'0.00',credit:'15.00',balance:null},
  {description:'Online Purchase',debit:'40.00',credit:'0.00',balance:null},
]);
// Single-amount Checking semantics (negative = debit, positive/CR = credit) stay unchanged.
assert.deepEqual(parseStatement([
  {text:'Checking Account Statement',page:1},
  {text:'Date Description Amount',page:1},
  {text:'2026-02-01 Deposit +50.00',page:1},
  {text:'2026-02-02 Card Purchase -20.00',page:1},
  {text:'2026-02-03 Grocery (10.00)',page:1},
  {text:'2026-02-04 Refund 7.50 CR',page:1},
]).map(({debit,credit})=>({debit,credit})),[
  {debit:'0.00',credit:'50.00'},
  {debit:'20.00',credit:'0.00'},
  {debit:'10.00',credit:'0.00'},
  {debit:'0.00',credit:'7.50'},
]);

// Cross-page headers (bank name, account info, page number, repeated table header)
// must not be appended to the previous page's last description, while same-page
// two-line continuations still join.
const crossPageRows=parseStatement([
  {text:'Chase Bank',page:1},
  {text:'Account 1234 Credit Card Statement',page:1},
  {text:'Date Description Amount',page:1},
  {text:'2026-03-01 Very Long Merchant Name',page:1},
  {text:'Continued Purchase Details',page:1},
  {text:'Chase Bank',page:2},
  {text:'Account 1234',page:2},
  {text:'Page 2 of 3',page:2},
  {text:'Date Description Amount',page:2},
  {text:'2 of 3',page:2},
  {text:'2026-03-02 Second Purchase 10.00',page:2},
  {text:'Wrapped Line Two',page:2},
]);
assert.equal(crossPageRows.length,2);
assert.equal(crossPageRows[0].description,'Very Long Merchant Name Continued Purchase Details');
assert(!/Chase|Account|Page|1234|Date Description/i.test(crossPageRows[0].description));
assert.equal(crossPageRows[1].description,'Second Purchase Wrapped Line Two');

// Transaction Date + Post Date rows use Transaction Date and drop Post Date.
const dualDateRows=parseStatement([
  {text:'Transaction Date Post Date Description Amount',page:1},
  {text:'01/15/2026 01/16/2026 Coffee Shop 5.25',page:1},
  {text:'2026-01-17 2026-01-18 Online Store 20.00',page:1},
]);
assert.equal(dualDateRows[0].date,'2026-01-15');
assert.equal(dualDateRows[0].description,'Coffee Shop');
assert(!dualDateRows[0].description.includes('01/16'));
assert.equal(dualDateRows[1].date,'2026-01-17');
assert.equal(dualDateRows[1].description,'Online Store');

// Beginning, Opening and Previous Balance are all recognized by balanceCheck,
// and balanced checking or credit-card liability statements reconcile cleanly.
for(const label of ['Beginning Balance','Opening Balance','Previous Balance']){
  const lines=[
    {text:label+' 100.00',page:1},
    {text:'Date Description Debit Credit Balance',page:1},
    {text:'2026-01-02 Grocery 10.00 90.00',page:1},
    {text:'2026-01-03 Deposit 0.00 25.00 115.00',page:1},
    {text:'Closing Balance 115.00',page:1},
  ];
  const parsed=parseStatement(lines);
  assert.equal(parsed.length,2);
  assert.equal(balanceCheck(lines,parsed),'Balance check: Matched');
}
const liabilityLines=[
  {text:'Credit Card Statement Previous Balance 1,000.00',page:1},
  {text:'Date Description Amount',page:1},
  {text:'2026-01-05 Payment Received -200.00',page:1},
  {text:'2026-01-06 Store Purchase 50.00',page:1},
  {text:'New Balance 850.00',page:1},
];
assert.equal(balanceCheck(liabilityLines,parseStatement(liabilityLines)),'Balance check: Matched');
