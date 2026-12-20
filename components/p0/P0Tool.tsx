"use client";

import { useRef, useState } from "react";
import PdfSource from "../PdfSource";
import {
  readStatement,
  statementPages,
  balanceCheck,
  csvBytes,
  cents,
  type Transaction,
  type SourceLine,
} from "@/lib/statement-engine";
import { xlsxBytes } from "@/lib/statement-xlsx";
import config from "@/config/approved.json";
import { event } from "@/lib/aggregate";

export type P0Format = "xlsx" | "csv";

type P0Path =
  | "/bank-statement-to-excel/"
  | "/bank-statement-to-csv/"
  | "/guides/pdf-bank-statement-to-excel/"
  | "/for-bookkeepers/";

type ToolState =
  | "empty"
  | "ready"
  | "processing"
  | "password"
  | "review"
  | "error"
  | "quota"
  | "export-oom";

type Exported = {
  name: string;
  kind: P0Format;
  rows: number;
  warnings: number;
  fields: string;
};

type Usability = {
  format: P0Format;
  stage: "prompt" | "reasons" | "recorded";
  usable?: boolean;
  reason?: string;
};

const EDITABLE = ["date", "description", "debit", "credit", "balance"] as const;
type EditableKey = (typeof EDITABLE)[number];

const dailyQuota = config.tiers[0].entitlements.daily_page_quota!;

function api(path: string, body?: unknown) {
  return fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  ).then(async (response) => {
    const json = await response.json();
    if (!response.ok) throw Error(json.error || "service_unavailable");
    return json.data;
  });
}

async function currentUserId() {
  const response = await fetch("/api/auth/session", { cache: "no-store" });
  if (!response.ok) throw Error("unauthorized");
  const body = await response.json();
  const id = body?.user?.id;
  if (!id) throw Error("unauthorized");
  return id as string;
}

async function permit(
  action: string,
  pages: number,
  files: number,
  userId: string,
) {
  const idempotencyKey = crypto.randomUUID();
  const data = await api("/api/entitlements/reserve", {
    action,
    pages,
    files,
    idempotency_key: idempotencyKey,
  });
  const [payload, signature] = String(data.permit).split(".");
  const bytes = (value: string) =>
    Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
      c.charCodeAt(0),
    );
  const key = await crypto.subtle.importKey(
    "jwk",
    data.publicKey,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    bytes(signature),
    new TextEncoder().encode(payload),
  );
  const claims = JSON.parse(new TextDecoder().decode(bytes(payload)));
  if (
    !valid ||
    claims.user_id !== userId ||
    claims.action !== action ||
    claims.idempotency_key !== idempotencyKey ||
    claims.reservationId !== data.reservationId ||
    claims.exp <= Date.now()
  )
    throw Error("invalid_permit");
  return data as { reservationId: string };
}

function readUsage(): { day?: string; pages?: number; jobs?: string[] } | null {
  try {
    return JSON.parse(localStorage.getItem("bsc:free-usage") || "null");
  } catch {
    return null;
  }
}

