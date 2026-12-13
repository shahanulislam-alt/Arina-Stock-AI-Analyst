import React from "react";
import type { MarketOverviewData } from "../types/dse.js";
export function MarketPulse({
  overview: o,
  select,
  failed,
  bn,
}: {
  overview: MarketOverviewData;
  select: (s: string) => void;
  failed: boolean;
  bn: boolean;
}) {
  const p = o.pulse;
  if (!p) return null;
  const n = p.up + p.down + p.flat;
  const paused = failed || o.freshnessStatus === "STALE" || !p.eligible;
  return (
    <section className="mb-4 rounded-2xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-200 space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-bold text-white">
          {bn ? "বাজারের চিত্র" : "DSE market pulse"} · {p.date}
        </h2>
        <span>
          {p.matched} / {p.listed}{" "}
          {bn ? "কোম্পানির দর পাওয়া গেছে" : "directory entries matched"}
        </span>
      </div>
      <div className="flex gap-3 flex-wrap font-semibold">
        <span className="text-emerald-300">
          ↑ {p.up} {bn ? "বেড়েছে" : "advanced"}
        </span>
        <span>
          • {p.flat} {bn ? "অপরিবর্তিত" : "unchanged"}
        </span>
        <span className="text-rose-300">
          ↓ {p.down} {bn ? "কমেছে" : "declined"}
        </span>
      </div>
      {n > 0 && (
        <div aria-hidden className="flex h-2 rounded overflow-hidden">
          <div
            className="bg-emerald-400"
            style={{ width: (p.up / n) * 100 + "%" }}
          />
          <div
            className="bg-slate-500"
            style={{ width: (p.flat / n) * 100 + "%" }}
          />
          <div
            className="bg-rose-400"
            style={{ width: (p.down / n) * 100 + "%" }}
          />
        </div>
      )}
      <p className="text-slate-300">
        {bn
          ? "লেনদেন ও আগের বন্ধ দর আছে এমন শেয়ার"
          : "Traded symbols with a previous close"}{" "}
        · {n}
      </p>
      <h3 className="font-bold text-cyan-300">
        {bn ? "২০ সেশনের ব্রেকআউট" : "20-session breakouts"}{" "}
        {paused ? "" : " · " + p.total}
      </h3>
      {paused ? (
        <p className="text-amber-200">
          {bn
            ? "স্ক্যান স্থগিত। সাম্প্রতিক দর ও সম্পূর্ণ ইতিহাস প্রয়োজন।"
            : "Scan paused. A current feed and 20 complete prior sessions are required."}
        </p>
      ) : (
        <>
          <p>
            {bn ? "পরীক্ষিত শেয়ার" : "Screened"} {p.eligible} ·{" "}
            {bn
              ? "আগের ২০ সেশনের সর্বোচ্চ দর অতিক্রম ও গড় ভলিউমের অন্তত ১.৫ গুণ।"
              : "Price up and above the previous 20 highs with at least 1.5× average daily volume."}
          </p>
          {!p.total && (
            <p>{bn ? "কোনো শেয়ার মেলেনি।" : "No matches this session."}</p>
          )}
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {p.leaders.map((r) => (
              <button
                key={r.code}
                onClick={() => select(r.code)}
                className="rounded-lg p-3 bg-slate-800 text-left hover:bg-slate-700"
              >
                <strong>{r.code}</strong> · ৳{r.price}{" "}
                <span className="text-emerald-300">
                  +{r.change.toFixed(2)}%
                </span>
                <div>
                  {bn ? "সর্বোচ্চ" : "Prior high"} ৳{r.high} ·{" "}
                  {r.ratio.toFixed(2)}× {bn ? "ভলিউম" : "volume"}
                </div>
              </button>
            ))}
          </div>
        </>
      )}
      <small className="block text-slate-300">
        {bn ? "ইতিহাস" : "Archive through"} {p.through || "—"} ·{" "}
        {bn
          ? "গবেষণার জন্য। লাভ নিশ্চিত নয়।"
          : "Up to six by relative volume. Intraday volume is partial. Research only."}
      </small>
    </section>
  );
}
