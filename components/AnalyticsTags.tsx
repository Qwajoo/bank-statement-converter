"use client";

import { useEffect } from "react";

type AnalyticsConfig = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};
type QueuedFunction = {
  (...args: unknown[]): void;
  q?: unknown[][];
};

// Owner-authorized production analytics tags for this site. Kept static (not
// read from site-config.json, which ships an empty analyticsTags object) so
// the tags load from the static export in production with no API or database
// dependency. Only the ids recorded in the site's settings appear here.
const tags: AnalyticsConfig = {
  ga4: "G-GPSLELDDEW",
  gtm: "GTM-PJX7G3QK",
  clarity: "zuvk7x8u8q",
  cloudflare: "b8a8d67f2963415cb095ceec14895635",
  plausible: {
    src: "https://plausible.shipsolo.io/js/script.js",
    domain: "bankstatementconverteronline.com",
  },
};

function isOptionalAnalyticsExcluded(pathname: string, search: string, hash: string, allowHome = false) {
  if (search || hash) return true;
  const path = pathname.toLowerCase();
  if (path === "/api" || path.startsWith("/api/")) return true;
  if (path === "/") return !allowHome;
  if (/^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/contact(?:\/|$)/.test(path)) return true;
  if (/(?:^|\/)(?:login|sign-in|signin|auth|account|accounts|dashboard|admin|checkout|billing|payment|pay|upload)(?:\/|$)/.test(path)) return true;
  return /(?:^|\/)[^/]*(?:converter|convert|pdf-to-excel|pdf-to-csv|statement-tool)[^/]*(?:\/|$)/.test(path);
}

export default function AnalyticsTags() {
  useEffect(() => {
    // Keep all public body content masked before any optional recording can start.
    document.body.setAttribute("data-clarity-mask", "true");
    const analyticsWindow = window as Window & {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: QueuedFunction;
      bscClarityActive?: boolean;
    };
    let runId = 0;
    let disposed = false;
    const consentEvent = "bsc-analytics-consent-changed";

    function append(name: string, src: string, attributes: Record<string, string> = {}) {
      if (document.querySelector(`script[data-site-analytics="${name}"]`)) return;
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.setAttribute("data-site-analytics", name);
      for (const [key, value] of Object.entries(attributes)) script.setAttribute(key, value);
      document.head.appendChild(script);
    }

    async function start() {
      const currentRun = ++runId;
      const host = window.location.hostname;
      if (
        host !== "bankstatementconverteronline.com" &&
        host !== "www.bankstatementconverteronline.com"
      ) return;

      let choice: string | null = null;
      try {
        choice = localStorage.getItem("bsc-analytics-consent-v1");
      } catch {
        // Storage unavailable: non-granted, never fall back to loading SDKs.
        return;
      }
      if (choice !== "granted") {
        analyticsWindow.bscClarityActive = false;
        return;
      }
      // Explicit opt-in in this tab also covers the home conversion page; a
      // passively restored localStorage choice alone keeps home recording off.
      let allowHome = false;
      try {
        allowHome = sessionStorage.getItem("bsc-analytics-session-granted") === "1";
      } catch {
        allowHome = false;
      }
      if (isOptionalAnalyticsExcluded(window.location.pathname, window.location.search, window.location.hash, allowHome)) return;

      try {
        const [geoResponse, sessionResponse] = await Promise.all([
          fetch("/api/geo", { cache: "no-store" }),
          fetch("/api/auth/session", { cache: "no-store" }),
        ]);
        const geo = await geoResponse.json();
        const session = await sessionResponse.json();
        if (
          disposed ||
          currentRun !== runId ||
          !geoResponse.ok ||
          !sessionResponse.ok ||
          typeof geo?.country !== "string" ||
          !geo.country ||
          typeof geo?.requiresConsent !== "boolean" ||
          session?.user
        ) return;
        if (localStorage.getItem("bsc-analytics-consent-v1") !== "granted") return;
        if (isOptionalAnalyticsExcluded(window.location.pathname, window.location.search, window.location.hash, allowHome)) return;
      } catch {
        // Geography/session/network failures fail closed.
        return;
      }

      if (tags.ga4 && !document.querySelector('script[data-site-analytics="ga4"]')) {
        analyticsWindow.dataLayer = analyticsWindow.dataLayer || [];
        analyticsWindow.gtag = function () { analyticsWindow.dataLayer!.push(arguments); };
        analyticsWindow.gtag("js", new Date());
        analyticsWindow.gtag("config", tags.ga4);
        append("ga4", `https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
      }
      if (tags.clarity) {
        if (typeof analyticsWindow.clarity !== "function") {
          const stub = function (...args: unknown[]) {
            (stub.q = stub.q || []).push(args);
          } as QueuedFunction;
          analyticsWindow.clarity = stub;
        }
        analyticsWindow.clarity("consentv2", { analytics_Storage: "granted", ad_Storage: "denied" });
        analyticsWindow.bscClarityActive = true;
        append("clarity", `https://www.clarity.ms/tag/${tags.clarity}`);
      }
      if (tags.gtm && !document.querySelector('script[data-site-analytics="gtm"]')) {
        analyticsWindow.dataLayer = analyticsWindow.dataLayer || [];
        analyticsWindow.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
        append("gtm", `https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
      }
      if (tags.cloudflare) {
        append("cloudflare", "https://static.cloudflareinsights.com/beacon.min.js", {
          "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
        });
      }
      if (tags.plausible?.src && tags.plausible.domain) {
        append("plausible", tags.plausible.src, { "data-domain": tags.plausible.domain });
      }
    }

    const onConsentChanged = () => { void start(); };
    window.addEventListener(consentEvent, onConsentChanged);
    void start();
    return () => {
      disposed = true;
      runId += 1;
      window.removeEventListener(consentEvent, onConsentChanged);
    };
  }, []);
  return null;
}
