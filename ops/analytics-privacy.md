# Optional analytics and one-shot operations

Owner-authorized scope: bank-statement-converter only. No GSC, schedules, Preview deployment, payment changes, or QA_GO.

`node scripts/ops/build-production.mjs` reads this project's ignored `.dev.vars` in memory and passes only `NEXT_PUBLIC_CLARITY_PROJECT_ID` from that file to Next. Bing and Clarity API credentials never enter browser code. Build environment must be production and browser hostname must be the production domain before the tag can load.

`GET /api/geo` trusts only Cloudflare `request.cf.country`: the 30 EEA states plus GB/CH require consent. Unknown geography, malformed metadata and endpoint failures fail closed. Responses are private/no-store for browsers and both CDN caches. No IP or per-user geography is persisted. Explicit opt-in is required globally, including unrestricted countries. Footer Cookie Settings works on every page; withdrawal persists rejection, denies both Consent V2 storage categories, clears first-party Clarity cookies and immediately reloads.

Contact pages, `/api` routes, login/auth/account pages, authenticated sessions, tool/converter workflows, query/fragment URLs and all Preview hosts exclude optional SDKs (GA4, GTM, Clarity, Plausible). The home page injects them only after an explicit Allow analytics click in the current tab session (persisted localStorage consent on non-sensitive pages such as /pricing/ and /methodology/ injects them automatically on load). Body, tool, PDF and generated dynamic account/form containers carry masks before sensitive content can render. Logged-in data observed after recording started forces reload before rendering. No identify/custom-event API is used. Clarity is deliberately limited to anonymous static information pages because masking text alone cannot guarantee attributes, file names, blob URLs, PDF canvases and financial workflows are safe. All public page text is masked as an additional precaution. Advertising storage always stays denied.

Manual API commands (no scheduler):

```text
node scripts/ops/pull-bing-clarity.mjs --bing
node scripts/ops/pull-bing-clarity.mjs --bing --submit
node scripts/ops/pull-bing-clarity.mjs --clarity --days=3
```

No source is selected by default; read-only Bing queries never submit. `--submit` allows only the production sitemap and /, /pricing/, /methodology/. JSON REST success requires a valid `d` envelope; submissions additionally require `d:null`. Quota is verified before the URL batch. Only counts, numeric quotas and safe crawl statistics are retained. API success means received, not indexed.

Clarity accepts days 1–3. An exclusive durable `.cache/ops/clarity-attempt.json` is written before HTTP; any existing marker prevents another attempt, including interrupted, timeout, redirect and error attempts. Do not delete the marker or rerun against a copied workspace to evade this limit. This task already used its single request; reuse `.cache/ops/summary.json`, which contains only sanitized counts/status. Fetch uses manual redirects and no retries. Empty arrays are `empty_data`; HTTP, malformed JSON and transport failures remain errors. No raw dashboard rows, URLs, API errors or tokens are logged. The script is pinned to this site; another site requires its own isolated project, credentials and explicit authorization.

Validation: `npm test`, `node checks/payment-environments.mjs`, `node checks/privacy-consent.mjs`, `python checks/privacy-browser.py`, `python checks/privacy-sdk.py`, `node scripts/ops/scan-private-values.mjs`. Browser matrix uses synthetic data and an intercepted SDK; SDK check separately uses the real Microsoft tag and decompressed outgoing bodies, on an isolated built document with mocked geography/session. No customer input is used. SDK tests generate synthetic analytics traffic and must be run intentionally.

Official references checked 2026-12-18:

- [Consent V2](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2)
- [Consent management](https://learn.microsoft.com/en-us/clarity/consent-management): denied storage alone still allows cookieless collection, so the tag is withheld until opt-in.
- [Mask content](https://learn.microsoft.com/en-us/clarity/clarity-masking): explicit inherited HTML masks; do not store sensitive data in CSS.
- [Data Export](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api): Bearer authentication, 1–3 days, 10/day platform quota; this task limits itself to one request.
- [SubmitFeed](https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.submitfeed)
- [SubmitUrlbatch](https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.submiturlbatch)
- [GetCrawlStats](https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getcrawlstats)
- [GetUrlSubmissionQuota](https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.geturlsubmissionquota)
