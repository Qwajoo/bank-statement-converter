import config from "../config/approved.json";
import excelGuideJson from "../content/guides/convert-bank-statement-to-excel.json";
import tallyGuideJson from "../content/guides/bank-statement-to-tally-xml-converter.json";

export type P0Key = "excel" | "csv" | "guide" | "bookkeepers" | "guide-excel" | "guide-tally" | "software";

export type P0RouteInfo = {
  path: string;
  title: string;
  description: string;
  h1: string;
};

export const p0RouteInfo: Record<P0Key, P0RouteInfo> = {
  excel: {
    path: "/bank-statement-to-excel/",
    title: "Bank Statement to Excel Converter | Native XLSX Export",
    description:
      "Bank statement to Excel conversion in your browser: turn a selectable-text statement PDF into a native XLSX workbook with numeric amounts and real date cells. Review rows, source pages, warnings, and balance checks before exporting.",
    h1: "Bank Statement to Excel: Convert a Statement PDF to a Native XLSX",
  },
  csv: {
    path: "/bank-statement-to-csv/",
    title: "Bank Statement to CSV Converter | UTF-8 Transaction Export",
    description:
      "Bank statement to CSV conversion in your browser: turn a text-selectable English statement PDF into a UTF-8 CSV, choose a comma or semicolon delimiter, and preview the transaction columns before downloading.",
    h1: "Bank Statement to CSV: Convert a Statement PDF to a Clean UTF-8 CSV",
  },
  guide: {
    path: "/guides/pdf-bank-statement-to-excel/",
    title: "How to Convert a PDF Bank Statement to Excel",
    description:
      "A step-by-step guide to converting text-based PDF bank statements to Excel: file checks, local password handling, row review, balance warnings, and honest limits.",
    h1: "How to Convert a PDF Bank Statement to Excel",
  },
  bookkeepers: {
    path: "/for-bookkeepers/",
    title: "Bank Statement Converter for Bookkeepers | Reviewable CSV & XLSX",
    description:
      "A reviewable monthly bank statement workflow for bookkeepers: trace rows to the source PDF, check warnings and balances, then export CSV or native XLSX locally.",
    h1: "A Bank Statement Conversion Workflow for Bookkeepers",
  },
  "guide-excel": {
    path: "/guides/convert-bank-statement-to-excel/",
    title: "Convert a Bank Statement to Excel — Step-by-Step",
    description:
      "Step-by-step guide to convert a text-based PDF bank statement to an Excel workbook for free, then verify dates, amounts and balances against the original.",
    h1: "Convert a Bank Statement to Excel",
  },
  "guide-tally": {
    path: "/guides/bank-statement-to-tally-xml-converter/",
    title: "Bank Statement to Tally XML Converter — the CSV Route",
    description:
      "Get PDF bank statement transactions into Tally without uploading your file: convert to CSV locally, review, then import and verify in TallyPrime. XML export is not offered here.",
    h1: "Bank Statement to Tally — the CSV Route",
  },
  software: {
    path: "/bank-statement-to-excel-software/",
    title: "Bank Statement to Excel Software Compared | Local PDF to XLSX",
    description:
      "Compare bank statement to Excel software honestly: browser-local conversion versus cloud upload tools, desktop software, and manual entry. Check scan support, file privacy, XLSX/CSV exports, review checks, and free limits, and try the local converter on this page.",
    h1: "Bank Statement to Excel Software: Compare Your Options",
  },
};

export const p0Keys = Object.keys(p0RouteInfo) as P0Key[];
export const p0Paths = p0Keys.map((key) => p0RouteInfo[key].path);
export const p0Origin = config.origin;

export function p0PathToKey(path: string): P0Key | null {
  return p0Keys.find((key) => p0RouteInfo[key].path === path) ?? null;
}

export function p0Meta(key: P0Key) {
  const info = p0RouteInfo[key];
  return {
    title: info.title,
    description: info.description,
    alternates: { canonical: p0Origin + info.path },
    robots: { index: true, follow: true },
    openGraph: {
      title: info.title,
      description: info.description,
      url: p0Origin + info.path,
      type: "website",
    },
    twitter: {
      card: "summary" as const,
      title: info.title,
      description: info.description,
    },
  };
}

export type P0GuideLink = {
  label: string;
  href: string;
};

export type P0GuideSection = {
  id: string;
  title: string;
  body: string;
  steps?: { title: string; body: string }[];
  items?: { title: string; body: string }[];
  table?: {
    caption?: string;
    columns: string[];
    rows: { cells: string[] }[];
  };
};

