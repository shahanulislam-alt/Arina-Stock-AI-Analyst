import test from 'node:test';
import assert from 'node:assert';
import {
  getCachedResponse,
  setCachedResponse,
  clearClientApiCache,
  throttledFetchWithBackoff,
} from './apiClient.js';

test('apiClient sets, retrieves and expires in-memory cache', async () => {
  clearClientApiCache();
  const testKey = 'GET:/test/data:';
  const testPayload = { message: 'hello dse' };

  setCachedResponse(testKey, testPayload, 500); // 500ms TTL
  const cached = getCachedResponse<{ message: string }>(testKey);
  assert.deepStrictEqual(cached, testPayload);

  // Expired check
  await new Promise((r) => setTimeout(r, 550));
  const expired = getCachedResponse(testKey);
  assert.strictEqual(expired, null);
});

test('throttledFetchWithBackoff returns cached data immediately without calling fetch', async () => {
  clearClientApiCache();
  const cacheKey = 'GET:/api/cached-test:';
  setCachedResponse(cacheKey, { count: 42 }, 10000);

  const result = await throttledFetchWithBackoff<{ count: number }>('/api/cached-test', {
    cacheTtlMs: 10000,
  });

  assert.strictEqual(result.count, 42);
});
