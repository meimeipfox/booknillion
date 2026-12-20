-- Bookillion accounts, results and friends (Cloudflare D1 / SQLite).
-- Apply with: npx wrangler d1 migrations apply bookillion --remote

CREATE TABLE users (
  id          TEXT PRIMARY KEY,                 -- our own random id (never the Google id)
  google_sub  TEXT NOT NULL UNIQUE,             -- Google's stable account id, used only to sign in
  email       TEXT,                             -- private: for support and purchase restores, never shown
  nickname    TEXT UNIQUE COLLATE NOCASE,       -- public name, chosen by the player (NULL until chosen)
  friend_code TEXT NOT NULL UNIQUE,             -- e.g. 7Q2KXM, shown as BK-7Q2KXM
  created_at  INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,                 -- SHA-256 of the cookie value; the cookie itself is never stored
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE results (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode        TEXT NOT NULL CHECK (mode IN ('daily', 'sequel')),
  day         INTEGER NOT NULL,                 -- the player's own day number (local date)
  miles       INTEGER NOT NULL,                 -- re-scored by the server
  score       INTEGER NOT NULL,
  answers     TEXT NOT NULL,                    -- JSON: [{ p: promptId, name: canonical answer or null }]
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, mode, day)
);
CREATE INDEX results_board ON results(mode, day, miles DESC, created_at);

-- one row per pair, smaller id first; requested_by says who asked
CREATE TABLE friends (
  user_a       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (user_a, user_b),
  CHECK (user_a < user_b)
);
CREATE INDEX friends_b ON friends(user_b);
