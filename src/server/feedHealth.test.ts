import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFeedHealth } from './feedHealth.js';

test('EOD data is healthy when the market is closed and the last fetch succeeded', () => {
  assert.equal(classifyFeedHealth(true, 'END_OF_DAY', null), 'HEALTHY');
  assert.equal(classifyFeedHealth(true, 'LIVE', null), 'HEALTHY');
});
test('health must not claim a successful feed when the snapshot is missing or stale', () => {
  assert.equal(classifyFeedHealth(false, 'END_OF_DAY', null), 'UNAVAILABLE');
  assert.equal(classifyFeedHealth(true, 'STALE', null), 'DEGRADED');
  assert.equal(classifyFeedHealth(true, 'LIVE', 'DSE connection failed'), 'DEGRADED');
  assert.equal(classifyFeedHealth(true, 'HISTORICAL_IMPORT', null), 'DEGRADED');
  assert.equal(classifyFeedHealth(true, 'UNKNOWN', null), 'DEGRADED');
});
