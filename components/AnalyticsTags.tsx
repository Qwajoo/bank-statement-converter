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

const sensitiveSegments = new Set([
  "contact",
  "login",
  "signin",
  "sign-in",
  "signup",
  "sign-up",
  "auth",
  "account",
  "dashboard",
  "profile",
  "settings",
  "billing",
  "checkout",
  "payment",
  "payments",
  "convert",
  "converter",
  "tool",
  "tools",
  "pdf-to-excel",
  "pdf-to-csv",
  "pdf-to-xlsx",
  "bank-statement-converter",
]);

export function isSensitiveAnalyticsRoute(
  pathname: string,
  search = "",
  hash = "",
): boolean {
  const normalized = pathname.toLowerCase();
  if (!normalized || normalized === "/" || search || hash) return true;
  return normalized
    .split("/")
    .filter(Boolean)
    .some((segment) => sensitiveSegments.has(segment));
}

export default function AnalyticsTags() {
  useEffect(() => {
    // Inherited masking is installed independently of consent so no SDK can
    // observe unmasked page text if it is ever activated later.
    document.body.setAttribute("data-clarity-mask", "true");

    const host = window.location.hostname;
    if (
      host !== "bankstatementconverteronline.com" &&
      host !== "www.bankstatementconverteronline.com"
    ) {
      return;
    }

    let disposed = false;
    async function start() {
      let choice: string | null = null;
      try {
        choice = localStorage.getItem("bsc-analytics-consent-v1");
      } catch {
        return;
      }
      // Explicit opt-in only. Missing, malformed, unknown and denied choices
      // all withhold every optional analytics SDK.
      if (choice !== "granted") return;
      if (
        isSensitiveAnalyticsRoute(
          window.location.pathname,
          window.location.search,
          window.location.hash,
        )
      ) {
        return;
      }

      try {
        const [geoResponse, sessionResponse] = await Promise.all([
          fetch("/api/geo", { cache: "no-store" }),
          fetch("/api/auth/session", { cache: "no-store" }),
        ]);
        if (!geoResponse.ok || !sessionResponse.ok) return;
        const region = await geoResponse.json();
        const session = await sessionResponse.json();
        if (
          !region ||
          typeof region.requiresConsent !== "boolean" ||
          typeof region.country !== "string" ||
          !region.country
        ) {
          return;
        }
        if (!session || typeof session !== "object" || session.user) return;
      } catch {
        // Geography, session and storage failures fail closed.
        return;
      }
      if (disposed) return;

      const analyticsWindow = window as Window & {
        dataLayer?: unknown[];
        gtag?: (...args: unknown[]) => void;
        clarity?: QueuedFunction;
        bscClarityActive?: boolean;
      };
      function append(
        name: string,
        src: string,
        attributes: Record<string, string> = {},
      ) {
        if (
          document.head.querySelector(
            `script[data-site-analytics="${name}"]`,
          )
        ) {
          return;
        }
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.setAttribute("data-site-analytics", name);
        for (const [key, value] of Object.entries(attributes)) {
          script.setAttribute(key, value);
        }
        document.head.appendChild(script);
      }
      if (
        tags.ga4 &&
        !document.head.querySelector('script[data-site-analytics="ga4"]')
      ) {
        analyticsWindow.dataLayer = analyticsWindow.dataLayer || [];
        analyticsWindow.gtag = function () {
          analyticsWindow.dataLayer!.push(arguments);
        };
        analyticsWindow.gtag("js", new Date());
        analyticsWindow.gtag("config", tags.ga4);
        append(
          "ga4",
          `https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`,
        );
      }
      if (tags.clarity) {
        analyticsWindow.clarity =
          analyticsWindow.clarity ||
          function () {
            const clarity = analyticsWindow.clarity!;
            (clarity.q = clarity.q || []).push(Array.from(arguments));
          };
        analyticsWindow.clarity("consentv2", {
          analytics_Storage: "granted",
          ad_Storage: "denied",
        });
        append("clarity", `https://www.clarity.ms/tag/${tags.clarity}`);
        analyticsWindow.bscClarityActive = true;
      }
      if (
        tags.gtm &&
        !document.head.querySelector('script[data-site-analytics="gtm"]')
      ) {
        analyticsWindow.dataLayer = analyticsWindow.dataLayer || [];
        analyticsWindow.dataLayer.push({
          "gtm.start": Date.now(),
          event: "gtm.js",
        });
        append(
          "gtm",
          `https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`,
        );
      }
      if (tags.cloudflare) {
        append(
          "cloudflare",
          "https://static.cloudflareinsights.com/beacon.min.js",
          {
            "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
          },
        );
      }
      if (tags.plausible?.src && tags.plausible.domain) {
        append("plausible", tags.plausible.src, {
          "data-domain": tags.plausible.domain,
        });
      }
    }
    void start();
    return () => {
      disposed = true;
    };
  }, []);
  return null;
}
