# Deploy Arina on Cloudflare (as a WORKER, not Pages)

Why the page showed N/A: a Cloudflare **Pages** project only serves static files. This app also needs a backend
(`/api/*`, in `src/worker.ts`). Only a **Worker** runs it.

## Step 1: Google AI Studio -> GitHub
1. Upload this ZIP to Google AI Studio (or just keep it as your source) and test it there.
2. Put every file of this ZIP in your GitHub repo (replace the old files, keep `main` as the branch).
   Make sure `wrangler.jsonc`, `src/worker.ts` and `DEPLOY_STEP_BY_STEP.md` are in the repo root/src.

## Step 2: Get the Workers Paid plan (about USD 5/month)
Cloudflare dashboard -> Workers & Pages -> Plans -> Workers Paid.
(The Free plan's CPU limit is too small for ~430 stocks.)

## Step 3: Create the Worker from GitHub
1. Workers & Pages -> **Create application** -> **Import a repository** under the *Workers* section
   (NOT "Pages"). Choose the repo, branch `main`.
2. Worker name: `arina-stock-ai-analyst` (must match `wrangler.jsonc`).
3. Build command: `npm run build`
4. Deploy command: `npx wrangler deploy`
5. Save and Deploy. The first deploy creates the KV storage `STATE` automatically.
   (If it complains about KV: Storage & Databases -> KV -> Create namespace `STATE`, copy its ID and put
   `"id": "<ID>"` next to `"binding": "STATE"` in `wrangler.jsonc`, commit, redeploy.)

## Step 4: Add the secrets on the Worker
Worker -> Settings -> Variables and Secrets -> Add (type: Secret):
- `GEMINI_API_KEY`
- `OPENAI_API_KEY` (optional)
- `SCRAPER_API_KEY` (any long random text)
Secrets you added to the old Pages project do NOT carry over. Then redeploy.

## Step 5: Move the domain
1. Pages project -> Custom domains -> remove your domain.
2. Worker -> Settings -> Domains & Routes -> Add -> Custom domain -> `yourdomain.com` (and `www.`).
3. When it works, delete the old Pages project.

## Step 6: Check
- Open `https://yourdomain/api/health`: it must show JSON.
- Open the site. The first visit fetches DSE data by itself; if it still shows N/A press **Sync DSE Feed**.
- Cron updates data every minute during the DSE session (Sun-Thu 10:00-14:30 Dhaka).

## If `/api/health` shows `lastFetchError` (403 / blocked)
DSE may block Cloudflare. Run `scripts/dse_live_scraper.py` on your PC or a small VPS (see README_CLOUDFLARE.md).
