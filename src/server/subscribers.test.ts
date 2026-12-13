import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { subscribers } from "./subscribers.js";
import { checkout, type Config } from "./checkout.js";
import { ADMIN_COOKIE, issueAdminSession } from "./adminAccess.js";
test("subscriber signup, membership approval, logout and sign-in on another device", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("payments.sql", "utf8"));
  const origin = "https://example.org",
    token = "x".repeat(40),
    password = "test-password";
  const config = {
    CHECKOUT_ORIGIN: origin,
    CHECKOUT_MODE: "manual",
    ADMIN_API_TOKEN: token,
    ADMIN_LOGIN_PASSWORD: password,
    PAYMENTS: {
      prepare(sql: string) {
        const q = db.prepare(sql);
        return {
          bind(...a: string[]) {
            return {
              all: () => ({ results: q.all(...a) }),
              first: () => q.get(...a),
              run: () => ({ meta: q.run(...a) }),
            };
          },
          all: () => ({ results: q.all() }),
        };
      },
    },
  } as unknown as Config;
  const call = (path: string, cookie = "", data?: object) =>
    (path.startsWith("member") ? subscribers : checkout)(
      new Request(origin + "/api/" + path, {
        method: data ? "POST" : "GET",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify(data),
      }),
      config,
    );
  const profile = { email: "Test@example.org", password, name: "Example" };
  const cookie = (r: Response) => r.headers.get("set-cookie")!.split(";")[0];
  assert.equal(
    (
      await call("member/signup", "", {
        ...profile,
        email: "admin@arinaplatform.com",
      })
    ).status,
    400,
  );
  const signup = await call("member/signup", "", profile);
  assert.equal(signup.status, 200);
  const auth = cookie(signup);
  assert.equal((await call("member/signup", "", profile)).status, 409);
  assert.equal(
    (await (await call("member/session", auth)).json()).user.email,
    "test@example.org",
  );
  const reserve = () =>
    call("checkout/start", auth, {
      mode: "manual",
      duration: "1",
      interest: "yes",
    });
  const owner =
    ADMIN_COOKIE +
    "=" +
    issueAdminSession("admin@arinaplatform.com", token, password);
  assert.equal((await reserve()).status, 200);
  const saved = await (await call("checkout/status", auth)).json();
  assert.equal(saved.state, "requested");
  assert.equal(saved.expires, 0);
  const queue = await (await call("checkout/queue", owner, {})).json();
  assert.deepEqual(queue.members, []);
  assert.equal(queue.summary.waiting, 1);
  assert.equal(queue.results.length, 0);
  assert.equal(
    (
      await call("checkout/approve", owner, {
        id: saved.order,
        amount: 300,
        trx: null,
      })
    ).status,
    409,
  );
  assert.equal(
    (await call("checkout/cancel-interest", auth, { id: saved.order })).status,
    200,
  );
  assert.equal((await reserve()).status, 200);
  assert.equal(
    (await call("checkout/submit", auth, { trx: "TEST123456" })).status,
    200,
  );
  const status = async (c: string) =>
    (await (await call("checkout/status", c)).json()).expires;
  assert.equal(await status(auth), 0);
  const admin =
    ADMIN_COOKIE +
    "=" +
    issueAdminSession("admin@arinaplatform.com", token, password);
  const row = (await (await call("checkout/queue", admin, {})).json())
    .results[0];
  assert.equal(row.email, "test@example.org");
  assert.equal((await call("checkout/approve", admin, row)).status, 200);
  const metrics = await (await call("checkout/queue", owner, {})).json();
  assert.equal(metrics.results.length, 0);
  assert.equal(metrics.members.length, 1);
  assert.equal(metrics.members[0].email, "test@example.org");
  assert.equal(metrics.members[0].active, 1);
  assert.equal(metrics.members[0].linked, 1);
  assert.equal(metrics.members[0].expires, await status(auth));
  assert.equal(metrics.members[0].trx, undefined);
  assert.equal((await call("checkout/queue", auth, {})).status, 403);
  assert.equal(metrics.summary.active, 1);
  assert.equal(metrics.summary.approved, 300);
  assert.equal(metrics.summary.waiting, 0);
  assert.ok((await status(auth)) > Date.now());
  await call("member/logout", auth, {});
  assert.equal(await status(auth), 0);
  assert.equal(
    (
      await call("member/login", "", {
        ...profile,
        password: "incorrect-password",
      })
    ).status,
    401,
  );
  const login = await call("member/login", "", profile);
  assert.ok((await status(cookie(login))) > Date.now());
  const archive = (session: string) =>
    call("checkout/archive", session, { reference: row.reference });
  assert.equal((await archive(owner)).status, 409);
  const end = (session: string, expires = metrics.members[0].expires) =>
    call("checkout/end", session, { reference: row.reference, expires });
  assert.equal((await end(cookie(login))).status, 403);
  assert.equal((await end(owner, metrics.members[0].expires + 1)).status, 409);
  assert.ok((await status(cookie(login))) > Date.now());
  assert.equal((await end(owner)).status, 200);
  assert.ok((await status(cookie(login))) <= Date.now());
  assert.equal((await end(owner)).status, 409);
  const expired = await (await call("checkout/queue", owner, {})).json();
  assert.equal(expired.summary.active, 0);
  assert.equal(expired.members[0].active, 0);
  assert.equal((await archive(cookie(login))).status, 403);
  assert.equal((await archive(owner)).status, 200);
  assert.equal((await archive(owner)).status, 409);
  const after = await (await call("checkout/queue", owner, {})).json();
  assert.deepEqual(after.members, []);
  assert.equal(after.summary.approved, 300);
  assert.equal(db.prepare("SELECT trx FROM passes WHERE state='approved'").get()?.trx, "TEST123456");
  assert.equal((await call("checkout/start", cookie(login), {
    mode: "manual", duration: "1", interest: "yes",
  })).status, 200);
  db.close();
});
