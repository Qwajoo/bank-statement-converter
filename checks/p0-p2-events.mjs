import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync } from "node:crypto";
import { cleanEvent, cleanEventPath } from "../lib/event-contract.mjs";
import { pancake } from "../backend/pancake.mjs";
import { handleApi } from "../backend/api.mjs";

// Contract: P0/P2 events and fields must pass cleanEvent.
assert.deepEqual(
  cleanEvent("export", {
    lane: "free",
    format: "csv",
    artifact_type: "transactions",
    input_source: "own_file",
    export_kind: "first",
  }),
  {
    lane: "free",
    format: "csv",
    artifact_type: "transactions",
    input_source: "own_file",
    export_kind: "first",
  },
);
assert.equal(
  cleanEvent("export", {
    format: "xlsx",
    artifact_type: "transactions",
    export_kind: "additional",
  }).export_kind,
  "additional",
);
assert.deepEqual(
  cleanEvent("offer_modal_open", {
    moment: "pricing",
    offer_id: "plus_monthly_v3",
    source: "pricing",
    extra: "drop-me",
  }),
  { moment: "pricing", offer_id: "plus_monthly_v3", source: "pricing" },
);
for (const source of ["home", "pricing", "quota", "batch", "reuse"]) {
  assert.deepEqual(
    cleanEvent("pricing_navigate", { source, destination: "/pricing/" }),
    { source, destination: "/pricing/" },
  );
}
assert.deepEqual(
  cleanEvent("checkout_started", {
    offer_id: "plus_monthly_v3",
    moment: "pricing",
    currency: "USD",
    source: "pricing",
  }),
  {
    offer_id: "plus_monthly_v3",
    moment: "pricing",
    currency: "USD",
    source: "pricing",
  },
);
assert.deepEqual(
  cleanEvent("page_view", {
    entrance: true,
    referrer: "www.bing.com",
    utm_source: "bing",
    probe: 1,
  }),
  { entrance: true, referrer: "www.bing.com", utm_source: "bing", probe: 1 },
);
assert.equal(cleanEvent("page_view", {}).probe, undefined);
assert.equal(cleanEvent("pricing_navigate", { source: "quota", destination: "/pricing/" }).source, "quota");
assert.equal(cleanEvent("pricing_navigate", { source: "evil", destination: "/pricing/" }).source, undefined);
assert.equal(cleanEvent("offer_modal_open", { moment: "pricing", offer_id: "plus_monthly_v3", source: "evil" }).source, undefined);
assert.equal(cleanEvent("usability_confirmed", { usable: false, format: "xlsx", input_source: "own_file", reason: "wrong_signs_or_dates" }).reason, "wrong_signs_or_dates");

// Paths: only contract routes are persisted; invalid or missing values fall back to "/".
assert.equal(cleanEventPath("/"), "/");
assert.equal(cleanEventPath("/pricing/"), "/pricing/");
assert.equal(cleanEventPath("/pricing"), "/pricing/");
assert.equal(cleanEventPath("/pricing/?utm_source=bing"), "/pricing/");
assert.equal(cleanEventPath("/bank-statement-to-excel/"), "/bank-statement-to-excel/");
assert.equal(cleanEventPath("https://evil.example/pricing/"), "/");
assert.equal(cleanEventPath("//evil.example/pricing/"), "/");
assert.equal(cleanEventPath("/not-a-route/"), "/");
assert.equal(cleanEventPath(undefined), "/");

// Frontend event() must post the real path.
const originalWindow = globalThis.window;
const originalFetch = globalThis.fetch;
try {
  const dispatched = [];
  const sent = [];
  globalThis.window = {
    location: { pathname: "/pricing/" },
    dispatchEvent(event) { dispatched.push(event.detail); },
  };
  globalThis.fetch = async (url, options) => {
    sent.push({ url, body: JSON.parse(options.body) });
    return { ok: true };
  };
  const { event } = await import("../lib/aggregate.ts");
  event("offer_modal_open", { moment: "pricing", offer_id: "plus_monthly_v3", source: "pricing" });
  event("usability_confirmed", { usable: true, format: "csv", input_source: "own_file" });
  assert.equal(sent.length, 2);
  assert.equal(sent[0].url, "/api/_site/events");
  assert.equal(sent[0].body.path, "/pricing/");
  assert.equal(dispatched[0].path, "/pricing/");
  assert.equal(sent[1].body.path, "/pricing/");
  globalThis.window.location.pathname = "/";
  event("export", { lane: "free", format: "csv", artifact_type: "transactions", input_source: "own_file", export_kind: "first" });
  assert.equal(sent[2].body.path, "/");
} finally {
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  globalThis.fetch = originalFetch;
}

