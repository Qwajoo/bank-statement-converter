"use client";

import { useState } from "react";
import P0Tool from "../p0/P0Tool";
import { SiteEvents } from "../SiteEvents";

type DemoRow = {
  date: string;
  description: string;
  debit: string;
  credit: string;
  balance: string;
};

const initialDemoRows: DemoRow[] = [
  {
    date: "2026-11-02",
    description: "CLIENT RETAINER DEPOSIT",
    debit: "",
    credit: "3400.00",
    balance: "4650.00",
  },
  {
    date: "2026-11-05",
    description: "CLOUD HOSTING INVOICE #4421",
    debit: "412.50",
    credit: "",
    balance: "4237.50",
  },
  {
    date: "2026-11-11",
    description: "OFFICE SUPPLIES WAREHOUSE",
    debit: "145.90",
    credit: "",
    balance: "4091.60",
  },
];

function toCents(value: string): number {
  const parsed = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function formatCents(value: number): string {
  return (value / 100).toFixed(2);
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function csvLine(row: DemoRow, delimiter: string): string {
  return [row.date, row.description, row.debit, row.credit, row.balance]
    .map(csvCell)
    .join(delimiter);
}

const brandMark = (
  <svg
    className="brand-mark"
    viewBox="0 0 64 64"
    width="28"
    height="28"
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" fill="#B4235A" />
    <path
      d="M19 15h15.5c5.8 0 10 3.4 10 8.5 0 3.4-1.9 6.1-5 7.3 4.1 1.1 6.5 4.2 6.5 8.4 0 5.6-4.5 9.8-10.8 9.8H19V15zm8 6.5v7h6.8c2.4 0 4-1.4 4-3.5s-1.6-3.5-4-3.5H27zm0 13.5v7.5h7.6c2.7 0 4.5-1.5 4.5-3.8 0-2.5-1.7-3.7-4.5-3.7H27z"
      fill="#FFFFFF"
    />
  </svg>
);

function SiteHeader() {
  const links = (
    <>
      <a href="/bank-statement-to-excel/">Excel</a>
      <a href="/bank-statement-to-csv/" aria-current="page">
        CSV
      </a>
      <a href="/guides/pdf-bank-statement-to-excel/">Guide</a>
      <a href="/for-bookkeepers/">Bookkeepers</a>
      <a href="/pricing/">Pricing</a>
      <a href="/methodology/">Methodology</a>
    </>
  );
  return (
    <header className="site-header p0-header">
      <div className="p0-container p0-header-inner">
        <a
          className="brand p0-brand"
          href="/"
          aria-label="Bank Statement Converter"
        >
          {brandMark}
          <span>Bank Statement Converter</span>
        </a>
        <nav className="p0-nav" aria-label="Primary">
          {links}
        </nav>
        <details className="p0-mobile-nav">
          <summary>Menu</summary>
          <nav aria-label="Mobile navigation">{links}</nav>
        </details>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer p0-footer">
      <div className="p0-container footer-inner">
        <span>Bank Statement Converter · Runs locally in your browser</span>
        <nav className="footer-links" aria-label="Footer">
          <a href="/">Converter</a>
          <a href="/pricing/">Pricing</a>
          <a href="/methodology/">Methodology</a>
          <a href="/contact/">Contact</a>
          <a href="/privacy/">Privacy</a>
          <a href="/terms/">Terms</a>
          <a href="/security/">Security</a>
          <a href="/refunds/">Refunds</a>
        </nav>
        <button
          type="button"
          className="link-quiet cookie-settings-trigger"
          data-cookie-settings
        >
          Cookie Settings
        </button>
      </div>
    </footer>
  );
}

function RelatedLinks() {
  return (
    <div className="p0-related">
      <h2>Related pages</h2>
      <ul>
        <li>
          <a href="/">Bank statement converter home</a>
        </li>
        <li>
          <a href="/bank-statement-to-excel/">Bank statement to Excel</a>
        </li>
        <li>
          <a href="/bank-statement-to-csv/">Bank statement to CSV</a>
        </li>
        <li>
          <a href="/guides/pdf-bank-statement-to-excel/">
            PDF bank statement to Excel guide
          </a>
        </li>
        <li>
          <a href="/for-bookkeepers/">For bookkeepers</a>
        </li>
        <li>
          <a href="/methodology/">How conversions are checked</a>
        </li>
        <li>
          <a href="/security/">File security model</a>
        </li>
        <li>
          <a href="/pricing/">Compare plans</a>
        </li>
      </ul>
    </div>
  );
}

const existingLimits = (
  <ul>
    <li>
      Works with selectable-text English PDF statements. Scanned image PDFs,
      phone photos, and OCR are not supported in this release; download the
      original digital statement from your bank portal instead.
    </li>
    <li>
      Password-protected PDFs use a local prompt. The password is never sent or
      stored, and the tool never bypasses document encryption. Never enter your
      online-banking credentials.
    </li>
    <li>
      A wrong password, damaged PDF, or blank PDF shows a recoverable message so
      you can choose another file without reloading the page.
    </li>
    <li>
      Layouts vary by bank. Uncertain dates, ambiguous debit/credit direction,
      and balance mismatches are shown as warnings rather than silently changed.
      Balance checks are unavailable when opening and closing balances are
      missing.
    </li>
    <li>
      QBO/OFX export, multi-file batch conversion, saved settings reuse, and
      standalone review reports are listed in the product plan as paid workflow
      capabilities. This page does not present them as available in this
      release; they require plan and production verification. Single-file UTF-8
      CSV and native XLSX export are the outputs supported here.
    </li>
  </ul>
);

export default function BankStatementToCsvPage() {
  const [demoRows, setDemoRows] = useState<DemoRow[]>(initialDemoRows);
  const [openingBalance, setOpeningBalance] = useState("1250.00");
  const [delimiter, setDelimiter] = useState<"," | ";">(",");

  function editRow(index: number, key: keyof DemoRow, value: string) {
    setDemoRows((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    );
  }

  const debitCents = demoRows.reduce((sum, row) => sum + toCents(row.debit), 0);
  const creditCents = demoRows.reduce((sum, row) => sum + toCents(row.credit), 0);
  const expectedClosingCents =
    toCents(openingBalance) + creditCents - debitCents;
  const lastBalanceCents = toCents(demoRows[demoRows.length - 1]?.balance ?? "");
  const differenceCents = lastBalanceCents - expectedClosingCents;
  const mappedRow = demoRows[1] ?? demoRows[0];

  const headerLine = ["Date", "Description", "Debit", "Credit", "Balance"]
    .map(csvCell)
    .join(delimiter);
  const fullCsvPreview = [
    headerLine,
    ...demoRows.map((row) => csvLine(row, delimiter)),
  ].join("\n");

  return (
    <div className="p0-page" data-p0-route="csv">
      <SiteHeader />
      <main id="main">
        <section
          className="p0-tool-section"
          id="tool"
          aria-labelledby="p0-h1"
        >
          <div className="p0-container">
            <div className="p0-hero">
              <p className="p0-eyebrow">LOCAL CONVERSION · UTF-8 CSV</p>
              <h1 id="p0-h1" className="p0-h1">
                Bank statement to CSV
              </h1>
              <p className="p0-lede">
                Convert a selectable-text English bank PDF to UTF-8 CSV locally:
                preview rows, pick a delimiter, and download.
              </p>
            </div>
            <P0Tool
              route="/bank-statement-to-csv/"
              format="csv"
              ctaLabel="Convert to CSV"
            />
          </div>
        </section>
        <section className="p0-content">
          <div className="p0-container">
            <article className="p0-article">
              <section
                className="p0-section"
                aria-labelledby="worked-export-csv-row"
              >
                <p className="p0-kicker">FIELD-BY-FIELD EXPORT</p>
                <h2 id="worked-export-csv-row">
                  Worked export: one PDF transaction mapped field by field to
                  the downloaded CSV row
                </h2>
                <p>
                  For a PDF bank statement to CSV workflow, one printed line on
                  the statement becomes one delimited record in the downloaded
                  file. A bank statement to CSV export keeps Date, Description,
                  Debit, Credit, and (when enabled) Balance in a fixed order.
                  When you convert bank statement to CSV output above, the PDF
                  page and source snippet stay in the review screen so you can
                  verify the mapping before saving.
                </p>
                <div className="p0-content-table-wrap">
                  <table className="p0-content-table">
                    <thead>
                      <tr>
                        <th scope="col">PDF source field</th>
                        <th scope="col">CSV column</th>
                        <th scope="col">Value from the worked row</th>
                        <th scope="col">What to check</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Printed transaction date (05/11/2026 in the PDF)</td>
                        <td>Date</td>
                        <td>{mappedRow.date}</td>
                        <td>
                          Uses YYYY-MM-DD by default; MM/DD/YYYY and DD/MM/YYYY
                          are selectable in export settings.
                        </td>
                      </tr>
                      <tr>
                        <td>Description text on the transaction line</td>
                        <td>Description</td>
                        <td>{mappedRow.description}</td>
                        <td>
                          Commas or embedded quotes inside a description stay
                          inside one quoted field.
                        </td>
                      </tr>
                      <tr>
                        <td>Debit column on the statement (money out)</td>
                        <td>Debit</td>
                        <td>{mappedRow.debit || "(empty)"}</td>
                        <td>Stays in Debit, not negated and not merged with Credit.</td>
                      </tr>
                      <tr>
                        <td>Credit column on the statement (money in)</td>
                        <td>Credit</td>
                        <td>{mappedRow.credit || "(empty — no credit on this row)"}</td>
                        <td>An unused direction is written as an empty quoted field.</td>
                      </tr>
                      <tr>
                        <td>Running balance printed beside the row</td>
                        <td>Balance</td>
                        <td>{mappedRow.balance}</td>
                        <td>Included when “Include running balance column” is on.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="p0-example">
                  <div className="p0-example-head">
                    <strong>The same worked row as it lands in statement.csv</strong>
                    <span className="p0-badge">Reuses editable example below</span>
                  </div>
                  <pre className="p0-code">{csvLine(mappedRow, ",")}</pre>
                </div>
                <p>
                  Every CSV field is quoted and the file is UTF-8 with a leading
                  byte-order mark. Edit the second demo row in the next section
                  and this line updates too — or{" "}
                  <a href="#tool">choose your own PDF in the converter above</a>.
                  If you arrived searching for “pdf to csv bank statement” tools,
                  this field order is what to compare against your bank’s PDF
                  columns.
                </p>
              </section>

              <section
                className="p0-section"
                aria-labelledby="reconciliation-check-csv"
              >
                <p className="p0-kicker">RECONCILIATION CHECK</p>
                <h2 id="reconciliation-check-csv">
                  Reconciliation check before download: compare exported debit,
                  credit and balance
                </h2>
                <p>
                  Before you download, add up the exported Debit column and the
                  exported Credit column separately, then test opening balance +
                  credits − debits against the closing balance on the statement.
                  The check line in the tool reports Matched, a specific balance
                  difference, or Balance check unavailable when opening or
                  closing balances are missing — it never rewrites a balance to
                  force a match.
                </p>
                <div className="p0-example">
                  <div className="p0-example-head">
                    <strong>Editable three-row example reused from our conversion demos</strong>
                    <span className="p0-badge">Editable arithmetic check</span>
                  </div>
                  <p className="p0-example-note">
                    Illustrative figures, not customer data or a verified
                    download. Edit any cell to see debit, credit, and closing
                    balance totals recompute, then run the same check on your
                    statement in{" "}
                    <a href="#tool">the converter at the top of this page</a>.
                  </p>
                  <div className="p0-example-body">
                    <p>
                      <label>
                        Opening balance for this example{" "}
                        <input
                          className="p0-input"
                          aria-label="Example opening balance"
                          inputMode="decimal"
                          value={openingBalance}
                          onChange={(e) => setOpeningBalance(e.target.value)}
                        />
                      </label>
                    </p>
                  </div>
                  <div className="p0-content-table-wrap">
                    <table className="p0-content-table">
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
                          <th scope="col" className="num">
                            Balance
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {demoRows.map((row, index) => (
                          <tr key={index}>
                            <td>
                              <input
                                className="p0-input"
                                aria-label={`Example date row ${index + 1}`}
                                value={row.date}
                                onChange={(e) =>
                                  editRow(index, "date", e.target.value)
                                }
                              />
                            </td>
                            <td>
                              <input
                                className="p0-input"
                                aria-label={`Example description row ${index + 1}`}
                                value={row.description}
                                onChange={(e) =>
                                  editRow(index, "description", e.target.value)
                                }
                              />
                            </td>
                            <td className="num">
                              <input
                                className="p0-input"
                                aria-label={`Example debit row ${index + 1}`}
                                inputMode="decimal"
                                value={row.debit}
                                onChange={(e) =>
                                  editRow(index, "debit", e.target.value)
                                }
                              />
                            </td>
                            <td className="num">
                              <input
                                className="p0-input"
                                aria-label={`Example credit row ${index + 1}`}
                                inputMode="decimal"
                                value={row.credit}
                                onChange={(e) =>
                                  editRow(index, "credit", e.target.value)
                                }
                              />
                            </td>
                            <td className="num">
                              <input
                                className="p0-input"
                                aria-label={`Example balance row ${index + 1}`}
                                inputMode="decimal"
                                value={row.balance}
                                onChange={(e) =>
                                  editRow(index, "balance", e.target.value)
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="p0-csv-stats">
                  <div className="p0-csv-stat">
                    <span>Exported debit total</span>
                    <strong>{formatCents(debitCents)}</strong>
                  </div>
                  <div className="p0-csv-stat">
                    <span>Exported credit total</span>
                    <strong>{formatCents(creditCents)}</strong>
                  </div>
                  <div className="p0-csv-stat">
                    <span>Opening + credits − debits</span>
                    <strong>{formatCents(expectedClosingCents)}</strong>
                  </div>
                  <div className="p0-csv-stat">
                    <span>Last Balance vs expected</span>
                    <strong>
                      {formatCents(lastBalanceCents)} (diff{" "}
                      {formatCents(differenceCents)})
                    </strong>
                  </div>
                </div>
                <p className="p0-formula">
                  {differenceCents === 0
                    ? `Matched on this example: ${formatCents(toCents(openingBalance))} opening + ${formatCents(creditCents)} credits − ${formatCents(debitCents)} debits = ${formatCents(lastBalanceCents)} closing.`
                    : `Difference of ${formatCents(Math.abs(differenceCents))}: the last Balance is ${formatCents(lastBalanceCents)} but opening + credits − debits gives ${formatCents(expectedClosingCents)}. Check debit/credit direction and missing rows against the PDF.`}
                </p>
                <ul>
                  <li>
                    <strong>Compare after download as well.</strong> Import the CSV
                    into a scratch sheet and sum the Debit and Credit columns; if a
                    sum is zero or short, an amount imported as text rather than a
                    number.
                  </li>
                  <li>
                    <strong>Keep direction columns separate.</strong> Summing
                    Debit and Credit into one unsigned total hides whether a row
                    moved money in or out.
                  </li>
                </ul>
              </section>

              <section
                className="p0-section"
                aria-labelledby="spreadsheet-ledger-import-recipes"
              >
                <p className="p0-kicker">IMPORT RECIPES</p>
                <h2 id="spreadsheet-ledger-import-recipes">
                  Spreadsheet and ledger import recipes: exact settings for
                  comma versus semicolon
                </h2>
                <p>
                  The exporter writes a comma by default and can write a
                  semicolon instead from Export options. Pick the delimiter in
                  the tool to match what your spreadsheet or ledger expects; a
                  mismatch — not a broken file — is why a whole row lands in one
                  column.
                </p>
                <div className="p0-content-table-wrap">
                  <table className="p0-content-table">
                    <thead>
                      <tr>
                        <th scope="col">Target setting</th>
                        <th scope="col">Comma CSV (tool default)</th>
                        <th scope="col">Semicolon CSV</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Tool export option</td>
                        <td>Export options → Delimiter → Comma</td>
                        <td>Export options → Delimiter → Semicolon</td>
                      </tr>
                      <tr>
                        <td>Microsoft Excel (Data → From Text/CSV)</td>
                        <td>
                          File Origin: <code>65001: Unicode (UTF-8)</code>;
                          Delimiter: <strong>Comma</strong>
                        </td>
                        <td>
                          File Origin: <code>65001: Unicode (UTF-8)</code>;
                          Delimiter: <strong>Semicolon</strong>
                        </td>
                      </tr>
                      <tr>
                        <td>Google Sheets (File → Import → Upload)</td>
                        <td>Separator type: <strong>Comma</strong></td>
                        <td>
                          Separator type: <strong>Custom</strong> → enter{" "}
                          <code>;</code>
                        </td>
                      </tr>
                      <tr>
                        <td>LibreOffice Calc Text Import</td>
                        <td>
                          Character set: <code>Unicode (UTF-8)</code>;
                          Separated by: <strong>Comma</strong>
                        </td>
                        <td>
                          Character set: <code>Unicode (UTF-8)</code>;
                          Separated by: <strong>Semicolon</strong>
                        </td>
                      </tr>
                      <tr>
                        <td>Decimal and thousands separators</td>
                        <td>
                          Decimal separator: period (<code>.</code>); exported
                          amounts carry no thousands separator.
                        </td>
                        <td>
                          Same period decimal separator — a semicolon-delimited
                          file still uses dot decimals, so do not set comma as
                          the decimal symbol.
                        </td>
                      </tr>
                      <tr>
                        <td>Ledger / bookkeeping CSV column mapping</td>
                        <td colSpan={2}>
                          Map <code>Date</code> → Date,{" "}
                          <code>Description</code> → Description/Payee,{" "}
                          <code>Debit</code> → Money out (or Debits), and{" "}
                          <code>Credit</code> → Money in (or Credits). If the
                          ledger accepts only one signed Amount column, create
                          it in your spreadsheet as <code>Credit − Debit</code>{" "}
                          first (or map signed Amount only if your ledger\'s
                          template specifies the sign convention). Never map
                          both Debit and Credit onto the same Amount field.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="p0-action-row">
                  <button
                    type="button"
                    className="p0-quiet"
                    aria-pressed={delimiter === ","}
                    onClick={() => setDelimiter(",")}
                  >
                    Preview comma CSV
                  </button>
                  <button
                    type="button"
                    className="p0-quiet"
                    aria-pressed={delimiter === ";"}
                    onClick={() => setDelimiter(";")}
                  >
                    Preview semicolon CSV
                  </button>
                </div>
                <pre className="p0-code">{fullCsvPreview}</pre>
                <p>
                  Check the import preview before clicking Import or Load: the
                  header should split into Date, Description, Debit, Credit, and
                  Balance, with 412.50 sitting in Debit alone on the second row.
                  Already-opened files that landed in one column can be re-split
                  with the matching text-to-columns delimiter instead of retyped.
                </p>
              </section>

              <section
                className="p0-section"
                aria-labelledby="handoff-xlsx-quickbooks"
              >
                <p className="p0-kicker">NEXT-STEP HANDOFF</p>
                <h2 id="handoff-xlsx-quickbooks">
                  Handoff to native XLSX or QuickBooks formats when the next step
                  is formulas or bookkeeping
                </h2>
                <p>
                  CSV is a plain-text exchange format: every value imports as
                  text until the target application parses it. Choose your next
                  format by what happens after the download rather than
                  converting twice by habit.
                </p>
                <div className="p0-branch-grid">
                  <div className="p0-branch">
                    <h3>Next step is formulas, sorting, and totals</h3>
                    <p>
                      Hand off to a native XLSX workbook so amounts are stored
                      as numeric cells and dates as real date cells. Use the
                      XLSX download offered in the converter or follow the{" "}
                      <a href="/bank-statement-to-excel/">native XLSX workflow</a>
                      . Keep CSV when you are feeding scripts, data pipelines,
                      or a tool that asks specifically for delimited text.
                    </p>
                  </div>
                  <div className="p0-branch">
                    <h3>Next step is QuickBooks bookkeeping</h3>
                    <p>
                      Do not rename a <code>.csv</code> file to{" "}
                      <code>.qbo</code> — QuickBooks expects a genuine QBO/OFX
                      container or its own mapped CSV import. Use a CSV bank
                      import profile with the Debit/Credit mapping above, or
                      follow our{" "}
                      <a href="/bank-statement-to-qbo/">
                        bank statement to QBO guide
                      </a>{" "}
                      for the checked QBO route and its plan requirements.
                    </p>
                  </div>
                </div>
                <p>
                  Whichever format you hand off, keep the original PDF beside it
                  and carry over any unresolved row warnings in your review
                  notes rather than treating a converted file as reconciled by
                  default. Return to{" "}
                  <a href="#tool">the converter above</a> to re-run export
                  settings without retyping rows.
                </p>
              </section>

              <section className="p0-section" aria-labelledby="csv-format">
                <p className="p0-kicker">CSV FORMAT</p>
                <h2 id="csv-format">What the CSV export contains</h2>
                <p>
                  The exporter writes UTF-8 with a leading byte-order mark and consistent
                  columns: <strong>Date</strong>, <strong>Description</strong>,{" "}
                  <strong>Debit</strong>, <strong>Credit</strong>, and optionally{" "}
                  <strong>Balance</strong>. Every field is quoted, embedded quotes are
                  doubled, and commas or line breaks stay inside quoted fields.
                </p>
                <ul>
                  <li>
                    <strong>Formula-injection protection:</strong> cells that begin with
                    spreadsheet formula characters are prefixed with an apostrophe, while
                    plain negative numbers keep their minus sign.
                  </li>
                  <li>
                    <strong>Date order:</strong> choose YYYY-MM-DD (default), MM/DD/YYYY,
                    or DD/MM/YYYY in the folded export settings. Ambiguous source dates
                    stay flagged as warnings.
                  </li>
                  <li>
                    <strong>Delimiter:</strong> comma or semicolon, chosen in the folded
                    export settings.
                  </li>
                </ul>
                <div className="p0-example">
                  <div className="p0-example-head">
                    <strong>CSV output structure</strong>
                    <span className="p0-badge">Illustrative example</span>
                  </div>
                  <p className="p0-example-note">
                    Sample formatting only — not a customer statement. Actual rows,
                    encoding, and warnings come from the PDF you convert above.
                  </p>
                  <pre className="p0-code">{`"Date","Description","Debit","Credit","Balance"
"2026-11-02","CLIENT RETAINER DEPOSIT","","3400.00","4650.00"
"2026-11-05","CLOUD HOSTING INVOICE #4421","412.50","","4237.50"
"2026-11-11","OFFICE SUPPLIES WAREHOUSE","145.90","","4091.60"`}</pre>
                </div>
                <p>
                  The fields mirror the transaction table in the live preview, so you can
                  compare the CSV against the original PDF before opening it in another
                  tool.
                </p>
              </section>

              <section className="p0-section" aria-labelledby="csv-one-column">
                <p className="p0-kicker">IMPORT FIX</p>
                <h2 id="csv-one-column">Why did the whole transaction open in one column?</h2>
                <p>
                  When a downloaded statement.csv opens and every value lands in a single
                  column, the file itself is intact — the application you opened it with
                  split each row on the wrong delimiter. This page exports with a comma
                  (default) or a semicolon; if your spreadsheet expects the other one, it
                  keeps the whole row in one cell instead of splitting it into the Date,
                  Description, Debit, Credit, and Balance columns.
                </p>
                <p>
                  The fix is to re-split, not to retype: re-export here with the other
                  delimiter, or run your target application’s text-to-columns step on
                  that first column using the delimiter you selected under Export
                  settings. This differs from a related issue covered on the{" "}
                  <a href="/">bank statement converter home</a> page: descriptions that
                  contain commas stay inside one quoted field by design — it is a
                  mismatched delimiter, not an unquoted comma, that puts the entire row
                  in one column.
                </p>
              </section>

              <section className="p0-section" aria-labelledby="csv-delimiter-preview">
                <p className="p0-kicker">IMPORT PREVIEW</p>
                <h2 id="csv-delimiter-preview">Match the delimiter in the import preview</h2>
                <p>
                  Most spreadsheet and table tools show a preview while importing: the
                  rows divided into columns before anything is committed. Use it. Choose
                  the same delimiter you set in the folded Export settings above — comma
                  or semicolon — and confirm the preview splits the header row into
                  Date, Description, Debit, Credit, and Balance. If the preview shows
                  one wide column, switch the delimiter in the import dialog rather than
                  importing first and cleaning up afterwards.
                </p>
              </section>

              <section className="p0-section" aria-labelledby="csv-amount-balance">
                <p className="p0-kicker">BEFORE YOU TRUST THE TOTALS</p>
                <h2 id="csv-amount-balance">Check the amount and balance</h2>
                <p>
                  After the columns split correctly, compare the imported rows with the
                  live preview and the original PDF. The row count should match the
                  transaction count shown above, and the running Balance column should
                  still step from the opening to the closing balance in the same order.
                </p>
                <ul>
                  <li>
                    Amounts that import as text — a value carrying a currency symbol or
                    a thousands comma, or stray spaces around the digits — drop out of
                    sums and counts. Check the cell type before relying on a total.
                  </li>
                  <li>
                    An empty Credit cell beside a Debit value is normal, not a missing
                    zero. If a count comes back short of the rows you can see, compare
                    the import against the original statement — spaces, empty values,
                    and text-formatted amounts are the usual causes — instead of
                    treating missing values as zeros.
                  </li>
                  <li>
                    Read the balance check line in the tool before exporting; a reported
                    difference is shown, never silently corrected, and should be traced
                    back to the source PDF.
                  </li>
                </ul>
                <p>
                  Prefer a spreadsheet with working formulas? Follow the{" "}
                  <a href="/guides/pdf-bank-statement-to-excel/">
                    pdf bank statement to excel
                  </a>{" "}
                  guide for the full conversion workflow. Moving into QuickBooks instead? Our{" "}
                  <a href="/bank-statement-to-qbo/">bank statement to qbo</a>{" "}
                  walkthrough explains the checked handoff from statement rows to a QBO file.
                </p>
              </section>

              <section className="p0-section" aria-labelledby="csv-or-xlsx">
                <p className="p0-kicker">OUTPUT CHOICE</p>
                <h2 id="csv-or-xlsx">CSV or native XLSX?</h2>
                <div className="p0-content-table-wrap">
                  <table className="p0-content-table">
                    <thead>
                      <tr>
                        <th scope="col">What you need</th>
                        <th scope="col">Suggested output</th>
                        <th scope="col">Why</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Generic text exchange, scripts, or table import</td>
                        <td>
                          <strong>UTF-8 CSV (this page)</strong>
                        </td>
                        <td>
                          Simple quoted columns with predictable headers and encoding.
                        </td>
                      </tr>
                      <tr>
                        <td>Excel formulas, sorting, and real date cells</td>
                        <td>
                          <a href="/bank-statement-to-excel/">Native XLSX</a>
                        </td>
                        <td>
                          Amounts are numbers and dates are date cells instead of text.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p>
                  Still comparing tools before you export? See how our converter
                  stacks up against other{" "}
                  <a href="/bank-statement-to-excel-software/">
                    bank statement to excel software
                  </a>{" "}
                  options.
                </p>
              </section>

              <section className="p0-section" aria-labelledby="csv-review">
                <p className="p0-kicker">REVIEW REMINDERS</p>
                <h2 id="csv-review">Check these before you export</h2>
                <ul>
                  <li>
                    Compare the extracted row count with the statement period and page
                    count; open flagged rows to inspect their source PDF page.
                  </li>
                  <li>
                    Check date order and debit/credit direction on every row marked with
                    a warning. Warnings are visible but never block export.
                  </li>
                  <li>
                    Review the balance check line: Matched, a specific difference, or
                    Balance check unavailable when opening or closing balances are
                    missing. A difference is not corrected automatically.
                  </li>
                  <li>
                    CSV output is a conversion result, not an audit opinion and not a
                    replacement for the original PDF.
                  </li>
                </ul>
              </section>

              <section className="p0-section" aria-labelledby="csv-steps">
                <p className="p0-kicker">FIVE STEPS</p>
                <h2 id="csv-steps">Five steps to a clean CSV</h2>
                <ol>
                  <li>
                    Download the original English text-based PDF statement rather than a
                    screenshot or phone photo.
                  </li>
                  <li>
                    Select the PDF in the tool above; the browser reads its text
                    coordinates locally.
                  </li>
                  <li>
                    If the PDF is password-protected, enter the document password in the
                    local prompt. The password is not sent or stored.
                  </li>
                  <li>
                    Review the transaction rows, source pages, date and direction
                    warnings, and the balance check.
                  </li>
                  <li>
                    Download the CSV and open it in your target table or script to
                    confirm the row count, headers, and quoted descriptions.
                  </li>
                </ol>
              </section>

              <section className="p0-section" aria-labelledby="csv-limits">
                <p className="p0-kicker">HONEST LIMITS</p>
                <h2 id="csv-limits">Failure branches and supported inputs</h2>
                <p>
                  Descriptions are preserved inside quoted fields, including commas and
                  line breaks. Unusual bank-specific line wrapping should still be
                  compared with the source PDF before you rely on the CSV.
                </p>
                {existingLimits}
              </section>

              <RelatedLinks />
            </article>
          </div>
        </section>
      </main>
      <SiteFooter />
      <SiteEvents />
    </div>
  );
}
