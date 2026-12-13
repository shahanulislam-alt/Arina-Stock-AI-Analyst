import test from "node:test";
import assert from "node:assert/strict";
import {
  marketPulse,
  staleSnapshot,
  withCloses,
  type StoredSnapshot,
} from "./marketPulse.js";
const date = "2026-12-13";
const quote = {
  code: "A",
  open: 9,
  high: 12,
  low: 8,
  close: 11,
  ltp: 11,
  volume: 150,
  delta: 1,
  changePct: 10,
  ycp: 10,
};
function snap(day: string, n = 380) {
  return {
    summary: { marketDate: day },
    fetchedAtIso: day + "T10:00:00Z",
    marketPhase: "closed",
    source: "DSE_JSON_API",
    quotes: Array.from({ length: n }, (_, i) => ({ ...quote, code: "Q" + i })),
  } as StoredSnapshot;
}
test("DSE rejects shrinking or older feeds and archives completed bars only", () => {
  const prev = snap("2026-12-10"),
    now = snap(date);
  assert.throws(() => withCloses(prev, now));
  assert.throws(() => withCloses(snap(date, 180), now));
  prev.quotes[1].open = undefined;
  const saved = withCloses(now, prev).priorCloses!["2026-12-10"];
  assert.equal(saved.Q0.close, 11);
  assert.equal(saved.Q1, undefined);
  assert.deepEqual(
    withCloses(now, { ...prev, marketPhase: "open" }).priorCloses,
    {},
  );
});
test("live data times out after three minutes and closed prices stay dated", () => {
  const iso = date + "T06:00:00Z",
    t = Date.parse(iso);
  assert.equal(staleSnapshot(date, iso, true, true, t + 179000), false);
  assert.equal(staleSnapshot(date, iso, true, true, t + 181000), true);
  assert.equal(staleSnapshot(date, iso, false, false, t + 400000), false);
  assert.equal(staleSnapshot(date, iso, false, true, t + 86400000), true);
});
test("20 sessions exclude the current bar, missing and synthetic prices", () => {
  const history = Array.from(
    { length: 28 },
    (_, i) => new Date(Date.UTC(2026, 10, 13 + i)),
  )
    .filter((d) => d.getUTCDay() < 5)
    .map((d) => ({
      date: d.toISOString().slice(0, 10),
      open: 9,
      low: 8,
      high: 10,
      close: 9,
      volume: 100,
      archived: true,
      synthetic: false,
    }));
  const scan = () =>
    marketPulse(
      date,
      [{ company: { tradingCode: "A", ohlcvHistory: history }, quote }],
      2,
    );
  history.push({ ...history[0], date, high: 100, volume: 100000 });
  assert.equal(scan().leaders[0].ratio, 1.5);
  history[2].synthetic = true;
  assert.equal(scan().eligible, 0);
  history[2].synthetic = false;
  history.splice(19, 1);
  assert.equal(scan().total, 0);
});
