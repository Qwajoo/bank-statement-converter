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
  html = html.replace(/<div id="(?:account|checkout)-modal"[\s\S]*?(?=<script|<\/body>)/, "");
  if (!html.includes('class="menu-toggle"')) html = html.replace(/<nav class="nav-links"/, `<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav" onclick="togglePrimaryNav()">Menu</button><nav id="primary-nav" class="nav-links"`);
  if (!html.includes('nav-account-btn')) html = html.replace(/(<nav[^>]*class="nav-links"[^>]*>)([\s\S]*?)(<\/nav>)/, '$1$2<button class="nav-account-btn" type="button" onclick="openAccountModal()">Account</button>$3');
  html = html.replace(/<button class="menu-toggle"[\s\S]*?<\/button>/, "");
  html = html.replace(/<nav[^>]*class="nav-links"[^>]*>[\s\S]*?<\/nav>/, `<nav id="primary-nav" class="nav-links" aria-label="Primary"><a href="/pricing/">Pricing</a><a href="/methodology/">Methodology</a></nav><div class="account-area"><a class="account-trigger" href="/api/auth/google/start?returnTo=${encodeURIComponent(path)}" aria-haspopup="dialog" aria-expanded="false" aria-controls="header-account-menu" data-action="openAccountModal()">Sign in</a><div id="header-account-menu" class="header-account-menu" role="menu" aria-label="Your account" hidden><div class="account-profile"><span id="account-initial" class="profile-avatar"></span><div><strong id="header-account-name"></strong><p id="header-account-email"></p></div><span id="account-badge">FREE</span></div><div class="account-quota-card"><p id="header-account-plan" role="status" aria-live="polite"></p><p id="account-period"></p><button id="account-billing" class="link-quiet" role="menuitem" hidden>Manage / cancel renewal</button></div><a href="/pricing/" role="menuitem">Pricing / Upgrade</a><h3>RECENT ORDERS</h3><div id="account-orders" aria-live="polite"></div><button id="account-sign-out" class="link-quiet" role="menuitem" type="button">Sign out</button></div></div>`);
  if (path === "/privacy/") html = html.replace('<h2>Data deletion', '<p>This site loads analytics tools to measure aggregate traffic and improve the product: Google Analytics 4 (loaded directly and via Google Tag Manager, which may set cookies such as <code>_ga</code>), Microsoft Clarity (session insights with page content masked via <code>data-clarity-mask</code>, which may set cookies such as <code>_clck</code> and <code>_clsk</code>), Cloudflare Web Analytics, and self-hosted Plausible Analytics. Your bank statement files are processed locally in your browser and are never sent to these analytics providers. You can reject or withdraw analytics at any time using Cookie Settings in the footer; withdrawal reloads the page and persists your choice.</p><h2>Data deletion');
  html = html.replace(/<footer([^>]*)>/g, '<footer$1><button type="button" class="link-quiet cookie-settings-trigger" data-cookie-settings>Cookie Settings</button>');
  html = html.replace(/<(div|form|input|textarea|select)(\s)/g, '<$1 data-clarity-mask="true"$2');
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
  html = html.replace('<a class="brand"', '<a class="brand" aria-label="Bank Statement Converter"');
  html = html.replace(/<svg class="brand-mark"[\s\S]*?<\/svg>/g, logo);
  return {
    title,
    description,
    body: html.match(/<body>([\s\S]*)<\/body>/)![1],
    index: paths.indexOf(path) < 3 || path === "/privacy/" || path === "/terms/",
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
