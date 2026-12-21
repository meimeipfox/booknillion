-- Invite links: each player gets a secret token for a link that makes friends straight away
-- (bookillion.com/?invite=TOKEN). It's separate from the friend code, which other players can see.
-- Apply with: npx wrangler d1 migrations apply bookillion --remote

ALTER TABLE users ADD COLUMN invite_token TEXT;
CREATE UNIQUE INDEX users_invite_token ON users (invite_token);
