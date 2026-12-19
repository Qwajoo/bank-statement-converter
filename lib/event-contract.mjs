export const eventFields = {
  task_start: ["route", "lane", "input_source", "device_class"],
  statement_read: ["lane", "page_bucket", "device_class"],
  review_complete: ["lane", "has_unresolved_flags", "settings_applied"],
  task_complete: [
    "lane",
    "input_source",
    "has_unresolved_flags",
    "output_available",
  ],
  export: ["lane", "format", "artifact_type", "input_source"],
  usability_confirmed: ["usable", "format", "input_source"],
  settings_applied: ["lane", "is_second_task"],
  cta_click: ["moment", "offer_id"],
  checkout_started: ["offer_id", "moment", "currency"],
  purchase: ["offer_id", "currency", "amount"],
  task_failed: ["stage", "reason_code", "lane", "device_class"],
  tool_job: ["outcome", "use", "input_source"],
};
export function cleanEvent(name, props = {}) {
  const fields = eventFields[name];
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
  ]);
  return Object.fromEntries(
    fields
      .filter(
        (k) =>
          typeof props[k] === "boolean" ||
          allowed.has(props[k]) ||
          (k === "amount" && [9,15,19,29,150,290].includes(props[k])),
      )
      .map((k) => [k, props[k]]),
  );
}