export type P0GuideFaq = {
  question: string;
  answer: string;
};

export type P0GuideExpansion = {
  ctas: P0GuideLink[];
  sections: P0GuideSection[];
  faq: P0GuideFaq[];
};

const excelSupplementSections: P0GuideSection[] = [
  {
    id: "csv-staging-cross-check",
    title: "Cross-Checking a CSV Export Against Your Bank Statement Workbook",
    body: "Exporting a CSV beside your XLSX workbook gives you a plain-text witness for the bank statement table. Open the CSV in a text editor and compare its first ten rows with the statement preview; then compare the same lines with the original bank statement page. A CSV keeps every field quoted, so the statement description cannot spill into Credit unless your spreadsheet ignores quoting. If one CSV row looks wrong while the statement preview looks right, the cause is usually delimiter choice or text encoding rather than the statement parser.\n\nCheck dates next. A statement date such as 2026-11-05 should survive unchanged in the CSV when YYYY-MM-DD is selected, and the matching XLSX cell should hold the same statement date value. Sort a spare CSV by the Date column and verify that the first and last statement dates match the bank statement period. If the CSV shows a day-first date but your spreadsheet expects month-first input, convert the CSV with an explicit import profile rather than retyping dates by hand on the statement.\n\nAmount checks work best from the CSV into the workbook. Sum the Debit column of the CSV and compare it with SUM on the XLSX Debit column, then repeat for Credit. In a clean bank statement conversion, both CSV totals and both workbook totals must agree to the cent, and the statement opening balance plus credits minus debits must equal statement closing balance. When a CSV total is short, inspect whether any statement amount still carries a currency symbol, bracket, or trailing minus sign inside the quoted CSV field.\n\nKeep an untouched master CSV with the original bank statement PDF and save all clean-up edits in a separate working file. Record the CSV filename, statement period, row count, and reviewer in a short log so another bookkeeper can repeat the tie-out. If a client later questions one figure, filter the master CSV by date and description, open the cited statement page, and explain the chain from statement line to CSV cell to workbook cell.",
    items: [
      {
        title: "CSV encoding check",
        body: "Confirm the CSV opens as UTF-8 so accented payee names from the bank statement stay readable; fix mojibake through a UTF-8 CSV import rather than manual retyping."
      },
      {
        title: "Statement row-count check",
        body: "Count non-header CSV rows and compare the CSV count with the statement preview count and page-by-page PDF tally before filtering anything."
      },
      {
        title: "Delimiter consistency",
        body: "If the statement workbook came from semicolon CSV settings, tell the receiving CSV importer to use semicolons instead of re-saving the CSV blindly."
      }
    ]
  },
  {
    id: "bank-statement-audit-trail",
    title: "A Repeatable Review Trail for Every Converted Bank Statement",
    body: "Every reviewed statement deserves a short audit note that connects the downloaded workbook or CSV to a specific PDF page range. Write down the statement account suffix, statement currency, statement start date, and statement end date before checking amounts. When a CSV accompanies the workbook, record whether that CSV used comma or semicolon separation and which date order the CSV holds. Two files with different settings can both be valid, but mixing them during reconciliation creates false differences on a statement.\n\nFor exceptions, quote the statement page number and the exact statement line beside your correction note. If you changed a statement debit from Credit to Debit, explain the balance movement that proves the direction; do not merely state that the CSV looked odd. Where a CSV parser split a description, note which CSV column absorbed the extra text and whether the source statement line already contained a comma. That distinction separates a source-layout problem from a CSV import mistake.\n\nBefore archiving, close and reopen the final workbook and the final CSV from disk. Verify that the statement row count, statement debit sum, and statement credit sum still match your signed reconciliation sheet. Archive the source PDF, the verified workbook, the master CSV, and this note together. Anyone reviewing the bank statement later can then reproduce every total without rerunning conversion or guessing how a CSV column was mapped.",
    items: [
      {
        title: "Bank statement version control",
        body: "Name the file with account suffix, statement period, and review date so a newer statement export never overwrites a verified master."
      },
      {
        title: "CSV import profile",
        body: "Save the CSV delimiter, date format, and column mapping in the import profile so the next CSV run follows identical rules for each statement."
      },
      {
        title: "Evidence beside figures",
        body: "Keep Source Page and Source Text columns in your archive copy even when the CSV sent to accounting software omits them; a statement reviewer needs that trail."
      }
    ]
  }
];

