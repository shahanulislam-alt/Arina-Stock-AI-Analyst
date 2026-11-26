/**
 * Runtime helpers shared by the Express app and the Cloudflare Worker entry.
 */
import type { LiveSnapshot } from './dseLiveFeed.js';

/** True when running inside a Cloudflare Worker (no writable disk, no long-lived timers). */
export const isCloudflareWorker: boolean =
  typeof navigator !== 'undefined' && (navigator as { userAgent?: string }).userAgent === 'Cloudflare-Workers';

/**
 * Hooks the Worker entry can fill in so shared code can persist/restore state.
 * In plain Node these stay empty and the app keeps its state in memory.
 */
export const runtimeHooks: {
  /** Persist a freshly received snapshot (e.g. to Cloudflare KV). */
  persistSnapshot?: (snapshot: LiveSnapshot) => Promise<void>;
} = {};
