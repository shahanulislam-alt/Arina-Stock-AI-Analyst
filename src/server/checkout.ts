import { member, allowedOrigin } from "./subscribers.js";
import { verifyAdminSession, readAdminCookie } from "./adminAccess.js";
interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first(): Promise<any>;
  all(): Promise<{ results: unknown[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export type Config = {
  PAYMENTS?: { prepare(sql: string): Statement };
  TRIAL_DAYS?: string;
  BKASH_BUSINESS_NUMBER?: string;
  ADMIN_API_TOKEN?: string;
  ADMIN_LOGIN_PASSWORD?: string;
  STATE: {
    get(key: string): Promise<string | null>;
    put(
      key: string,
      value: string,
      options: { expirationTtl: number },
    ): Promise<void>;
  };
  CHECKOUT_ORIGIN: string;
  BKASH_USERNAME: string;
  BKASH_PASSWORD: string;
  BKASH_APP_KEY: string;
  BKASH_APP_SECRET: string;
  CHECKOUT_MODE: "sandbox" | "live" | "manual";
};
import { plans } from "../membershipPlans.js";
export function expiry(start: number, months: number) {
  const offset = 6 * 3600000;
  const d = new Date(start + offset);
  const date = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months + 1, 0);
  d.setUTCDate(Math.min(date, d.getUTCDate()));
  return d.getTime() - offset;
}
const cookie = "__Host-arinaPass";
const validKey = /^[a-f0-9]{64}$/;
async function orderId(key: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(digest).slice(0, 14), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function checkout(req: Request, c: Config, send = fetch) {
  const url = new URL(req.url),
    action = url.pathname.slice("/api/checkout/".length);
  const reply = (data: object, status = 200, headers = {}) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "no-store", ...headers },
    });
  const manual = c.CHECKOUT_MODE === "manual",
    db = c.PAYMENTS;
  const trialDays = Number(c.TRIAL_DAYS);
  const trial = manual && !c.BKASH_BUSINESS_NUMBER && !!c.TRIAL_DAYS;
  const receiptsOnly = manual && !trial && !c.BKASH_BUSINESS_NUMBER;
  const live = manual || c.CHECKOUT_MODE === "live",
    origin = url.origin;
  if (
    (manual
      ? !db ||
        (trial
          ? !Number.isInteger(trialDays) || trialDays < 1 || trialDays > 30
          : !receiptsOnly &&
            !/^01[3-9][0-9]{8}$/.test(c.BKASH_BUSINESS_NUMBER || "")) ||
        !c.ADMIN_API_TOKEN ||
        !c.ADMIN_LOGIN_PASSWORD
      : !c.STATE ||
        !c.BKASH_USERNAME ||
        !c.BKASH_PASSWORD ||
        !c.BKASH_APP_KEY ||
        !c.BKASH_APP_SECRET) ||
    !allowedOrigin(url, c) ||
    url.protocol !== "https:" ||
    (!live && c.CHECKOUT_MODE !== "sandbox")
  )
    return reply({ enabled: false }, 503);
  const gateway =
    "https://tokenized." +
    (live ? "pay" : "sandbox") +
    ".bka.sh/v1.2.0-beta/tokenized/checkout/";
  const prefix = "bkash:" + c.CHECKOUT_MODE + ":";
  async function api(path: string, data: object, token?: string) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (token) {
      headers.Authorization = token;
      headers["X-APP-Key"] = c.BKASH_APP_KEY;
    } else {
      headers.username = c.BKASH_USERNAME;
      headers.password = c.BKASH_PASSWORD;
    }
    const response = await send(gateway + path, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers,
      body: JSON.stringify(data),
    });
    if (!response.ok) throw Error();
    return (await response.json()) as Record<string, string>;
  }
  async function grant() {
    const v = await api("token/grant", {
      app_key: c.BKASH_APP_KEY,
      app_secret: c.BKASH_APP_SECRET,
    });
    if (!v.id_token) throw Error();
    return v.id_token;
  }
  const session = (key: string) => ({
    "Set-Cookie":
      cookie +
      "=" +
      key +
      "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
      (key ? 366 * 86400 : 0),
  });
  const current =
    req.headers
      .get("cookie")
      ?.split(/;\s*/)
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1) || "";
  const read = async (id: string) =>
    manual
      ? db!.prepare("SELECT * FROM passes WHERE id=?").bind(id).first()
      : JSON.parse((await c.STATE.get(prefix + id)) || "null");
  try {
    const account = manual ? await member(req, c) : null;
    const accountOrder = async () =>
      db!
        .prepare(
          "SELECT * FROM passes WHERE accountId=? ORDER BY created DESC LIMIT 1",
        )
        .bind(account!.id)
        .first();
    if (action === "status" && req.method === "GET") {
      const order = account
        ? await accountOrder()
        : validKey.test(current)
          ? await read(await orderId(current))
          : null;
      return reply({
        enabled: true,
        accountId: account?.id,
        live,
        manual,
        receiptsOnly,
        trialDays: trial ? trialDays : 0,
        trialOrder: order?.amount === 0,
        merchant: manual ? c.BKASH_BUSINESS_NUMBER : undefined,
        reference: order?.reference,
        state: order?.state,
        amount: order?.amount,
        order: order?.id,
        expires: order?.expires || 0,
      });
    }
    if (manual && ["callback", "verify"].includes(action))
      return reply({}, 404);
    const callback = action === "callback" && req.method === "GET";
    if (
      callback ||
      (action === "verify" &&
        req.method === "POST" &&
        req.headers.get("origin") === origin)
    ) {
      const back = () => Response.redirect(origin + "/?checkout=status", 303);
      if (!validKey.test(current)) return callback ? back() : reply({}, 403);
      const id = await orderId(current),
        order = await read(id);
      if (!order) return callback ? back() : reply({}, 404);
      if (
        callback &&
        (url.searchParams.get("paymentID") !== order.paymentID ||
          url.searchParams.get("status") !== "success")
      )
        return back();
      if (!order.expires) {
        const token = await grant(),
          payload = { paymentID: order.paymentID };
        let v = await api("payment/status", payload, token);
        if (v.paymentID !== order.paymentID) throw Error();
        if (v.transactionStatus === "Initiated" && callback) {
          try {
            v = await api("execute", payload, token);
          } catch {
            v = await api("payment/status", payload, token);
          }
        }
        if (
          v.statusCode !== "0000" ||
          v.transactionStatus !== "Completed" ||
          !v.trxID ||
          v.paymentID !== order.paymentID ||
          v.merchantInvoiceNumber !== id ||
          v.currency !== "BDT" ||
          Number(v.amount) !== order.amount
        )
          return callback ? back() : reply({}, 409);
        order.trxID = v.trxID;
        order.expires = expiry(order.created, order.months);
        await c.STATE.put(prefix + id, JSON.stringify(order), {
          expirationTtl: 400 * 86400,
        });
      }
      return callback ? back() : reply({ ok: true });
    }
    if (req.method !== "POST") return reply({}, 405);
    if (
      req.headers.get("origin") !== origin ||
      req.headers.get("content-type") !== "application/json"
    )
      return reply({}, 403);
    if (action === "logout") return reply({}, 200, session(""));
    const body = (await req.json()) as Record<string, string>;
    if (action === "restore") {
      if (
        !validKey.test(body.key) ||
        account ||
        !(await read(await orderId(body.key))) ||
        (await read(await orderId(body.key))).accountId
      )
        return reply({}, 404);
      return reply({}, 200, session(body.key));
    }
    if (manual && action === "cancel-interest" && account) {
      const result = await db!
        .prepare(
          "DELETE FROM passes WHERE accountId=? AND state='requested' AND trx IS NULL AND id=?",
        )
        .bind(account.id, String(body.id))
        .run();
      return reply({}, result.meta.changes ? 200 : 409);
    }
    if (manual && action === "submit") {
      if (
        (!account && !validKey.test(current)) ||
        typeof body.trx !== "string" ||
        !/^[A-Z0-9]{8,20}$/.test(body.trx.trim().toUpperCase())
      )
        return reply({}, 400);
      const r = await db!
        .prepare(
          "UPDATE passes SET trx=?,state='pending' WHERE id=? AND amount>0 AND state IN ('new','rejected','requested')",
        )
        .bind(
          body.trx.trim().toUpperCase(),
          account ? (await accountOrder())?.id : await orderId(current),
        )
        .run();
      return reply({}, r.meta.changes ? 200 : 409);
    }
    if (manual && ["queue", "approve", "reject", "archive", "end"].includes(action)) {
      const admin = verifyAdminSession(
        readAdminCookie(req.headers.get("cookie") || undefined),
        c.ADMIN_API_TOKEN,
        c.ADMIN_LOGIN_PASSWORD,
      );
      if (!admin) return reply({}, 403);
      if (action === "end") {
        if (typeof body.reference !== "string" || !/^[A-F0-9]{10}$/.test(body.reference) ||
            !Number.isSafeInteger(body.expires))
          return reply({}, 400);
        const now = Date.now();
        // Keep approved status for accounting and receipt uniqueness. Match the
        // exact term shown in the confirmation so a stale card cannot end a renewal.
        const result = await db!
          .prepare(
            `UPDATE passes SET expires=?
             WHERE reference=? AND state='approved' AND expires=? AND expires>?`,
          )
          .bind(now, body.reference, Number(body.expires), now)
          .run();
        return reply({}, result.meta.changes ? 200 : 409);
      }
      if (action === "archive") {
        if (typeof body.reference !== "string" || !/^[A-F0-9]{10}$/.test(body.reference))
          return reply({}, 400);
        const now = Date.now();
        // Keep the original receipt and its unique transaction ID intact.
        const result = await db!
          .prepare(
            `INSERT OR IGNORE INTO archived_passes(pass_id, archived_at, archived_by)
             SELECT id, ?, ? FROM passes
             WHERE reference=? AND state='approved' AND expires>0 AND expires<=?`,
          )
          .bind(now, admin, body.reference, now)
          .run();
        return reply({}, result.meta.changes ? 200 : 409);
      }
      if (action === "queue") {
        const now = Date.now();
        const dhaka = new Date(now + 21600000);
        const start =
          Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), 1) - 21600000;
        const summary = await db!
          .prepare(
            `SELECT
          COUNT(CASE WHEN state='approved' AND amount>0 AND expires>? THEN 1 END) AS active,
          COUNT(CASE WHEN state='approved' AND amount>0 AND expires>? AND expires<=? THEN 1 END) AS expiring,
          COALESCE(SUM(CASE WHEN state='approved' AND reviewedAt>=? THEN amount ELSE 0 END),0) AS approved,
          COUNT(CASE WHEN state='requested' THEN 1 END) AS waiting
          FROM passes`,
          )
          .bind(now, now, now + 604800000, start)
          .first();
        const requests = await db!
          .prepare(
            "SELECT name,email,amount,months,reference FROM passes WHERE state='requested' ORDER BY created LIMIT 100",
          )
          .all();
        const members = await db!
          .prepare(
            `SELECT reference,name,email,amount,months,reviewedAt,expires,
                    accountId IS NOT NULL AS linked, expires>? AS active
             FROM passes WHERE state='approved'
             AND NOT EXISTS (SELECT 1 FROM archived_passes a WHERE a.pass_id=passes.id)
             ORDER BY active DESC, reviewedAt DESC, reference`,
          )
          .bind(now)
          .all();
        const pending = await db!
          .prepare(
            "SELECT id,reference,amount,months,trx,name,email,created FROM passes WHERE state='pending' ORDER BY created LIMIT 100",
          )
          .all();
        return reply({
          results: pending.results,
          members: members.results,
          summary,
          requests: requests.results,
        });
      }
      const row = await read(body.id);
      if (
        row?.state !== "pending" ||
        row.trx !== body.trx ||
        Number(body.amount) !== row.amount
      )
        return reply({}, 409);
      const now = Date.now(),
        ok = action === "approve";
      const r = await db!
        .prepare(
          "UPDATE OR IGNORE passes SET state=?,expires=?,reviewedBy=?,reviewedAt=? WHERE id=? AND state='pending' AND trx IS ?",
        )
        .bind(
          ok ? "approved" : "rejected",
          ok
            ? row.amount === 0
              ? now + row.months * 86400000
              : expiry(now, row.months)
            : 0,
          admin,
          now,
          body.id,
          row.trx,
        )
        .run();
      return reply({}, r.meta.changes ? 200 : 409);
    }
    if (action !== "start") return reply({}, 404);
    const plan = plans.find((x) => String(x.months) === body.duration);
    if (
      (!trial && !plan) ||
      (trial && body.duration !== "trial") ||
      body.mode !== c.CHECKOUT_MODE
    )
      return reply({}, 409);
    if (account || validKey.test(current)) {
      const prior = account
        ? await accountOrder()
        : await read(await orderId(current));
      if (prior && (!prior.expires || prior.expires > Date.now()))
        return reply({}, 409);
    }
    const key =
      crypto.randomUUID().replaceAll("-", "") +
      crypto.randomUUID().replaceAll("-", "");
    const id = await orderId(key);
    if (manual) {
      const name = account
          ? account.name
          : typeof body.name === "string"
            ? body.name.trim()
            : "",
        email = account
          ? account.email
          : typeof body.email === "string"
            ? body.email.trim().toLowerCase()
            : "";
      if (
        !name ||
        name.length > 80 ||
        email.length > 200 ||
        !/^\S+@\S+\.\S+$/.test(email)
      )
        return reply({}, 400);
      const trx =
        receiptsOnly && typeof body.trx === "string"
          ? body.trx.trim().toUpperCase()
          : null;
      const interest =
        receiptsOnly && !!account && body.interest === "yes" && !trx;
      if (receiptsOnly && !interest && (!trx || !/^[A-Z0-9]{8,20}$/.test(trx)))
        return reply({}, 400);
      const reference = id.slice(0, 10).toUpperCase();
      await db!
        .prepare(
          "INSERT INTO passes(id,reference,amount,months,created,name,email,state,trx,accountId) VALUES(?,?,?,?,?,?,?,?,?,?)",
        )
        .bind(
          id,
          reference,
          trial ? 0 : plan!.amount,
          trial ? trialDays : plan!.months,
          Date.now(),
          name,
          email,
          interest ? "requested" : trial || receiptsOnly ? "pending" : "new",
          trx,
          account?.id ?? null,
        )
        .run();
      if (account) return reply({ linked: true });
      return reply({ key, url: "/?checkout=status" }, 200, session(key));
    }
    if (!plan) return reply({}, 409);
    const v = await api(
      "create",
      {
        mode: "0011",
        payerReference: id,
        callbackURL: origin + "/api/checkout/callback",
        amount: String(plan.amount),
        currency: "BDT",
        intent: "sale",
        merchantInvoiceNumber: id,
      },
      await grant(),
    );
    const target = new URL(v.bkashURL);
    if (
      v.statusCode !== "0000" ||
      !v.paymentID ||
      target.protocol !== "https:" ||
      !target.hostname.endsWith(".bka.sh")
    )
      throw Error();
    await c.STATE.put(
      prefix + id,
      JSON.stringify({
        id,
        paymentID: v.paymentID,
        amount: plan.amount,
        months: plan.months,
        created: Date.now(),
      }),
      { expirationTtl: 30 * 86400 },
    );
    return reply({ key, url: target.href }, 200, session(key));
  } catch {
    return reply(
      { message: "Verification unavailable. Check status before retrying." },
      503,
    );
  }
}
