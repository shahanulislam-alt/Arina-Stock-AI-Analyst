import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isAdminEmail } from "./adminAccess.js";
import type { Config } from "./checkout.js";
const cookie = "__Host-arinaMember";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const tokenOf = (req: Request) =>
  req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((x) => x.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
export async function member(req: Request, c: Config) {
  const token = tokenOf(req);
  if (!token || !c.PAYMENTS) return null;
  const r = await c.PAYMENTS.prepare(
    "SELECT id,email,name,created FROM subscribers WHERE sessionHash=? AND untilMs>?",
  )
    .bind(hash(token), Date.now())
    .first();
  return r && !isAdminEmail(r.email)
    ? {
        id: r.id,
        name: r.name,
        email: r.email,
        createdAt: new Date(r.created).toISOString(),
        membershipTier: "FREE",
      }
    : null;
}
async function digest(password: string, id: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 100000,
      salt: new TextEncoder().encode(id),
    },
    key,
    1536,
  );
  return createHash("sha256").update(new Uint8Array(bits)).digest("hex");
}
export async function subscribers(req: Request, c: Config) {
  const url = new URL(req.url),
    action = url.pathname.split("/").pop(),
    db = c.PAYMENTS,
    secret = c.ADMIN_API_TOKEN;
  const reply = (
    status: number,
    error?: string,
    user?: object | null,
    token?: string,
    seconds = 0,
  ) =>
    Response.json(
      { success: status === 200, error, user },
      {
        status,
        headers: {
          "Cache-Control": "no-store",
          ...(token !== undefined
            ? {
                "Set-Cookie":
                  cookie +
                  "=" +
                  token +
                  "; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
                  seconds,
              }
            : {}),
        },
      },
    );
  const unavailable = () =>
    reply(503, "Account service is unavailable. Please try again later.");
  if (!db || !secret || secret.length < 32 || !allowedOrigin(url, c))
    return unavailable();
  try {
    if (action === "session" && req.method === "GET")
      return reply(200, undefined, await member(req, c));
    if (
      req.method !== "POST" ||
      req.headers.get("origin") !== url.origin ||
      req.headers.get("content-type") !== "application/json"
    )
      return reply(403, "Please use the app sign-in form.");
    if (action === "logout") {
      await db
        .prepare(
          "UPDATE subscribers SET sessionHash=NULL,untilMs=0 WHERE sessionHash=?",
        )
        .bind(hash(tokenOf(req) || ""))
        .run();
      return reply(200, undefined, null, "");
    }
    if (action !== "signup" && action !== "login") return reply(404);
    const raw = await req.text();
    if (raw.length > 4096) return reply(413);
    const body = JSON.parse(raw);
    const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "",
      name = typeof body.name === "string" ? body.name.trim() : "",
      password = body.password;
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      email.length > 200 ||
      isAdminEmail(email) ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128 ||
      (action === "signup" && (!name || name.length > 80))
    )
      return reply(
        400,
        "Use a valid subscriber email, a name and a password of 10–128 characters.",
      );
    const now = Date.now(),
      window = Math.floor(now / 600000);
    const bucket = createHmac("sha256", secret)
      .update(
        [action, window, req.headers.get("CF-Connecting-IP") || "local"].join(
          "|",
        ),
      )
      .digest("hex");
    const limit = await db
      .prepare(
        "INSERT INTO signup_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
      )
      .bind(bucket, (window + 1) * 600000)
      .first();
    if (limit.hits > (action === "signup" ? 10 : 40))
      return reply(429, "Too many attempts. Please wait ten minutes.");
    if (limit.hits === 1)
      await db
        .prepare("DELETE FROM signup_limits WHERE untilMs<?")
        .bind(now)
        .run();
    const token = crypto.randomUUID() + crypto.randomUUID(),
      seconds = body.remember === false ? 28800 : 604800,
      until = now + seconds * 1000;
    let user;
    if (action === "signup") {
      const id = crypto.randomUUID();
      const result = await db
        .prepare(
          "INSERT OR IGNORE INTO subscribers(id,email,name,digest,created,sessionHash,untilMs) VALUES(?,?,?,?,?,?,?)",
        )
        .bind(
          id,
          email,
          name,
          await digest(password, id),
          now,
          hash(token),
          until,
        )
        .run();
      if (!result.meta.changes)
        return reply(
          409,
          "This email cannot be registered. If you already have an account, sign in.",
        );
      user = { id, email, name, createdAt: new Date(now).toISOString() };
    } else {
      const row = await db
        .prepare("SELECT * FROM subscribers WHERE email=?")
        .bind(email)
        .first();
      if (row?.blockedUntil > now)
        return reply(429, "Please wait ten minutes before retrying.");
      const check = await digest(password, row?.id || crypto.randomUUID());
      if (
        !row ||
        !timingSafeEqual(Buffer.from(check), Buffer.from(row.digest))
      ) {
        if (row)
          await db
            .prepare(
              "UPDATE subscribers SET failures=(failures+1)%6,blockedUntil=CASE WHEN failures>=5 THEN ? ELSE blockedUntil END WHERE id=?",
            )
            .bind(now + 600000, row.id)
            .run();
        return reply(401, "Incorrect email or password.");
      }
      await db
        .prepare(
          "UPDATE subscribers SET sessionHash=?,untilMs=?,failures=0,blockedUntil=0 WHERE id=?",
        )
        .bind(hash(token), until, row.id)
        .run();
      user = {
        id: row.id,
        email,
        name: row.name,
        createdAt: new Date(row.created).toISOString(),
      };
    }
    return reply(
      200,
      undefined,
      { ...user, membershipTier: "FREE" },
      token,
      seconds,
    );
  } catch {
    return unavailable();
  }
}
export function allowedOrigin(url: URL, c: Config) {
  return (
    url.protocol === "https:" &&
    (url.origin === c.CHECKOUT_ORIGIN ||
      (c.CHECKOUT_ORIGIN === "https://arinaplatform.com" &&
        url.origin === "https://www.arinaplatform.com"))
  );
}
