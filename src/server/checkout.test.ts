import test from "node:test";
import assert from "node:assert/strict";
import { checkout, expiry } from "./checkout.js";
test("Dhaka month end and leap year", () => {
  assert.equal(
    expiry(Date.parse("2028-01-30T19:00Z"), 1),
    Date.parse("2028-02-28T19:00Z"),
  );
  assert.equal(
    expiry(Date.parse("2028-02-29T02:00Z"), 12),
    Date.parse("2029-02-28T02:00Z"),
  );
});
for (const [duration, price] of [
  ["1", "300"],
  ["3", "700"],
  ["6", "1200"],
  ["12", "1900"],
]) {
  test("bKash " + duration + " months", async () => {
    const db = new Map<string, string>(),
      origin = "https://example.org",
      base = origin + "/api/checkout/";
    const config = {
      STATE: {
        get: async (k: string) => db.get(k) || null,
        put: async (k: string, v: string) => {
          db.set(k, v);
        },
      },
      CHECKOUT_ORIGIN: origin,
      BKASH_USERNAME: "u",
      BKASH_PASSWORD: "p",
      BKASH_APP_KEY: "k",
      BKASH_APP_SECRET: "s",
      CHECKOUT_MODE: "sandbox" as const,
    };
    let invoice = "",
      amt = "1",
      executions = 0,
      paid = false;
    const mock: typeof fetch = async (url, init) => {
      const path = String(url),
        body = JSON.parse(String(init?.body));
      if (path.endsWith("grant")) return Response.json({ id_token: "token" });
      if (path.endsWith("create")) {
        assert.equal(body.amount, price);
        invoice = body.merchantInvoiceNumber;
        return Response.json({
          statusCode: "0000",
          paymentID: "test",
          bkashURL: "https://sandbox.bka.sh/test",
        });
      }
      if (path.endsWith("execute")) {
        executions++;
        paid = true;
      }
      return Response.json({
        paymentID: "test",
        transactionStatus: paid ? "Completed" : "Initiated",
        statusCode: "0000",
        merchantInvoiceNumber: invoice,
        currency: "BDT",
        amount: amt,
        trxID: "trx",
      });
    };
    let cookie = "";
    const get = (action: string) =>
      checkout(
        new Request(base + action, { headers: { cookie } }),
        config,
        mock,
      );
    const post = (path: string, body: object) =>
      checkout(
        new Request(base + path, {
          method: "POST",
          headers: { origin, cookie, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
        config,
        mock,
      );
    assert.equal(
      (await post("start", { duration: "2", mode: "sandbox" })).status,
      409,
    );
    const start = await post("start", {
      duration,
      price: "1",
      mode: "sandbox",
    });
    assert.equal(start.status, 200);
    cookie = start.headers.get("set-cookie")!.split(";")[0];
    const { key } = await start.json();
    const callback = "callback?status=success&paymentID=test";
    await get(callback + "x");
    assert.equal(executions, 0);
    await get(callback);
    assert.equal(executions, 1);
    const status = async () => (await (await get("status")).json()).expires;
    assert.equal(await status(), 0);
    amt = price;
    assert.equal((await post("verify", {})).status, 200);
    const end = await status();
    assert.ok(end > Date.now());
    await get(callback);
    assert.equal(await status(), end);
    assert.equal(executions, 1);
    cookie = "";
    assert.equal(await status(), 0);
    assert.equal((await post("restore", { key })).status, 200);
    assert.equal((await post("restore", { key: "a".repeat(64) })).status, 404);
  });
}
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { ADMIN_COOKIE, issueAdminSession } from "./adminAccess.js";
test("manual receipts require admin review and cannot activate two passes", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("payments.sql", "utf8"));
  const origin = "https://example.org",
    secret = "x".repeat(40),
    pw = "test-only-password";
  const c = {
    CHECKOUT_MODE: "manual",
    CHECKOUT_ORIGIN: origin,
    BKASH_BUSINESS_NUMBER: "01700000000",
    ADMIN_API_TOKEN: secret,
    ADMIN_LOGIN_PASSWORD: pw,
    PAYMENTS: {
      prepare(sql: string) {
        const q = db.prepare(sql);
        return {
          bind(...args: string[]) {
            return {
              all: () => ({ results: q.all(...args) }),
              first: () => q.get(...args),
              run: () => ({ meta: q.run(...args) }),
            };
          },
          all: () => ({ results: q.all() }),
        };
      },
    },
  } as unknown as Parameters<typeof checkout>[1];
  const admin =
    ADMIN_COOKIE +
    "=" +
    issueAdminSession("admin@arinaplatform.com", secret, pw);
  const call = (path: string, cookie = "", data: object = {}) =>
    checkout(
      new Request(origin + "/api/checkout/" + path, {
        method: path === "status" ? "GET" : "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: path === "status" ? undefined : JSON.stringify(data),
      }),
      c,
    );
  for (const duplicate of [false, true]) {
    const a = await call("start", "", {
      mode: "manual",
      duration: "3",
      name: "Test",
      email: "buyer@example.org",
    });
    assert.equal(a.status, 200);
    const pass = a.headers.get("set-cookie")!.split(";")[0];
    assert.equal(
      (await call("submit", pass, { trx: "TEST123456" })).status,
      200,
    );
    assert.equal((await call("queue", pass)).status, 403);
    const row = (await (await call("queue", admin)).json()).results[0];
    assert.equal(row.email, "buyer@example.org");
    assert.equal(row.amount, 700);
    assert.equal((await call("approve", pass, row)).status, 403);
    assert.equal(
      (await call("approve", admin, row)).status,
      duplicate ? 409 : 200,
    );
    assert.equal(
      (await (await call("status", pass)).json()).expires > Date.now(),
      !duplicate,
    );
    if (duplicate) assert.equal((await call("reject", admin, row)).status, 200);
  }
  c.BKASH_BUSINESS_NUMBER = undefined;
  const receipt = {
    mode: "manual",
    duration: "12",
    name: "Member",
    email: "member@example.org",
  };
  assert.equal((await call("start", "", receipt)).status, 400);
  const sent = await call("start", "", { ...receipt, trx: "abc1234567" });
  assert.equal(sent.status, 200);
  const token = sent.headers.get("set-cookie")!.split(";")[0];
  const pending = await (await call("status", token)).json();
  assert.equal(pending.state, "pending");
  assert.equal(pending.expires, 0);
  const queued = (await (await call("queue", admin)).json()).results[0];
  assert.equal(queued.trx, "ABC1234567");
  assert.equal(queued.amount, 1900);
  assert.equal((await call("approve", admin, queued)).status, 200);
  assert.ok((await (await call("status", token)).json()).expires > Date.now());
  c.TRIAL_DAYS = "3";
  const signup = {
    mode: "manual",
    duration: "trial",
    name: "Example",
    email: "trial@example.org",
  };
  assert.equal((await call("start", "", { ...signup, email: "" })).status, 400);
  const trial = await call("start", "", signup);
  const pass = trial.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await call("submit", pass, { trx: "TEST123456" })).status, 409);
  assert.equal((await (await call("status", pass)).json()).expires, 0);
  const request = (await (await call("queue", admin)).json()).results[0];
  assert.equal(request.amount, 0);
  assert.equal(request.trx, null);
  assert.equal((await call("approve", admin, request)).status, 200);
  assert.ok((await (await call("status", pass)).json()).expires > Date.now());
  db.close();
});
