import {withCloses} from './server/marketPulse.js';
import {subscribers} from "./server/subscribers.js";
import {checkout} from './server/checkout.js';
/**
 * Cloudflare Worker entry point.
 *
 *  - fetch():     serves the Express API (the React app itself is served by the static-assets binding).
 *  - scheduled(): Cron Trigger. Fetches REAL data from DSE and stores one snapshot in KV.
 *
 * Why KV: a Worker has no disk and instances come and go, so the scheduled job writes the latest
 * snapshot to KV and every instance reads it from there. Nothing is simulated.
 */
import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import universeCsv from '../public/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv';
import { fetchLiveSnapshot, type LiveSnapshot } from './server/dseLiveFeed.js';
import { runtimeHooks } from './server/runtime.js';
import historyFile from '../public/data/dse-history.json';
import { setBundledUniverseCsv, setRealHistory } from './data/dseMasterLoader.js';
import { subscriptionStore } from './server/subscriptionStore.js';

const PORT = 8787;
const KEY_SNAPSHOT = 'snapshot:latest';
const KEY_STATUS = 'feed:status';
const KEY_SUBS = 'store:subscriptions';
/** Re-read KV at most this often per Worker instance. */
const HYDRATE_INTERVAL_MS = 10_000;

/** The real session date of the bundled CSV, taken from its file name (AmarStock-DataDownload-YYYYMMDD_...). */
const BUNDLED_CSV_DATE = '2026-10-30';

interface FeedStatus {
  lastSuccessAt?: string;
  lastError?: string | null;
  lastErrorAt?: string;
}

type AppModule = typeof import('./server/app.js');

let initPromise: Promise<{ app: AppModule; handler: ReturnType<typeof httpServerHandler> }> | null = null;
let lastHydrateMs = 0;
let appliedSnapshotIso: string | null = null;
let appliedSubsRev = 0;
let lastBootstrapMs = 0;
let overdue = false;
/** If KV has no snapshot yet, try to fetch one at most this often per instance. */
const BOOTSTRAP_INTERVAL_MS = 5 * 60_000;

/** Heavy start-up (parsing 427 instruments) runs lazily on the first request, not in global scope. */
function init() {
  if (!initPromise) {
    initPromise = (async () => {
      setBundledUniverseCsv(universeCsv, BUNDLED_CSV_DATE);
      setRealHistory(historyFile as unknown as Parameters<typeof setRealHistory>[0]);
      const app = await import('./server/app.js');
      app.app.listen(PORT);
      runtimeHooks.persistSnapshot = async (snapshot: LiveSnapshot) => {
        await saveSnapshot(snapshot);
        await env.STATE.put(KEY_STATUS, JSON.stringify({ lastSuccessAt: snapshot.fetchedAtBst, lastError: null } satisfies FeedStatus));
      };
      return { app, handler: httpServerHandler({ port: PORT }) };
    })().catch((err) => {
      initPromise = null; // do not cache a failed start: the next request tries again
      throw err;
    });
  }
  return initPromise;
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await env.STATE.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (e) {
    console.warn(`[Worker] KV read failed for ${key}:`, (e as Error)?.message);
    return null;
  }
}

async function saveSnapshot(snapshot:LiveSnapshot) {
  const raw=await env.STATE.get(KEY_SNAPSHOT);
  const stored=withCloses(snapshot,raw?JSON.parse(raw):null);
  await env.STATE.put(KEY_SNAPSHOT, JSON.stringify(stored));
}

/** Bring this instance's in-memory data up to date with what the scheduled job stored in KV. */
async function hydrate(app: AppModule): Promise<void> {
  const now = Date.now();
  if (now - lastHydrateMs < HYDRATE_INTERVAL_MS) return;


  const [snapshot, status, subs] = await Promise.all([
    readJson<LiveSnapshot>(KEY_SNAPSHOT),
    readJson<FeedStatus>(KEY_STATUS),
    readJson<{ rev: number; requests: unknown[]; approved: unknown[] }>(KEY_SUBS),
  ]);

  if (snapshot && (!appliedSnapshotIso || Date.parse(snapshot.fetchedAtIso) > Date.parse(appliedSnapshotIso))) {
    if (app.applySnapshotFromWorker(snapshot).updatedCount > 0) appliedSnapshotIso = snapshot.fetchedAtIso;
  }
  lastHydrateMs = Math.max(lastHydrateMs, now);
  const attempted = Math.max(Date.parse(appliedSnapshotIso || '') || 0, Date.parse(status?.lastErrorAt || '') || 0);
  const local = new Date(now+21600000);
  overdue = local.getUTCDay() <= 4 && local.getUTCHours() >= 10 && local.getUTCHours() < 19
    && now-attempted > BOOTSTRAP_INTERVAL_MS && (Boolean(status?.lastError) || local.getUTCHours()<15);
  if (status?.lastError && (!status.lastErrorAt || !appliedSnapshotIso || Date.parse(status.lastErrorAt) >= Date.parse(appliedSnapshotIso))) app.markFeedFailureFromWorker(status.lastError);

  if (subs && subs.rev > appliedSubsRev) {
    subscriptionStore.importState(subs as Parameters<typeof subscriptionStore.importState>[0]);
    appliedSubsRev = subs.rev;
  }
}

