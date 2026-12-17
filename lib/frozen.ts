import { readFileSync } from "node:fs";
import config from "../config/approved.json";
export const paths = [
  "/",
  "/pricing/",
  "/methodology/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/security/",
  "/refunds/",
];
export const origin = config.origin;
const refundPolicy = `You may request a full refund within ${config.REFUND_WINDOW_DAYS} days of purchase only if no paid pages have been deducted in the current paid period (used_pages = 0). Once any paid page is deducted, that period is not refundable, except for technical fulfillment failures or duplicate charges. You may cancel a subscription at any time; renewal stops at the end of the current billing period. The one-time pack remains valid for 12 months.`;
export function frozen(path: string) {
  const key = path === "/" ? "index" : path.split("/")[1];
  let html = readFileSync(
    process.cwd() + "/docs/design-source/" + key + ".html",
    "utf8",
  );
  if (path === "/refunds/") {
    html = html.replace(/<p>Refund requests[\s\S]*?<\/p>/, `<p>${refundPolicy}</p>`);
  }
  if (path === "/terms/") {
    html = html.replace('<h2>No bank or software affiliation</h2>', `<h2>Refunds and cancellation</h2><p>${refundPolicy}</p><h2>No bank or software affiliation</h2>`);
  }
  if (path === "/contact/") {
    html = html.replace('action="{{CONFIG:SUPPORT_EMAIL_OR_FORM_ENDPOINT}}"', 'action="/api/_site/contact"');
  }
  const title = html
    .match(/<title>(.*?)<\/title>/s)![1]
    .replaceAll("&amp;", "&");
  const description = html.match(/name="description" content="([^"]*)"/)![1];
  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<!--([\s\S]*?)-->/g, "")
    .replace(
      /\s+onclick="([^"]*)"/g,
      (_, v) => ' data-action="' + v.replaceAll('"', "&quot;") + '"',
    )
    .replace(
      /href="(index|pricing|methodology|contact|privacy|terms|security|refunds)\.html(#[^"]*)?"/g,
      (_, p, h) =>
        'href="' + (p === "index" ? "/" : "/" + p + "/") + (h || "") + '"',
    )
    .replace(/\{\{CONFIG:([A-Z_]+)\}\}/g, (_, k) => {
      const value = (config as Record<string, unknown>)[k];
      if (k === "CANCEL_EFFECTIVE_END_OF_BILLING_PERIOD" && value === true) return "the end of your current billing period";
      if (k === "QUOTA_ROLLOVER_POLICY" && value === "no_rollover_monthly_reset") return "monthly reset with no rollover";
      return String(value ?? "Pending configuration");
    });
  const logo = readFileSync(
    process.cwd() + "/docs/design-source/stitch/logo-b.svg",
    "utf8",
  ).replace("<svg", '<svg class="brand-mark" aria-hidden="true"');
  html = html.replace(/<svg class="brand-mark"[\s\S]*?<\/svg>/g, logo);
  return {
    title,
    description,
    body: html.match(/<body>([\s\S]*)<\/body>/)![1],
    index: paths.indexOf(path) < 3,
  };
}
export function pageMeta(path: string) {
  const f = frozen(path);
  return {
    title: f.title,
    description: f.description,
    alternates: { canonical: origin + path },
    robots: { index: f.index, follow: true },
    openGraph: {
      title: f.title,
      description: f.description,
      url: origin + path,
      type: "website",
    },
    twitter: {
      card: "summary" as const,
      title: f.title,
      description: f.description,
    },
  };
}
