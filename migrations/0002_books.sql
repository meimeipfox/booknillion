-- Books: the in-game currency. Earned from falls (rarer answers earn more), spent on hints.
-- Every change is a row in book_ledger; users.books is the running balance.
-- Apply with: npx wrangler d1 migrations apply bookillion --remote

ALTER TABLE users ADD COLUMN books INTEGER NOT NULL DEFAULT 0;

CREATE TABLE book_ledger (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta       INTEGER NOT NULL,                 -- + earned / bought, - spent
  reason      TEXT NOT NULL,                    -- 'fall' | 'hint' | 'pack' (bought) | 'adjust'
  ref         TEXT NOT NULL,                    -- what it was for, e.g. 'daily:12' or 'daily:12:by-ian-fleming'
  created_at  INTEGER NOT NULL,
  UNIQUE (user_id, reason, ref)                 -- the same fall or hint can never be paid twice
);
CREATE INDEX book_ledger_user ON book_ledger (user_id, created_at);