function pageBucket(pages: number) {
  return pages === 1 ? "1" : pages <= 5 ? "2-5" : pages <= 20 ? "6-20" : "21+";
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function P0Tool({
  route,
  format,
  ctaLabel,
  bookkeepers = false,
}: {
  route: P0Path;
  format: P0Format;
  ctaLabel: string;
  bookkeepers?: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Transaction[]>([]);
  const [lines, setLines] = useState<SourceLine[]>([]);
  const [state, setState] = useState<ToolState>("empty");
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState({ page: 0, total: 0 });
  const [password, setPassword] = useState("");
  const [selected, setSelected] = useState(0);
  const [showPage, setShowPage] = useState(false);
  const [balance, setBalance] = useState(true);
  const [delimiter, setDelimiter] = useState(",");
  const [dateFormat, setDateFormat] = useState("iso");
  const [exported, setExported] = useState<Exported | null>(null);
  const [usability, setUsability] = useState<Usability | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const documentPassword = useRef("");
  const freeJob = useRef(crypto.randomUUID());
  const paidResult = useRef(false);
  const epoch = useRef(0);
  const jobEnded = useRef(true);
  const taskNumber = useRef(0);
  const usabilitySubmitted = useRef(new Set<string>());
  const completedTask = useRef(-1);
  const exportedKeys = useRef(new Set<string>());
  const exportedTasks = useRef(new Set<number>());

  const secondaryFormat: P0Format = format === "xlsx" ? "csv" : "xlsx";
  const device = () => (typeof innerWidth !== "undefined" && innerWidth < 700 ? "mobile" : "desktop");
  const track = (name: string, props: Record<string, unknown> = {}) =>
    event(name, {
      lane: "free",
      input_source: "own_file",
      device_class: device(),
      ...props,
    });
  const feedbackKey = (kind: P0Format) => `${taskNumber.current}:${kind}`;
  function submitUsability(usable: boolean, reason?: string) {
    if (!usability) return;
    const key = feedbackKey(usability.format);
    if (usabilitySubmitted.current.has(key)) return;
    usabilitySubmitted.current.add(key);
    track("usability_confirmed", {
      usable,
      format: usability.format,
      ...(reason ? { reason } : {}),
    });
    setUsability({ ...usability, stage: "recorded", usable, reason });
  }
  const endJob = (outcome: string) => {
    if (jobEnded.current) return;
    jobEnded.current = true;
    track("tool_job", { outcome, use: "skipped", input_source: "own_file" });
  };

  function resetForNewFile() {
    epoch.current++;
    endJob("cancelled");
    setRows([]);
    setLines([]);
    setMessage("");
    setProgress({ page: 0, total: 0 });
    setPassword("");
    documentPassword.current = "";
    setSelected(0);
    setShowPage(false);
    setExported(null);
    setUsability(null);
    usabilitySubmitted.current.clear();
    completedTask.current = -1;
    exportedKeys.current.clear();
    exportedTasks.current.clear();
    paidResult.current = false;
    freeJob.current = crypto.randomUUID();
    jobEnded.current = true;
  }

  function choose(list: FileList | null | undefined) {
    if (!list?.length) return;
    const next = list[0];
    resetForNewFile();
    setFile(next);
    if (input.current) input.current.value = "";
    if (!next.name.toLowerCase().endsWith(".pdf") && next.type !== "application/pdf") {
      setState("error");
      setMessage(
        "Choose a readable PDF statement. This file is not a PDF; the file stays in this browser tab and you can select another PDF.",
      );
      return;
    }
    setState("ready");
  }

  function clear() {
    resetForNewFile();
    setFile(null);
    setState("empty");
    if (input.current) input.current.value = "";
  }

  function cancelProcessing() {
    epoch.current++;
    setProgress({ page: 0, total: 0 });
    setMessage("");
    setState(file ? "ready" : "empty");
    endJob("cancelled");
  }

  function normalized(): Transaction[] {
    return rows.map((row) => {
      let date = row.date;
      if (dateFormat !== "iso") {
        const original =
          row.snippet.match(/^(\d{1,2}[/-]\d{1,2}(?:[/-]\d{4})?)/)?.[0] || date;
        const sourceDate = /^\d{1,2}[/-]\d{1,2}$/.test(original)
          ? original + "/" + row.date.slice(0, 4)
          : original;
        const match = sourceDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
        if (match) {
          const a = dateFormat === "uk" ? match[2] : match[1];
          const b = dateFormat === "uk" ? match[1] : match[2];
          date = match[3] + "-" + a.padStart(2, "0") + "-" + b.padStart(2, "0");
        }
      }
      cents(row.debit);
      cents(row.credit);
      if (row.balance !== null) cents(row.balance);
      return { ...row, date };
    });
  }

  function save(bytes: BlobPart, name: string, type: string) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function run() {
    if (state === "processing") return;
    if (state === "password" && !password.trim()) {
      setMessage(
        "Enter the document password to open this PDF locally, or choose another PDF.",
      );
      return;
    }
    if (!file) {
      input.current?.click();
      return;
    }
    const pwd = state === "password" ? password : "";
    const id = ++epoch.current;
    jobEnded.current = false;
    taskNumber.current++;
    setUsability(null);
    completedTask.current = -1;
    exportedKeys.current.clear();
    exportedTasks.current.clear();
    setState("processing");
    setRows([]);
    setLines([]);
    setMessage("");
    setSelected(0);
    setShowPage(false);
    setExported(null);
    setProgress({ page: 0, total: 0 });
    track("task_start", { route });
    let conversionGrant: { reservationId: string } | undefined;
    try {
      const expectedPages = await statementPages(file, pwd || undefined);
      if (epoch.current !== id) return;
      const usage = readUsage();
      const day = new Date().toISOString().slice(0, 10);
      const used = usage?.day === day && Number.isFinite(usage.pages) ? usage.pages! : 0;
      if (used + expectedPages > dailyQuota) {
        try {
          conversionGrant = await permit(
            "convert",
            expectedPages,
            1,
            await currentUserId(),
          );
        } catch {
          setState("quota");
          setMessage(
            "Free daily allowance reached (5 pages/day). Choose another smaller statement, or view paid options to process more pages.",
          );
          endJob("failed");
          return;
        }
      }
      const result = await readStatement(
        file,
        (page, total) => {
          if (epoch.current !== id) return;
          setProgress({ page, total });
        },
        () => epoch.current !== id,
        pwd || undefined,
      );
      if (epoch.current !== id) {
        if (conversionGrant)
          await api("/api/entitlements/release", {
            reservationId: conversionGrant.reservationId,
          }).catch(() => {});
        return;
      }
      documentPassword.current = pwd;
      setPassword("");
      setLines(result.lines);
      setRows(result.rows);
      setSelected(0);
      setProgress({ page: result.pages, total: result.pages });
      track("statement_read", { page_bucket: pageBucket(result.pages) });
      if (!result.rows.length) {
        if (conversionGrant)
          await api("/api/entitlements/release", {
            reservationId: conversionGrant.reservationId,
          }).catch(() => {});
        setState("error");
        setMessage(
          result.lines.length
            ? "No transaction rows were identified in this PDF. The layout may not be readable yet. Choose another PDF to continue."
            : "No selectable text was found. The PDF may be blank or a scanned image. OCR is not supported in this release. Download the original digital statement from your bank portal and choose another PDF.",
        );
        track("task_failed", {
          stage: "rebuild",
          reason_code: result.lines.length ? "no_rows" : "no_text",
        });
        endJob("failed");
        return;
      }
      if (conversionGrant) {
        try {
          await api("/api/entitlements/commit", {
            reservationId: conversionGrant.reservationId,
          });
          paidResult.current = true;
        } catch {
          await api("/api/entitlements/release", {
            reservationId: conversionGrant.reservationId,
          }).catch(() => {});
        }
      }
      setState("review");
    } catch (error) {
      if (conversionGrant)
        await api("/api/entitlements/release", {
          reservationId: conversionGrant.reservationId,
        }).catch(() => {});
      if (epoch.current !== id) return;
      const err = error as Error;
      if (err.name === "PasswordException") {
        setState("password");
        setMessage(
          pwd
            ? "That password did not open the PDF. Check the document password and try again, or choose another PDF."
            : "This PDF is password-protected. Enter the document password to open it locally. Your password is never sent or stored, and the tool never bypasses encryption. Do not enter online-banking credentials.",
        );
        return;
      }
      setState("error");
      setMessage(
        "This PDF could not be read. It may be damaged or empty. Choose another PDF to continue; other files are unaffected.",
      );
      track("task_failed", { stage: "read", reason_code: "unreadable" });
      endJob("failed");
    }
  }

  async function download(kind: P0Format) {
    if (!rows.length || state === "processing") return;
    let license: { reservationId: string } | undefined;
    try {
      const data = normalized();
      if (!data.length) return;
      const day = new Date().toISOString().slice(0, 10);
      const stored = readUsage();
      const used = stored?.day === day && Number.isFinite(stored.pages) ? stored.pages! : 0;
      const stamp = freeJob.current;
      const already = stored?.day === day && Array.isArray(stored.jobs) && stored.jobs.includes(stamp);
      const pages = Math.max(1, progress.total || 1);
      if (!already && !paidResult.current && used + pages > dailyQuota) {
        try {
          license = await permit("convert", pages, 1, await currentUserId());
        } catch {
          setState("quota");
          setMessage(
            "Free daily allowance reached or paid export requires verification. View paid options; your reviewed rows stay on this device.",
          );
          return;
        }
      }
      const bytes =
        kind === "csv"
          ? csvBytes(data, balance, delimiter)
          : await xlsxBytes(data, balance);
      const name = kind === "csv" ? "statement.csv" : "statement.xlsx";
      save(
        bytes as BlobPart,
        name,
        kind === "csv"
          ? "text/csv;charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      if (license) {
        await api("/api/entitlements/commit", {
          reservationId: license.reservationId,
        }).catch(() => {});
      } else if (!already && !paidResult.current) {
        try {
          localStorage.setItem(
            "bsc:free-usage",
            JSON.stringify({
              day,
              pages: used + pages,
              jobs: [
                ...(stored?.day === day && Array.isArray(stored.jobs) ? stored.jobs : []),
                stamp,
              ],
            }),
          );
        } catch {
          /* Storage can be unavailable in private modes; local export still works. */
        }
        window.dispatchEvent(new Event("bsc:usage-changed"));
      }
      setExported({
        name,
        kind,
        rows: data.length,
        warnings: data.filter((row) => row.flags.length > 0).length,
        fields: balance
          ? "Date, Description, Debit, Credit, Balance"
          : "Date, Description, Debit, Credit",
      });
      setState("review");
      setMessage("");
      if (completedTask.current !== taskNumber.current) {
        completedTask.current = taskNumber.current;
        track("review_complete", {
          has_unresolved_flags: rows.some((row) => row.flags.length > 0),
          settings_applied: false,
        });
        track("task_complete", {
          has_unresolved_flags: rows.some((row) => row.flags.length > 0),
          output_available: true,
        });
      }
      const exportKey = `${taskNumber.current}:${kind}`;
      if (!exportedKeys.current.has(exportKey)) {
        const firstExport = !exportedTasks.current.has(taskNumber.current);
        exportedKeys.current.add(exportKey);
        exportedTasks.current.add(taskNumber.current);
        track("export", {
          format: kind,
          artifact_type: "transactions",
          export_kind: firstExport ? "first" : "additional",
        });
      }
      if (!usabilitySubmitted.current.has(feedbackKey(kind))) {
        setUsability({ format: kind, stage: "prompt" });
      }
      endJob("completed");
    } catch {
      if (license)
        await api("/api/entitlements/release", {
          reservationId: license.reservationId,
        }).catch(() => {});
      setState("export-oom");
      setMessage(
        "Export interrupted. Your reviewed transactions are still intact. Retry the export, or try the other format.",
      );
      track("task_failed", { stage: "export", reason_code: "export_failed" });
    }
  }

  function primaryAction() {
    if (state === "processing") return;
    if (rows.length > 0) {
      void download(format);
      return;
    }
    if (state === "password") {
      void run();
      return;
    }
    if (!file || state === "empty" || state === "error" || state === "quota") {
      input.current?.click();
      return;
    }
    void run();
  }

  function edit(i: number, key: EditableKey, value: string) {
    setRows((current) =>
      current.map((row, index) =>
        index === i ? { ...row, [key]: value } : row,
      ),
    );
    setExported(null);
  }

  const selectedRow = rows[selected] ?? rows[0];
  const warnings = rows.flatMap((row, index) =>
    row.flags.map((flag) => ({ index, row, flag })),
  );
  const warnCount = rows.filter((row) => row.flags.length > 0).length;
  const balanceText = rows.length ? balanceCheck(lines, rows) : "";
  const balanceDifference = balanceText.startsWith("Balance difference");
  const sourceLine =
    selectedRow && rows.length
      ? lines.find(
          (line) =>
            line.page === selectedRow.page && line.text === selectedRow.snippet,
        )
      : undefined;
  const fieldsText = balance
    ? "Date, Description, Debit, Credit, Balance"
    : "Date, Description, Debit, Credit";
  const primaryLabel =
    state === "processing"
      ? "Converting…"
      : state === "password"
        ? "Open PDF"
        : rows.length > 0
          ? state === "export-oom"
            ? "Retry export"
            : bookkeepers
              ? `Download CSV (${rows.length} rows)`
              : format === "xlsx"
                ? "Download XLSX"
                : "Download CSV"
          : ctaLabel;
  const uploadSub = file
    ? state === "review"
      ? `${formatBytes(file.size)} · parsed locally; source PDF stays in browser memory`
      : state === "processing"
        ? `${formatBytes(file.size)} · reading in browser memory…`
        : `${formatBytes(file.size)} · local document; choose another PDF anytime`
    : "Drop a text-based PDF bank statement here, or click to select from your device.";
  const helper =
    state === "empty"
      ? "Select a text-based PDF statement. Runs locally in your browser (5 free pages/day); closing this tab clears unsaved data."
      : state === "ready"
        ? `File selected in browser memory. Activate ${ctaLabel} to read the PDF and rebuild rows.`
        : state === "processing"
          ? "Reading text coordinates locally. You can cancel at any time."
          : state === "password"
            ? "Enter only the document password, then use Open PDF. Never enter online-banking credentials."
            : state === "error"
              ? "Choose another PDF to continue; this failure does not block valid files."
              : state === "quota"
                ? "Free daily limit: 5 pages/day. Your reviewed rows stay on this device."
                : state === "export-oom"
                  ? "Export paused; your reviewed rows remain in memory."
                  : "Review rows, source pages, and warnings. Warnings do not block export and stay visible after download.";
  const statusTone =
    state === "quota" || state === "export-oom"
      ? "warn"
      : warnCount > 0 || balanceDifference
        ? "warn"
        : exported || balanceText === "Balance check: Matched"
          ? "ok"
          : "neutral";

  return (
    <div
      className="p0-tool"
      data-state={state}
      data-route={route}
      data-shipsite-manual-tasks=""
      data-clarity-mask="true"
    >
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        aria-label="PDF statement file"
        data-clarity-mask="true"
        onChange={(e) => choose(e.target.files)}
      />
      <div
        className="p0-upload"
        role="button"
        tabIndex={0}
        aria-label="Choose a PDF statement from your device"
        data-clarity-mask="true"
        onClick={() => input.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            input.current?.click();
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files);
        }}
      >
        <div className="p0-upload-copy">
          <span className="p0-file-name">
            {file ? file.name : "Choose a PDF statement"}
          </span>
          <span className="p0-upload-sub">{uploadSub}</span>
        </div>
        <span className="p0-upload-chip" aria-hidden="true">
          Choose PDF
        </span>
      </div>

      <div className="p0-action-row">
        <button
          type="button"
          className="p0-cta"
          onClick={primaryAction}
          disabled={state === "processing"}
          aria-disabled={state === "processing"}
        >
          {primaryLabel}
        </button>
        {file && (
          <button type="button" className="p0-quiet" onClick={clear}>
            Clear file
          </button>
        )}
        {rows.length > 0 && (
          <button
            type="button"
            className="p0-quiet"
            onClick={() => void download(secondaryFormat)}
          >
            {secondaryFormat === "xlsx"
              ? "Download native XLSX"
              : "Download CSV instead"}
          </button>
        )}
      </div>

      {usability && (
        <div
          className={
            usability.stage === "recorded"
              ? usability.usable
                ? "usability-bar usability-bar--ok"
                : "usability-bar usability-bar--recorded"
              : `usability-bar usability-bar--${usability.stage}`
          }
          role={usability.stage === "recorded" ? "status" : "region"}
          aria-label="Export usability feedback"
          aria-live="polite"
        >
          {usability.stage === "prompt" ? (
            <>
              <span className="usability-prompt">
                Downloaded <strong>statement.{usability.format}</strong> — did it
                open and calculate properly?
              </span>
              <div className="usability-actions">
                <button
                  type="button"
                  className="usability-btn usability-btn--yes"
                  onClick={() => submitUsability(true)}
                >
                  Opens &amp; calculates
                </button>
                <button
                  type="button"
                  className="usability-btn usability-btn--no"
                  onClick={() => setUsability({ ...usability, stage: "reasons" })}
                >
                  Couldn't use it
                </button>
                <button
                  type="button"
                  className="link-quiet usability-dismiss"
                  onClick={() => setUsability(null)}
                >
                  Dismiss
                </button>
              </div>
            </>
          ) : usability.stage === "reasons" ? (
            <>
              <div className="usability-reasons-head">
                <span className="usability-prompt">
                  Optional — what went wrong with{" "}
                  <strong>statement.{usability.format}</strong>?
                </span>
                <div className="usability-reasons-meta">
                  <button
                    type="button"
                    className="link-quiet"
                    onClick={() => submitUsability(false, "unspecified")}
                  >
                    Skip reason
                  </button>
                  <button
                    type="button"
                    className="link-quiet"
                    onClick={() => setUsability({ ...usability, stage: "prompt" })}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <div className="usability-chips" role="group" aria-label="Issue reasons">
                {([
                  ["Columns or formatting broke", "wrong_columns"],
                  ["Missing or split rows", "missing_rows"],
                  ["Wrong signs or dates", "wrong_signs_or_dates"],
                  ["Won't open or formulas fail", "wont_open_or_formula"],
                  ["Other issue", "other"],
                ] as const).map(([label, reason]) => (
                  <button
                    key={reason}
                    type="button"
                    className="usability-chip"
                    onClick={() => submitUsability(false, reason)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          ) : usability.usable ? (
            <>
              <span className="usability-prompt">
                Thanks — noted that your <strong>{usability.format.toUpperCase()}</strong>{" "}
                opened and calculated properly.
              </span>
              <button
                type="button"
                className="link-quiet usability-dismiss"
                onClick={() => setUsability(null)}
              >
                Dismiss
              </button>
            </>
          ) : (
            <>
              <span className="usability-prompt">
                Thanks for letting us know. Your rows stay editable above to adjust
                and re-export.
              </span>
              <div className="usability-actions">
                <a className="link-quiet" href="/contact/">
                  Report a layout issue
                </a>
                <button
                  type="button"
                  className="link-quiet usability-dismiss"
                  onClick={() => setUsability(null)}
                >
                  Dismiss
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <p className="p0-helper">{helper}</p>

      <details className="p0-settings">
        <summary>Export settings</summary>
        <div className="p0-settings-grid">
          <label>
            <span>Date order</span>
            <select
              className="p0-select"
              value={dateFormat}
              onChange={(e) => {
                setDateFormat(e.target.value);
                setExported(null);
              }}
            >
              <option value="iso">YYYY-MM-DD</option>
              <option value="us">MM/DD/YYYY</option>
              <option value="uk">DD/MM/YYYY</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={balance}
              onChange={(e) => {
                setBalance(e.target.checked);
                setExported(null);
              }}
            />
            <span>Include running balance column</span>
          </label>
          <label>
            <span>CSV delimiter</span>
            <select
              className="p0-select"
              value={delimiter}
              onChange={(e) => {
                setDelimiter(e.target.value);
                setExported(null);
              }}
            >
              <option value=",">Comma</option>
              <option value=";">Semicolon</option>
            </select>
          </label>
        </div>
      </details>

      <div className="p0-live" aria-live="polite" aria-atomic="false">
        {state === "processing" && (
          <div className="p0-status p0-status--neutral">
            <p className="p0-status-title">
              Reading page {progress.page || "…"} of {progress.total || "…"}
            </p>
            <div className="p0-stage-chips">
              <span
                className={
                  "p0-stage-chip " + (progress.page ? "is-done" : "is-active")
                }
              >
                {progress.page ? "Done " : ""}Read PDF
              </span>
              <span className="p0-stage-chip is-active">Rebuild rows</span>
              <span className="p0-stage-chip">Check balances</span>
            </div>
            <div
              className="p0-progress-track"
              role="progressbar"
              aria-label="Conversion progress"
              aria-valuemin={0}
              aria-valuemax={progress.total || 100}
              aria-valuenow={progress.page}
            >
              <div
                className="p0-progress-fill"
                style={{
                  width: progress.total
                    ? Math.round((progress.page / progress.total) * 100) + "%"
                    : "8%",
                }}
              />
            </div>
            <p className="p0-status-desc">
              {progress.page
                ? "Rebuilding transaction rows and checking balances locally."
                : "Reading PDF text coordinates in browser memory."}
            </p>
            <div className="p0-panel-actions">
              <button
                type="button"
                className="p0-quiet"
                onClick={cancelProcessing}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {state === "password" && (
          <div className="p0-status p0-status--warn">
            <p className="p0-status-title">Password-protected PDF</p>
            <p className="p0-status-desc">
              {message ||
                "This PDF is password-protected. Enter the document password to open it locally. Your password is never sent or stored, and the tool never bypasses encryption. Do not enter online-banking credentials."}
            </p>
            <div className="p0-password-row">
              <label htmlFor="p0-document-password">Document password</label>
              <input
                id="p0-document-password"
                type="password"
                className="p0-input"
                autoComplete="off"
                data-clarity-mask="true"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void run();
                  }
                }}
              />
            </div>
            <div className="p0-panel-actions">
              <button
                type="button"
                className="p0-quiet"
                onClick={() => input.current?.click()}
              >
                Choose another PDF
              </button>
              <button type="button" className="p0-quiet" onClick={clear}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {state === "error" && (
          <div className="p0-status p0-status--err" role="alert">
            <p className="p0-status-title">Could not convert this file</p>
            <p className="p0-status-desc">{message}</p>
            <div className="p0-panel-actions">
              <button
                type="button"
                className="p0-quiet"
                onClick={() => input.current?.click()}
              >
                Choose another PDF
              </button>
              <button type="button" className="p0-quiet" onClick={clear}>
                Clear file
              </button>
            </div>
          </div>
        )}

        {state === "quota" && rows.length === 0 && (
          <div className="p0-status p0-status--warn">
            <p className="p0-status-title">Free daily allowance reached</p>
            <p className="p0-status-desc">{message}</p>
            <div className="p0-panel-actions">
              <a href="/pricing/">View options</a>
              <button
                type="button"
                className="p0-quiet"
                onClick={() => input.current?.click()}
              >
                Choose another PDF
              </button>
            </div>
          </div>
        )}

        {rows.length > 0 && (
          <div className={`p0-status p0-status--${statusTone}`}>
            <p className="p0-status-title">
              <span>
                {rows.length} transaction {rows.length === 1 ? "row" : "rows"}{" "}
                extracted
              </span>
              <span
                className={
                  "p0-pill " +
                  (warnCount ? "p0-pill--warn" : "p0-pill--ok")
                }
              >
                {warnCount
                  ? `${warnCount} row warning${warnCount === 1 ? "" : "s"}`
                  : "No row warnings"}
              </span>
              {exported && <span className="p0-pill p0-pill--ok">Exported</span>}
            </p>
            <p className="p0-status-desc">
              Fields: {fieldsText} · {balanceText}
            </p>
            <p className="p0-status-desc">
              {exported
                ? `Exported ${exported.name} · ${exported.rows} rows · ${exported.warnings} unresolved warning${
                    exported.warnings === 1 ? "" : "s"
                  } retained in this view.`
                : "Review rows against the source PDF. Warnings stay visible and do not block export."}
            </p>
            {message && <p className="p0-status-desc">{message}</p>}
            {state === "quota" && (
              <p className="p0-status-desc">
                <a href="/pricing/">View paid options</a>
              </p>
            )}
          </div>
        )}

        {state === "empty" && (
          <div className="p0-empty">
            <strong>Your transaction table will appear here</strong>
            <p>
              After conversion, the live preview shows Date, Description,
              Debit, Credit, and Balance with source-page locations and warning
              flags. Example tables on this page are labelled Illustrative
              example and are not customer data.
            </p>
          </div>
        )}
      </div>

      {state === "export-oom" && rows.length === 0 && message && (
        <div className="p0-status p0-status--err">
          <p className="p0-status-title">Export interrupted</p>
          <p className="p0-status-desc">{message}</p>
        </div>
      )}

      {rows.length > 0 && selectedRow && (
        <>
          <div className="p0-result" data-clarity-mask="true">
            <div className="p0-result-head">
              <div className="p0-result-title">
                <span>Extracted transactions</span>
                <span className="p0-result-meta">
                  {rows.length} {rows.length === 1 ? "row" : "rows"} ·{" "}
                  {balance ? "5 fields" : "4 fields"}
                </span>
              </div>
              <span className="p0-result-meta">
                Editable preview · select a row for source
              </span>
            </div>
            <div
              className="p0-table-wrap"
              tabIndex={0}
              aria-label="Transaction table. Scroll horizontally to see all columns."
              data-clarity-mask="true"
            >
              <table className="p0-table">
                <colgroup>
                  <col style={{ width: balance ? "14%" : "16%" }} />
                  <col style={{ width: balance ? "40%" : "46%" }} />
                  <col style={{ width: balance ? "15%" : "19%" }} />
                  <col style={{ width: balance ? "15%" : "19%" }} />
                  {balance && <col style={{ width: "16%" }} />}
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Description</th>
                    <th scope="col" className="num">
                      Debit
                    </th>
                    <th scope="col" className="num">
                      Credit
                    </th>
                    {balance && (
                      <th scope="col" className="num">
                        Balance
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={index}
                      tabIndex={0}
                      aria-selected={selected === index}
                      className={
                        (row.flags.length ? "is-flagged " : "") +
                        (selected === index ? "is-selected" : "")
                      }
                      onClick={() => setSelected(index)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(index);
                        }
                      }}
                    >
                      {(
                        [
                          "date",
                          "description",
                          "debit",
                          "credit",
                          ...(balance ? (["balance"] as const) : []),
                        ] as const
                      ).map((key) => (
                        <td
                          key={key}
                          className={
                            key === "debit" ||
                            key === "credit" ||
                            key === "balance"
                              ? "num"
                              : ""
                          }
                        >
                          <input
                            aria-label={`${key} row ${index + 1}`}
                            inputMode={
                              key === "debit" ||
                              key === "credit" ||
                              key === "balance"
                                ? "decimal"
                                : undefined
                            }
                            value={row[key] ?? ""}
                            onChange={(e) => edit(index, key, e.target.value)}
                          />
                          {key === "description" &&
                            row.flags.map((flag) => (
                              <span className="p0-flag" key={flag}>
                                {flag}
                              </span>
                            ))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="p0-scroll-hint">
              Swipe horizontally inside the table to see all ledger columns:
              Date, Description, Debit, Credit, and Balance.
            </p>
            <div className="p0-source-panel" data-clarity-mask="true">
              <p className="p0-source-line">
                <strong>Selected row source:</strong> PDF page{" "}
                {selectedRow.page} · <code>{selectedRow.snippet}</code>
              </p>
              <div className="p0-source-actions">
                <button
                  type="button"
                  className="p0-quiet"
                  aria-expanded={showPage}
                  aria-controls="p0-source-page"
                  onClick={() => setShowPage((open) => !open)}
                >
                  {showPage
                    ? "Hide original PDF page"
                    : "Preview original PDF page"}
                </button>
                <span className="p0-result-meta">
                  Reviewed row {selected + 1} of {rows.length}
                </span>
              </div>
              {showPage && file && (
                <div
                  className="p0-source-frame"
                  id="p0-source-page"
                  data-clarity-mask="true"
                >
                  <PdfSource
                    file={file}
                    page={selectedRow.page || 1}
                    password={documentPassword.current}
                    y={sourceLine?.y}
                  />
                </div>
              )}
            </div>
          </div>

          {(warnings.length > 0 || balanceDifference) && (
            <details className="p0-warnings">
              <summary>
                Review {warnings.length} flagged row
                {warnings.length === 1 ? "" : "s"}
                {balanceDifference ? ` · ${balanceText}` : ""} — warnings stay
                visible and do not block export
              </summary>
              <ul>
                {balanceDifference && <li>{balanceText}</li>}
                {warnings.map(({ index, row, flag }) => (
                  <li key={`${index}-${flag}`}>
                    Row {index + 1} ({row.date || "no date"}): {flag}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
