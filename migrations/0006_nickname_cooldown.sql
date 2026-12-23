-- Nickname changes: a player can change their nickname once every 7 days (picking the first one is always allowed).
-- nickname_changed_at is when the nickname last changed (ms since epoch), NULL if it never has.
-- Apply with: npx wrangler d1 migrations apply bookillion --remote

ALTER TABLE users ADD COLUMN nickname_changed_at INTEGER;
