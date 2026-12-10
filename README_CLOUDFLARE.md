# Deploying Arina Stock AI Analyst on Cloudflare

The app runs as **one Cloudflare Worker**:

- the React app is served from static assets (`dist/`)
- the Express API runs in the Worker (`src/worker.ts`)
- a **Cron Trigger** fetches real DSE data every minute during the session and stores it in **KV**

> **You need the Workers Paid plan (about USD 5/month).** Starting the analytics for ~430 stocks takes about
> 1 second of CPU, far above the Free plan's per-request CPU limit. Check Cloudflare's current limits page.

## One-time setup (about 15 minutes)

1. **Create a Cloudflare account** and subscribe to Workers Paid.
2. Install and log in:
   ```bash
   npm install
   npx wrangler login
   ```
3. **Create the KV namespace** and paste the printed `id` into `wrangler.jsonc` (`kv_namespaces[0].id`):
   ```bash
   npx wrangler kv namespace create STATE
   ```
4. **Set secrets** (each command asks you to type the value):
   ```bash
   npx wrangler secret put SCRAPER_API_KEY     # long random string, also used by scripts/dse_live_scraper.py
   npx wrangler secret put ADMIN_API_TOKEN     # private random signing key, at least 32 characters
   npx wrangler secret put ADMIN_LOGIN_PASSWORD # unique administrator password, at least 16 characters
   npx wrangler secret put GEMINI_API_KEY      # only if Gemini is needed
   npx wrangler secret put OPENAI_API_KEY      # only if OpenAI is needed
   ```
5. **Build and deploy:**
   ```bash
   npm run cf:deploy
   ```
6. **Check it works:** open `https://arina-stock-ai-analyst.<your-subdomain>.workers.dev/api/health`.
   `lastFetchError` should be `null` after the first market-hours minute. Outside market hours you can trigger
   the fetch yourself: Cloudflare dashboard -> Workers -> your Worker -> Triggers -> Cron -> *Trigger*.


## Why "Sync failed ... HTTP 405" happens

The Sync button sends `POST /api/dse/sync-live`. If the site is served as **static files only** (for example a
Cloudflare *Pages* project, or a Worker that only has the `assets` setting), the host refuses POST requests and answers
`405 Method Not Allowed` with an HTML page, which the app reports as "non-JSON (HTTP 405)".
Fix: deploy this repo as a **Worker** (`wrangler.jsonc` has `main`, the cron and the KV binding):

- From your PC: `npm run cf:deploy`, or
- From the Cloudflare dashboard: **Workers & Pages -> Create -> Import a repository** (a *Worker*, not *Pages*).
  Build command `npm run build`, deploy command `npx wrangler deploy`. Delete the old Pages project and the old
  `workers/` + `wrangler.toml` files if they are still in your repo (this version replaces them).

To confirm it is fixed, open `https://<your-domain>/api/health`: it must return JSON.

## Connect arinaplatform.com (registered at Porkbun)

1. Cloudflare dashboard -> **Add a site** -> `arinaplatform.com` -> Free plan.
2. Cloudflare shows two nameservers. At Porkbun: Domain -> **Authoritative Nameservers** -> replace with those two.
3. When Cloudflare shows the site as *Active*: Worker -> **Settings -> Domains & Routes -> Add -> Custom domain**
   and add `arinaplatform.com` and `www.arinaplatform.com`.
4. Delete the old Vercel DNS records (the `CNAME` to `cname.vercel-dns-0.com`).

## Automatic deploys from GitHub

Cloudflare dashboard -> Workers -> your Worker -> **Settings -> Builds -> Connect to Git**. Build command
`npm run build`, deploy command `npx wrangler deploy`. Every push to `main` deploys.

## IMPORTANT: DSE may block Cloudflare

Cloudflare's servers are not guaranteed to be allowed by DSE. Test early: after step 5, look at `/api/health`.
If `lastFetchError` mentions HTTP 403/blocked, use the **external scraper**, which runs on a machine DSE
accepts (your PC, a small VPS or a scheduled GitHub Action) and pushes data to your Worker:

```bash
pip install requests
export APP_URL=https://arinaplatform.com
export SCRAPER_API_KEY=<same value as the secret>
python scripts/dse_live_scraper.py --loop
```

