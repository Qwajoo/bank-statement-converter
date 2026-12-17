import assert from 'node:assert/strict';
import {freeAllowance,planLabel} from '../lib/account-flow.mjs';
assert.equal(freeAllowance({day:'2026-12-18',pages:2},5,'2026-12-18'),3);
assert.equal(freeAllowance({day:'2026-12-17',pages:5},5,'2026-12-18'),5);
assert.equal(freeAllowance({day:'2026-12-18',pages:6},5,'2026-12-18'),0);
assert.equal(planLabel({plan:'plus',remaining:42},3),'Plus · 42 pages remaining');
assert.equal(planLabel({plan:'plus',remaining:null},3),'Plus · Remaining pages unavailable');
assert.equal(planLabel({plan:'free'},3),'Free · 3 pages remaining today');
console.log('Account free daily balance and truthful paid remaining regression passed');
