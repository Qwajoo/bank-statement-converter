import { Fragment, type ReactNode } from "react";
import P0Tool, { type P0Format } from "./p0/P0Tool";
import { SiteEvents } from "./SiteEvents";
import { p0GuideExpansions, p0RouteInfo, type P0Key } from "@/lib/p0";

const toolConfig: Record<
  P0Key,
  { format: P0Format; ctaLabel: string; bookkeepers?: boolean }
> = {
  excel: { format: "xlsx", ctaLabel: "Convert to Excel" },
  csv: { format: "csv", ctaLabel: "Convert to CSV" },
  guide: { format: "xlsx", ctaLabel: "Convert to Excel" },
  "guide-excel": { format: "xlsx", ctaLabel: "Convert to Excel" },
  "guide-tally": { format: "csv", ctaLabel: "Convert to CSV" },
  bookkeepers: {
    format: "csv",
    ctaLabel: "Convert to CSV",
    bookkeepers: true,
  },
  software: { format: "xlsx", ctaLabel: "Convert to Excel" },
};

const hero = {
  excel: {
    eyebrow: "LOCAL CONVERSION · NATIVE XLSX",
    lede:
      "Convert a text-based bank statement PDF into a real XLSX workbook. Read the file in your browser, review each transaction against its source page, then download a spreadsheet with numeric amounts and real date cells.",
  },
  csv: {
    eyebrow: "LOCAL CONVERSION · UTF-8 CSV",
    lede:
      "Convert a text-selectable English bank statement PDF to a UTF-8 CSV in your browser, choosing a comma or semicolon delimiter and previewing the transaction columns before you download.",
  },
  guide: {
    eyebrow: "CONVERSION GUIDE · NATIVE XLSX",
    lede:
      "Follow this five-step workflow for text-based English bank statement PDFs, review each flagged row against its source page, and convert your file locally in the browser.",
  },
  bookkeepers: {
    eyebrow: "BOOKKEEPER WORKFLOW · REVIEWABLE CSV & XLSX",
    lede:
      "Turn a client’s selectable-text PDF statement into a reviewable transaction table. Keep the source page beside each row, check balance differences, and export CSV or native XLSX from the browser.",
  },
  "guide-excel": {
    eyebrow: "CONVERSION GUIDE · STEP BY STEP",
    lede:
      "Turn a text-based PDF statement into a checked Excel workbook in five steps, free and without an account. Review each extracted row against its source page before you download.",
  },
  "guide-tally": {
    eyebrow: "CONVERSION GUIDE · CSV ROUTE",
    lede:
      "There is no Tally XML export on this site; the working route is a local PDF-to-CSV conversion followed by an import you verify in TallyPrime.",
  },
  software: {
    eyebrow: "SOFTWARE COMPARISON · BROWSER-LOCAL",
    lede:
      "Choose a text-based English PDF below to convert locally to XLSX or CSV; comparison answers are below the tool.",
  },
} as const;

const boundary =
  "Works with selectable-text English PDFs read in your browser. Scanned image PDFs, phone photos, and OCR are not supported in this release.";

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
      d="M19 15h15.5c5.8 0 10 3.4 10 8.5 0 3.4-1.9 6.1-5 7.3 4.1 1.1 6.5 4.2 6.5 8.4 0 5.6-4.5 9.8-10.8 9.8H19V15zm8 6.5v7h6.8c2.4 0 4-1.4 4-3.5s-1.6-3.5-4-3.5H27zm0 13.5v7.5h7.6c2.7 0 4.5-1.5 4.5-3.8 0-2.2-1.8-3.7-4.5-3.7H27z"
      fill="#FFFFFF"
    />
  </svg>
);

