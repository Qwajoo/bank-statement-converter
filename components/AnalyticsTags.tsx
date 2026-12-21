"use client";

import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";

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

// The production host the live site serves from. Previews run on workers.dev.
// wrangler's preview env carries the same NEXT_PUBLIC_SITE_URL as production,
// so the serving host settles it where a build cannot.
const PRODUCTION_HOST = "bankstatementconverteronline.com";

// The supplied production tag ids, kept in code because this site's static
// settings (lib/site-config.json) carry none. They are the public loader ids
// only: nothing is fetched, no API or database is involved at load time, and
// site_settings is never seeded or overwritten from here. Values present in
// the build's settings win over these defaults.
const DEFAULT_ANALYTICS_TAGS: AnalyticsConfig = {
  ga4: "G-GPSLELDDEW",
  clarity: "zuvk7x8u8q",
  gtm: "GTM-PJX7G3QK",
  plausible: {
    src: "https://plausible.shipsolo.io/js/script.js",
    domain: PRODUCTION_HOST,
  },
};

function runningInProduction(): boolean {
  const host = window.location.hostname;
  // The live production host itself, whatever the build inlined.
  if (host === PRODUCTION_HOST || host === `www.${PRODUCTION_HOST}`) return true;
  // Preview workers.dev deployments never load the tags.
  if (host.endsWith(".workers.dev")) return false;
  // Explicit build-time signals of the production compile.
  if (process.env.NEXT_PUBLIC_BUILD_ENV === "production") return true;
  if (process.env.SHIPSITE_ENVIRONMENT === "production") return true;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  try {
    return siteUrl !== "" && new URL(siteUrl).hostname === PRODUCTION_HOST;
  } catch {
    return false;
  }
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (!runningInProduction()) return;
    const settings = (siteConfig.analyticsTags ?? {}) as AnalyticsConfig;
    const plausible =
      settings.plausible && settings.plausible.src && settings.plausible.domain
        ? settings.plausible
        : DEFAULT_ANALYTICS_TAGS.plausible;
    const tags: AnalyticsConfig = {
      ga4: settings.ga4 || DEFAULT_ANALYTICS_TAGS.ga4,
      gtm: settings.gtm || DEFAULT_ANALYTICS_TAGS.gtm,
      clarity: settings.clarity || DEFAULT_ANALYTICS_TAGS.clarity,
      cloudflare: settings.cloudflare,
      plausible,
    };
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
