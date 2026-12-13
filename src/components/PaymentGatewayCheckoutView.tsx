import { plans } from "../membershipPlans.js";
import React, { useState, useEffect } from "react";
export type Plan = {
  enabled: boolean;
  accountId?: string;
  manual?: boolean;
  receiptsOnly?: boolean;
  trialDays?: number;
  trialOrder?: boolean;
  merchant?: string;
  reference?: string;
  state?: string;
  amount?: number;

  live: boolean;
  order?: string;
  expires: number;
};
export async function paymentSession(action: string, body: object = {}) {
  const res = await fetch("/api/checkout/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error();
  return res.json();
}
export function usePlan(accountId?: string) {
  const [plan, set] = useState<Plan>();
  useEffect(() => {
    let stopped = false,
      timer: number;
    async function refresh() {
      try {
        const r = await fetch("/api/checkout/status", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        const p = await r.json();
        if (!stopped) set(r.ok && p.enabled ? p : ({ enabled: false } as Plan));
      } catch {
        if (!stopped) set({ enabled: false } as Plan);
      }
      if (!stopped)
        timer = window.setTimeout(
          refresh,
          location.search.includes("checkout=") ? 10000 : 60000,
        );
    }
    set(undefined);
    refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [accountId]);
  return plan;
}
export function PaymentGatewayCheckoutView({
  plan: p,
  owner,
}: {
  plan?: Plan;
  owner: boolean;
}) {
  const [next, setNext] = useState<{ key: string; url: string }>(),
    [error, setError] = useState(""),
    [receipt, showReceipt] = useState(false),
    [busy, setBusy] = useState(false);
  if (owner)
    return p?.manual ? (
      <Review />
    ) : (
      <p className="text-cyan-400">
        Administrator access included. No payment needed.
      </p>
    );
  const field = "block w-full rounded border border-slate-600 bg-slate-950 p-3";
  const button =
    "rounded bg-cyan-300 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50";
  async function submit(e: React.FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await paymentSession(
        action,
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      if (action === "start" && !result.linked) setNext(result);
      else location.assign("/?checkout=status");
    } catch {
      setError(
        "Could not complete this step. Check your details and refresh. If charged, contact support before trying again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const active = p && p.expires > Date.now();
  return (
    <section className="mx-auto max-w-xl rounded-xl border border-slate-700 bg-slate-900 p-6 space-y-5 text-slate-100">
      <h2 className="text-xl font-bold text-cyan-300">
        Arina research membership
      </h2>
      <aside className="rounded-lg border border-pink-400/30 p-3 text-sm">
        bKash payment support ·{" "}
        <a
          className="font-semibold text-pink-300 underline"
          href="tel:+8801913509446"
        >
          +8801913509446
        </a>
        <p>For enquiries only. Do not send money to this number.</p>
      </aside>
      {!p ? (
        "Checking availability…"
      ) : !p.enabled ? (
        <>
          <ul>
            {plans.map((x) => (
              <li className="flex justify-between py-2" key={x.months}>
                {x.label}
                <strong>৳{x.amount}</strong>
              </li>
            ))}
          </ul>
          <p>bKash checkout is unavailable. Do not send money.</p>
        </>
      ) : (
        <>
          {!p.live && (
            <strong className="text-amber-300">
              Sandbox only. Use test details. No paid access.
            </strong>
          )}
          {next ? (
            <div className="space-y-4">
              {p.receiptsOnly && (
                <p role="status" className="text-emerald-300">
                  Transaction ID submitted to the Approval Desk. Your request is
                  pending review.
                </p>
              )}
              <p>
                Save your private access code now. You need it to restore your
                pass on another device. Keep it secret.
              </p>
              <code className="block break-all select-all">{next.key}</code>
              <a
                className={button + " inline-block"}
                href={next.url}
                rel="noreferrer"
              >
                {p.trialDays || p.receiptsOnly
                  ? "I saved my code · View request"
                  : p.manual
                    ? "I saved my code · Show payment details"
                    : "Continue to bKash"}
              </a>
            </div>
          ) : (
            <>
              {active ? (
                <p>
                  Verified until{" "}
                  {new Date(p.expires).toLocaleString("en-BD", {
                    timeZone: "Asia/Dhaka",
                  })}{" "}
                  Dhaka time.
                </p>
              ) : p.manual && p.order && !p.expires ? (
                p.trialOrder ? (
                  <p>
                    Trial request {p.reference} ·{" "}
                    {p.state === "pending"
                      ? "Awaiting owner approval. No payment required."
                      : "Declined. Please contact support."}
                  </p>
                ) : p.state === "pending" ? (
                  <p>
                    Awaiting review for reference {p.reference}. Do not pay
                    again. This page will update after approval.
                  </p>
                ) : (
                  <form
                    className="space-y-3"
                    onSubmit={(e) => submit(e, "submit")}
                  >
                    {p.state === "requested" && (
                      <div className="space-y-2">
                        <p>
                          Plan saved · ৳{p.amount} · Reference {p.reference}. No
                          payment received. Access starts only after receipt
                          verification.
                        </p>
                        <button
                          type="button"
                          className="underline"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await paymentSession("cancel-interest", {
                                id: p.order,
                              });
                              location.reload();
                            } catch {
                              setError("Please refresh and try again.");
                              setBusy(false);
                            }
                          }}
                        >
                          Cancel request or change plan
                        </button>
                      </div>
                    )}
                    {p.state === "rejected" ? (
                      <p>
                        Receipt could not be confirmed. Check your transaction
                        ID or contact support. Do not pay again.
                      </p>
                    ) : !p.merchant ? (
                      <p>Only submit an existing receipt. Do not send money.</p>
                    ) : (
                      <p>
                        Use bKash Payment to pay ৳{p.amount} to{" "}
                        <strong>{p.merchant}</strong>. Confirm the business name
                        before paying. Enter reference{" "}
                        <strong>{p.reference}</strong>.
                      </p>
                    )}
                    <label>
                      bKash transaction ID
                      <input
                        className={field}
                        name="trx"
                        required
                        pattern="[A-Za-z0-9]{8,20}"
                      />
                    </label>
                    <button disabled={busy} className={button}>
                      Submit for owner review
                    </button>
                  </form>
                )
              ) : p.order && !p.expires ? (
                <p>
                  Payment unconfirmed. If charged, do not pay again. Refresh in
                  a minute or contact support with order {p.order}. If you
                  cancelled without paying, clear this session to restart.
                  <button
                    className={button}
                    onClick={async () => {
                      try {
                        await paymentSession("verify");
                        location.reload();
                      } catch {
                        setError(
                          "Still unconfirmed. If charged, contact support before retrying.",
                        );
                      }
                    }}
                  >
                    Check bKash payment
                  </button>
                </p>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(e) => submit(e, "start")}
                >
                  {p.manual && !p.accountId && (
                    <>
                      <label>
                        Full name
                        <input
                          className={field}
                          name="name"
                          maxLength={80}
                          required
                        />
                      </label>
                      <label>
                        Email for the owner to identify your request
                        <input
                          className={field}
                          type="email"
                          name="email"
                          maxLength={200}
                          required
                        />
                      </label>
                      <p>
                        Keep your private code to sign back in. Email alone
                        cannot restore access.
                      </p>
                    </>
                  )}
                  {p.trialDays ? (
                    <>
                      <input type="hidden" name="duration" value="trial" />
                      <p>
                        Request {p.trialDays} days of free access. The owner
                        must approve your request. Do not send money.
                      </p>
                    </>
                  ) : (
                    <fieldset className="space-y-2">
                      <legend className="mb-3 font-semibold">
                        Choose a subscription
                      </legend>
                      {plans.map((plan) => (
                        <label
                          key={plan.months}
                          className="flex items-center gap-3 border border-slate-600 rounded-lg p-4 cursor-pointer has-[:checked]:border-pink-400"
                        >
                          <input
                            type="radio"
                            name="duration"
                            value={plan.months}
                            required
                            defaultChecked={plan.months === 1}
                          />
                          <span>
                            {plan.label}
                            {plan.months > 1 && (
                              <small className="block text-emerald-300">
                                Save ৳
                                {plans[0].amount * plan.months - plan.amount} vs
                                monthly
                              </small>
                            )}
                          </span>
                          <strong className="ml-auto">
                            ৳{plan.amount.toLocaleString("en-BD")}
                          </strong>
                        </label>
                      ))}
                    </fieldset>
                  )}
                  <input
                    type="hidden"
                    name="mode"
                    value={p.manual ? "manual" : p.live ? "live" : "sandbox"}
                  />
                  <p>
                    {!p.trialDays && (
                      <>
                        One payment for research dashboard access from{" "}
                        {p.manual ? "owner approval" : "checkout creation"}. No
                        automatic renewal. AI services excluded.
                      </>
                    )}
                  </p>
                  {p.receiptsOnly && p.accountId && (
                    <>
                      <p className="text-amber-200">
                        New payments are paused. Save your plan for the owner to
                        review. No charge or access until payment is verified.
                      </p>
                      <label className="flex items-center gap-2 py-2">
                        <input
                          type="checkbox"
                          checked={receipt}
                          onChange={(e) => showReceipt(e.target.checked)}
                        />
                        I already have a bKash receipt
                      </label>
                      {!receipt && (
                        <input type="hidden" name="interest" value="yes" />
                      )}
                    </>
                  )}
                  {p.receiptsOnly && (receipt || !p.accountId) && (
                    <label className="block font-semibold">
                      bKash Payment Transaction ID (TrxID)
                      <input
                        name="trx"
                        required
                        pattern="[A-Za-z0-9]{8,20}"
                        autoComplete="off"
                        className={field + " uppercase"}
                        placeholder="Enter your existing TrxID"
                      />
                      <span className="block mt-2 text-sm font-normal text-slate-300">
                        For existing payments only. Choose the plan matching
                        your receipt. No new payment is requested.
                      </span>
                    </label>
                  )}
                  <p>Never share your PIN or OTP with Arina.</p>
                  <button disabled={busy} className={button}>
                    {p.trialDays
                      ? "Request trial access"
                      : p.receiptsOnly
                        ? p.accountId && !receipt
                          ? "Save plan · No charge"
                          : "Submit receipt for approval"
                        : "Prepare payment"}
                  </button>
                </form>
              )}
              {p.accountId ? null : p.order ? (
                <button
                  className="underline"
                  onClick={async () => {
                    if (
                      confirm(
                        "Keep your access code to restore this order. Clear this session?",
                      )
                    )
                      try {
                        await paymentSession("logout");
                        location.assign("/?checkout=status");
                      } catch {
                        setError("Could not clear session.");
                      }
                  }}
                >
                  Clear pass on this device
                </button>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(e) => submit(e, "restore")}
                >
                  <label>
                    Already paid? Enter your private access code
                    <input
                      name="key"
                      required
                      type="password"
                      className={field}
                    />
                  </label>
                  <button className={button} disabled={busy}>
                    Restore pass
                  </button>
                </form>
              )}
            </>
          )}
        </>
      )}
      <p role="alert" className="text-amber-300">
        {error}
      </p>
    </section>
  );
}

type Receipt = {
  id: string;
  reference: string;
  amount: number;
  months: number;
  trx: string | null;
  name: string;
  email: string;
  created: number;
};
type ApprovedMember = Pick<Receipt, "reference" | "name" | "email" | "months" | "amount"> & {
  reviewedAt: number | null;
  expires: number;
  active: number;
  linked: number;
};
const dhakaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short",
});
function MemberCard({ member: m, onRemove }: {
  member: ApprovedMember;
  onRemove?: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <article className="rounded-lg border border-slate-700 bg-slate-950 p-4 break-words text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-base">{m.name}</strong>
        <span className={m.active ? "text-emerald-300" : "text-slate-400"}>
          {m.active ? "Active" : "Expired"}
        </span>
      </div>
      <p className="text-cyan-200">{m.email}</p>
      <div className="my-2 flex flex-wrap items-center justify-between gap-2">
      <p className="min-w-0">
        {m.amount ? `৳${m.amount} · ${m.months} month${m.months === 1 ? "" : "s"}` : `Trial · ${m.months} days`}
        {" · "}{m.linked ? "Registered account" : "Private pass"}
      </p>
      {onRemove && (
        <button
          type="button"
          className="ml-auto min-h-11 rounded-lg bg-rose-700 px-3 font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          disabled={busy}
          onClick={async () => {
            if (!confirm(m.active
              ? `End the subscription for ${m.name} (${m.email}, ${m.reference}) now instead of ${dhakaTime.format(m.expires)} Dhaka time? This ends paid access without a refund. The account and receipt will be kept.`
              : `Remove the expired membership for ${m.name} (${m.reference}) from this list? The account and payment history will be kept.`)) return;
            setBusy(true);
            setError("");
            try {
              await onRemove();
            } catch {
              setError("Could not update this membership. Refresh and check your admin session.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Updating…" : m.active ? "End subscription" : "Remove expired subscription"}
        </button>
      )}
      </div>
      <p>Approved · {m.reviewedAt ? dhakaTime.format(m.reviewedAt) : "Unknown"}</p>
      <p>{m.active ? "Expires" : "Expired"} · {dhakaTime.format(m.expires)}</p>
      <p className="mt-2 text-slate-400">Reference {m.reference}</p>
      {error && <p role="alert" className="mt-2 text-amber-200">{error}</p>}
    </article>
  );
}
export function Review() {
  const [members, setMembers] = useState<ApprovedMember[]>([]);
  const [search, setSearch] = useState("");
  const visible = members.filter(m =>
    [m.name, m.email, m.reference].some(value =>
      value.toLowerCase().includes(search.trim().toLowerCase())
    )
  );
  const activeMembers = visible.filter(m => m.active);
  const expired = visible.filter(m => !m.active);
  const [rows, set] = useState<Receipt[]>([]),
    [summary, stats] = useState<{
      active: number;
      expiring: number;
      approved: number;
      waiting: number;
    }>(),
    [requests, waiting] = useState<
      Pick<Receipt, "name" | "email" | "amount" | "months" | "reference">[]
    >([]),
    [msg, note] = useState("Loading receipts…");
  async function load(action = "queue", row?: Receipt) {
    try {
      if (row) {
        if (
          !confirm(
            action === "approve"
              ? row.amount === 0
                ? "Grant this free trial?"
                : "I verified the payer, transaction ID and amount against the received bKash payment. Activate this pass?"
              : "Reject this receipt?",
          )
        )
          return;
        await paymentSession(action, row);
      }
      const data = await paymentSession("queue");
      setMembers(data.members || []);
      set(data.results);
      stats(data.summary);
      waiting(data.requests || []);
      note(
        data.results.length
          ? "Verify paid requests against your bKash business statement. Trial requests require no payment."
          : "No pending requests.",
      );
    } catch {
      setMembers([]);
      set([]);
      waiting([]);
      stats(undefined);
      note(
        "Could not complete review. Check your admin session and whether the transaction was already used.",
      );
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="rounded-xl bg-slate-900 text-white p-6 space-y-4">
      <h2>Membership requests</h2>
      {summary && (
        <div className="grid gap-2 sm:grid-cols-2">
          <p>Active paid passes · {summary.active}</p>
          <p>Expiring in 7 days · {summary.expiring}</p>
          <p>
            Approved this month · ৳{summary.approved.toLocaleString("en-BD")}
          </p>
          <details>
            <summary className="cursor-pointer">
              Unpaid plan requests · {summary.waiting}
            </summary>
            <p>
              Oldest 100 shown. Email addresses are unverified. A receipt is
              required before approval.
            </p>
            {requests.map((r) => (
              <p className="break-words py-2" key={r.reference}>
                {r.name} · {r.email} · {r.months} mo · ৳{r.amount} ·{" "}
                {r.reference}
              </p>
            ))}
          </details>
        </div>
      )}
      {summary && (
        <section className="border-t border-slate-700 pt-4 space-y-3">
          <h3 className="font-semibold text-lg">Approved members</h3>
          <p className="text-sm text-slate-300">All times in Dhaka · Email addresses are unverified</p>
          <input
            type="search"
            aria-label="Search approved members"
            placeholder="Name, email or reference"
            className="w-full rounded-lg border border-slate-600 bg-slate-950 p-3"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <p className="text-sm text-slate-300">Memberships expire automatically. End subscription stops access early and keeps the payment record.</p>
          <h4>Active memberships · {activeMembers.length}</h4>
          <div className="grid gap-3 lg:grid-cols-2">
            {activeMembers.map(m => (
              <MemberCard key={m.reference} member={m} onRemove={async () => {
                await paymentSession("end", { reference: m.reference, expires: m.expires });
                await load();
              }} />
            ))}
          </div>
          {!visible.length && <p>{search ? "No matching memberships." : "No approved memberships yet."}</p>}
          {expired.length > 0 && (
            <details open>
              <summary className="cursor-pointer">Expired memberships · {expired.length}</summary>
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                {expired.map(m => (
                  <MemberCard key={m.reference} member={m} onRemove={async () => {
                    await paymentSession("archive", { reference: m.reference });
                    await load();
                  }} />
                ))}
              </div>
            </details>
          )}
        </section>
      )}
      <h3 className="border-t border-slate-700 pt-4 font-semibold">Pending reviews</h3>
      <p>{msg}</p>
      <button className="underline" onClick={() => load()}>
        Refresh
      </button>
      {rows.map((r) => (
        <div key={r.id} className="border-t border-slate-600 pt-3">
          <p className="break-words">
            <strong>{r.name}</strong> · {r.email} (unverified)
          </p>
          <p>
            {new Date(r.created).toLocaleString("en-BD", {
              timeZone: "Asia/Dhaka",
            })}{" "}
            · Reference {r.reference}
          </p>
          {r.amount === 0 ? (
            <strong>Free trial · {r.months} days</strong>
          ) : (
            <strong>
              ৳{r.amount} · {r.months} mo · TrxID {r.trx}
            </strong>
          )}
          <button
            className="p-3 text-green-300"
            onClick={() => load("approve", r)}
          >
            Approve
          </button>
          <button
            className="p-3 text-red-300"
            onClick={() => load("reject", r)}
          >
            Reject
          </button>
        </div>
      ))}
    </section>
  );
}