function SiteHeader({ active }: { active: P0Key }) {
  const nav = [
    { key: "excel" as const, label: "Excel" },
    { key: "csv" as const, label: "CSV" },
    { key: "guide" as const, label: "Guide" },
    { key: "bookkeepers" as const, label: "Bookkeepers" },
  ];
  const links = (
    <>
      {nav.map((item) => (
        <a
          key={item.key}
          href={p0RouteInfo[item.key].path}
          aria-current={active === item.key ? "page" : undefined}
        >
          {item.label}
        </a>
      ))}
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

function ExcelContent() {
  return (
    <article className="p0-article">
      <section className="p0-section" aria-labelledby="why-xlsx">
        <p className="p0-kicker">NATIVE XLSX OUTPUT</p>
        <h2 id="why-xlsx">Can Excel add up your debits?</h2>
        <p>
          Yes, when the amounts are stored as numbers. A native XLSX workbook
          keeps each amount in a numeric cell and each ISO date in a real Excel
          date cell, so SUM and COUNT work without cleaning text first. The
          export writes a single <strong>Transactions</strong> worksheet whose
          first row holds the headers <strong>Date</strong>,{" "}
          <strong>Description</strong>, <strong>Debit</strong>,{" "}
          <strong>Credit</strong> (plus <strong>Balance</strong> when that
          export setting is on), and transaction data starts in row 2. A
          tab-separated text file renamed to <code>.xls</code> only looks like a
          spreadsheet; formulas and date sorting often break.
        </p>
        <div className="p0-example">
          <div className="p0-example-head">
            <strong>Three illustrative demo rows in the Transactions sheet</strong>
            <span className="p0-badge">Illustrative example</span>
          </div>
          <p className="p0-example-note">
            Illustrative demo rows for explanation only — not customer data and
            not a record from a downloaded workbook. They show one credit of
            3,400.00 and two debits of 412.50 and 145.90; your real rows come
            from the PDF you select above.
          </p>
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
                <tr>
                  <td>2026-11-02</td>
                  <td>CLIENT RETAINER DEPOSIT</td>
                  <td className="num" />
                  <td className="num">3,400.00</td>
                  <td className="num">4,650.00</td>
                </tr>
                <tr>
                  <td>2026-11-05</td>
                  <td>CLOUD HOSTING INVOICE #4421</td>
                  <td className="num">412.50</td>
                  <td className="num" />
                  <td className="num">4,237.50</td>
                </tr>
                <tr>
                  <td>2026-11-11</td>
                  <td>OFFICE SUPPLIES WAREHOUSE</td>
                  <td className="num">145.90</td>
                  <td className="num" />
                  <td className="num">4,091.60</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <p>
          If these three demo rows were exported in this order, the header row
          is row 1, the deposit is row 2, and the two demo debits sit in cells{" "}
          <strong>C3</strong> and <strong>C4</strong> of the Debit column.
          Selecting exactly that same range in the spreadsheet gives:
        </p>
        <p className="p0-formula">
          =SUM(C3:C4) → 558.40&nbsp;&nbsp;·&nbsp;&nbsp;=COUNT(C3:C4) → 2
        </p>
        <ul>
          <li>
            <strong>This is an arithmetic demonstration on the demo rows, not a
            verified download.</strong> 412.50 + 145.90 = 558.40, and COUNT of
            the same range is 2. The exported workbook has not been recalculated
            here, so after you download your own file, run the check in Excel
            before relying on the total.
          </li>
          <li>
            <strong>Text amounts drop out of totals.</strong> A value carrying a
            thousands comma or a currency symbol, or stray spaces around the
            digits, can end up as text; it then fails to join a SUM and is not
            counted by COUNT.
          </li>
          <li>
            <strong>Blanks are not zeros.</strong> An empty Credit cell next to
            a Debit is normal, but if COUNT comes back short of the number of
            transactions you expect, go back to the original PDF: look for
            missed rows, review the row warnings, and check whether the cell
            holds text instead of a number.
          </li>
          <li>
            Do not fill unconfirmed amounts with zeros to make a total match,
            and do not assume every amount in a converted statement is
            calculation-ready without a quick review.
          </li>
        </ul>
        <p>
          The default columns are <strong>Date</strong>,{" "}
          <strong>Description</strong>, <strong>Debit</strong>,{" "}
          <strong>Credit</strong>, and <strong>Balance</strong>. The Balance
          column can be excluded in the folded export settings. Amounts use
          tabular numerals in the live preview.{" "}
          <a href="/bank-statement-to-csv/">
            Need a plain-text format instead? Compare the UTF-8 CSV workflow.
          </a>{" "}
          New to the workflow? The{" "}
          <a href="/guides/pdf-bank-statement-to-excel/">
            pdf bank statement to excel
          </a>{" "}
          guide walks through the whole conversion. If your next step is a
          QuickBooks import rather than a spreadsheet, review our{" "}
          <a href="/csv-to-qbo-converter/">csv to qbo converter</a>{" "}
          page for QBO export steps and format options.
        </p>
      </section>

      <section className="p0-section" aria-labelledby="review-xlsx-rows">
        <p className="p0-kicker">ROW-LEVEL REVIEW</p>
        <h2 id="review-xlsx-rows">Review every row against its source page</h2>
        <p>
          Each extracted row keeps its original PDF page number and source line.
          Select a row in the live preview to see where it came from, and open
          the original page preview when you want to compare the printed
          layout.
        </p>
        <ul>
          <li>
            <strong>Date warnings:</strong> an ambiguous date order or missing
            year stays flagged until you check it.
          </li>
          <li>
            <strong>Debit/credit direction warnings:</strong> ambiguous signs
            are marked instead of silently reassigned.
          </li>
          <li>
            <strong>Balance check:</strong> when your statement includes opening
            and closing balances, the tool compares opening + credits − debits
            with the closing balance and shows any difference. If those balances
            are missing, it reports that the balance check is unavailable.
          </li>
          <li>
            <strong>Warnings do not block export:</strong> you can still download
            the workbook, and the reminder remains visible in the result and
            export status.
          </li>
        </ul>
      </section>

      <section className="p0-section" aria-labelledby="xlsx-or-csv">
        <p className="p0-kicker">OUTPUT CHOICE</p>
        <h2 id="xlsx-or-csv">XLSX or CSV?</h2>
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
                <td>Excel formulas, sorting, and real date cells</td>
                <td>
                  <strong>Native XLSX (this page)</strong>
                </td>
                <td>
                  Amounts are stored as numbers and dates as date cells, ready
                  to calculate.
                </td>
              </tr>
              <tr>
                <td>Generic text exchange, scripts, or table import</td>
                <td>
                  <a href="/bank-statement-to-csv/">UTF-8 CSV</a>
                </td>
                <td>
                  Simple delimited columns that many tools can read without
                  spreadsheet-specific typing.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="p0-section" aria-labelledby="excel-steps">
        <p className="p0-kicker">FIVE STEPS</p>
        <h2 id="excel-steps">Five steps to a clean workbook</h2>
        <ol>
          <li>
            Download the original, selectable-text PDF statement from your bank
            portal instead of a screenshot or phone photo.
          </li>
          <li>Choose the PDF in the tool above; it is read in browser memory.</li>
          <li>
            If the file is password-protected, enter the document password in
            the local prompt. Never enter your online-banking login.
          </li>
          <li>
            Review the rows, source pages, warnings, and balance check result;
            edit any value that needs correcting against the original PDF.
          </li>
          <li>
            Download the XLSX file and confirm the row count, numeric amounts,
            and date cells in Excel or a compatible spreadsheet.
          </li>
        </ol>
      </section>

      <section className="p0-section" aria-labelledby="excel-limits">
        <p className="p0-kicker">HONEST LIMITS</p>
        <h2 id="excel-limits">Supported inputs and honest limits</h2>
        {existingLimits}
        <p>
          Read <a href="/methodology/">how conversions are checked</a>,{" "}
          <a href="/security/">the file security model</a>, or{" "}
          <a href="/pricing/">compare plans</a> before you rely on an export for
          bookkeeping or filing.
        </p>
      </section>

      <RelatedLinks />
    </article>
  );
}

function CsvContent() {
  return (
    <article className="p0-article">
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
  );
}

function GuideContent() {
  return (
    <article className="p0-article">
      <section className="p0-section" aria-labelledby="before-start">
        <p className="p0-kicker">BEFORE YOU START</p>
        <h2 id="before-start">Check the file first</h2>
        <p>
          This guide covers text-based English bank statement PDFs. It does not
          create, edit, or generate bank statements, and it does not process
          scanned images in this release.
        </p>
        <ul className="p0-checklist">
          <li>
            Download the original digital statement from your bank portal rather
            than printing and photographing it.
          </li>
          <li>
            Open the PDF in a viewer and select a transaction word. If no text
            can be selected, the file is a scanned image or photo and needs the
            digital original instead.
          </li>
          <li>
            Keep the original PDF beside the export so you can reconcile any
            flagged row later.
          </li>
        </ul>
      </section>

      <section className="p0-section" aria-labelledby="guide-steps">
        <p className="p0-kicker">WORKFLOW</p>
        <h2 id="guide-steps">Five-step conversion workflow</h2>
        <div className="p0-step-grid">
          <div className="p0-step">
            <span className="p0-step-num">Step 01</span>
            <h3>Download the original PDF</h3>
            <p>
              Get the digital statement with selectable text from your bank
              portal.
            </p>
          </div>
          <div className="p0-step">
            <span className="p0-step-num">Step 02</span>
            <h3>Confirm selectable text</h3>
            <p>
              Select a transaction word in a PDF viewer. If nothing selects, use
              the scanned-file branch below.
            </p>
          </div>
          <div className="p0-step">
            <span className="p0-step-num">Step 03</span>
            <h3>Open the local converter</h3>
            <p>
              Choose the PDF above. The file is read in browser memory; a
              password-protected file asks for the document password locally.
            </p>
          </div>
          <div className="p0-step">
            <span className="p0-step-num">Step 04</span>
            <h3>Review every flagged item</h3>
            <p>
              Open the source page for a row, check dates, debit/credit
              direction, candidate rows, and opening/closing balance math.
            </p>
          </div>
          <div className="p0-step">
            <span className="p0-step-num">Step 05</span>
            <h3>Export and verify</h3>
            <p>
              Download native XLSX or UTF-8 CSV, then confirm the row count,
              dates, and amounts in your spreadsheet.
            </p>
          </div>
        </div>
      </section>

      <section className="p0-section" aria-labelledby="worked-example">
        <p className="p0-kicker">WORKED EXAMPLE</p>
        <h2 id="worked-example">How the balance check reads</h2>
        <div className="p0-example">
          <div className="p0-example-head">
            <strong>Opening + credits − debits = closing</strong>
            <span className="p0-badge">Illustrative example</span>
          </div>
          <p className="p0-example-note">
            Worked numbers from a sample layout — not customer data and not a
            real statement. Your file produces its own rows and check result.
          </p>
          <div className="p0-example-body">
            <p className="p0-formula">
              1,250.00 opening + 3,400.00 credits − 618.40 debits = 4,031.60
              closing
            </p>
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
                  <tr>
                    <td>2026-11-02</td>
                    <td>CLIENT RETAINER DEPOSIT</td>
                    <td className="num" />
                    <td className="num">3,400.00</td>
                    <td className="num">4,650.00</td>
                  </tr>
                  <tr>
                    <td>2026-11-05</td>
                    <td>CLOUD HOSTING INVOICE #4421</td>
                    <td className="num">412.50</td>
                    <td className="num" />
                    <td className="num">4,237.50</td>
                  </tr>
                  <tr>
                    <td>2026-11-11</td>
                    <td>OFFICE SUPPLIES WAREHOUSE</td>
                    <td className="num">145.90</td>
                    <td className="num" />
                    <td className="num">4,091.60</td>
                  </tr>
                  <tr>
                    <td>2026-11-18</td>
                    <td>MONTHLY BANK FEE</td>
                    <td className="num">60.00</td>
                    <td className="num" />
                    <td className="num">4,031.60</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <p>
          When opening and closing balances are present, the tool shows{" "}
          <strong>Balance check: Matched</strong> or a specific{" "}
          <strong>Balance difference</strong> amount. If the statement lacks
          those balances, it shows <strong>Balance check unavailable</strong>.
          It does not rewrite a balance to force a match.
        </p>
      </section>

      <section className="p0-section" aria-labelledby="troubleshooting">
        <p className="p0-kicker">FAILURE BRANCHES</p>
        <h2 id="troubleshooting">When conversion does not go cleanly</h2>
        <div className="p0-branch-grid">
          <div className="p0-branch">
            <h3>Scanned image or phone photo</h3>
            <p>
              No selectable text is found and OCR is not available in this
              release. Return to the bank portal, download the original digital
              PDF, and choose it again.
            </p>
          </div>
          <div className="p0-branch">
            <h3>Password-protected PDF</h3>
            <p>
              Enter the document password in the local prompt. It is never sent
              or stored and never bypasses encryption. A wrong password can be
              retried or replaced with another PDF; never enter online-banking
              credentials.
            </p>
          </div>
          <div className="p0-branch">
            <h3>Damaged or blank PDF</h3>
            <p>
              The tool shows a recoverable failure and keeps the file picker
              available so you can select a valid PDF without reloading.
            </p>
          </div>
          <div className="p0-branch">
            <h3>Uncertain date or debit/credit sign</h3>
            <p>
              The row is flagged as a warning and nothing is guessed silently.
              Check it against the source page, edit if needed, and export with
              the reminder visible.
            </p>
          </div>
          <div className="p0-branch">
            <h3>Balance mismatch</h3>
            <p>
              The difference is shown with the source rows, not auto-corrected.
              You can still export while keeping the warning in view.
            </p>
          </div>
          <div className="p0-branch">
            <h3>No transaction rows found</h3>
            <p>
              If the PDF has text but no readable transaction rows, the tool says
              the layout is not yet readable instead of showing an empty success
              table. Try another statement export from the bank portal.
            </p>
          </div>
        </div>
      </section>

      <section className="p0-section" aria-labelledby="what-not-to-do">
        <p className="p0-kicker">BOUNDARIES</p>
        <h2 id="what-not-to-do">What not to do</h2>
        <ul>
          <li>Do not upload online-banking login information; only the PDF document password is used locally.</li>
          <li>Do not treat a scanned image or phone photo as a selectable-text statement.</li>
          <li>Do not judge an Excel file by its extension; confirm amounts and dates are stored as values.</li>
          <li>Do not skip row warnings and treat the table as an audit conclusion or financial advice.</li>
        </ul>
        <p>
          QBO/OFX export, batch conversion, saved settings reuse, and standalone
          review reports are planned paid workflow items listed in the product
          plan; this guide does not claim they are available without plan and
          production verification. See <a href="/bank-statement-to-excel/">the Excel output details</a>,{" "}
          <a href="/bank-statement-to-csv/">the CSV workflow</a>, or{" "}
          <a href="/for-bookkeepers/">the bookkeeper workflow</a>.
        </p>
      </section>

      <RelatedLinks />
    </article>
  );
}

function BookkeepersContent() {
  return (
    <article className="p0-article">
      <section className="p0-section" aria-labelledby="monthly-workflow">
        <p className="p0-kicker">MONTHLY WORKFLOW</p>
        <h2 id="monthly-workflow">A repeatable monthly conversion routine</h2>
        <p>
          This is a conversion and review utility, not accounting advice, an
          audit opinion, or a bank-affiliated service. It is built for
          bookkeepers who receive client PDFs and need a reviewable transaction
          table before the monthly bookkeeping work.
        </p>
        <ol>
          <li>
            <strong>Collect original digital PDFs.</strong> Ask each client for
            the statement downloaded from the bank portal, not a screenshot or
            photo. This release converts one file per run; multi-file batch is a
            planned paid workflow item, not verified here.
          </li>
          <li>
            <strong>Convert locally.</strong> Select the PDF above. Password
            handling stays inside the browser, and the file bytes are not sent
            to a server.
          </li>
          <li>
            <strong>Review the ledger.</strong> Check the row count, source page
            for each row, debit/credit direction, wrapped descriptions, and
            opening/closing balance math.
          </li>
          <li>
            <strong>Send flagged rows back to the source.</strong> Date warnings,
            direction warnings, candidate rows, and balance differences remain
            visible so you can compare them with the client’s original PDF before
            delivery.
          </li>
          <li>
            <strong>Deliver CSV or native XLSX.</strong> Keep the original PDF
            alongside the export as the reconciliation reference.
          </li>
        </ol>
      </section>

      <section className="p0-section" aria-labelledby="bookkeeper-fields">
        <p className="p0-kicker">DELIVERY FIELDS</p>
        <h2 id="bookkeeper-fields">Bookkeeper review fields</h2>
        <div className="p0-example">
          <div className="p0-example-head">
            <strong>What a reviewed ledger looks like</strong>
            <span className="p0-badge">Illustrative example</span>
          </div>
          <p className="p0-example-note">
            Illustrative example only — not client data. The{" "}
            <strong>Review</strong> column is a page example for your own
            notes; the exported CSV/XLSX columns are Date, Description, Debit,
            Credit, and Balance.
          </p>
          <div className="p0-content-table-wrap">
            <table className="p0-content-table p0-bookkeeper-example">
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
                  <th scope="col">Review</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>2026-11-02</td>
                  <td>CLIENT RETAINER DEPOSIT</td>
                  <td className="num" />
                  <td className="num">3,400.00</td>
                  <td className="num">4,650.00</td>
                  <td>Source page checked</td>
                </tr>
                <tr>
                  <td>2026-11-05</td>
                  <td>CLOUD HOSTING INVOICE #4421</td>
                  <td className="num">412.50</td>
                  <td className="num" />
                  <td className="num">4,237.50</td>
                  <td>Debit sign checked</td>
                </tr>
                <tr>
                  <td>2026-11-11</td>
                  <td>OFFICE SUPPLIES WAREHOUSE</td>
                  <td className="num">145.90</td>
                  <td className="num" />
                  <td className="num">4,091.60</td>
                  <td>Pending client category</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="p0-section" aria-labelledby="review-checklist">
        <p className="p0-kicker">REVIEW CHECKLIST</p>
        <h2 id="review-checklist">Before you send a converted file</h2>
        <ul className="p0-checklist">
          <li>Compare the transaction row count with the statement period and page count.</li>
          <li>Open the source PDF page for any flagged row and confirm the date order.</li>
          <li>Confirm debit/credit direction on rows marked with direction warnings.</li>
          <li>
            Read the balance check line as Matched, a specific difference, or
            unavailable; never present a difference as reconciled.
          </li>
          <li>Check descriptions that wrap across lines or pages against the original PDF.</li>
          <li>Export CSV or native XLSX and keep the original PDF beside it for handoff.</li>
        </ul>
      </section>

      <section className="p0-section" aria-labelledby="client-data">
        <p className="p0-kicker">CLIENT DATA & PRIVACY</p>
        <h2 id="client-data">Client files stay in the browser</h2>
        <p>
          PDF text extraction, password handling, transaction review, and CSV or
          XLSX generation run inside the browser tab. Document passwords are
          used only to unlock the local PDF copy; they are not transmitted or
          stored, and the tool never bypasses encryption. Account and billing
          data are separate from statement content. Read the{" "}
          <a href="/security/">file security model</a> and{" "}
          <a href="/methodology/">conversion methodology</a> for the full
          boundary.
        </p>
        <p>
          Bank Statement Converter is an independent tool and is not affiliated
          with any bank, Excel, QuickBooks, or Xero. Exports are suitable for
          later cleanup or import preparation; they are not a direct
          accounting-software integration and this release does not generate
          QBO or OFX files.
        </p>
      </section>

      <section className="p0-section" aria-labelledby="plan-boundaries">
        <p className="p0-kicker">PLAN BOUNDARIES</p>
        <h2 id="plan-boundaries">What is available in this workflow</h2>
        <div className="p0-content-table-wrap">
          <table className="p0-content-table">
            <thead>
              <tr>
                <th scope="col">Capability</th>
                <th scope="col">Status on this page</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Single-file local conversion with CSV and native XLSX export</td>
                <td>Available in the tool above (free 5 pages/day allowance).</td>
              </tr>
              <tr>
                <td>Local password prompt and source-page review</td>
                <td>Available in the tool above.</td>
              </tr>
              <tr>
                <td>Multi-file batch, saved settings reuse, QBO/OFX export, standalone review reports</td>
                <td>
                  Listed in the product plan as paid workflow capabilities; not
                  verified as available in this release. Check{" "}
                  <a href="/pricing/">current plans</a> before relying on them.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <a href="/bank-statement-to-excel/">See the Excel workflow</a>,{" "}
          <a href="/bank-statement-to-csv/">see the CSV workflow</a>, or read{" "}
          <a href="/guides/pdf-bank-statement-to-excel/">
            the step-by-step conversion guide
          </a>
          . When a client handoff needs QuickBooks import preparation instead of
          a spreadsheet, see the{" "}
          <a href="/csv-to-qbo-converter/">csv to qbo converter</a>{" "}
          route for its separate QBO workflow.
        </p>
      </section>

      <RelatedLinks />
    </article>
  );
}

function SoftwareCompareContent() {
  return (
    <article className="p0-article">
      <section className="p0-section" aria-labelledby="software-comparison-table">
        <p className="p0-kicker">HONEST COMPARISON</p>
        <h2 id="software-comparison-table">Bank statement to Excel software options compared</h2>
        <p>
          The right choice depends on what kind of file you have and whether it
          may leave your device. This converter is a browser-local option for
          digital, text-based English statements. It is not an OCR scanner, and
          its limits are stated plainly below. You can also read about{" "}
          <a href="/bank-statement-to-excel/">converting bank statements to Excel</a>{" "}
          or{" "}
          <a href="/bank-statement-to-csv/">exporting bank statements to CSV</a>.
        </p>
        <div className="p0-content-table-wrap">
          <table className="p0-content-table">
            <thead>
              <tr>
                <th scope="col">Option</th>
                <th scope="col">Input types and scan support</th>
                <th scope="col">Do files leave your device?</th>
                <th scope="col">Export formats</th>
                <th scope="col">Review and balance checks</th>
                <th scope="col">Pricing / free limits</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>This browser-local converter</strong> (free tool above)</td>
                <td>Selectable-text English PDFs only. Scanned PDFs, OCR, and phone photos are <strong>not</strong> supported.</td>
                <td>No statement upload: PDF text extraction, password handling, review, and export run in browser memory.</td>
                <td>Native XLSX and UTF-8 CSV (comma or semicolon). No QBO, QIF, or OFX export in this release.</td>
                <td>Editable rows, source PDF page and line, date/direction warnings, and opening + credits − debits vs closing check.</td>
                <td>Free allowance of 5 pages/day. Paid options beyond that are listed on <a href="/pricing/">pricing</a>.</td>
              </tr>
              <tr>
                <td><strong>Cloud upload converters</strong></td>
                <td>Many read digital PDFs and some advertise scan OCR; supported formats and languages vary by vendor — check the vendor’s own specification.</td>
                <td>Yes: your PDF is uploaded to the provider’s servers. Retention, deletion, and training policies depend on that provider.</td>
                <td>Often XLSX and CSV; some providers also offer accounting formats such as QBO/OFX. Confirm on the vendor’s page.</td>
                <td>Varies widely. Look for row-level editing, confidence or warning flags, and reconciliation against opening/closing balances.</td>
                <td>Varies: free trials, page caps, or subscriptions. Verify current limits and prices on the vendor’s own pricing page.</td>
              </tr>
              <tr>
                <td><strong>Desktop converter software</strong></td>
                <td>Check per product: some handle digital PDFs only, while others bundle OCR for scans. OCR accuracy still needs review.</td>
                <td>Usually processed on your own computer when the software runs offline, but confirm that the specific product does not use cloud processing.</td>
                <td>Depends on the license and edition; check for genuine XLSX rather than renamed text files, plus CSV and any accounting formats you need.</td>
                <td>Check whether the app shows the original PDF beside extracted rows and flags uncertain values or balance gaps.</td>
                <td>Typically a paid license, subscription, or page-based credit model; compare the vendor’s stated terms.</td>
              </tr>
              <tr>
                <td><strong>Manual spreadsheet entry</strong></td>
                <td>Anything a human can read: digital PDFs, scans, or photos. There is no software OCR limit, only your reading time.</td>
                <td>No conversion service receives the file from you; the statement stays wherever you already open it.</td>
                <td>Whatever your spreadsheet saves (XLSX, CSV, and others).</td>
                <td>Fully manual. You control every value, but typing errors are common; reconcile opening + credits − debits against closing yourself.</td>
                <td>No per-page converter fee; costs your time and whatever spreadsheet software you use.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <strong>A verified competitor example — DocuClipper:</strong> DocuClipper
          states that it reads digital PDFs, scans, and phone photos and offers
          QBO, QIF, and OFX accounting exports. We are citing only those stated
          capabilities; check DocuClipper’s own site for its current privacy
          terms, pricing, and limits. If you need scanned-PDF or phone-photo
          input, or native QBO/QIF/OFX accounting exports, this page’s converter
          is not the right tool for that job.
        </p>
      </section>

      <section className="p0-section" aria-labelledby="scans-and-privacy">
        <p className="p0-kicker">SCANS &amp; FILE PRIVACY</p>
        <h2 id="scans-and-privacy">Can it read scanned statements, and does the PDF get uploaded?</h2>
        <ul>
          <li>
            <strong>Scanned PDFs and phone photos here: no.</strong> Our converter
            reads selectable text coordinates in English-language PDFs. If you
            cannot select a transaction word in a PDF viewer, our tool cannot
            read that file — there is no OCR in this release. Download the
            original digital PDF from your bank portal instead.
          </li>
          <li>
            <strong>Files stay on your device with this tool.</strong> Your PDF is
            read in browser memory and is not sent to a server for parsing.
            Document passwords for locked PDFs are used only locally to open
            the file, are never sent or stored, and never bypass encryption.
          </li>
          <li>
            <strong>Cloud converters trade privacy for reach.</strong> Uploading
            to a cloud service can buy OCR for scans or accounting-format
            exports, but the statement leaves your device. Read that
            provider’s data-retention and deletion policy before uploading
            financial records.
          </li>
        </ul>
      </section>

      <section className="p0-section" aria-labelledby="exports-and-limits">
        <p className="p0-kicker">OUTPUTS, CHECKS &amp; LIMITS</p>
        <h2 id="exports-and-limits">Exports, balance review, and free limits</h2>
        <p>
          This converter exports a native OpenXML <strong>XLSX</strong> workbook
          with numeric amount cells and real date cells, plus{" "}
          <strong>UTF-8 CSV</strong> with proper quoting and comma or semicolon
          delimiters — details on the{" "}
          <a href="/bank-statement-to-excel/">Excel export page</a> and{" "}
          <a href="/bank-statement-to-csv/">CSV export page</a>. It does not
          export QBO, QIF, or OFX in this release. Each extracted row keeps its
          PDF page and source line and stays editable. Ambiguous dates, unclear
          debit/credit signs, and balance mismatches appear as warnings rather
          than silent corrections; when opening or closing balances are
          missing, the tool reports that the balance check is unavailable.
        </p>
        <p>
          The free allowance is <strong>5 pages per day</strong>, tracked on
          your device. Beyond that allowance, conversion requires a verified
          paid entitlement; see <a href="/pricing/">current plans and pricing</a>{" "}
          rather than assuming an unlisted quota. QBO/OFX export, batch
          conversion, saved settings reuse, and standalone review reports are
          listed in the product plan as paid workflow capabilities and are not
          claimed as verified here. For how our checks work, read{" "}
          <a href="/methodology/">our conversion methodology</a>.
        </p>
      </section>

      <section className="p0-section" aria-labelledby="software-worked-example">
        <p className="p0-kicker">WORKED EXAMPLE &amp; EDITABLE TABLE</p>
        <h2 id="software-worked-example">Recompute a three-transaction balance check</h2>
        <div className="p0-example">
          <div className="p0-example-head">
            <strong>Opening 1,250.00 + credits 3,400.00 − debits 558.40 = closing 4,091.60</strong>
            <span className="p0-badge">Illustrative example</span>
          </div>
          <p className="p0-example-note">
            Illustrative figures, not customer data or a real statement
            download. The two debits (412.50 and 145.90) sum to 558.40, and
            1,250.00 + 3,400.00 − 558.40 = 4,091.60 — an exact match with the
            closing balance. The inputs below are editable so you can try the
            rows yourself; to run a live balance check that updates from a real
            PDF, use <a href="#tool">the converter at the top of this page</a>.
          </p>
          <div className="p0-content-table-wrap">
            <table className="p0-content-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col" className="num">Debit</th>
                  <th scope="col" className="num">Credit</th>
                  <th scope="col" className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><input className="p0-input" aria-label="Example date 1" defaultValue="2026-11-02" /></td>
                  <td><input className="p0-input" aria-label="Example description 1" defaultValue="CLIENT RETAINER DEPOSIT" /></td>
                  <td><input className="p0-input" aria-label="Example debit 1" inputMode="decimal" defaultValue="" /></td>
                  <td><input className="p0-input" aria-label="Example credit 1" inputMode="decimal" defaultValue="3400.00" /></td>
                  <td><input className="p0-input" aria-label="Example balance 1" inputMode="decimal" defaultValue="4650.00" /></td>
                </tr>
                <tr>
                  <td><input className="p0-input" aria-label="Example date 2" defaultValue="2026-11-05" /></td>
                  <td><input className="p0-input" aria-label="Example description 2" defaultValue="CLOUD HOSTING INVOICE #4421" /></td>
                  <td><input className="p0-input" aria-label="Example debit 2" inputMode="decimal" defaultValue="412.50" /></td>
                  <td><input className="p0-input" aria-label="Example credit 2" inputMode="decimal" defaultValue="" /></td>
                  <td><input className="p0-input" aria-label="Example balance 2" inputMode="decimal" defaultValue="4237.50" /></td>
                </tr>
                <tr>
                  <td><input className="p0-input" aria-label="Example date 3" defaultValue="2026-11-11" /></td>
                  <td><input className="p0-input" aria-label="Example description 3" defaultValue="OFFICE SUPPLIES WAREHOUSE" /></td>
                  <td><input className="p0-input" aria-label="Example debit 3" inputMode="decimal" defaultValue="145.90" /></td>
                  <td><input className="p0-input" aria-label="Example credit 3" inputMode="decimal" defaultValue="" /></td>
                  <td><input className="p0-input" aria-label="Example balance 3" inputMode="decimal" defaultValue="4091.60" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <p>
          Want to test a real statement instead of demo figures?{" "}
          <a href="#tool">Choose a selectable-text PDF in the local converter above</a>{" "}
          or return to the <a href="/">bank statement converter home page</a>.
        </p>
      </section>

      <RelatedLinks />
    </article>
  );
}

function GuideText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const linkPattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let cursor = 0;

  for (const match of text.matchAll(linkPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      nodes.push(
        <Fragment key={`text-${cursor}`}>{text.slice(cursor, index)}</Fragment>
      );
    }
    const href = match[2];
    if (
      href.startsWith("/") ||
      href.startsWith("#") ||
      href.startsWith("https://")
    ) {
      nodes.push(
        <a key={`link-${index}`} href={href}>
          {match[1]}
        </a>
      );
    } else {
      nodes.push(
        <Fragment key={`literal-${index}`}>{match[0]}</Fragment>
      );
    }
    cursor = index + match[0].length;
  }

  if (cursor < text.length) {
    nodes.push(<Fragment key="text-end">{text.slice(cursor)}</Fragment>);
  }

  return <>{nodes}</>;
}

function GuideExpansionContent({
  routeKey,
}: {
  routeKey: "guide-excel" | "guide-tally";
}) {
  const guide = p0GuideExpansions[routeKey];

  return (
    <article className="p0-article">
      {guide.sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="p0-section"
          aria-labelledby={`${section.id}-heading`}
        >
          <h2 id={`${section.id}-heading`}>{section.title}</h2>
          {section.body.split(/\n{2,}/).map((paragraph, index) => (
            <p key={`${section.id}-p-${index}`}>
              <GuideText text={paragraph} />
            </p>
          ))}
          {section.steps && (
            <ol>
              {section.steps.map((step) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p>
                    <GuideText text={step.body} />
                  </p>
                </li>
              ))}
            </ol>
          )}
          {section.items && (
            <ul>
              {section.items.map((item) => (
                <li key={item.title}>
                  <strong>
                    <GuideText text={item.title} />
                  </strong>{" "}
                  <GuideText text={item.body} />
                </li>
              ))}
            </ul>
          )}
          {section.table && (
            <div className="p0-content-table-wrap">
              <table className="p0-content-table">
                {section.table.caption && (
                  <caption>{section.table.caption}</caption>
                )}
                <thead>
                  <tr>
                    {section.table.columns.map((column) => (
                      <th key={column} scope="col">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row, rowIndex) => (
                    <tr key={`${section.id}-row-${rowIndex}`}>
                      {row.cells.map((cell, cellIndex) => (
                        <td
                          key={`${section.id}-cell-${rowIndex}-${cellIndex}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      <section
        id="guide-faq"
        className="p0-section"
        aria-labelledby="guide-faq-heading"
      >
        <p className="p0-kicker">FREQUENTLY ASKED QUESTIONS</p>
        <h2 id="guide-faq-heading">Frequently asked questions</h2>
        {guide.faq.map((entry) => (
          <div key={entry.question}>
            <h3>
              <GuideText text={entry.question} />
            </h3>
            <p>
              <GuideText text={entry.answer} />
            </p>
          </div>
        ))}
      </section>

      <section
        className="p0-section"
        aria-labelledby="guide-continue-heading"
      >
        <h2 id="guide-continue-heading">Continue with related tools and guides</h2>
        <ul>
          {guide.ctas.map((cta) => (
            <li key={`${cta.href}-${cta.label}`}>
              <a href={cta.href}>{cta.label}</a>
            </li>
          ))}
        </ul>
      </section>

      <RelatedLinks />
    </article>
  );
}

export default function P0RoutePage({ routeKey }: { routeKey: P0Key }) {
  const info = p0RouteInfo[routeKey];
  const copy = hero[routeKey];
  const config = toolConfig[routeKey];
  return (
    <div className="p0-page" data-p0-route={routeKey}>
      <SiteHeader active={routeKey} />
      <main id="main">
        <section
          className="p0-tool-section"
          id="tool"
          aria-labelledby="p0-h1"
        >
          <div className="p0-container">
            <div className="p0-hero">
              <p className="p0-eyebrow">{copy.eyebrow}</p>
              <h1 id="p0-h1" className="p0-h1">
                {info.h1}
              </h1>
              <p className="p0-lede">{copy.lede}</p>
              {routeKey !== "software" && (
                <p className="p0-boundary">{boundary}</p>
              )}
            </div>
            <P0Tool
              route={info.path as
                | "/bank-statement-to-excel/"
                | "/bank-statement-to-csv/"
                | "/guides/pdf-bank-statement-to-excel/"
                | "/for-bookkeepers/"}
              format={config.format}
              ctaLabel={config.ctaLabel}
              bookkeepers={config.bookkeepers}
            />
          </div>
        </section>
        <section className="p0-content">
          <div className="p0-container">
            {routeKey === "excel" && <ExcelContent />}
            {routeKey === "csv" && <CsvContent />}
            {routeKey === "guide" && <GuideContent />}
            {routeKey === "guide-excel" && (
              <GuideExpansionContent routeKey="guide-excel" />
            )}
            {routeKey === "guide-tally" && (
              <GuideExpansionContent routeKey="guide-tally" />
            )}
            {routeKey === "bookkeepers" && <BookkeepersContent />}
            {routeKey === "software" && <SoftwareCompareContent />}
          </div>
        </section>
      </main>
      <SiteFooter />
      <SiteEvents />
    </div>
  );
}
