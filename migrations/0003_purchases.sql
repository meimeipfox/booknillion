-- Shop purchases, tied to the buyer's account so they unlock on every device they sign in on.
-- Apply with: npx wrangler d1 migrations apply bookillion --remote

CREATE TABLE purchases (
  basket      TEXT PRIMARY KEY,                 -- the Tebex basket ident for this checkout
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product     TEXT NOT NULL,                    -- 'sequel' (later: book packs)
  day         INTEGER,                          -- for the Sequel Pack: which day's pass
  status      TEXT NOT NULL DEFAULT 'pending',  -- 'pending' until Tebex says it was paid, then 'paid'
  created_at  INTEGER NOT NULL,
  paid_at     INTEGER
);
CREATE INDEX purchases_user ON purchases (user_id, status);
