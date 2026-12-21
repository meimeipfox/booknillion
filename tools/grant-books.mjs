// Give (or take) Books to one account, by its sign-in email. Recorded in the ledger as reason 'adjust'.
// Usage: node tools/grant-books.mjs <email> <amount> [--local]
//   node tools/grant-books.mjs you@example.com 5000            the live database
//   node tools/grant-books.mjs you@example.com 5000 --local    the `wrangler dev` copy
//   node tools/grant-books.mjs you@example.com -200            take Books back (never below 0)
import { execFileSync } from 'node:child_process';

const [email, amountArg, where = '--remote'] = process.argv.slice(2);
const amount = Number(amountArg);
if (!email || !email.includes('@') || !Number.isInteger(amount) || amount === 0 || !['--remote', '--local'].includes(where)) {
  console.error('Usage: node tools/grant-books.mjs <email> <amount> [--local]');
  process.exit(1);
}

const sql = (s) => `'${String(s).replace(/'/g, "''")}'`;
const e = sql(email.trim().toLowerCase());
const ref = sql(`grant:${new Date().toISOString()}`);   // one ledger row per run
// the ledger row goes in only if the account exists (and, when taking, has enough); the balance moves only if it went in
const command = `
INSERT INTO book_ledger (user_id, delta, reason, ref, created_at)
  SELECT id, ${amount}, 'adjust', ${ref}, ${Date.now()} FROM users WHERE lower(email) = ${e} AND books + ${amount} >= 0;
SELECT changes() AS n;
UPDATE users SET books = books + ${amount} WHERE lower(email) = ${e} AND changes() > 0;
SELECT email, nickname, books FROM users WHERE lower(email) = ${e};`;

const out = JSON.parse(execFileSync('npx', ['--no-install', 'wrangler', 'd1', 'execute', 'bookillion', where, '--json', '--command', command],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
const changed = out[1].results[0].n > 0, user = out[3].results[0];
if (!user) { console.error(`No account with the email ${email}. Sign in to the game once first.`); process.exit(1); }
if (!changed) { console.error(`Not changed: ${user.email} has ${user.books} Books, so ${amount} would go below 0.`); process.exit(1); }
console.log(`${amount > 0 ? 'Gave' : 'Took'} ${Math.abs(amount)} Books ${amount > 0 ? 'to' : 'from'} ${user.nickname || user.email} (${where.slice(2)}). They now have ${user.books}.`);
