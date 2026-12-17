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

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags: AnalyticsConfig = siteConfig.analyticsTags;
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
