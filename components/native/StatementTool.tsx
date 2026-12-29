"use client";
import { useEffect, useRef, useState } from "react";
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
import { accountingBytes } from "@/lib/statement-accounting";
import { event } from "@/lib/aggregate";
import type { UiStrings } from "@/lib/ui-strings";
import { UpgradeCard } from "../Paywall";

const FREE_DAILY_EXPORT_PAGES = 1;

function LockIcon() {
  return (
    <svg className="paid-lock-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
type Account = {
  plan: string;
  remaining: number | null;
  configured: boolean;
  period?: { end: string };
};
const base = { lane: "free", input_source: "own_file" };
const paywallErrors = ["unauthorized", "plan_required", "quota_exceeded", "file_limit"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
async function api(path: string, body?: unknown) {
  const r = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const j = await r.json();
  if (!r.ok) throw Error(j.error || "service_unavailable");
  return j.data;
}
async function permit(
  action: string,
  pages: number,
  files: number,
  userId: string,
) {
  if (!userId) throw Error("unauthorized");
  const idempotencyKey = crypto.randomUUID();
  const data = await api("/api/entitlements/reserve", {
    action,
    pages,
    files,
    idempotency_key: idempotencyKey,
  });
  const [payload, sig] = data.permit.split(".");
  const bytes = (s: string) =>
    Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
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
    bytes(sig),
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
  return data;
}
export function StatementTool(_: { s?: UiStrings }) {
  const [files, setFiles] = useState<File[]>([]),
    [rows, setRows] = useState<Transaction[]>([]),
    [lines, setLines] = useState<SourceLine[]>([]),
    [state, setState] = useState("empty"),
    [paywallBlocked, setPaywallBlocked] = useState(false),
    [message, setMessage] = useState(""),
    [progress, setProgress] = useState({ page: 0, total: 0 }),
    [selected, setSelected] = useState(0),
    [password, setPassword] = useState(""),
    [url, setUrl] = useState(""),
    [balance, setBalance] = useState(true),
    [delimiter, setDelimiter] = useState(","),
    [dateFormat, setDateFormat] = useState("iso"),
    [confirmed, setConfirmed] = useState(false),
    [downloaded, setDownloaded] = useState(""),
    [usability, setUsability] = useState<{
      format: string;
      stage: "prompt" | "reasons" | "recorded";
      usable?: boolean;
      reason?: string;
    } | null>(null),
    [account, setAccount] = useState<Account | null>(null),
    [userId, setUserId] = useState(""),
    [signedIn, setSignedIn] = useState(false),
    [accountError, setAccountError] = useState(false),
    [batch, setBatch] = useState<
      {
        name: string;
        rows: Transaction[];
        lines: SourceLine[];
        pages?: number;
        error?: string;
      }[]
    >([]),
    [use, setUse] = useState("skipped"),
    [settingsApplied, setSettingsApplied] = useState(false),
    [uploadMode, setUploadMode] = useState<"single" | "bulk">("single"),
    [upgradeOpen, setUpgradeOpen] = useState(false),
    [upgradeReason, setUpgradeReason] = useState<"paid-format" | "limit" | "bulk">("paid-format");
  const documentPassword = useRef("");
  const paidResult = useRef(false);
  const freeJob = useRef(crypto.randomUUID());
  const [accounting, setAccounting] = useState({
    bankId: "",
    accountId: "",
    currency: "USD",
    intuBid: "",
  });
  const [batchIndex, setBatchIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    epoch = useRef(0),
    jobEnded = useRef(true),
    started = useRef(0),
    lastExport = useRef<"csv" | "xlsx">("csv"),
    taskNumber = useRef(0),
    usabilitySubmitted = useRef(new Set<string>()),
    completedTask = useRef(-1),
    exportedKeys = useRef(new Set<string>()),
    exportedTasks = useRef(new Set<number>()),
    quotaSource = useRef<"quota" | "batch">("quota");
  const hasPaidPlan = Boolean(account?.configured || (account?.plan && account.plan !== "free"));
  function openUpgrade(reason: "paid-format" | "limit" | "bulk") {
    setUpgradeReason(reason);
    setUpgradeOpen(true);
  }
  const device = () => (innerWidth < 700 ? "mobile" : "desktop");
  const track = (name: string, p: Record<string, unknown> = {}) =>
    event(name, {
      ...base,
      lane: files.length > 1 ? "paid" : "free",
      device_class: device(),
      ...p,
    });
  const feedbackKey = (format: string) => `${taskNumber.current}:${format}`;
  function submitUsability(usable: boolean, reason?: string) {
    if (!usability || base.input_source === "sample") return;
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
  async function verify() {
    try {
      const s = await fetch("/api/auth/session").then((r) => r.json());
      setSignedIn(!!s.user);
      setUserId(s.user?.id || "");
      if (s.user) setAccount(await api("/api/entitlements"));
      else setAccount(null);
      setAccountError(false);
    } catch {
      setAccountError(true);
    }
  }
  useEffect(() => {
    void verify();
    window.addEventListener("bsc:account-changed", verify);
    return () => {
      window.removeEventListener("bsc:account-changed", verify);
      epoch.current++;
    };
  }, []);
  useEffect(() => {
    if (!files.length) {
      setUrl("");
      return;
    }
    const u = URL.createObjectURL(files[0]);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [files]);
  function end(outcome: string) {
    if (jobEnded.current) return;
    jobEnded.current = true;
    track("tool_job", { outcome, use });
  }
  function clear() {
    epoch.current++;
    end("cancelled");
    setFiles([]);
    setBatch([]);
    setBatchIndex(0);
    paidResult.current=false;
    freeJob.current = crypto.randomUUID();
    setRows([]);
    setLines([]);
    setPassword("");
    documentPassword.current = "";
    setMessage("");
    setPaywallBlocked(false);
    setConfirmed(false);
    setDownloaded("");
    setUsability(null);
    usabilitySubmitted.current.clear();
    completedTask.current = -1;
    exportedKeys.current.clear();
    exportedTasks.current.clear();
    setState("empty");
    if (input.current) input.current.value = "";
  }
  function choose(list: FileList | null) {
    if (!list?.length) return;
    const f = Array.from(list);
    clear();
    if (f.some((x) => !x.name.toLowerCase().endsWith(".pdf"))) {
      setMessage("Choose a readable PDF statement.");
      setState("error");
      return;
    }
    if (f.some((x) => x.size > MAX_FILE_BYTES)) {
      setMessage("Choose a PDF up to 10MB.");
      setState("error");
      return;
    }
    if (f.length > 1) {
      if (!account?.configured) {
        quotaSource.current = "batch";
        openUpgrade("bulk");
        setFiles([f[0]]);
        setState("ready");
        return;
      }
    }
    setFiles(f);
    setState("ready");
  }
  async function run() {
    if (!files.length) {
      input.current?.click();
      return;
    }
    const id = ++epoch.current;
    jobEnded.current = false;
    taskNumber.current++;
    setUsability(null);
    completedTask.current = -1;
    exportedKeys.current.clear();
    exportedTasks.current.clear();
    started.current = performance.now();
    setConfirmed(false);
    setDownloaded("");
    setState("processing");
    setPaywallBlocked(false);
    setRows([]);
    setMessage("");
    setProgress({ page: 0, total: 0 });
    track("task_start", { route: "/" });
    let conversionGrant:{reservationId:string}|undefined;
    try {
      if (files.length > 1) {
        await runBatch(id);
        return;
      }
      const expectedPages = await statementPages(files[0], password || undefined);
      const usage = JSON.parse(localStorage.getItem("bsc:free-usage") || "null");
      const day = new Date().toISOString().slice(0, 10);
      if ((usage?.day === day ? usage.pages : 0) + expectedPages > config.tiers[0].entitlements.daily_page_quota!) {
        try {
          conversionGrant = await permit("convert", expectedPages, 1, userId);
        } catch (e) {
          setPaywallBlocked(paywallErrors.includes((e as Error).message));
          quotaSource.current = "quota";
          setState("quota");
          setMessage("Free: 5 pages/day. Buy 200-page pack ($10) or view options to process more pages.");
          end("cancelled");
          return;
        }
      }
      const result = await readStatement(
        files[0],
        (page, total, partial) => {
          if (epoch.current !== id) return;
          setProgress({ page, total });
          setRows(partial);
        },
        () => epoch.current !== id,
        password || undefined,
      );
      if (epoch.current !== id) {if(conversionGrant)await api("/api/entitlements/release",{reservationId:conversionGrant.reservationId}).catch(()=>{});return;}
      documentPassword.current = password;
      setPassword("");
      setLines(result.lines);
      setRows(result.rows);
      track("statement_read", {
        page_bucket:
          result.pages === 1
            ? "1"
            : result.pages <= 5
              ? "2-5"
              : result.pages <= 20
                ? "6-20"
                : "21+",
      });
      if (!result.rows.length) {
        if(conversionGrant)await api("/api/entitlements/release",{reservationId:conversionGrant.reservationId}).catch(()=>{});
        setState("error");
        setMessage(
          result.lines.length
            ? "No transaction rows identified. This layout is not yet readable."
            : "Scanned or blank PDF: no selectable text. Download the original digital PDF from your bank.",
        );
        track("task_error", {
          reason: result.lines.length ? "no_rows" : "no_text",
        });
        end("failed");
        return;
      }
      if(conversionGrant){await api("/api/entitlements/commit",{reservationId:conversionGrant.reservationId});paidResult.current=true;}
      setState("review");
    } catch (e) {
      if(conversionGrant)await api("/api/entitlements/release",{reservationId:conversionGrant.reservationId}).catch(()=>{});
      if (epoch.current !== id) {if(conversionGrant)await api("/api/entitlements/release",{reservationId:conversionGrant.reservationId}).catch(()=>{});return;}
      const err = e as Error;
      if (err.name === "PasswordException") {
        setState("password");
        setMessage("Enter the document password to open it locally.");
        return;
      }
      setState("error");
      setMessage("This PDF could not be read. Choose another PDF.");
      track("task_error", { reason: "unreadable" });
      end("failed");
    }
  }
  async function runBatch(id: number) {
    let reservation: { reservationId: string } | undefined;
    const results: {
      name: string;
      rows: Transaction[];
      lines: SourceLine[];
      pages?: number;
      error?: string;
    }[] = [];
    let successfulPages = 0;
    try {
      const counts = await Promise.all(files.map((f) => statementPages(f)));
      reservation = await permit(
        "batch",
        counts.reduce((a, b) => a + b, 0),
        files.length,
        userId,
      );
      for (let i = 0; i < files.length; i++) {
        if (epoch.current !== id) throw Error("cancelled");
        try {
          const r = await readStatement(
            files[i],
            (page, total) => setProgress({ page, total }),
            () => epoch.current !== id,
          );
          if (!r.rows.length) throw Error("No readable transactions");
          track("statement_read", {
            page_bucket:
              r.pages === 1
                ? "1"
                : r.pages <= 5
                  ? "2-5"
                  : r.pages <= 20
                    ? "6-20"
                    : "21+",
          });
          results.push({
            name: files[i].name,
            rows: r.rows,
            lines: r.lines,
            pages: r.pages,
          });
          successfulPages += r.pages;
          setBatch([...results]);
          setRows(r.rows);
          setBatchIndex(i);
          setLines(r.lines);
        } catch (e) {
          if (epoch.current === id)
            track("task_error", { reason: "unreadable" });
          results.push({
            name: files[i].name,
            rows: [],
            lines: [],
            error: (e as Error).message,
          });
          setBatch([...results]);
        }
      }
      if (successfulPages) {
        await api("/api/entitlements/commit", {
          reservationId: reservation!.reservationId,
          processedPages: successfulPages,
        });
        setState("review");
      } else {
        throw Error("No readable files");
      }
    } catch (e) {
      if (reservation)
        await api("/api/entitlements/release", {
          reservationId: reservation.reservationId,
        }).catch(() => {});
      if (paywallErrors.includes((e as Error).message) && !results.some((r) => r.rows.length)) {
        openUpgrade("bulk");
        setState("ready");
        setMessage("");
      } else {
        setState(results.some((r) => r.rows.length) ? "warning" : "quota");
        setMessage(
          "Batch processing needs an active paid plan. Successful local files remain available to preview.",
        );
      }
    } finally {
      if (!successfulPages) end("failed");
    }
  }
  function normalized() {
    return rows.map((r) => {
      let date = r.date;
      if (dateFormat !== "iso") {
        const original =
          r.snippet.match(/^(\d{1,2}[/-]\d{1,2}(?:[/-]\d{4})?)/)?.[0] || date;
        const sourceDate = /^\d{1,2}[/-]\d{1,2}$/.test(original)
          ? original + "/" + r.date.slice(0, 4)
          : original;
        const m = sourceDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
        if (m) {
          const a = dateFormat === "uk" ? m[2] : m[1],
            b = dateFormat === "uk" ? m[1] : m[2];
          date = m[3] + "-" + a.padStart(2, "0") + "-" + b.padStart(2, "0");
        }
      }
      cents(r.debit);
      cents(r.credit);
      if (r.balance !== null) cents(r.balance);
      return { ...r, date };
    });
  }
  function completeTask() {
    if (rows.length && completedTask.current !== taskNumber.current) {
      completedTask.current = taskNumber.current;
      track("review_complete", {
        has_unresolved_flags: rows.some((r) => r.flags.length > 0),
        settings_applied: settingsApplied,
      });
      track("task_complete", {
        has_unresolved_flags: rows.some((r) => r.flags.length > 0),
        output_available: true,
      });
    }
  }
  async function confirm() {
    try {
      const data = normalized();
      if (!data.length) return;
      setSelected(0);
      await xlsxBytes(data, balance);
      if (!csvBytes(data, balance, delimiter).length) throw Error();
      setRows(data);
      setConfirmed(true);
      setState("complete");
      completeTask();
      end("completed");
    } catch {
      setMessage("Check amount fields, or retry export with CSV.");
      setState("export-oom");
      track("task_error", { reason: "export_failed" });
      end("failed");
    }
  }
  function save(bytes: BlobPart, name: string, type: string) {
    const u = URL.createObjectURL(new Blob([bytes], { type }));
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  async function download(kind: "csv" | "xlsx" | "qbo" | "ofx") {
    if (kind === "csv" || kind === "xlsx") lastExport.current = kind;
    let license: { reservationId: string } | undefined;
    try {
      const data = normalized();
      if (!data.length) return;

      const day = new Date().toISOString().slice(0, 10),
        stored = JSON.parse(localStorage.getItem("bsc:free-usage") || "null"),
        used = stored?.day === day ? stored.pages : 0;
      const stamp = freeJob.current;
      const already = stored?.day === day && stored.jobs?.includes(stamp);
      const pages = Math.max(1, progress.total || 1);
      const isPaidFormat = kind === "qbo" || kind === "ofx";
      const overFreeExport = !already && !paidResult.current && used + pages > FREE_DAILY_EXPORT_PAGES;
      if ((isPaidFormat || overFreeExport) && !hasPaidPlan) {
        openUpgrade(isPaidFormat ? "paid-format" : "limit");
        return;
      }
      if (isPaidFormat || overFreeExport) {
        try {
          license = await permit(
            isPaidFormat ? kind : "convert",
            pages,
            1,
            userId,
          );
        } catch {
          openUpgrade(isPaidFormat ? "paid-format" : "limit");
          return;
        }
      }
      const bytes =
        kind === "csv"
          ? csvBytes(data, balance, delimiter)
          : kind === "xlsx"
            ? await xlsxBytes(data, balance)
            : accountingBytes(data, kind, accounting);
      save(
        bytes as BlobPart,
        "statement." + kind,
        kind === "csv"
          ? "text/csv;charset=utf-8"
          : kind === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/x-ofx;charset=utf-8",
      );
      if (license)
        await api("/api/entitlements/commit", {
          reservationId: license.reservationId,
        });
      else if (!already && !paidResult.current)
        localStorage.setItem(
          "bsc:free-usage",
          JSON.stringify({
            day,
            pages: used + pages,
            jobs: [...(stored?.day === day ? stored.jobs || [] : []), stamp],
          }),
        );
      window.dispatchEvent(new Event("bsc:usage-changed"));
      setDownloaded(kind);
      if (["csv", "xlsx", "qbo", "ofx"].includes(kind)
        && base.input_source !== "sample"
        && !usabilitySubmitted.current.has(feedbackKey(kind))) {
        setUsability({ format: kind, stage: "prompt" });
      }
      if (state === "export-oom") {
        setState(confirmed ? "complete" : "warning");
        setMessage("");
      }
      completeTask();
      const exportKey = `${taskNumber.current}:${kind}`;
      const firstExport = !exportedTasks.current.has(taskNumber.current);
      exportedKeys.current.add(exportKey);
      exportedTasks.current.add(taskNumber.current);
      track("export", {
        format: kind,
        artifact_type: "transactions",
        export_kind: firstExport ? "first" : "additional",
        input_source: base.input_source,
      });
      end("completed");
    } catch {
      if (license)
        await api("/api/entitlements/release", {
          reservationId: license.reservationId,
        }).catch(() => {});
      setState("export-oom");
      setMessage(
        "Export interrupted. Your transactions are still intact. Retry export, or download CSV.",
      );
      track("task_error", { reason: "export_failed" });
    }
  }
  async function paid(action: "settings" | "report" | "batch") {
    if ((action === "report" || action === "batch") && !hasPaidPlan) {
      openUpgrade(action === "batch" ? "bulk" : "paid-format");
      return;
    }
    track("cta_click", {
      moment: action === "settings" ? "reuse" : action,
      offer_id: "pack_200_once_v2",
    });
    let p: { reservationId: string } | undefined;
    try {
      const pages = Math.max(1, progress.total);
      p = await permit(action, pages, files.length, userId);
      if (action === "settings") {
        localStorage.setItem(
          "bsc:preset",
          JSON.stringify({ balance, delimiter, dateFormat }),
        );
        setMessage("Export settings saved on this device.");
      }
      if (action === "report") {
        save(
          JSON.stringify(
            {
              pages: progress.total,
              transactions: rows.length,
              balanceCheck: balanceCheck(lines, rows),
              confirmed,
              unresolvedWarnings: rows.filter((r) => r.flags.length).length,
            },
            null,
            2,
          ),
          "review-report.json",
          "application/json",
        );
        track("export", {
          lane: "paid",
          format: "report",
          artifact_type: "review_report",
        });
      }
      await api("/api/entitlements/commit", {
        reservationId: p!.reservationId,
      });
    } catch (e) {
      if (p)
        await api("/api/entitlements/release", {
          reservationId: p.reservationId,
        }).catch(() => {});
      if (action === "report" || action === "batch" || paywallErrors.includes((e as Error).message)) {
        openUpgrade(action === "batch" ? "bulk" : "paid-format");
      } else {
        setMessage("Could not save settings right now. Your reviewed results remain available.");
      }
    }
  }
  function edit(i: number, k: keyof Transaction, v: string) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
    setConfirmed(false);
    setState("warning");
  }
  const active = rows[selected] ?? rows[0];
  const warning = rows.some((r) => r.flags.length > 0);
  const accountState = accountError
    ? "auth-error"
    : account?.remaining === 0
      ? "quota-exceeded"
      : account?.plan && account.plan !== "free"
        ? "paid"
        : signedIn
          ? "logged-in-free"
          : "anonymous";
  return (
    <>
    <section
      id="tool"
      data-clarity-mask="true"
      data-shipsite-manual-tasks=""
      className="tool-stage"
      data-state={state}
      data-account-state={accountState}
    >
      <div className="container">
        <div className="tool-heading-row">
          <h1 className="tool-h1">Bank Statement Converter</h1>
          {!signedIn && <span className="plan-status-pill">Free: 1 page/day · Browser-local</span>}
          {signedIn && (
            <span className="plan-status-pill">
              {config.tiers.find(t=>t.id===account?.plan)?.public_name || "Free"}
              {account?.remaining !== null && account?.remaining !== undefined
                ? " · " + account.remaining + " pages left"
                : ""}
            </span>
          )}
        </div>
        <p className="tool-helper-line tool-subtitle">Convert PDF bank statements to CSV or XLSX locally in your browser.</p>
        <div className="tool-shell">
          <input
            ref={input}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            data-max-bytes={MAX_FILE_BYTES}
            hidden
            onChange={(e) => choose(e.target.files)}
          />
          <div className="upload-dropzone-wrap">
            <div className="upload-mode-switch" role="group" aria-label="Single | Bulk">
              <button
                type="button"
                className={"upload-mode-btn" + (uploadMode === "single" ? " is-active" : "")}
                aria-pressed={uploadMode === "single"}
                onClick={() => setUploadMode("single")}
              >
                Single
              </button>
              <span className="upload-mode-divider" aria-hidden="true">|</span>
              <button
                type="button"
                className={"upload-mode-btn" + (uploadMode === "bulk" ? " is-active" : "")}
                aria-pressed={uploadMode === "bulk"}
                onClick={() => {
                  setUploadMode("bulk");
                  if (!hasPaidPlan) openUpgrade("bulk");
                }}
              >
                Bulk
              </button>
            </div>
            <div
              className="upload-area"
              role="button"
              tabIndex={0}
              aria-label="Upload PDF statement"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                input.current?.click();
              }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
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
              <div className="upload-center">
                <svg className="upload-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 16V4" />
                  <path d="m7 9 5-5 5 5" />
                  <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
                </svg>
                <p className="upload-guide-text">Click to upload or drag and drop</p>
                <button
                  type="button"
                  className="btn btn-primary upload-primary-btn"
                  aria-disabled={state === "processing"}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (state !== "processing") void run();
                  }}
                >
                  Convert statement
                </button>
              </div>
              <div className="upload-specs">
                <svg className="pdf-spec-icon" width="18" height="20" viewBox="0 0 18 20" fill="none" aria-hidden="true">
                  <path d="M2 1h9l5 5v13H2V1Z" fill="#ffffff" stroke="#334e68" strokeWidth="1.4" />
                  <path d="M11 1v5h5" stroke="#334e68" strokeWidth="1.4" />
                  <text x="3.2" y="15.5" fontSize="5.2" fontWeight="700" fill="#b42318">PDF</text>
                </svg>
                <span>Supported format: Text-based PDF</span>
                <span className="upload-spec-sep" aria-hidden="true">·</span>
                <span>Up to 10MB</span>
              </div>
            </div>
          </div>
          <p className="upload-trust-line">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="9" fill="#15803d" />
              <path d="m6 10.2 2.5 2.5L14 7.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Processed locally in your browser — files never leave your device</span>
          </p>
          <div className="tool-action-row">
            {files.length > 0 && (
              <button className="link-quiet" onClick={clear}>
                Clear file
              </button>
            )}
            <details style={{ marginLeft: "auto" }}>
              <summary className="link-quiet">Export options</summary>
              <div className="options">
                {(["bankId", "accountId", "currency", "intuBid"] as const).map(
                  (k) => (
                    <label key={k}>
                      {k}
                      <input
                        aria-label={k}
                        value={accounting[k]}
                        onChange={(e) =>
                          setAccounting((a) => ({ ...a, [k]: e.target.value }))
                        }
                      />
                    </label>
                  ),
                )}
                <label>
                  Date format{" "}
                  <select
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                  >
                    <option value="iso">YYYY-MM-DD</option>
                    <option value="us">MM/DD/YYYY</option>
                    <option value="uk">DD/MM/YYYY</option>
                  </select>
                </label>
                <label>
                  Delimiter{" "}
                  <select
                    value={delimiter}
                    onChange={(e) => setDelimiter(e.target.value)}
                  >
                    <option value=",">Comma</option>
                    <option value=";">Semicolon</option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={balance}
                    onChange={(e) => setBalance(e.target.checked)}
                  />{" "}
                  Include running balance column
                </label>
                <button onClick={() => void paid("settings")}>
                  Save settings
                </button>
                <button
                  onClick={async () => {
                    try {
                      const s = JSON.parse(
                        localStorage.getItem("bsc:preset") || "null",
                      );
                      if (s) {
                        const permission = await permit(
                          "settings",
                          1,
                          1,
                          userId,
                        );
                        await api("/api/entitlements/commit", {
                          reservationId: permission.reservationId,
                        });
                        setBalance(s.balance);
                        setDelimiter(s.delimiter);
                        setDateFormat(s.dateFormat);
                        setSettingsApplied(true);
                        track("settings_applied", {
                          is_second_task: taskNumber.current > 1,
                        });
                      }
                    } catch {
                      setMessage("No saved settings available.");
                    }
                  }}
                >
                  Apply saved settings
                </button>
                <button
                  onClick={() => {
                    localStorage.removeItem("bsc:preset");
                    setMessage("Saved settings cleared.");
                  }}
                >
                  Delete saved settings
                </button>
              </div>
            </details>
          </div>
          <p className="tool-helper-line">
            {rows.length
              ? "Review the extracted rows against the original PDF before exporting. Free export: 1 page/day."
              : files.length
                ? "Ready to convert. Runs locally in your browser; free export is 1 page/day."
                : "Runs locally in your browser (free export: 1 page/day); closing this tab clears unsaved data."}
          </p>
          <div aria-live="polite">
            {accountState === "quota-exceeded" && (
              <div className="status-panel status-panel--warn" data-shipsite-paywall="" data-shipsite-moment="limit" data-shipsite-offer="pack_200_once_v2" data-product="pack_200">
                <strong>Paid page quota reached</strong>
                <p>
                  Remaining: {account?.remaining}.{" "}
                  {account?.period?.end
                    ? "Restores on " +
                      new Date(account.period.end).toLocaleDateString() +
                      "."
                    : ""}{" "}
                  Free exports follow the 1 page/day allowance.
                </p>
                <a href="/pricing/" data-pricing-source="quota">View options</a>
              </div>
            )}
            {(message || accountError) && (
              <div className="status-panel status-panel--warn"
                data-shipsite-paywall={state === "quota" && paywallBlocked ? "" : undefined}
                data-shipsite-moment={state === "quota" && paywallBlocked ? "limit" : undefined}
                data-shipsite-offer={state === "quota" && paywallBlocked ? "pack_200_once_v2" : undefined}
                data-product={state === "quota" && paywallBlocked ? "pack_200" : undefined}>
                <p>
                  {message ||
                    "Account status could not be refreshed right now. Your local results remain available."}
                </p>
              </div>
            )}
            {state === "processing" && (
              <div className="status-panel">
                <strong>
                  Reading page {progress.page} of {progress.total || "..."}
                </strong>
                <div className="stage-chips">
                  <span
                    className={
                      "stage-chip " + (progress.page ? "is-done" : "is-active")
                    }
                  >
                    {progress.page ? "Done " : ""}Read PDF
                  </span>
                  <span className="stage-chip is-active">Rebuild rows</span>
                  <span className="stage-chip">Check balances</span>
                </div>
                <progress max={progress.total || 1} value={progress.page} />
                <p>
                  {progress.page && performance.now() - started.current > 1000
                    ? "About " +
                      Math.ceil(
                        (((performance.now() - started.current) /
                          progress.page) *
                          (progress.total - progress.page)) /
                          1000,
                      ) +
                      " seconds remaining"
                    : "Estimating remaining time..."}
                </p>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    epoch.current++;
                    setState(rows.length ? "warning" : "ready");
                    setPassword("");
                    end("cancelled");
                  }}
                >
                  Cancel
                </button>
                <label>
                  What&apos;s this statement for?{" "}
                  <select value={use} onChange={(e) => setUse(e.target.value)}>
                    <option value="skipped">Skip</option>
                    <option value="monthly_bookkeeping">
                      Monthly bookkeeping
                    </option>
                    <option value="catch_up_bookkeeping">
                      Catch-up bookkeeping
                    </option>
                    <option value="reconciliation">Reconciliation</option>
                    <option value="other">Other</option>
                  </select>
                </label>
              </div>
            )}
            {state === "password" && (
              <div className="status-panel">
                <strong>This PDF is password-protected</strong>
                <p>Your password is never sent to any server.</p>
                <input
                  data-clarity-mask="true"
                  type="password"
                  aria-label="Document password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button className="btn btn-primary" onClick={() => void run()}>
                  Open PDF
                </button>
                <button onClick={clear}>Cancel</button>
              </div>
            )}
            {state === "error" && (
              <button
                className="btn btn-secondary"
                onClick={() => input.current?.click()}
              >
                Choose another PDF
              </button>
            )}
            {state === "export-oom" && (
              <button
                className="btn btn-secondary"
                onClick={() => void download(lastExport.current)}
              >
                Retry export
              </button>
            )}
            {!rows.length &&
              !["processing", "password", "error"].includes(state) && (
                <div className="workbench-empty">
                  <strong>Your transaction table will appear here</strong>
                  <p>
                    Select a text-based PDF statement to extract rows, inspect
                    source coordinates, and export CSV or native XLSX.
                  </p>
                </div>
              )}
          </div>
          {batch.length > 0 && (
            <label>
              Review file{" "}
              <select
                value={batchIndex}
                onChange={(e) => {
                  const r = batch[Number(e.target.value)];
                  setBatchIndex(Number(e.target.value));
                  setProgress({ page: r.pages || 0, total: r.pages || 0 });
                  setRows(r.rows);
                  setLines(r.lines);
                  setSelected(0);
                  setConfirmed(false);
                  setMessage(r.error || "");
                }}
              >
                {batch.map((r, i) => (
                  <option key={i} value={i}>
                    {r.name}
                    {r.error ? " · failed" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {rows.length > 0 && (
            <div data-clarity-mask="true">
              <div
                className={
                  "status-panel " +
                  (confirmed ? "status-panel--ok" : "status-panel--warn")
                }
              >
                <strong>
                  {rows.length} transactions found ·{" "}
                  {confirmed ? "Ready to export" : "Review flagged rows"}
                </strong>
                <p>
                  {balanceCheck(lines, rows)}
                  {!confirmed
                    ? " · Check dates, direction and candidate rows before downloading."
                    : ""}
                </p>
              </div>
              <div className="workbench-grid">
                <div className="pane-card pane-card--source-desktop">
                  <div className="pane-header">
                    Original PDF · Page {active?.page}
                  </div>
                  {state !== "export-oom" && (
                    <PdfSource
                      file={files[batch.length ? batchIndex : 0]}
                      page={active?.page || 1}
                      password={documentPassword.current}
                      y={
                        lines.find(
                          (l) =>
                            l.page === active?.page &&
                            l.text === active?.snippet,
                        )?.y
                      }
                    />
                  )}
                  <p className="source-snippet">{active?.snippet}</p>
                </div>
                <div className="pane-card">
                  <div className="pane-header">
                    Extracted Transaction Table · Editable
                  </div>
                  <div className="tx-table-wrap">
                    <table className="tx-table">
                      <thead>
                        <tr>
                          {[
                            "Date",
                            "Description",
                            "Debit",
                            "Credit",
                            ...(balance ? ["Balance"] : []),
                          ].map((k) => (
                            <th key={k}>{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr
                            key={i}
                            className={r.flags.length ? "is-flagged" : ""}
                            onClick={() => setSelected(i)}
                          >
                            {(
                              [
                                "date",
                                "description",
                                "debit",
                                "credit",
                                ...(balance ? ["balance"] : []),
                              ] as const
                            ).map((k) => (
                              <td key={k}>
                                <input
                                  aria-label={k + " row " + (i + 1)}
                                  value={r[k] ?? ""}
                                  onChange={(e) =>
                                    edit(
                                      i,
                                      k as keyof Transaction,
                                      e.target.value,
                                    )
                                  }
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="tx-mobile-cards">
                    {rows.map((r, i) => (
                      <div className="tx-mobile-card" key={i}>
                        {(
                          [
                            "date",
                            "description",
                            "debit",
                            "credit",
                            ...(balance ? ["balance"] : []),
                          ] as const
                        ).map((k) => (
                          <label className="tx-mobile-row" key={k}>
                            {k}
                            <input
                              aria-label={k + " mobile row " + (i + 1)}
                              value={r[k] ?? ""}
                              onChange={(e) =>
                                edit(i, k as keyof Transaction, e.target.value)
                              }
                            />
                          </label>
                        ))}
                        <details>
                          <summary>Original PDF · Page {r.page}</summary>
                          <p className="tx-mobile-snippet">{r.snippet}</p>
                        </details>
                      </div>
                    ))}
                  </div>
                  <div className="export-bar">
                    <button
                      className="link-quiet"
                      onClick={() => void confirm()}
                    >
                      {confirmed
                        ? "Rows and direction confirmed"
                        : warning
                          ? "Continue with warnings"
                          : "Confirm rows and direction"}
                    </button>
                    <div className="download-actions">
                      <button
                        className="btn btn-secondary"
                        onClick={() => void download("csv")}
                      >
                        Download CSV
                      </button>
                      <button
                        className="btn btn-primary"
                        onClick={() => void download("xlsx")}
                      >
                        Download XLSX
                      </button>
                    </div>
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
                      {usability.stage === "prompt" ? <>
                        <span className="usability-prompt">Downloaded <strong>statement.{usability.format}</strong> — did it open and calculate properly?</span>
                        <div className="usability-actions">
                          <button type="button" className="usability-btn usability-btn--yes" onClick={() => submitUsability(true)}>Opens &amp; calculates</button>
                          <button type="button" className="usability-btn usability-btn--no" onClick={() => setUsability({ ...usability, stage: "reasons" })}>Couldn't use it</button>
                          <button type="button" className="link-quiet usability-dismiss" onClick={() => { setUsability(null); setDownloaded(""); }}>Dismiss</button>
                        </div>
                      </> : usability.stage === "reasons" ? <>
                        <div className="usability-reasons-head">
                          <span className="usability-prompt">Optional — what went wrong with <strong>statement.{usability.format}</strong>?</span>
                          <div className="usability-reasons-meta">
                            <button type="button" className="link-quiet" onClick={() => submitUsability(false, "unspecified")}>Skip reason</button>
                            <button type="button" className="link-quiet" onClick={() => setUsability({ ...usability, stage: "prompt" })}>Cancel</button>
                          </div>
                        </div>
                        <div className="usability-chips" role="group" aria-label="Issue reasons">
                          {([
                            ["Columns or formatting broke", "wrong_columns"],
                            ["Missing or split rows", "missing_rows"],
                            ["Wrong signs or dates", "wrong_signs_or_dates"],
                            ["Won't open or formulas fail", "wont_open_or_formula"],
                            ["Other issue", "other"],
                          ] as const).map(([label, reason]) => <button key={reason} type="button" className="usability-chip" onClick={() => submitUsability(false, reason)}>{label}</button>)}
                        </div>
                      </> : usability.usable ? <>
                        <span className="usability-prompt">Thanks — noted that your <strong>{usability.format.toUpperCase()}</strong> opened and calculated properly.</span>
                        <button type="button" className="link-quiet usability-dismiss" onClick={() => { setUsability(null); setDownloaded(""); }}>Dismiss</button>
                      </> : <>
                        <span className="usability-prompt">Thanks for letting us know. Your rows stay editable above to adjust and re-export.</span>
                        <div className="usability-actions">
                          <a className="link-quiet" href="/contact/">Report a layout issue</a>
                          <button type="button" className="link-quiet usability-dismiss" onClick={() => { setUsability(null); setDownloaded(""); }}>Dismiss</button>
                        </div>
                      </>}
                    </div>
                  )}
                </div>
              </div>
              {rows.length > 0 && (
                <div className="accounting-actions paid-export-group">
                  <div className="paid-export-buttons">
                    <button
                      type="button"
                      className="btn paid-format-btn"
                      onClick={() => void download("qbo")}
                    >
                      <LockIcon />
                      <span>Download QBO</span>
                      <span className="paid-badge">Paid</span>
                    </button>
                    <button
                      type="button"
                      className="btn paid-format-btn"
                      onClick={() => void download("ofx")}
                    >
                      <LockIcon />
                      <span>Download OFX</span>
                      <span className="paid-badge">Paid</span>
                    </button>
                    <button
                      type="button"
                      className="btn paid-format-btn"
                      onClick={() => void paid("report")}
                    >
                      <LockIcon />
                      <span>Download review report</span>
                      <span className="paid-badge">Paid</span>
                    </button>
                  </div>
                  <span className="paid-export-note">
                    Paid formats unlock with the $10 / 200-page pack or a subscription. Accounting exports use the account details in Export options.
                  </span>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
      <UpgradeCard
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={upgradeReason}
        packHref="/api/pay/checkout?plan=pack_200"
        subscriptionOptions={config.tiers
          .filter((tier) => tier.id !== "free" && tier.id !== "pack_200")
          .map((tier) => ({ id: tier.id, name: tier.public_name || tier.id, href: `/api/pay/checkout?plan=${tier.id}` }))}
      />
    </section>
    <section className="statement-demo-section" aria-labelledby="statement-demo-title">
      <div className="statement-demo-inner">
        <h2 id="statement-demo-title">See how it works in 30 seconds</h2>
        <div className="statement-demo-frame">
          <video
            controls
            playsInline
            preload="metadata"
            src="/media/bank-demo-v2.mp4"
            poster="/demo/bank-statement-converter-demo-poster.webp"
            aria-label="30 second bank statement converter demonstration"
          />
        </div>
      </div>
    </section>
    </>
  );
}