const excelSupplementFaq: P0GuideFaq[] = [
  {
    question: "Should I reconcile the CSV or the XLSX file first?",
    answer: "Reconcile the workbook if you like formulas, then cross-check its Debit and Credit totals against the CSV. Both files must reflect the same reviewed statement export, so any difference between the CSV and workbook means one copy was edited or exported with different settings."
  },
  {
    question: "Can I edit a CSV and expect the Excel workbook to update?",
    answer: "No. Editing a CSV never changes an XLSX workbook or the bank statement preview. Make source corrections in the statement preview and download both formats again, or edit one clearly labelled copy and note that it no longer matches the other statement export."
  },
  {
    question: "Why does my CSV import show every statement column in one cell?",
    answer: "The importer used a delimiter that differs from the CSV delimiter. Re-run the CSV import dialog with comma or semicolon selected to match the CSV you downloaded, and confirm the statement columns split in the preview before loading rows."
  },
  {
    question: "How do I keep statement reference numbers intact in a CSV?",
    answer: "Import the CSV with the column marked as Text rather than letting a spreadsheet convert digits. That protects leading zeros in a statement reference, and it stops a long reference from becoming scientific notation in your statement reconciliation sheet."
  },
  {
    question: "Is a bank statement CSV an official bank record?",
    answer: "No. A CSV or XLSX export is a working derivative of your bank statement, not the issuer's original document. Keep the PDF beside every CSV file you share so a reviewer can verify each row against the original statement."
  },
  {
    question: "What if the CSV total differs from my workbook total?",
    answer: "Reopen both files from disk and confirm neither was edited after export. Check whether the CSV uses text numbers or extra rows such as summaries. Compare each statement page against the same statement source and regenerate both downloads from one reviewed statement session."
  }
];

const tallySupplementSections: P0GuideSection[] = [
  {
    id: "csv-import-ledger-checks",
    title: "Bank Statement CSV Import Checks Before Loading TallyPrime",
    body: "Treat the downloaded bank statement CSV as a controlled bridge file, not as an accounting ledger. Before opening TallyPrime, inspect the CSV header row and confirm that Date, Description, Debit, Credit, and Balance appear in the expected positions. A bank statement export with semicolons needs a semicolon import profile; loading that CSV under comma rules can push an entire statement line into one field. Test five CSV rows in a copy company and compare every voucher date against the printed statement.\n\nUse a small mapping sheet beside the statement so you never guess which CSV column means money in. In bank wording, the statement Credit column increases your bank asset, while statement Debit reduces it. Write that rule at the top of the CSV mapping sheet and apply it to a test CSV batch containing one client receipt and two supplier payments. If the bank statement closing figure moves down after import, the CSV sign mapping is still inverted.\n\nWhen narrations contain commas, open the CSV in a viewer that honours quoting before assuming a column shift. A quoted CSV description such as INV-88, RAMESH stays one field; only an import profile ignoring quotes breaks that statement narration into extra columns. Keep the original bank statement CSV untouched and do all cleanup in a working copy so you can trace a rejected voucher back to one bank statement row and its page number.\n\nBalance verification after import should reconcile to the bank statement rather than to a rough expected number. Add statement credits and statement debits in a spreadsheet from the same CSV you imported, compute opening plus credits minus debits, and compare the result with TallyPrime's bank ledger balance. A gap equal to one CSV row usually means that row failed date or ledger validation, while a gap equal to two times a row often signals a duplicated CSV import.",
    items: [
      {
        title: "CSV date sample",
        body: "Filter the CSV for March and April dates and confirm each statement posting falls on the calendar day printed on the bank statement."
      },
      {
        title: "Statement debit direction",
        body: "Check that a supplier payment in the CSV reduces the Tally bank ledger instead of increasing it; fix the mapping rule, not individual voucher amounts."
      },
      {
        title: "CSV duplicate slice",
        body: "When retrying a failed import, export only the missing statement rows to a new CSV and label that CSV with its exact date range."
      },
      {
        title: "Master CSV archive",
        body: "Store the reviewed CSV beside the source PDF so any later statement question can be answered without another bank statement conversion."
      }
    ]
  },
  {
    id: "tally-xml-bridge-validation",
    title: "Validating a Tally XML Bridge Built From Reviewed CSV Rows",
    body: "If your practice converts reviewed CSV rows into Tally XML, keep the mapping deterministic and version-controlled. Every voucher in the XML file should trace to exactly one row in the verified CSV and one line on the bank statement. Generate a test XML file from ten CSV entries and confirm that TallyPrime creates ten vouchers. Never edit XML tags to hide a bad statement date or a mismatched amount; correct the CSV row against the source statement and regenerate the file.\n\nLedger matching inside XML follows the same rules as a direct CSV import: exact bank ledger spelling, pre-existing contra masters, and positive decimal amounts with explicit debit or credit flags. Because XML hides values inside tags, print a flat review sheet from the CSV before loading and tick off each bank statement narration after import. Keep one statement cross-check per page so no statement subtotal slips into the XML. Reject any XML batch whose voucher count or bank ledger total differs from the control CSV totals.\n\nDocument the script version and mapping rules beside each generated XML file, just as you archive the source CSV and bank statement PDF. When TallyPrime reports an XML schema warning, fix structure separately from accounting values so you do not mask a statement direction error with a tag edit. Record the CSV row count and statement closing balance in the same log. Re-run the four pre-import checks on the CSV after any script change, then load a fresh test company before touching live books.",
    items: [
      {
        title: "Statement XML control totals",
        body: "Compare voucher count and bank movement in TallyPrime with the CSV control totals before accepting an XML batch generated from statement rows."
      },
      {
        title: "CSV reference in narration",
        body: "Include a short invoice or cheque reference from the CSV narration so reviewers can find the matching bank statement page quickly."
      },
      {
        title: "No direct PDF to XML jumps",
        body: "Skipping the reviewed CSV removes your best visual check on statement Debit and statement Credit direction."
      }
    ]
  }
];

