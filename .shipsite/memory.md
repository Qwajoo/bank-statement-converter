# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-16 · 首页转换必须以英文文本型银行账单为输入，交易逐行关联原文，免费完整 CSV 与原生 XLSX 无登录门槛；不能用平台发票样本冒充银行账单成功案例。 — why: 已批准方案强调原文追溯；平台默认 PDF 验收样本是发票，不是银行账单。 (from run_3606fddf-5dd)

## Open issues
- 2026-12-16 · Deployed WebKit verification intermittently reports an events beacon as 'Load request cancelled' during rapid route navigation; instrumentation makes the run pass, so transport/nav timing still needs diagnosis without su — why: A route networkidle wait did not fully remove the failure; debug request/navigation timestamps showed page events starting immediately before the next navigation. (from run_5f9102a7-19a)
- 2026-12-16 · 设计成功验收样本的 PDF 沿用旧流长度和交叉引用，必须程序重建并实际解析；首页草稿因浏览器额度未渲染。 — why: 结构检查虽通过，但不能证明样本可解析或手机与桌面布局正确，构建验收不得引用为已通过证据。 (from run_3606fddf-5dd)

## Lessons
_(none yet)_

## Release records
- 2026-12-16 · Release record — main head `c91c296527ecc1b89ffe090bf6207058d223e0e1` (c91c296527ec) is the production deploy candidate for Cloudflare Worker `bank-statement-converter` on `bankstatementconverteronline.com`, incorporating the consolidated change (guide routes + analytics tags + CSP). Existing bindings, secrets, and migration set (migrations/0001-0005) are preserved; no new source change is introduced by this release. Shipsite performs the rebuild, deploy and live verification. Verified at pinned base aba6caf50894 against the release report: `wrangler.toml` [env.production] has ASSETS binding to `dist`, D1 database `bank-statement-converter-production` id `3cc790bf-2108-445d-ac39-bb02faeae4ef`, vars `NEXT_PUBLIC_SITE_URL` and `SHIPSITE_ENVIRONMENT`, main `worker.mjs`; build path is `scripts/ops/build-production.mjs` -> OpenNext Cloudflare -> `wrangler deploy`. No discrepancy found. (from release-c91c296-production)
