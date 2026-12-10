# ARINA production hardening — 10 December 2026

This development branch is a **private research release candidate**, not an authorization to enable public paid subscriptions. Keep production on the known-good main deployment until CI, preview, migration and operational tests are complete.

## Rollback
- Known-good source commit: 3ba471e8a126f258336b063152082a2028fb6424; retained at backup/production-2026-12-10.
- Previously observed Cloudflare production version: 2d6aa086. Verify in Cloudflare before any rollback.
- This source branch does NOT back up KV, runtime secrets, actual subscriber records or DNS. Export production KV securely using authorized account controls before migration. Never commit credentials or personal data.

## History and research
- Existing history workflow runs Sun–Thu 09:40 UTC. The main-branch archive inspected on 10 December contains 641 symbols, with 629 symbols represented on 10 December. This is a structural check, not proof that every row is genuine or current.
- New importer preserves existing data, rejects invalid incoming OHLC, validates dates and reports coverage. Test with `python -m unittest discover -s scripts -p 'test_import_dse_history.py'`. Run the scheduled import on a trusted network; inspect the latest trading-session date and coverage before deploying.
- Existing historical rows have not been independently reconstructed. Do not silently treat retained legacy rows as audited data.
- Run `npm run lint && npm test && npm run build`; the archive research test emits MASTER_ARCHIVE_RESEARCH with retrospective outcomes. This is not an independent holdout, portfolio simulation or profitability guarantee. Require point-in-time universe, corporate actions, independently sourced adjusted prices, official exchange calendar, realistic limits/fills, fees/slippage, pre-registered rules and prospective paper testing before claiming validated performance.
- Master score does not incorporate unverified fundamental or DS30 pressure proxies as additional trade points. DS30 pressure is descriptive, not institutional flows.

## Financial evidence
- Initial GP 2025 annual-report record is source-backed; all other missing records remain unavailable in the evidence panel. Add field-level source, period, units and publication evidence for each issuer. Do not represent old annual numbers as latest quarterly numbers.
- Legacy generated financial fields remain in other modules for compatibility; they are not a reliable source for financial advice. Long-term valuation is withheld until a verified complete dataset and valuation approach exist.

## Identity and payment release gate
- Legacy subscriber browser password storage, public signup/reset/login, payment submission and simulated card collection are disabled in this candidate. Existing production is unchanged. No actual merchant transaction was performed.
- Implement a managed identity provider or transactional server credential/session store, email ownership verification, secure password recovery, rate limiting, audit logging and revocation. Do not migrate browser plaintext passwords; require secure re-enrollment.
- Do not collect card number, CVV, PIN or OTP in the app. Use a verified hosted merchant checkout with server-authenticated callbacks, fixed server-side prices and idempotent transaction reconciliation. Validate approval, denial, expiry, replay prevention and refunds with synthetic users in isolated preview only.
- Admin login continues to require server runtime secrets and signed cookies. Configure Cloudflare Access/rate limits; test direct API access, unauthorized requests, logout and session expiry.

## Costs
- Settings includes a browser-local monthly USD expense ledger. Enter actual dashboard charges. It is not an automatic billing feed or hard cap.
- External OpenAI, Gemini and Groq calls are disabled by default in this candidate. Enable only after the owner reviews provider billing limits and explicitly configures runtime PAID_AI_ENABLED=true. Audit remaining integrations before activation; third-party hosting/scraper costs are separate.
- Review OpenAI usage at https://platform.openai.com/usage, Google Cloud Billing at https://console.cloud.google.com/billing, Groq console at https://console.groq.com/ and Cloudflare dashboard at https://dash.cloudflare.com/.

## SEO and Search Console
- Canonical domain metadata points to https://arinaplatform.com/. The private terminal is noindex/nofollow by design; this does not replace access control.
- For public SEO, create a separate public marketing page with accurate claims and no private dashboard data. Verify domain ownership in Search Console (https://search.google.com/search-console) by adding the specific DNS TXT record generated in the owner's account. Submit a sitemap only for public pages. Do not index the authenticated terminal or preview URLs.
- No DNS records or Search Console ownership settings were changed by this branch.

## Release checklist
1. Confirm CI and Cloudflare preview with isolated KV and secrets.
2. Confirm production backup and secure KV export; verify no user is unexpectedly locked out by private mode.
3. Verify archive freshness, source-backed financial coverage and research results.
4. Confirm admin, restricted APIs, no real payment collection and provider spend settings.
5. Owner approves release scope; merge only tested commit and verify production domain. Retain rollback backup and branches containing unique work.
