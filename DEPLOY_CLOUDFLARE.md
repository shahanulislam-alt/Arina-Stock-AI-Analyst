# Deploy ARINA DSE Smart Analyst to Cloudflare Pages

## Frontend (Cloudflare Pages)

1. Push this repo to GitHub.
2. Cloudflare Dashboard → Workers & Pages → Create application → Pages → Connect to Git.
3. Build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Node version: 20 or 22

Live DSE data uses official APIs:
- https://www.dse.com.bd/api/live/prices
- https://www.dse.com.bd/api/live/market
