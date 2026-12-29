import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { eventAliases, installShipsiteFunnel } from '../lib/shipsite-funnel.js';
import { cleanEvent } from '../lib/event-contract.mjs';

const source = fs.readFileSync('components/native/StatementTool.tsx', 'utf8');
const compile = (text, jsx = ts.JsxEmit.ReactJSX) => ts.transpileModule(text, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx, esModuleInterop: true },
}).outputText;
function tool() {
  const hooks = [], events = [], storage = new Map(), effects = [];
  let cursor = 0, failExport = false, readMode = 'rows', pages = 1, downloads = 0, session = null, serviceError = '';
  const row = { date: '2026-12-01', snippet: '12/01/2026 fixture', description: 'fixture', debit: '1.00', credit: '0', balance: null, flags: [], page: 1 };
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = initial;
      return [hooks[i], value => { hooks[i] = typeof value === 'function' ? value(hooks[i]) : value; }];
    },
    useRef(initial) { const i = cursor++; return hooks[i] ||= { current: initial }; },
    useEffect(effect) { if (!effects.length) effects.push(effect); },
  };
  const jsx = (type, props) => ({ type, props: props || {} });
  const module = { exports: {} };
  const window = { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
  const context = {
    exports: module.exports, module, crypto, Blob, Event, TextEncoder, TextDecoder,
    window, innerWidth: 1000, performance, setTimeout() {},
    URL: { createObjectURL: () => 'blob:fixture', revokeObjectURL() {} },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    document: { createElement: () => ({ click() { downloads++; } }) },
    fetch: async url => ({ ok: !serviceError, json: async () => url === '/api/auth/session' ? { user: session } : { error: serviceError, data: { plan: 'plus', configured: true, remaining: 500 } } }),
    require(name) {
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name.endsWith('approved.json')) return { tiers: [{ entitlements: { daily_page_quota: 5 } }] };
      if (name.endsWith('/aggregate')) return { event: (name, props) => events.push({ name, props }) };
      if (name.endsWith('statement-xlsx')) return { xlsxBytes: async () => { if (failExport) throw Error('fixture'); return new Uint8Array([1]); } };
      if (name.endsWith('statement-accounting')) return { accountingBytes: () => new Uint8Array([1]) };
      if (name.endsWith('statement-engine')) return {
        statementPages: async () => pages,
        readStatement: async (file, progress) => {
          if (readMode === 'error') throw Error('unreadable');
          const rows = readMode === 'rows' ? [row] : [];
          progress(1, pages, rows);
          return { rows, lines: [], pages };
        },
        cents: () => 100, csvBytes: () => new Uint8Array([1]), balanceCheck: () => 'Balance check unavailable',
      };
      return { default() {} };
    },
  };
  vm.runInNewContext(compile(source), context);
  const render = () => { cursor = 0; return module.exports.StatementTool({}); };
  const nodes = () => {
    const out = [];
    function walk(node) {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node?.props) return;
      out.push(node); walk(node.props?.children);
    }
    walk(render()); return out;
  };
  const text = node => Array.isArray(node) ? node.map(text).join('') : typeof node === 'object' && node ? text(node.props?.children) : String(node ?? '');
  const click = async label => {
    const button = nodes().find(node => node.type === 'button' && text(node) === label);
    assert.ok(button, `Missing button ${label}`);
    button.props.onClick();
    // React click handlers intentionally discard their async return value.
    for (let i = 0; i < 30; i++) await Promise.resolve();
  };
  const choose = count => nodes().find(node => node.type === 'input' && node.props.type === 'file').props.onChange({ target: { files: Array.from({ length: count }, () => ({ name: 'fixture.pdf' })) } });
  render();
  return {
    events, storage, click, choose,
    count: name => events.filter(event => event.name === name).length,
    walls: () => nodes().filter(node => node.props['data-shipsite-paywall'] !== undefined),
    start: async () => { choose(1); await click('Convert statement'); },
    set failExport(value) { failExport = value; },
    set readMode(value) { readMode = value; },
    set pages(value) { pages = value; },
    get downloads() { return downloads; },
    async signIn(error = '') { session = { id: 'fixture-user' }; await effects[0](); for (let i = 0; i < 10; i++) await Promise.resolve(); serviceError = error; },
  };
}

