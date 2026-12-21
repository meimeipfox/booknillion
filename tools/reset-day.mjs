// For testing: wipe one account's fall for a day on the server, so it can be played again.
// Removes the day's results (daily and Sequel), the Books that fall paid out, and that day's hints (paid hints are refunded).
// Usage: node tools/reset-day.mjs <email> [day] [--local]
//   day: the game's day number (FALL #n on the start screen). Default: today by UTC.
// The browser keeps its own copy too: see the snippet this prints at the end.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const args = process.argv.slice(2);
const where = args.includes('--local') ? '--local' : '--remote';
const [email, dayArg] = args.filter((a) => !a.startsWith('--'));
if (!email || !email.includes('@') || (dayArg !== undefined && !/^\d+$/.test(dayArg))) {
  console.error('Usage: node tools/reset-day.mjs <email> [day] [--local]');
  process.exit(1);
}
globalThis.window = globalThis;
await import(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../js/rules.js'));
const R = globalThis.BK_RULES, d = new Date();
const day = dayArg !== undefined ? Number(dayArg) : R.dayFromDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

const e = `'${email.trim().toLowerCase().replace(/'/g, "''")}'`;
const uid = `(SELECT id FROM users WHERE lower(email) = ${e})`;
const rows = `user_id = ${uid} AND ((reason = 'fall' AND ref IN ('daily:${day}', 'sequel:${day}')) OR (reason = 'hint' AND (ref LIKE 'daily:${day}:%' OR ref LIKE 'sequel:${day}:%')))`;
// undo the ledger rows' effect on the balance (earned Books come off, paid hints go back), then remove them and the results
const command = `
SELECT COUNT(*) AS n FROM results WHERE user_id = ${uid} AND day = ${day};
UPDATE users SET books = max(0, books - (SELECT COALESCE(SUM(delta), 0) FROM book_ledger WHERE ${rows})) WHERE id = ${uid};
DELETE FROM book_ledger WHERE ${rows};
SELECT changes() AS n;
DELETE FROM results WHERE user_id = ${uid} AND day = ${day};
SELECT email, nickname, books FROM users WHERE lower(email) = ${e};`;

const out = JSON.parse(execFileSync('npx', ['--no-install', 'wrangler', 'd1', 'execute', 'bookillion', where, '--json', '--command', command],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
const user = out[5].results[0];
if (!user) { console.error(`No account with the email ${email}.`); process.exit(1); }
console.log(`Day ${day} reset for ${user.nickname || user.email} (${where.slice(2)}): ${out[0].results[0].n} fall(s) and ${out[3].results[0].n} Books/hint record(s) removed. Books now: ${user.books}.`);
console.log(`
Now clear the browser's copy: open the game, press F12 (or Cmd+Option+J), paste this into the Console and press Enter:

(() => { const k = 'bookillion.v1', s = JSON.parse(localStorage[k] || '{}'), d = ${day};
  delete (s.days || {})[d]; delete (s.seq || {})[d];
  if (s.lastDay === d) { s.streak = Math.max(0, (s.streak || 1) - 1); s.lastDay = d - 1; }
  localStorage[k] = JSON.stringify(s);
  ['bookillion.paused.daily', 'bookillion.paused.sequel', 'bookillion.hints'].forEach((x) => localStorage.removeItem(x));
  location.reload(); })()
`);
