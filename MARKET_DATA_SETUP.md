# Market data integration setup

This project already has a server-side DSE live-feed integration. It fetches DSE market data from the DSE JSON endpoints and uses the legacy DSE price page as a fallback. Keep requests server-side: the browser should call this app's `/api/*` routes, not third-party hosts directly. This avoids browser CORS issues and keeps scraper credentials out of client code.

## Sources and responsibilities

| Source | Intended use | Integration status |
|---|---|---|
| [DSE markets](https://www.dse.com.bd/markets) | Primary source of official DSE prices, indices, and market summary | Implemented through the DSE live endpoints in `src/server/dseLiveFeed.ts`; configured for `dse.com.bd` and `www.dse.com.bd` |
| [StockNow](https://stocknow.com.bd/) | Potential secondary source for chart/history data, subject to its published API and usage terms | Not connected yet. No supported public data API or endpoint contract is configured in this repository. Do not treat the site's HTML or guessed internal endpoints as a stable integration. |

The app's StockNow-labelled chart and indicators describe the UI/indicator style; they do not mean that the application currently imports market data from StockNow. Until StockNow documents or grants access to a data API, DSE remains the market-data source of record.

## Local setup

1. Install dependencies and create your local environment file:

   ```bash
   npm install
   cp .env.example .env
   ```

2. Start the server:

   ```bash
   npm run dev
   ```

3. Check `http://localhost:3000/api/health` and the dashboard's feed status. Data requests are made by the server, not from the browser.

DSE is fetched directly from `https://dse.com.bd` and `https://www.dse.com.bd`. To change the DSE API hosts (for example, to use a proxy/mirror you control), set `DSE_API_BASES` to a comma-separated list of trusted base URLs in `.env`:

```dotenv
DSE_API_BASES="https://dse.com.bd,https://www.dse.com.bd"
```

The existing feed handles the DSE endpoints, retries, legacy-page fallback, quote validation, and stale-data status. It preserves the last good real snapshot when a fetch fails; it does not invent replacement prices. Do not poll more frequently than permitted by DSE.

## Cloudflare deployment

Deploy the Worker (not a static-only Pages site) so `/api/*`, scheduled refreshes, and KV snapshot persistence are available. Follow [README_CLOUDFLARE.md](README_CLOUDFLARE.md). If DSE blocks the Worker network, use the repository's authenticated external scraper flow in `scripts/README_SCRAPER.md`; set `SCRAPER_API_KEY` as a server secret and never expose it in Vite/client variables.

## Connecting StockNow later

Before enabling an adapter, obtain the provider's documented API details and confirm that automated access and redistribution are permitted. At minimum, the implementation will need:

- An official API base URL and authentication method (if any).
- Supported endpoints and parameters for instrument identifiers, OHLCV history, and update frequency.
- Example success/error responses, rate limits, timezone, units, and historical-data adjustment rules.
- Permission and attribution requirements.

Then implement a server-only provider adapter that converts its verified responses into the app's existing quote/history types, adds timeout and rate-limit handling, and tests parsing against saved, provider-approved response fixtures. Keep DSE authoritative for official market indices and summary values unless StockNow explicitly provides those official values. If StockNow is unavailable, use DSE/last-good data and mark the source or freshness accurately; never silently mix or fabricate values.

## Verification

```bash
npm run lint
npm test
```

Compare the dashboard's data timestamp and official figures with DSE during/after a trading session. The DSE endpoint formats can change, and network access may be restricted by the deployment host; a healthy build alone does not verify live provider access.
