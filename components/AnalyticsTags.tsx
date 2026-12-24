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
  q?: IArguments[];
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

export default function AnalyticsTags() {
  useEffect(() => {
    const host = window.location.hostname;
    if (
      host !== "bankstatementconverteronline.com" &&
      host !== "www.bankstatementconverteronline.com"
    ) {
      return;
    }
    try {
      if (localStorage.getItem("bsc-analytics-consent-v1") === "denied") return;
    } catch {
      /* Storage unavailable — proceed with default analytics loading. */
    }
    const analyticsWindow = window as Window & {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: QueuedFunction;
    };
    function append(name: string, src: string, attributes: Record<string, string> = {}) {
      if (document.head.querySelector(`script[data-site-analytics="${name}"]`)) return;
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.setAttribute("data-site-analytics", name);
      for (const [key, value] of Object.entries(attributes)) script.setAttribute(key, value);
      document.head.appendChild(script);
    }
    if (tags.ga4 && !document.head.querySelector('script[data-site-analytics="ga4"]')) {
      analyticsWindow.dataLayer = analyticsWindow.dataLayer || [];
      analyticsWindow.gtag = function () { analyticsWindow.dataLayer!.push(arguments); };
      analyticsWindow.gtag("js", new Date());
      analyticsWindow.gtag("config", tags.ga4);
      append("ga4", `https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }
    if (tags.clarity) {
      analyticsWindow.clarity = analyticsWindow.clarity || function () {
        const clarity = analyticsWindow.clarity!;
        (clarity.q = clarity.q || []).push(arguments);
      };
      append("clarity", `https://www.clarity.ms/tag/${tags.clarity}`);
    }
    if (tags.gtm && !document.head.querySelector('script[data-site-analytics="gtm"]')) {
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
  }, []);
  return null;
}