You can also set `DSE_API_BASES` (a Worker variable) to a proxy/mirror of the DSE API.

## Real price history (needed for the MACD Indication tab)

The GitHub Action **Update DSE history** (`.github/workflows/dse-history.yml`) runs this every trading day
and commits the file; Cloudflare then redeploys. If DSE blocks GitHub's servers the Action fails harmlessly
and you can run the script on your own PC instead.

Without real history the app has one real candle per stock and fills the rest with generated padding
(flagged `synthetic`, and the dashboard says so). To fix that, once:

```bash
pip install bdshare pandas
python scripts/import_dse_history.py 120
git add public/data/dse-history.json && git commit -m "data: real DSE history" && git push
```

## Local testing

```bash
npm run dev            # Node + Vite, the same Express app
npm run cf:dev         # real Workers runtime (workerd) on http://localhost:8787
curl "http://localhost:8787/cdn-cgi/handler/scheduled"   # run the cron job by hand (needs: wrangler dev --test-scheduled)
npm run lint && npm test
```

## Known limits on Cloudflare

- **Live push (SSE) is off.** Workers cannot broadcast to open connections across instances. The browser
  polls `/api/dse/data` every 60 seconds instead (this already existed in the app).
- **Subscriptions** (requests + approved users) are stored in KV as one JSON document. Fine for a small user
  base; move to D1 if you grow. Concurrent admin edits are last-write-wins.
- **Email via SMTP (nodemailer)** is not verified on Workers. Prefer an HTTP email API (Resend, Brevo, ...)
  for production.
- Administrator-only routes use server-signed, Secure, HttpOnly, SameSite=Strict sessions. Set separate
  ADMIN_API_TOKEN and ADMIN_LOGIN_PASSWORD runtime secrets for Preview and Production. Configure
  Cloudflare rate limiting or Access for /api/admin/login before public release.
- Public subscriber registration, subscriber login/password reset, and payment submission are disabled in
  the private hardening candidate. Do not accept customer payments until a managed identity system and a
  real hosted merchant checkout with verified server callbacks are implemented and tested.
- Paid AI calls are disabled unless PAID_AI_ENABLED=true. Leave it unset/false until authenticated usage,
  provider billing limits and per-user quotas are implemented and reviewed.


### Preview build configuration (npm)

The repository uses `package-lock.json` as its dependency lockfile. In Workers Builds, configure both production and the individual preview tracking branch to use `npm ci && npm run build` with the build-time variable `SKIP_DEPENDENCY_INSTALL=true`. Use `npx wrangler deploy` only for production and `npx wrangler preview` for branch previews. Save the configuration before triggering a new commit build. Inspect the actual build log to confirm the effective settings. Keep preview runtime secrets and state bindings separate from production; do not import production credentials or writable state solely to test a preview.

### Administrator sign-in (required before release)

Configure two private **runtime secrets** in the preview: `ADMIN_API_TOKEN` (existing random signing key, minimum 32 characters) and `ADMIN_LOGIN_PASSWORD` (new unique strong password, minimum 10 characters; preferably 16 or more). Use separate values in production. Do not put these in build variables, source code, or public Vite configuration. The old bundled administrator passwords are no longer accepted; rotate any reused credentials. Sign in through the normal administrator email/password form using the configured password. The Approval Desk and other privileged APIs then use an HttpOnly, Secure, SameSite=Strict session cookie with an eight-hour expiry. No separate API unlock prompt is needed. Logout clears the browser cookie; rotating either secret invalidates previously issued sessions. Configure rate limiting for the admin login endpoint before public release. The email approval URLs no longer perform mutations; approve or decline in the authenticated desk.

Before enabling real registration or payments: replace the legacy browser-local authentication and bundled default passwords with server-verified sessions and password hashing (or an identity provider); restrict paid AI API usage to authenticated accounts, implement rate limits, review retained legacy plaintext credentials in browser/KV storage, rotate any exposed credentials, and validate authorization in production. The administrator session is a limited hardening measure, not a complete subscription authentication system. Do not import production user records or API keys into the preview. Test only with synthetic accounts and isolated storage.

The Master Bullish Scanner's historical research panel uses chronological price/volume setups and modeled fills, not a fully calibrated forecast; validate data provenance, corporate actions, exchange price limits, survivorship bias and out-of-sample results before relying on signals.
