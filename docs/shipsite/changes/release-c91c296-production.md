# Release readiness — c91c296 production deploy

Date: 2026 (recorded by Shipsite platform agent)

## Deploy candidate

- Base SHA: `c91c296527ecc1b89ffe090bf6207058d223e0e1` — the current head of `origin/main`, incorporating the consolidated change (guide routes + analytics tags + CSP).
- Production target: Cloudflare Worker `bank-statement-converter` on `bankstatementconverteronline.com`. The existing target is preserved; no new deployment or host is introduced.
- Shipsite performs the rebuild, deploy, and live verification from this base. This note is documentation only; no source change is required or made.

## Production environment (unchanged, must be preserved)

From `wrangler.toml` `[env.production]` (all values unchanged by this release):

- Worker name: `bank-statement-converter` (`workers_dev = true`)
- Assets: binding `ASSETS`, directory `dist`, `run_worker_first = true`, `not_found_handling = "404-page"`
- D1 database: binding `DB`, database name `bank-statement-converter-production`, database id `3cc790bf-2108-445d-ac39-bb02faeae4ef`, migrations dir `migrations`
- Vars: `NEXT_PUBLIC_SITE_URL = "https://bankstatementconverteronline.com"`, `SHIPSITE_ENVIRONMENT = "production"`
- Observability enabled; `version_metadata` binding `CF_VERSION_METADATA`

Secrets and bindings are managed outside this plan and must be left as-is.

## Migrations

The migration set is `migrations/0001_accounts.sql` through `migrations/0005_pack_allocations.sql` (0001 accounts, 0002 contact inbox, 0003 contract, 0004 pancake, 0005 pack allocations). All are already applied to the production D1 database per prior releases; this deploy introduces no new migration.

## Scope

- No application source, config, `wrangler.toml`, or `worker.mjs` file is modified by this release.
- No new deployment target, host, or secret change is introduced.
- Build path remains the existing production build (`scripts/ops/build-production.mjs` → OpenNext Cloudflare build → `wrangler deploy`), executed by Shipsite.
