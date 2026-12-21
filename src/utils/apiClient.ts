/**
 * DSE Smart Analyst AI - Client-Side API Throttling, Request Caching & Exponential Backoff Engine.
 */

export interface FetchOptions extends RequestInit {
  cacheTtlMs?: number;
  maxRetries?: number;
  initialDelayMs?: number;
  clientPriority?: 'high' | 'normal' | 'low';
  forceRefresh?: boolean;
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<any>>();
let activeRequestsCount = 0;
const MAX_CONCURRENT_REQUESTS = 2;
const requestQueue: Array<() => void> = [];

function processNextInQueue() {
  if (activeRequestsCount < MAX_CONCURRENT_REQUESTS && requestQueue.length > 0) {
    const nextTask = requestQueue.shift();
    if (nextTask) {
      activeRequestsCount++;
      nextTask();
    }
  }
}

function acquireQueueSlot(isHighPriority = false): Promise<void> {
  if (isHighPriority || activeRequestsCount < MAX_CONCURRENT_REQUESTS) {
    activeRequestsCount++;
    return Promise.resolve();
  }
  return new Promise((resolve) => requestQueue.push(resolve));
}

function releaseQueueSlot() {
  activeRequestsCount = Math.max(0, activeRequestsCount - 1);
  setTimeout(processNextInQueue, 120);
}

function getCacheKey(url: string, options?: RequestInit): string {
  const method = options?.method || 'GET';
  const body = options?.body ? String(options.body) : '';
  return `${method}:${url}:${body}`;
}

function isLiveDseSnapshot(url: string): boolean {
  return /^\/api\/dse\/(?:data|sync-live)(?:\?|$)/.test(url);
}

export function getCachedResponse<T>(cacheKey: string): T | null {
  const entry = memoryCache.get(cacheKey) as CacheEntry<T> | undefined;
  if (!entry) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const stored = sessionStorage.getItem(`dse_api_cache_${cacheKey}`);
        if (stored) {
          const parsed: CacheEntry<T> = JSON.parse(stored);
          if (Date.now() - parsed.timestamp < parsed.ttlMs) {
            memoryCache.set(cacheKey, parsed);
            return parsed.data;
          }
        }
      }
    } catch { /* session storage may be unavailable */ }
    return null;
  }
  if (Date.now() - entry.timestamp < entry.ttlMs) return entry.data;
  memoryCache.delete(cacheKey);
  return null;
}

export function setCachedResponse<T>(cacheKey: string, data: T, ttlMs: number): void {
  const entry: CacheEntry<T> = { data, timestamp: Date.now(), ttlMs };
  memoryCache.set(cacheKey, entry);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const serialized = JSON.stringify(entry);
      if (serialized.length < 500_000) sessionStorage.setItem(`dse_api_cache_${cacheKey}`, serialized);
    }
  } catch { /* session storage may be unavailable or full */ }
}

export function clearClientApiCache(): void {
  memoryCache.clear();
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key?.startsWith('dse_api_cache_')) keysToRemove.push(key);
      }
      keysToRemove.forEach((key) => sessionStorage.removeItem(key));
    }
  } catch { /* session storage may be unavailable */ }
}

/**
 * Fetch with caching, in-flight deduplication, throttling, exponential backoff,
 * and stale fallback for non-live endpoints. Official DSE snapshots deliberately
 * bypass browser/session caches so the existing 60-second app refresh reads the
 * latest upstream snapshot rather than replaying benchmark or yesterday's data.
 */
export async function throttledFetchWithBackoff<T>(url: string, options: FetchOptions = {}): Promise<T> {
  const {
    cacheTtlMs = 60_000,
    maxRetries = 3,
    initialDelayMs = 1000,
    clientPriority = 'normal',
    forceRefresh = false,
    ...fetchInit
  } = options;

  const liveDseSnapshot = isLiveDseSnapshot(url);
  const cacheKey = getCacheKey(url, fetchInit);
  const shouldUseCache = !liveDseSnapshot && !forceRefresh;

  if (shouldUseCache) {
    const cached = getCachedResponse<T>(cacheKey);
    if (cached !== null) return cached;
  }
  if (inFlightRequests.has(cacheKey)) return inFlightRequests.get(cacheKey) as Promise<T>;

  const requestPromise = (async (): Promise<T> => {
    let lastError: unknown = null;
    let attempt = 0;
    await acquireQueueSlot(clientPriority === 'high');

    try {
      while (attempt <= maxRetries) {
        try {
          const requestOptions: RequestInit = liveDseSnapshot
            ? { ...fetchInit, cache: 'no-store', headers: { ...fetchInit.headers, 'Cache-Control': 'no-cache' } }
            : fetchInit;
          const response = await fetch(url==='/api/dse/data' ? '/api/dse/data?compact=1' : url, requestOptions);

          if (response.status === 429) {
            let backoffMs = initialDelayMs * Math.pow(2, attempt) + Math.random() * 400;
            const retryAfter = response.headers.get('retry-after');
            if (retryAfter) {
              const seconds = parseInt(retryAfter, 10);
              if (!isNaN(seconds) && seconds > 0) backoffMs = seconds * 1000;
            }
            attempt++;
            if (attempt > maxRetries) {
              const stale = liveDseSnapshot ? undefined : memoryCache.get(cacheKey);
              if (stale) return stale.data as T;
              throw new Error(`HTTP 429: Rate limit exceeded after ${maxRetries} retries.`);
            }
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
            continue;
          }

          if (!response.ok) throw new Error(`Server returned HTTP ${response.status}: ${response.statusText}`);
          if(response.headers.get('X-Arina-Snapshot')==='1'){
            const snap=await response.json();
            const failed=response.headers.get('X-Arina-Failed');
            const stale=failed && (failed==='unknown'||Date.parse(failed)>=Date.parse(snap.fetchedAtIso));
            const {dashboardFeed}=await import('./dashboardFeed.js');
            return await dashboardFeed(snap,stale?'Last DSE refresh failed':null,Number(response.headers.get('X-Arina-Time'))) as T;
          }
          const data = await response.json() as T;
          if (!liveDseSnapshot && cacheTtlMs > 0) setCachedResponse(cacheKey, data, cacheTtlMs);
          return data;
        } catch (error: unknown) {
          lastError = error;
          attempt++;
          if (attempt <= maxRetries) {
            const backoffMs = initialDelayMs * Math.pow(2, attempt - 1) + Math.random() * 300;
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
          } else {
            break;
          }
        }
      }

      const stale = liveDseSnapshot ? undefined : memoryCache.get(cacheKey);
      if (stale) return stale.data as T;
      throw lastError || new Error(`Failed to fetch ${url} after ${maxRetries} attempts.`);
    } finally {
      releaseQueueSlot();
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

export function scheduleDelayedInitialFetch<T>(fn: () => Promise<T>, delayMs = 1500): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => fn().then(resolve).catch(reject), delayMs);
  });
}