for (const first of ['Download CSV', 'Download XLSX', 'Confirm rows and direction']) {
  const t = tool();
  await t.start();
  assert.equal(t.count('task_start'), 1);
  assert.equal(t.count('task_complete'), 0);
  await t.click(first);
  assert.equal(t.count('task_complete'), 1, first);
  assert.equal(t.events.find(e => e.name === 'task_complete').props.input_source, 'own_file');
  assert.equal(t.events.find(e => e.name === 'task_complete').props.output_available, true);
  await t.click('Download CSV');
  await t.click('Download CSV');
  await t.click('Download XLSX');
  await t.click(first === 'Confirm rows and direction' ? 'Rows and direction confirmed' : 'Confirm rows and direction');
  assert.equal(t.count('task_complete'), 1);
  assert.equal(t.count('review_complete'), 1);
  assert.deepEqual(t.events.filter(e => e.name === 'export').map(e => e.props.export_kind), ['first', 'additional', 'additional', 'additional']);
  assert.equal(t.count('task_failed') + t.count('task_failure'), 0);
  assert.ok(!JSON.stringify(t.events).includes('filename'));
  assert.equal(t.walls().length, 0);
  await t.start();
  await t.click('Download CSV');
  assert.equal(t.count('task_start'), 2);
  assert.equal(t.count('task_complete'), 2);
}
const retry = tool();
await retry.start(); retry.failExport = true;
await retry.click('Download XLSX');
assert.equal(retry.count('task_start'), 1);
assert.equal(retry.count('task_complete'), 0);
assert.equal(retry.count('task_error'), 1);
assert.equal(retry.events.find(e => e.name === 'task_error').props.reason, 'export_failed');
assert.equal(retry.count('task_failed') + retry.count('task_failure'), 0);
assert.equal(retry.downloads, 0);
retry.failExport = false;
await retry.click('Download CSV');
assert.equal(retry.count('task_complete'), 1);
const confirmRetry = tool();
await confirmRetry.start(); confirmRetry.failExport = true;
await confirmRetry.click('Confirm rows and direction');
assert.equal(confirmRetry.count('task_complete'), 0);
assert.equal(confirmRetry.count('task_error'), 1);
confirmRetry.failExport = false;
await confirmRetry.click('Confirm rows and direction');
assert.equal(confirmRetry.count('task_complete'), 1);
for (const mode of ['empty', 'error']) {
  const t = tool(); t.readMode = mode; await t.start();
  assert.equal(t.count('task_start'), 1);
  assert.equal(t.count('task_complete'), 0);
  assert.equal(t.count('task_error'), 1);
  assert.equal(t.count('task_failed') + t.count('task_failure'), 0);
  assert.ok(!JSON.stringify(t.events).includes('fixture.pdf'));
  assert.equal(t.walls().length, 0);
}
const quota = tool(); quota.pages = 6; await quota.start();
assert.equal(quota.count('task_complete'), 0);
assert.equal(quota.walls().length, 1);
const batch = tool(); batch.choose(2); assert.equal(batch.walls().length, 1);
const unavailable = tool(); await unavailable.signIn('configuration_unavailable'); unavailable.pages = 6;
await unavailable.start(); assert.equal(unavailable.walls().length, 0);

// Real helper: both failure spellings suppress the kit's fallback on the same route.
for (const name of ['task_failed', 'task_failure']) {
  assert.equal(eventAliases[name], 'task_error');
  assert.equal(cleanEvent(name, { stage: 'read', reason_code: 'unreadable', filename: 'private.pdf' }).reason_code, 'unreadable');
  const timers = [], sent = [], module = { exports: {} };
  const window = { location: { href: 'http://localhost/', pathname: '/' }, navigator: {}, setTimeout: callback => timers.push(callback), addEventListener() {}, fetch: async (...args) => { sent.push(args); return { body: { cancel() {} } }; } };
  vm.runInNewContext(compile(fs.readFileSync('lib/shipsite-events.ts', 'utf8')), {
    exports: module.exports, module, window, URL, Blob, crypto, process: { env: {} },
    require: name => name.endsWith('shipsite-funnel') ? { eventAliases } : { default: 'aggregate', __esModule: true },
  });
  module.exports.trackSeen('task_error');
  module.exports.noteOwnReport('/api/_site/events', JSON.stringify({ name, path: '/' }));
  timers.forEach(callback => callback());
  assert.equal(sent.length, 0);
}
assert.equal(eventAliases.task_failed, 'task_error');
assert.equal(eventAliases.view_paywall, 'paywall_shown');
assert.equal(eventAliases.begin_checkout, 'checkout_started');
assert.equal(eventAliases.entitled, undefined);
assert.equal(cleanEvent('task_error', { reason: 'unreadable', filename: 'private.pdf' }).filename, undefined);
assert.deepEqual(cleanEvent('paywall_shown', { moment: 'limit', offer_id: 'pack_200_once_v2', plan_id: 'pack_200' }), { moment: 'limit', offer_id: 'pack_200_once_v2', plan_id: 'pack_200' });

// Actual funnel delegate: hidden and offscreen walls do not count; revisiting one wall does not count twice.
let visible = false;
const reported = [], wall = {
  closest: () => null, getAttribute: key => ({ 'data-shipsite-moment': 'limit', 'data-shipsite-offer': 'pack_200_once_v2', 'data-product': 'pack_200' })[key],
  getClientRects: () => [{}],
  getBoundingClientRect: () => ({ width: 200, height: 100, top: visible ? 0 : 1000, bottom: visible ? 100 : 1100, left: 0, right: 200 }),
};
const delegate = installShipsiteFunnel.toString();
const funnelContext = {
  window: { __shipsiteMeasurementAllowed: () => true, innerWidth: 1000, innerHeight: 700, addEventListener() {} },
  document: { querySelectorAll: selector => selector === '[data-shipsite-paywall]' ? [wall] : [], addEventListener() {}, documentElement: {} },
  location: { pathname: '/' }, getComputedStyle: () => ({ opacity: 1 }), MutationObserver: class { observe() {} },
  track: (name, props) => reported.push({ name, props }),
};
const funnel = vm.runInNewContext(`(${delegate})(track, () => true)`, funnelContext);
assert.equal(reported.length, 0);
visible = true; funnel.refresh(); funnel.refresh(); visible = false; funnel.refresh(); visible = true; funnel.refresh();
assert.equal(reported.length, 1);
assert.equal(reported[0].name, 'paywall_shown');
assert.equal(reported[0].props.offer_id, 'pack_200_once_v2');
assert.equal(reported[0].props.plan_id, 'pack_200');
console.log('Native completion/export/retry, empty/error isolation, real paywalls, alias dedupe and visibility passed');
