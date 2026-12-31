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

export const p0GuideExpansions: Record<"guide-excel" | "guide-tally", P0GuideExpansion> = {
  "guide-excel": excelGuideJson,
  "guide-tally": tallyGuideJson,
};
