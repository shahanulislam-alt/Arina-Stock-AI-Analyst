import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  Activity,
  ChartCandlestick,
  ScanLine,
  Check,
  Plus,
} from "lucide-react";
import { plans } from "./membershipPlans";
import "./discover.css";

type Bar = [string, number, number, number, number, number, number];
const sample: Record<string, Bar[]> = JSON.parse(
  document.getElementById("sample")!.textContent!,
);
const stocks = Object.keys(sample).filter((k) => sample[k].length >= 21);
type Translate = (en: string, bn: string) => string;
const day = (s: string) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
function Chart({ t }: { t: Translate }) {
  const [code, choose] = useState(stocks[0]);
  const [span, range] = useState(40);
  const [hover, inspect] = useState<number | null>(null);
  if (!code)
    return (
      <a href="/#overview">{t("Open market overview", "বাজারের চিত্র দেখুন")}</a>
    );
  const all = sample[code],
    bars = all.slice(-span),
    n = bars.length;
  const i = hover ?? n - 1,
    bar = bars[i],
    prev = all[all.length - n + i - 1]?.[4];
  const high = Math.max(...bars.map((b) => b[2])),
    low = Math.min(...bars.map((b) => b[3]));
  const maxVol = Math.max(1, ...bars.map((b) => b[5]));
  const y = (price: number) => 18 + (173 * (high - price)) / (high - low || 1);
  const step = 480 / n;
  const pct = prev ? 100 * (bar[4] / prev - 1) : null;
  return (
    <div className="terminal" onMouseLeave={() => inspect(null)}>
      <div className="row">
        <div className="symbols">
          {stocks.map((k) => (
            <button
              key={k}
              aria-pressed={k === code}
              onClick={() => {
                choose(k);
                inspect(null);
              }}
            >
              {k}
            </button>
          ))}
        </div>
        <span className="tag">{t("Archive", "আর্কাইভ")}</span>
      </div>
      <div className="row price">
        <div>
          ৳{bar[4].toFixed(2)}{" "}
          {pct !== null && (
            <small className={pct < 0 ? "red" : ""}>
              {pct >= 0 ? "+" : ""}
              {pct.toFixed(2)}%
            </small>
          )}
        </div>
        <time>{day(bar[0])}</time>
      </div>
      <svg
        className="plot"
        viewBox="0 0 548 262"
        role="img"
        aria-label={
          code + " · " + day(bars[0][0]) + " – " + day(bars[n - 1][0])
        }
      >
        {[0, 1, 2, 3, 4].map((j) => (
          <g key={j}>
            <line
              x1="0"
              x2="480"
              y1={18 + j * 43.25}
              y2={18 + j * 43.25}
              stroke="#284047"
              strokeDasharray="3 4"
            />
            <text
              x="545"
              textAnchor="end"
              y={23 + j * 43.25}
              fill="#aac2c6"
              fontSize="14"
            >
              {(high - ((high - low) * j) / 4).toFixed(1)}
            </text>
          </g>
        ))}
        {bars.map(([, o, h, l, c, v], j) => {
          const color = c >= o ? "#48edba" : "#ff787d",
            x = (j + 0.5) * step;
          return (
            <g key={j} fill={color}>
              <line
                x1={x}
                x2={x}
                y1={y(h)}
                y2={y(l)}
                stroke={color}
                strokeWidth="1.6"
              />
              <rect
                x={x - step * 0.32}
                width={step * 0.64}
                y={Math.min(y(c), y(o))}
                height={Math.max(2, Math.abs(y(c) - y(o)))}
                rx="1"
              />
              <rect
                x={x - step * 0.32}
                width={step * 0.64}
                y={256 - (47 * v) / maxVol}
                height={(47 * v) / maxVol}
                opacity=".5"
              />
              <rect
                fill={i === j ? "#ffffff12" : "transparent"}
                x={j * step}
                width={step}
                height={260}
                onPointerMove={() => inspect(j)}
                onClick={() => inspect(j)}
              />
            </g>
          );
        })}
      </svg>
      <div className="row foot">
        <span>
          {t("Volume", "ভলিউম")} {bar[5].toLocaleString("en-US")}
        </span>
        <div>
          {[20, 40]
            .filter((k) => all.length > k)
            .map((k) => (
              <button
                key={k}
                aria-pressed={span === k}
                onClick={() => {
                  range(k);
                  inspect(null);
                }}
              >
                {k} {t("days", "দিন")}
              </button>
            ))}
        </div>
      </div>
      <input
        type="range"
        aria-label={t("Inspect trading session", "লেনদেনের দিন নির্বাচন")}
        min={0}
        max={n - 1}
        value={i}
        onChange={(e) => inspect(Number(e.target.value))}
      />
      <div className="row dates">
        <span>{day(bars[0][0])}</span>
        <span>{day(bars[n - 1][0])}</span>
      </div>
    </div>
  );
}
function Discover() {
  const [bn, set] = useState(
    new URLSearchParams(location.search).get("lang") === "bn",
  );
  const t: Translate = (a, b) => (bn ? b : a);
  const signup = "/?auth=signup#overview";
  return (
    <div lang={bn ? "bn" : "en"}>
      <header>
        <nav className="wrap row">
          <a className="brand" href="#top">
            <img src="/icon-192.png" alt="" width="48" height="48" />
            <span>
              ARINA<small>AI STOCK ANALYSIS</small>
            </span>
          </a>
          <div className="links">
            <a href="#tools">{t("Research tools", "বিশ্লেষণ")}</a>
            <a href="#plans">{t("Pricing", "মূল্য")}</a>
            <a href="#faq">{t("FAQ", "প্রশ্নোত্তর")}</a>
          </div>
          <div className="actions">
            <button
              onClick={() => {
                set(!bn);
                document.documentElement.lang = bn ? "en" : "bn";
                history.replaceState(
                  null,
                  "",
                  (bn ? "/discover" : "/discover?lang=bn") + location.hash,
                );
              }}
            >
              {bn ? "English" : "বাংলা"}
            </button>
            <a className="outline" href="/?auth=signin#overview">
              {t("Sign in", "লগইন")}
            </a>
          </div>
        </nav>
      </header>
      <main id="top" className="wrap">
        <section className="hero">
          <div>
            <div className="eyebrow">
              <i />{" "}
              {t("DHAKA STOCK EXCHANGE RESEARCH", "ঢাকা স্টক এক্সচেঞ্জ বিশ্লেষণ")}
            </div>
            <h1>
              {t("Read the DSE", "ডিএসই বুঝুন")}
              <br />
              <em>{t("beyond price.", "দামের বাইরেও।")}</em>
            </h1>
            <p className="lead">
              {t(
                "A share price jumps. Is the whole market moving? Did volume rise too? Check both before you add a stock to your shortlist.",
                "শেয়ারের দাম বেড়েছে। পুরো বাজারও কি বাড়ছে? লেনদেনের পরিমাণ কি বেড়েছে? তালিকায় শেয়ার রাখার আগে দুটোই যাচাই করুন।",
              )}
            </p>
            <div className="cta">
              <a href={signup} className="primary">
                {t("Create free account", "ফ্রি অ্যাকাউন্ট খুলুন")}{" "}
                <ArrowRight size={19} />
              </a>
              <a href="/#overview">
                {t("Explore dashboard", "ড্যাশবোর্ড দেখুন")}{" "}
                <ArrowUpRight size={16} style={{ verticalAlign: "middle" }} />
              </a>
            </div>
            <p className="muted">
              {t(
                "Free market overview  ·  No payment required",
                "বাজারের সারসংক্ষেপ বিনামূল্যে দেখুন",
              )}
            </p>
          </div>
          <div>
            <Chart t={t} />
            <p className="caption">
              {t(
                "Historical DSE data · Select a candle to inspect the close and volume.",
                "ডিএসইর অতীতের তথ্য · সমাপনী দর ও ভলিউম দেখতে ক্যান্ডেল বাছুন।",
              )}
            </p>
          </div>
        </section>
        <section id="tools">
          <div className="eyebrow">{t("RESEARCH TOOLS", "বিশ্লেষণের টুল")}</div>
          <h2>
            {t("Three checks before you trade", "লেনদেনের আগে তিনটি যাচাই")}
          </h2>
          <div className="features">
            {[
              [
                Activity,
                t("Check the market", "বাজারের অবস্থা দেখুন"),
                t(
                  "Compare advancing, declining and unchanged shares. See how many quotes matched the directory and when the data was collected.",
                  "কতটি শেয়ারের দাম বেড়েছে, কমেছে বা অপরিবর্তিত আছে দেখুন। তথ্য সংগ্রহের সময় ও কভারেজ যাচাই করুন।",
                ),
              ],
              [
                ScanLine,
                t("Test the breakout", "ব্রেকআউট যাচাই করুন"),
                t(
                  "Find rising shares above their previous 20-session high with at least 1.5× average daily volume. Incomplete histories are excluded.",
                  "আগের ২০ সেশনের সর্বোচ্চ দর ছাড়িয়েছে এবং গড়ের অন্তত ১.৫ গুণ ভলিউম হয়েছে এমন শেয়ার দেখুন। অসম্পূর্ণ ইতিহাস বাদ দেওয়া হয়।",
                ),
              ],
              [
                ChartCandlestick,
                t("Review the trend", "প্রবণতা বুঝুন"),
                t(
                  "Compare candlesticks and trading volume with RSI and MACD. Look for momentum that supports the price move.",
                  "ক্যান্ডেলস্টিক ও ভলিউমের সঙ্গে RSI ও MACD মিলিয়ে দামের পরিবর্তনের শক্তি যাচাই করুন।",
                ),
              ],
            ].map(([Icon, title, body]) => {
              const Glyph = Icon as typeof Activity;
              return (
                <article key={String(title)}>
                  <Glyph size={29} />
                  <h3>{String(title)}</h3>
                  <p>{String(body)}</p>
                </article>
              );
            })}
          </div>
        </section>
        <section id="plans">
          <div className="eyebrow">{t("MEMBERSHIP", "সদস্যপদ")}</div>
          <h2>{t("Choose your research period", "সদস্যপদের মেয়াদ বাছুন")}</h2>
          <p>
            {t(
              "Paid membership unlocks the research dashboard after approval. AI services are separate.",
              "অনুমোদনের পর গবেষণা ড্যাশবোর্ড চালু হবে। এআই সেবা আলাদা।",
            )}
          </p>
          <div className="plans">
            {plans.map((p, i) => (
              <article key={p.months}>
                <h3>{t(p.label, ["১ মাস", "৩ মাস", "৬ মাস", "১ বছর"][i])}</h3>
                <strong>৳{p.amount.toLocaleString("en-US")}</strong>
                <p>
                  {p.months === 1
                    ? t("Monthly rate", "মাসিক মূল্য")
                    : t(
                        "Save ৳" +
                          (plans[0].amount * p.months - p.amount) +
                          " vs monthly",
                        "মাসিকের চেয়ে ৳" +
                          (plans[0].amount * p.months - p.amount) +
                          " সাশ্রয়",
                      )}
                </p>
              </article>
            ))}
          </div>
          <div className="notice row">
            <p>
              <Check size={17} />{" "}
              {t(
                "New payments are paused. Sign in to save a plan at no charge. No automatic renewal.",
                "নতুন পেমেন্ট আপাতত বন্ধ। বিনা খরচে প্ল্যান সংরক্ষণ করতে লগইন করুন। স্বয়ংক্রিয় নবায়ন নেই।",
              )}
            </p>
            <a className="outline" href="/?auth=signin#payment">
              {t("View membership", "সদস্যপদ দেখুন")} →
            </a>
          </div>
        </section>
        <section id="faq">
          <h2>{t("Common questions", "সাধারণ প্রশ্ন")}</h2>
          {[
            [
              t("How often do quotes refresh?", "দর কতক্ষণ পরপর আপডেট হয়?"),
              t(
                "Arina checks the DSE feed every minute during scheduled trading hours. Delays are possible. Check the session date and freshness warning before using prices.",
                "নির্ধারিত লেনদেনের সময় প্রতি মিনিটে তথ্য সংগ্রহের চেষ্টা করা হয়। দেরি হতে পারে। সেশনের তারিখ ও সতর্কতা দেখুন।",
              ),
            ],
            [
              t(
                "Does a breakout predict a profit?",
                "ব্রেকআউট কি লাভ নিশ্চিত করে?",
              ),
              t(
                "No. The screen identifies historical price and volume conditions. Prices can reverse, and you can lose money.",
                "না। এই ফিল্টার দাম ও ভলিউমের শর্ত যাচাই করে। দাম কমতে পারে এবং ক্ষতি হতে পারে।",
              ),
            ],
            [
              t("How can I get help?", "কীভাবে সাহায্য পাব?"),
              t(
                "Call Arina support for account questions. Never send money, a PIN or an OTP to the support number.",
                "অ্যাকাউন্ট সংক্রান্ত সহায়তার জন্য কল করুন। এই নম্বরে টাকা, পিন বা ওটিপি পাঠাবেন না।",
              ),
            ],
          ].map(([q, a], i) => (
            <details key={i}>
              <summary>
                {q}
                <Plus size={20} />
              </summary>
              <p>
                {a} {i === 2 && <a href="tel:+8801913509446">+8801913509446</a>}
              </p>
            </details>
          ))}
        </section>
        <footer className="row">
          <span>© Arina AI Stock Analysis</span>
          <a href="/privacy.html">{t("Privacy", "গোপনীয়তা")}</a>
          <a href={signup}>
            {t("Create free account", "ফ্রি অ্যাকাউন্ট খুলুন")}{" "}
            <ArrowUpRight size={16} style={{ verticalAlign: "middle" }} />
          </a>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Discover />);