const tallySupplementFaq: P0GuideFaq[] = [
  {
    question: "Can I use the same CSV for Excel and TallyPrime?",
    answer: "Yes, if you export once from the reviewed statement rows and keep column order unchanged. For TallyPrime mapping you may leave Balance unmapped, while an Excel analyst can still use that Balance column to check the bank statement chain."
  },
  {
    question: "Why does my Tally bank ledger differ by one CSV row?",
    answer: "A single rejected row can explain the gap. Search the import exception report for that CSV row, check its statement date and ledger names, correct the mapping, and import only that missing slice rather than the whole statement CSV again."
  },
  {
    question: "Should I map statement Debit straight to Tally Debit?",
    answer: "Not on the bank ledger. A statement Debit reduces your bank asset, so Tally credits the bank ledger. Test one known bank statement withdrawal in a copy company and verify the balance direction before importing a CSV batch."
  },
  {
    question: "What belongs in a Tally CSV import log?",
    answer: "Record the source CSV filename, statement period, CSV row count, voucher count reported by TallyPrime, and closing bank balance. Those five fields let you prove whether a retry posted only the missing statement rows."
  },
  {
    question: "Can I convert a CSV straight into XML without reviewing the statement?",
    answer: "You can run a script, but you should not trust the result. Review every flagged row against the bank statement first so an extraction mistake is fixed in the reviewed CSV before it becomes an XML voucher."
  },
  {
    question: "How many statement rows should I test in CSV form first?",
    answer: "Start with ten to twenty statement rows that include a receipt, a supplier payment, bank charges, and one transfer. Confirm the CSV totals and Tally bank ledger movement agree on that sample before scaling up to a full CSV month."
  },
  {
    question: "What if two bank statement accounts use similar ledger names in Tally?",
    answer: "Give each bank ledger its exact full name from your chart of accounts and map by statement account suffix in a helper column. Never reuse one bank ledger mapping across two statement files unless both belong to the same account on every statement page."
  },
  {
    question: "How should I handle a CSV row whose bank statement narration is blank?",
    answer: "Do not drop the row or invent a payment description. Check the source statement line for a wrapped reference, restore that text in the CSV narration, and confirm the statement amount still matches the running balance movement before another CSV import."
  }
];

export const p0GuideExpansions: Record<"guide-excel" | "guide-tally", P0GuideExpansion> = {
  "guide-excel": {
    ctas: excelGuideJson.ctas,
    sections: [...excelGuideJson.sections, ...excelSupplementSections],
    faq: [...excelGuideJson.faq, ...excelSupplementFaq],
  },
  "guide-tally": {
    ctas: tallyGuideJson.ctas,
    sections: [...tallyGuideJson.sections, ...tallySupplementSections],
    faq: [...tallyGuideJson.faq, ...tallySupplementFaq],
  },
};
