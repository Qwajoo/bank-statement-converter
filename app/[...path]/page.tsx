import { notFound } from "next/navigation";
import type { Metadata } from "next";
import FrozenPage from "@/components/FrozenPage";
import P0RoutePage from "@/components/P0RoutePage";
import CsvToQboPage from "@/components/native/CsvToQboPage";
import BankToQifPage from "@/components/native/BankToQifPage";
import PdfToOfxPage from "@/components/native/PdfToOfxPage";
import BankStatementToQboPage from "@/components/native/BankStatementToQboPage";
import { paths, pageMeta } from "@/lib/frozen";
import { p0PathToKey, p0Meta, p0Paths } from "@/lib/p0";
import { loadPageContent } from "@/lib/content-loader";
import { findRoute, siteConfig, siteOrigin, type Route } from "@/lib/site-config";
import csvToQboContent from "@/content/guides/csv-to-qbo-converter.json";
import bankToQifContent from "@/content/guides/bank-statement-to-qif.json";
import pdfToOfxContent from "@/content/guides/convert-pdf-bank-statement-to-ofx-free.json";
import bankToQboContent from "@/content/guides/bank-statement-to-qbo.json";

const toolRoutes = {
  "/csv-to-qbo-converter/": {
    component: CsvToQboPage,
    contentKey: "guides/csv-to-qbo-converter",
    title: csvToQboContent.title,
    description: csvToQboContent.description,
    navLabel: "CSV to QBO",
  },
  "/bank-statement-to-qif/": {
    component: BankToQifPage,
    contentKey: "guides/bank-statement-to-qif",
    title: bankToQifContent.title,
    description: bankToQifContent.description,
    navLabel: "Bank Statement to QIF",
  },
  "/convert-pdf-bank-statement-to-ofx-free/": {
    component: PdfToOfxPage,
    contentKey: "guides/convert-pdf-bank-statement-to-ofx-free",
    title: pdfToOfxContent.title,
    description: pdfToOfxContent.description,
    navLabel: "PDF to OFX",
  },
  "/bank-statement-to-qbo/": {
    component: BankStatementToQboPage,
    contentKey: "guides/bank-statement-to-qbo",
    title: bankToQboContent.title,
    description: bankToQboContent.description,
    navLabel: "Bank Statement to QBO",
  },
};

const toolPaths = Object.keys(toolRoutes);

function toolRoute(path: string): Route {
  const entry = toolRoutes[path as keyof typeof toolRoutes];
  return findRoute(path) ?? {
    path,
    contentKey: entry.contentKey,
    title: entry.title,
    description: entry.description,
    index: true,
    canonical: path,
    navLabel: entry.navLabel,
  };
}

export const dynamicParams = false;
export function generateStaticParams() {
  return [...paths.slice(1), ...p0Paths, ...toolPaths].map((p) => ({
    path: p.split("/").filter(Boolean),
  }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}): Promise<Metadata> {
  const { path } = await params;
  const p = "/" + path.join("/") + "/";
  const p0Key = p0PathToKey(p);
  if (p0Key) return p0Meta(p0Key);
  if (p in toolRoutes) {
    const entry = toolRoutes[p as keyof typeof toolRoutes];
    const canonical = new URL(p, `${siteOrigin()}/`).toString();
    return {
      title: entry.title,
      description: entry.description,
      robots: { index: true, follow: true },
      alternates: { canonical },
    };
  }
  return paths.includes(p) ? pageMeta(p) : {};
}
export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const p = "/" + path.join("/") + "/";
  const p0Key = p0PathToKey(p);
  if (p0Key) return <P0RoutePage routeKey={p0Key} />;
  if (p in toolRoutes) {
    const entry = toolRoutes[p as keyof typeof toolRoutes];
    const route = toolRoute(p);
    const content = await loadPageContent(entry.contentKey, route);
    const ToolPage = entry.component;
    return <ToolPage route={route} content={content} config={siteConfig} />;
  }
  if (!paths.includes(p)) notFound();
  return <FrozenPage path={p} />;
}
