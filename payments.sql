CREATE TABLE IF NOT EXISTS passes (
 accountId TEXT, id TEXT PRIMARY KEY, reference TEXT UNIQUE NOT NULL,
 name TEXT NOT NULL,email TEXT NOT NULL,
 amount INTEGER NOT NULL, months INTEGER NOT NULL, created INTEGER NOT NULL,
 trx TEXT, expires INTEGER DEFAULT 0, reviewedBy TEXT, reviewedAt INTEGER,
 state TEXT NOT NULL DEFAULT 'new'
);
CREATE UNIQUE INDEX IF NOT EXISTS unique_paid_tx ON passes(trx) WHERE state='approved';
CREATE INDEX IF NOT EXISTS review_queue ON passes(state,created);
CREATE TABLE IF NOT EXISTS subscribers(
 id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 digest TEXT NOT NULL, created INTEGER NOT NULL, sessionHash TEXT UNIQUE, untilMs INTEGER,
 failures INTEGER NOT NULL DEFAULT 0, blockedUntil INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS signup_limits(bucket TEXT PRIMARY KEY, hits INTEGER, untilMs INTEGER);
CREATE INDEX IF NOT EXISTS account_orders ON passes(accountId,created DESC);
CREATE TABLE IF NOT EXISTS archived_passes (
 pass_id TEXT PRIMARY KEY REFERENCES passes(id),
 archived_at INTEGER NOT NULL,
 archived_by TEXT NOT NULL
);
