"use client";
import { useEffect, useState } from 'react';
const key = 'bsc-analytics-consent-v1';
type Clarity = { (...args: unknown[]): void; q?: unknown[][] };
declare global { interface Window { clarity?: Clarity; bscClarityActive?: boolean; } }
export default function CookieSettings() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let disposed = false;
    async function start() {
      try {
        const choice = localStorage.getItem(key);
        const geo = await fetch('/api/geo', {cache:'no-store'});
        const region = await geo.json();
        if (!geo.ok || typeof region.requiresConsent !== 'boolean' || !region.country) return;
        if (!choice && region.requiresConsent) setOpen(true);
        // Analytics tags are loaded centrally by AnalyticsTags.tsx only after explicit 'granted' opt-in.
        if (disposed) return;
      } catch { /* Storage, geography and session failures withhold the tag. */ }
    }
    const settings = (event: MouseEvent) => { if ((event.target as Element).closest('[data-cookie-settings]')) setOpen(true); };
    const changed = (event: StorageEvent) => { if (event.key === key || event.key === null) location.reload(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) location.reload(); };
    window.addEventListener('pageshow', restored);
    document.addEventListener('click', settings);
    window.addEventListener('storage', changed);
    void start();
    return () => { disposed = true; window.removeEventListener('pageshow', restored); document.removeEventListener('click', settings); window.removeEventListener('storage', changed); };
  }, []);
  function choose(value: string) {
    try { localStorage.setItem(key, value); } catch { if (value !== 'denied') return; }
    if (value === 'denied') {
      window.bscClarityActive = false;
      window.clarity?.('consentv2', {analytics_Storage:'denied', ad_Storage:'denied'});
      for (const name of ['_clck', '_clsk']) for (const domain of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname]) document.cookie = name + '=; Max-Age=0; path=/' + domain + '; SameSite=Lax';
      location.reload();
      return;
    }
    if (value === 'granted') {
      try { sessionStorage.setItem('bsc-analytics-session-granted', '1'); } catch { /* Session flag only records explicit opt-in for this tab. */ }
      setOpen(false);
      window.dispatchEvent(new Event('bsc-analytics-consent-changed'));
    }
  }
  return open ? <div className="cookie-settings" role="dialog" aria-modal="true" aria-label="Cookie Settings">
    <p>Analytics tools (Google Analytics 4, Google Tag Manager, Microsoft Clarity with content masked, Cloudflare Web Analytics, and Plausible) help us understand site usage. Your statement files stay local in your browser. You can reject or withdraw analytics at any time.</p>
    <button type="button" onClick={() => choose('granted')}>Allow analytics</button>
    <button type="button" onClick={() => choose('denied')}>Reject / withdraw analytics</button>
    <button type="button" onClick={() => setOpen(false)}>Close</button>
  </div> : null;
}
