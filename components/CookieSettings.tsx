"use client";
import { useEffect, useState } from 'react';
const key = 'bsc-analytics-consent-v1';
type Clarity = { (...args: unknown[]): void; q?: unknown[][] };
declare global { interface Window { clarity?: Clarity; bscClarityActive?: boolean; } }
export default function CookieSettings() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let disposed = false;
    const id = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
    async function start() {
      try {
        const choice = localStorage.getItem(key);
        const geo = await fetch('/api/geo', {cache:'no-store'});
        const region = await geo.json();
        if (!geo.ok || typeof region.requiresConsent !== 'boolean' || !region.country) return;
        if (!choice && region.requiresConsent) setOpen(true);
        // Explicit opt-in everywhere protects travel and unknown locations too.
        if (choice !== 'granted' || !id || !/^[a-z0-9]+$/i.test(id) || !['/pricing/', '/methodology/', '/privacy/', '/terms/', '/security/', '/refunds/'].includes(location.pathname) || location.search || location.hash) return;
        const r = await fetch('/api/auth/session', {cache:'no-store'});
        const session = await r.json();
        if (!r.ok || !Object.hasOwn(session, 'user') || session.user || disposed || document.querySelector('.account-trigger.is-signed-in') || localStorage.getItem(key) !== 'granted') return;
        if (process.env.NEXT_PUBLIC_BUILD_ENV !== 'production' || location.hostname !== 'bankstatementconverteronline.com') return;
        window.clarity = window.clarity || Object.assign((...args: unknown[]) => { window.clarity!.q!.push(args); }, {q: [] as unknown[][]});
        window.clarity('consentv2', {analytics_Storage:'granted', ad_Storage:'denied'});
        const script = document.createElement('script');
        script.src = 'https://www.clarity.ms/tag/' + id;
        script.async = true;
        script.dataset.siteAnalytics = 'clarity';
        window.bscClarityActive = true;
        document.head.append(script);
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
      window.clarity?.('consentv2', {analytics_Storage:'denied', ad_Storage:'denied'});
      for (const name of ['_clck', '_clsk']) for (const domain of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname]) document.cookie = name + '=; Max-Age=0; path=/' + domain + '; SameSite=Lax';
    }
    location.reload();
  }
  return open ? <div className="cookie-settings" role="dialog" aria-modal="true" aria-label="Cookie Settings">
    <p>Optional Clarity analytics help us understand public pages. Statement conversion, contact forms and signed-in accounts are excluded. You can withdraw at any time.</p>
    <button type="button" onClick={() => choose('granted')}>Allow analytics</button>
    <button type="button" onClick={() => choose('denied')}>Reject / withdraw analytics</button>
    <button type="button" onClick={() => setOpen(false)}>Close</button>
  </div> : null;
}
