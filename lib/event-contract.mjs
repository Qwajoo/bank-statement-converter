export const eventFields = {
  page_view: ["entrance", "referrer", "utm_source", "utm_medium", "utm_campaign", "utm_content"],
  task_start: ["route", "lane", "input_source", "device_class"],
  statement_read: ["lane", "page_bucket", "device_class"],
  review_complete: ["lane", "has_unresolved_flags", "settings_applied"],
  task_complete: [
    "lane",
    "input_source",
    "has_unresolved_flags",
    "output_available",
  ],
  export: ["lane", "format", "artifact_type", "input_source", "export_kind"],
  usability_confirmed: ["usable", "format", "input_source", "reason"],
  settings_applied: ["lane", "is_second_task"],
  cta_click: ["moment", "offer_id"],
  offer_modal_open: ["moment", "offer_id", "source"],
  pricing_navigate: ["source", "destination"],
  checkout_started: ["offer_id", "moment", "currency", "source", "plan_id", "order_id", "provider"],
  purchase: ["offer_id", "currency", "amount", "plan_id", "order_id", "provider"],
  first_paid_use: ["plan_id", "offer_id", "order_id", "provider"],
  task_failed: ["stage", "reason_code", "lane", "device_class"],
  task_failure: ["stage", "reason_code", "lane", "device_class"],
  task_error: ["reason"],
  tool_job: ["outcome", "use", "input_source"],
  price_view: ["where", "moment"],
  paywall_shown: ["moment", "offer_id", "variant", "plan_id"],
  proof_view: [],
  review_prompt: [],
  offer_feedback: [],
  stylesheet_error: [],
  stylesheet_recovered: [],
  sample_share_created: ["sample_code"],
  sample_share_available: [],
  sample_share_opened: ["sample_code"],
};
const reasonEvent = /^reason_(?:once|price|quality|feature|privacy)$/;
const safeStringFields = {
  referrer: /^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/,
  utm_source: /^[a-z0-9][a-z0-9._-]{0,79}$/,
  utm_medium: /^[a-z0-9][a-z0-9._-]{0,79}$/,
  utm_campaign: /^[a-z0-9][a-z0-9._-]{0,79}$/,
  utm_content: /^[a-z0-9][a-z0-9._-]{0,79}$/,
  variant: /^[A-Za-z0-9][A-Za-z0-9_.:,-]{0,79}$/,
  plan_id: /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/,
  order_id: /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/,
  provider: /^[a-z][a-z0-9_-]{0,31}$/,
  sample_code: /^[0-9a-f]{24}$/,
};
export const eventPaths = new Set([
  "/",
  "/pricing/",
  "/methodology/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/security/",
  "/refunds/",
  "/bank-statement-to-excel/",
  "/bank-statement-to-csv/",
  "/guides/pdf-bank-statement-to-excel/",
  "/for-bookkeepers/",
]);
export function cleanEventPath(value) {
  if (typeof value !== "string" || !value || value.length > 200) return "/";
  const path = value.split(/[?#]/)[0];
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  const normalized = path.endsWith("/") ? path : path + "/";
  return eventPaths.has(normalized) ? normalized : "/";
}
export function cleanEvent(name, props = {}) {
  const fields = eventFields[name] ?? (reasonEvent.test(name) ? [] : undefined);
  if (!fields) return null;
  const allowed = new Set([
    "/",
    "/bank-statement-to-excel/",
    "/bank-statement-to-csv/",
    "/guides/pdf-bank-statement-to-excel/",
    "/for-bookkeepers/",
    "free",
    "paid",
    "own_file",
    "sample",
    "desktop",
    "mobile",
    "1",
    "2-5",
    "6-20",
    "21+",
    "csv",
    "xlsx",
    "report",
    "transactions",
    "review_report",
    "batch",
    "reuse",
    "pricing",
    "quota", "daily_limit", "qbo_ofx",
    "USD",
    "read",
    "rebuild",
    "export",
    "unreadable",
    "no_text",
    "no_rows",
    "export_failed",
    "completed",
    "cancelled",
    "failed",
    "skipped",
    "monthly_bookkeeping",
    "catch_up_bookkeeping",
    "reconciliation",
    "other",
    "tool",
    "public_sample",
    "pack_200_once_v2", "plus_monthly_v3", "plus_yearly_v2", "studio_monthly_v2", "studio_yearly_v2", "qbo", "ofx",
    "wrong_columns", "missing_rows", "wrong_signs_or_dates", "wont_open_or_formula", "unspecified",
    "home", "site", "first", "additional", "/pricing/", "page", "wait", "limit", "result", "return",
  ]);
  const out = Object.fromEntries(
    fields
      .filter(
        (k) =>
          typeof props[k] === "boolean" ||
          allowed.has(props[k]) ||
          (k === "amount" && [9,15,19,29,150,290].includes(props[k])) ||
          (typeof props[k] === "string" && safeStringFields[k]?.test(props[k])),
      )
      .map((k) => [k, props[k]]),
  );
  if (props.probe === 1 || props.probe === true || props.probe === "1") out.probe = 1;
  return out;
}