/**
 * First visit after a fresh deploy: KV is empty and the cron may not run for hours (it only runs during the
 * DSE session). Fetch real data once in the background so the page is not stuck on N/A.
 */
async function bootstrapSnapshot(app: AppModule): Promise<void> {
  try {
    const snapshot = await fetchLiveSnapshot();
    await saveSnapshot(snapshot);
    await env.STATE.put(KEY_STATUS, JSON.stringify({ lastSuccessAt: snapshot.fetchedAtBst, lastError: null } satisfies FeedStatus));
    if (app.applySnapshotFromWorker(snapshot).updatedCount > 0) appliedSnapshotIso = snapshot.fetchedAtIso;
    console.log(`[Bootstrap] stored snapshot: ${snapshot.quotes.length} quotes, source ${snapshot.source}`);
  } catch (err) {
    const message = (err as Error)?.message || String(err);
    console.error('[Bootstrap] DSE fetch failed:', message);
    try {
      const previous = await readJson<FeedStatus>(KEY_STATUS);
      await env.STATE.put(KEY_STATUS, JSON.stringify({ ...previous, lastError: message, lastErrorAt: new Date().toISOString() } satisfies FeedStatus));
    } catch { /* KV unavailable: nothing more to do */ }
    app.markFeedFailureFromWorker(message);
  }
}

async function persistSubscriptionsIfChanged(): Promise<void> {
  if (!subscriptionStore.dirty) return;
  const rev = Date.now();
  await env.STATE.put(KEY_SUBS, JSON.stringify({ rev, ...subscriptionStore.exportState() }));
  appliedSubsRev = rev;
  subscriptionStore.dirty = false;
}

export default {
  async fetch(request: Request, workerEnv?: unknown, ctx?: unknown): Promise<Response> {
    if(new URL(request.url).pathname.startsWith("/api/member/"))return subscribers(request,workerEnv as Parameters<typeof checkout>[1]);
    if(new URL(request.url).pathname.startsWith("/api/checkout/"))return checkout(request,workerEnv as Parameters<typeof checkout>[1]);
    if (workerEnv && typeof workerEnv === 'object') { Object.assign(process.env, workerEnv); }
    const url = new URL(request.url);
    if(request.method==='GET' && url.pathname==='/api/dse/data' && url.searchParams.get('compact')==='1'){
      const [raw,status]=await Promise.all([env.STATE.get(KEY_SNAPSHOT),readJson<FeedStatus>(KEY_STATUS)]);
      if(raw) return new Response(raw,{headers:{
        'Content-Type':'application/json','Cache-Control':'no-store',
        'X-Arina-Snapshot':'1','X-Arina-Time':String(Date.now()),
        'X-Arina-Failed':status?.lastError ? status.lastErrorAt || 'unknown' : ''
      }});
    }
    const { app, handler } = await init();
    if(['/api/admin/login','/api/admin/logout','/api/admin/session'].includes(url.pathname)) return handler.fetch(request,workerEnv,ctx);
    app.ensureUniverse();
    await hydrate(app);
    if ((!appliedSnapshotIso || (overdue && new URL(request.url).pathname === '/api/dse/data')) && Date.now() - lastBootstrapMs > BOOTSTRAP_INTERVAL_MS && new URL(request.url).pathname.startsWith('/api/')) {
      lastBootstrapMs = Date.now();
      const work = bootstrapSnapshot(app);
      const waitUntil = (ctx as { waitUntil?: (p: Promise<unknown>) => void } | undefined)?.waitUntil;
      if (waitUntil) (ctx as { waitUntil: (p: Promise<unknown>) => void }).waitUntil(work);
      else await work;
    }
    const response = await handler.fetch(request, workerEnv, ctx);
    await persistSubscriptionsIfChanged();
    return response;
  },

  /** Cron Trigger: fetch REAL data from DSE and store it. On failure keep the last good snapshot and record the error. */
  async scheduled(event: {cron:string; scheduledTime:number}): Promise<void> {
    // Retry after the close only while a scheduled refresh has failed.
    if (event?.cron === '*/3 9-12 * * SUN-THU') {
      const utc = new Date(event.scheduledTime);
      // A regular reconciliation already runs at these times.
      if ((utc.getUTCHours() === 9 && utc.getUTCMinutes() === 30) ||
          ([10,12].includes(utc.getUTCHours()) && utc.getUTCMinutes() === 0)) return;
      const status = await readJson<FeedStatus>(KEY_STATUS);
      if (!status?.lastError || (status.lastErrorAt && Date.now()-Date.parse(status.lastErrorAt)<120000)) return;
    }
    try {
      const snapshot = await fetchLiveSnapshot();
      await saveSnapshot(snapshot);
      await env.STATE.put(
        KEY_STATUS,
        JSON.stringify({ lastSuccessAt: snapshot.fetchedAtBst, lastError: null } satisfies FeedStatus),
      );
      console.log(`[Cron] stored snapshot: ${snapshot.quotes.length} quotes, source ${snapshot.source}`);
    } catch (err) {
      const message = (err as Error)?.message || String(err);
      const previous = await readJson<FeedStatus>(KEY_STATUS);
      await env.STATE.put(
        KEY_STATUS,
        JSON.stringify({ ...previous, lastError: message, lastErrorAt: new Date().toISOString() } satisfies FeedStatus),
      );
      console.error('[Cron] DSE fetch failed:', message);
    }
  },
};
