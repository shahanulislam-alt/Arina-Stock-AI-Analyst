CREATE TABLE IF NOT EXISTS passes (
 id TEXT PRIMARY KEY, reference TEXT UNIQUE NOT NULL,
 name TEXT NOT NULL,email TEXT NOT NULL,
 amount INTEGER NOT NULL, months INTEGER NOT NULL, created INTEGER NOT NULL,
 trx TEXT, expires INTEGER DEFAULT 0, reviewedBy TEXT, reviewedAt INTEGER,
 state TEXT NOT NULL DEFAULT 'new'
);
CREATE UNIQUE INDEX IF NOT EXISTS unique_paid_tx ON passes(trx) WHERE state='approved';
CREATE INDEX IF NOT EXISTS review_queue ON passes(state,created);
