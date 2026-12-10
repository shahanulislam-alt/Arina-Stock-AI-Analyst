/** Feed readiness is distinct from Worker uptime. An EOD snapshot is healthy outside market hours. */
export type FeedHealth = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE';

export function classifyFeedHealth(
  hasVerifiedSnapshot: boolean,
  freshnessStatus: string | null | undefined,
  lastFetchError: string | null | undefined,
): FeedHealth {
  if (!hasVerifiedSnapshot) return 'UNAVAILABLE';
  if (lastFetchError || freshnessStatus === 'STALE' || freshnessStatus === 'HISTORICAL_IMPORT') return 'DEGRADED';
  return freshnessStatus === 'LIVE' || freshnessStatus === 'END_OF_DAY' ? 'HEALTHY' : 'DEGRADED';
}