// Backend persistence: real path, whitelist fallback, server-only events.
const db = new DatabaseSync(":memory:");
for (const name of fs.readdirSync("migrations").filter((n) => n.endsWith(".sql")).sort()) {
  db.exec(fs.readFileSync("migrations/" + name, "utf8"));
}
const DB = {
  prepare(sql) {
    let args = [];
    return {
      bind(...next) { args = next; return this; },
      async all() { return { results: db.prepare(sql).all(...args) }; },
      async first() { return db.prepare(sql).get(...args) || null; },
      async run() { return { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }; },
    };
  },
  async batch(statements) {
    db.exec("BEGIN");
    try {
      const out = [];
      for (const statement of statements) out.push(await statement.run());
      db.exec("COMMIT");
      return out;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  },
};
const env = { DB };
const postEvent = (body, origin = "http://localhost") =>
  handleApi(
    new Request("http://localhost/api/_site/events", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    env,
  );
assert.equal((await postEvent({ name: "page_view", props: { entrance: true, referrer: "www.bing.com", utm_source: "bing", probe: 1 }, path: "/" })).status, 200);
assert.equal((await postEvent({ name: "page_view", props: {}, path: "/pricing/" })).status, 200);
assert.equal((await postEvent({ name: "page_view", props: {}, path: "/pricing?utm_source=x" })).status, 200);
assert.equal((await postEvent({ name: "offer_modal_open", props: { moment: "pricing", offer_id: "plus_monthly_v3", source: "pricing" }, path: "/pricing/" })).status, 200);
assert.equal((await postEvent({ name: "pricing_navigate", props: { source: "quota", destination: "/pricing/" }, path: "/" })).status, 200);
assert.equal((await postEvent({ name: "page_view", props: {}, path: "/bank-statement-to-excel/" })).status, 200);
assert.equal((await postEvent({ name: "page_view", props: {}, path: "/not-allowed/" })).status, 200);
assert.equal((await postEvent({ name: "page_view", props: {} })).status, 200);
assert.equal((await postEvent({ name: "checkout_started", props: { offer_id: "plus_monthly_v3", moment: "pricing", currency: "USD", source: "pricing" }, path: "/pricing/" })).status, 403);
assert.equal((await postEvent({ name: "purchase", props: { offer_id: "pack_200_once_v2", currency: "USD", amount: 10 }, path: "/" })).status, 403);
assert.equal((await postEvent({ name: "page_view", props: {}, path: "/" }, "https://evil.example")).status, 403);
const eventRows = db.prepare("SELECT name, path, props FROM shipsite_events ORDER BY rowid").all();
assert.deepEqual(
  eventRows.filter((row) => row.name === "page_view").map((row) => row.path),
  ["/", "/pricing/", "/pricing/", "/bank-statement-to-excel/", "/", "/"],
);
assert.deepEqual(JSON.parse(eventRows.find((row) => row.name === "page_view").props), { entrance: true, referrer: "www.bing.com", utm_source: "bing", probe: 1 });
const modalRow = eventRows.find((row) => row.name === "offer_modal_open");
assert.equal(modalRow.path, "/pricing/");
assert.deepEqual(JSON.parse(modalRow.props), { moment: "pricing", offer_id: "plus_monthly_v3", source: "pricing" });
const navRow = eventRows.find((row) => row.name === "pricing_navigate");
assert.equal(navRow.path, "/");
assert.deepEqual(JSON.parse(navRow.props), { source: "quota", destination: "/pricing/" });
assert.equal(db.prepare("SELECT count(*) n FROM shipsite_events WHERE name IN ('checkout_started','purchase')").get().n, 0);

// Server checkout: checkout_started is written only after a verified session URL; failures and pending orders stay silent.
const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const checkoutEnv = {
  DB,
  PANCAKE_ENV: "test",
  SHIPSITE_ENVIRONMENT: "preview",
  PANCAKE_STORE_ID: "store-fixture",
  PANCAKE_MERCHANT_ID: "MER_" + "B".repeat(22),
  PANCAKE_PRIVATE_KEY: keys.privateKey.export({ type: "pkcs8", format: "pem" }),
};
let mode = "ok";
try {
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.endsWith("/v1/actions/auth/issue-session-token")) {
      return Response.json({ data: { token: "fixture-only", expiresAt: new Date(Date.now() + 60000).toISOString() } }, { headers: { "x-waffo-environment": "test" } });
    }
    if (target.endsWith("/v1/graphql")) {
      return Response.json({ data: { onetimeProduct: { storeId: "store-fixture", prices: [{ currency: "USD", priceInfo: { amount: "10" } }] } } }, { headers: { "x-waffo-environment": "test" } });
    }
    if (target.endsWith("/v1/actions/checkout/create-session")) {
      return Response.json({ data: { checkoutUrl: mode === "ok" ? "https://pancake.waffo.ai/local-test" : "https://evil.example/local-test", sessionId: "local-session" } }, { headers: { "x-waffo-environment": "test" } });
    }
    throw Error("unexpected URL " + target);
  };
  const checkout = (body) =>
    pancake(
      new Request("https://bank-statement-converter-preview.ltao-litao.workers.dev/api/pancake/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      checkoutEnv,
      { user_id: "user-test", email: "local@example.invalid" },
    );
  assert.equal((await checkout({ offer_id: "pack_200_once_v2", source: "quota" })).status, 200);
  let checkoutRows = db.prepare("SELECT path, props FROM shipsite_events WHERE name='checkout_started' ORDER BY rowid").all();
  assert.equal(checkoutRows.length, 1);
  assert.equal(checkoutRows[0].path, "/pricing/");
  assert.deepEqual(JSON.parse(checkoutRows[0].props), { offer_id: "pack_200_once_v2", moment: "pricing", currency: "USD", source: "quota" });
  const pendingBefore = db.prepare("SELECT count(*) n FROM pancake_orders WHERE status='pending'").get().n;
  mode = "bad";
  assert.equal((await checkout({ offer_id: "pack_200_once_v2", source: "batch" })).status, 502);
  checkoutRows = db.prepare("SELECT path, props FROM shipsite_events WHERE name='checkout_started' ORDER BY rowid").all();
  assert.equal(checkoutRows.length, 1);
  const pendingAfter = db.prepare("SELECT count(*) n FROM pancake_orders WHERE status='pending'").get().n;
  assert.equal(pendingAfter, pendingBefore + 1);
  mode = "ok";
  assert.equal((await checkout({ offer_id: "pack_200_once_v2", source: "evil" })).status, 200);
  checkoutRows = db.prepare("SELECT path, props FROM shipsite_events WHERE name='checkout_started' ORDER BY rowid").all();
  assert.equal(checkoutRows.length, 2);
  assert.equal(JSON.parse(checkoutRows[1].props).source, "pricing");
} finally {
  globalThis.fetch = originalFetch;
}

// Source guards for the P0/P2 wiring kept in React components.
const frozenPage = fs.readFileSync("components/FrozenPage.tsx", "utf8");
assert.match(frozenPage, /import \{ SiteEvents \} from "\.\/SiteEvents"/);
assert.equal((frozenPage.match(/<SiteEvents\s*\/>/g) || []).length, 1);
const aggregateSource = fs.readFileSync("lib/aggregate.ts", "utf8");
assert.match(aggregateSource, /window\.location\.pathname/);
assert.match(aggregateSource, /JSON\.stringify\(\{ name, props: clean, path \}\)/);
const apiSource = fs.readFileSync("backend/api.mjs", "utf8");
assert.match(apiSource, /cleanEventPath\(b\.path\)/);
assert.match(apiSource, /server_event_only/);
const toolSource = fs.readFileSync("components/native/StatementTool.tsx", "utf8");
assert.match(toolSource, /data-shipsite-manual-tasks/);
assert.match(toolSource, /completedTask\.current !== taskNumber\.current/);
assert.match(toolSource, /exportedTasks\.current\.has\(taskNumber\.current\)/);
assert.match(toolSource, /export_kind: firstExport \? "first" : "additional"/);
assert.doesNotMatch(toolSource, /track\("task_failed"/);
assert.doesNotMatch(toolSource, /track\("task_failure"/);
assert.match(toolSource, /data-pricing-source/);
const interactionsSource = fs.readFileSync("components/FrozenInteractions.tsx", "utf8");
assert.doesNotMatch(interactionsSource, /event\("cta_click", \{ moment: "pricing"/);
assert.match(interactionsSource, /event\("offer_modal_open"/);
assert.match(interactionsSource, /event\("pricing_navigate"/);
assert.match(interactionsSource, /body: JSON\.stringify\(\{ offer_id: selected, source \}\)/);
assert.match(interactionsSource, /destination: "\/pricing\/"/);
const pancakeSource = fs.readFileSync("backend/pancake.mjs", "utf8");
assert.match(pancakeSource, /checkoutSources/);
assert.match(pancakeSource, /source,/);

console.log("P0/P2 first-party events, paths, pricing separation, checkout server-only and export dedupe contract passed");
