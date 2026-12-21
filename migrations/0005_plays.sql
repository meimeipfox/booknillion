-- How many people play each day, guests included: a plain counter per day, with no player ids, cookies or IP addresses.
-- starts: browsers that answered at least one question of that day's fall; finishes: browsers that finished it.
-- Each browser counts itself once per fall (it remembers that it already did). day is the game's day number, like results.day.
-- Apply with: npx wrangler d1 migrations apply bookillion --remote
CREATE TABLE plays (
  day       INTEGER NOT NULL,
  mode      TEXT NOT NULL CHECK (mode IN ('daily', 'sequel')),
  starts    INTEGER NOT NULL DEFAULT 0,
  finishes  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, mode)
);
