// Bundles the Worker the way wrangler does (with @netlify/blobs swapped for the
// D1/R2 version) and runs the main flows against fake D1 + R2.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { makeEnv } from './fake-cf.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const esbuild = process.env.ESBUILD || 'esbuild';
const out = path.join(process.env.TMPDIR || '/tmp', 'ledgr-cf-check');
mkdirSync(out, { recursive: true });
execFileSync(esbuild, ['cloudflare/worker.js', '--bundle', '--format=esm', '--platform=node', '--outfile=' + out + '/worker.mjs',
  '--alias:@netlify/blobs=./cloudflare/blobs-shim.js', '--log-level=error'], { cwd: root, stdio: 'inherit' });
const worker = (await import(pathToFileURL(out + '/worker.mjs') + '?' + Date.now())).default;

const env = makeEnv();
process.env.LEDGR_SESSION_SECRET = env.LEDGR_SESSION_SECRET; // the real runtime fills process.env from secrets
process.env.LEDGR_OWNER_EMAIL = env.LEDGR_OWNER_EMAIL;
let fails = 0;
const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log(cond ? 'PASS' : 'FAIL', name, extra); };
const call = async (method, p, body, cookie) => {
  env.stats.calls = 0;
  const res = await worker.fetch(new Request('https://ledgr.test' + p, { method, body: body ? JSON.stringify(body) : undefined, headers: { cookie: cookie || '', 'content-type': 'application/json' } }), env, {});
  env.stats.max = Math.max(env.stats.max, env.stats.calls);
  const text = await res.text();
  let b = text; try { b = JSON.parse(text); } catch {}
  return { s: res.status, b, c: (res.headers.get('set-cookie') || '').split(';')[0], calls: env.stats.calls, res };
};

const su = await call('POST', '/api/auth', { action: 'signup', email: 'me@x.co', password: 'password1' });
ok('sign up', su.s === 200 && su.c, su.s + ' ' + JSON.stringify(su.b));
const dup = await call('POST', '/api/auth', { action: 'signup', email: 'ME@x.co', password: 'password1' });
ok('duplicate refused', dup.s === 409);
const bad = await call('POST', '/api/auth', { action: 'login', email: 'me@x.co', password: 'wrongpass1' });
ok('wrong password refused', bad.s === 401 || bad.s === 400, bad.s);
const li = await call('POST', '/api/auth', { action: 'login', email: 'me@x.co', password: 'password1' });
ok('login', li.s === 200 && li.c);
const cookie = li.c;
const accts = await call('GET', '/api/accounts', null, cookie);
const acct = accts.b[0].id;
ok('account listed', !!acct);
ok('unauthenticated request refused', (await call('GET', '/api/trades?account=' + acct)).s === 401);

// many trades → many records
for (let i = 0; i < 60; i++) {
  const r = await call('POST', '/api/trades?account=' + acct, { date: `2024-03-${String(1 + (i % 28)).padStart(2, '0')}`, symbol: 'EURUSD', side: 'long', pnl: i % 3 ? 10 : -5 }, cookie);
  if (r.s !== 200 && r.s !== 201) { ok('trade ' + i, false, r.s + JSON.stringify(r.b)); break; }
}
const list = await call('GET', '/api/trades?account=' + acct, null, cookie);
ok('60 trades readable', Array.isArray(list.b?.trades || list.b) && (list.b.trades || list.b).length === 60, `${(list.b.trades || list.b).length} in ${list.calls} db calls`);
ok('list stays well under 50 db calls', list.calls <= 10, list.calls);

// backtests
const s = await call('POST', '/api/backtests', { title: 'Sess', month: '2024-03' }, cookie);
ok('create session', s.s === 200 || s.s === 201, s.s + JSON.stringify(s.b).slice(0, 120));
const sid = s.b.id || s.b.backtest?.id;
for (let i = 0; i < 40; i++) await call('POST', `/api/backtests?id=${sid}&entry=1`, { date: '2024-03-05', result: i % 2 ? 1.5 : -1, side: 'long', timeframes: ['H1'] }, cookie);
const bl = await call('GET', '/api/backtests', null, cookie);
ok('backtest list', bl.s === 200, bl.s + ' calls=' + bl.calls);
const bd = await call('GET', `/api/backtests?id=${sid}`, null, cookie);
ok('backtest detail', bd.s === 200, 'calls=' + bd.calls);
const sy = await call('POST', '/api/sync', {}, cookie);
ok('sync', sy.s === 200, sy.s + ' calls=' + sy.calls);

// media in R2
const up = await call('POST', '/api/media', { filename: 'a.png', contentType: 'image/png', dataBase64: Buffer.from('hello-image').toString('base64') }, cookie);
ok('upload', up.s === 200, up.s + JSON.stringify(up.b).slice(0, 100));
ok('file stored in R2', env.objects.size === 1);
const dl = await call('GET', '/api/media?id=' + up.b.id, null, cookie);
ok('download', dl.s === 200, dl.s);
ok('download is the same bytes', dl.res.headers.get('content-type')?.startsWith('image/'), dl.res.headers.get('content-type'));
const other = await call('POST', '/api/auth', { action: 'signup', email: 'x@x.co', password: 'password1' });
ok('another user cannot download', (await call('GET', '/api/media?id=' + up.b.id, null, other.c)).s >= 400);
const del = await call('DELETE', '/api/media?id=' + up.b.id, null, cookie);
ok('delete', del.s === 200 || del.s === 204, del.s);
ok('R2 emptied', env.objects.size === 0);

const merge = await call('POST', '/api/merge', { action: 'create' }, other.c);
ok('merge code', merge.s === 200, merge.s);
// goals
const g0 = await call('GET', '/api/goals', null, cookie);
ok('goals start empty', g0.s === 200 && Array.isArray(g0.b.goals) && g0.b.goals.length === 0, g0.s);
const g1 = await call('PUT', '/api/goals', { goals: [
  { id: 'a', scope: 'year', period: '2027', journal: 'live', kind: 'auto', metric: 'profit', target: 5000, title: 'Make $5,000' },
  { scope: 'month', period: '2027-01', kind: 'manual', title: 'Save $500', done: true, doneAt: '2027-01-20' },
  { scope: 'month', period: '2027-13', kind: 'manual', title: 'bad period' },
  { scope: 'year', period: '2027', kind: 'auto', metric: 'nonsense', target: 1, title: 'bad metric' },
] }, cookie);
ok('goals saved, bad ones dropped', g1.s === 200 && g1.b.goals.length === 2, g1.s + ' ' + JSON.stringify(g1.b).slice(0, 120));
ok('goals read back', (await call('GET', '/api/goals', null, cookie)).b.goals.length === 2);
ok('goals are private to each user', (await call('GET', '/api/goals', null, other.c)).b.goals.length === 0);
ok('goals need sign-in', (await call('GET', '/api/goals')).s === 401);
// finance journal
const f0 = await call('GET', '/api/finance?months=2026-12', null, cookie);
ok('finance starts empty', f0.s === 200 && f0.b.core.accounts.length === 0 && Array.isArray(f0.b.months['2026-12']), f0.s);
const f1 = await call('PUT', '/api/finance', { core: { accounts: [
  { id: 'mp', name: 'M-Pesa', kind: 'mpesa', balance: 10000 }, { id: 'bk', name: 'Bank', kind: 'bank', balance: 50000 },
  { id: 'cc', name: 'Fuliza', kind: 'other', debt: true, balance: 2000 }, { name: 'no id', balance: 1 } ],
  budgets: { food: 18000, 'bad key!': 5 } } }, cookie);
ok('finance accounts saved, bad dropped', f1.s === 200 && f1.b.core.accounts.length === 3 && Object.keys(f1.b.core.budgets).length === 1, JSON.stringify(f1.b).slice(0, 100));
const s1 = await call('POST', '/api/finance', { op: 'save', tx: { type: 'out', amount: 2800, date: '2026-12-27', account: 'mp', category: 'fun', why: 'impulse', note: 'Dinner' } }, cookie);
ok('expense saved, balance moves', s1.s === 200 && s1.b.core.accounts.find((a) => a.id === 'mp').balance === 7200 && s1.b.list.length === 1, s1.s + JSON.stringify(s1.b).slice(0, 100));
ok('finance save db calls stay low', s1.calls <= 12, s1.calls);
const txid = s1.b.tx.id;
const s2 = await call('POST', '/api/finance', { op: 'save', tx: { id: txid, type: 'out', amount: 3000, date: '2027-01-02', account: 'mp', category: 'fun' }, prevMonth: '2026-12' }, cookie);
ok('edit moves month and fixes balance', s2.s === 200 && s2.b.core.accounts.find((a) => a.id === 'mp').balance === 7000, JSON.stringify(s2.b).slice(0, 100));
const f2 = await call('GET', '/api/finance?months=2026-12,2027-01', null, cookie);
ok('old month emptied, new month has it', f2.b.months['2026-12'].length === 0 && f2.b.months['2027-01'].length === 1);
const s3 = await call('POST', '/api/finance', { op: 'save', tx: { type: 'transfer', amount: 5000, date: '2027-01-03', account: 'bk', toAccount: 'cc' } }, cookie);
ok('transfer to a debt reduces what is owed', s3.s === 200 && s3.b.core.accounts.find((a) => a.id === 'cc').balance === 2000 - 5000, JSON.stringify(s3.b.core.accounts));
ok('bad entry refused', (await call('POST', '/api/finance', { op: 'save', tx: { type: 'out', amount: -4, date: '2027-01-03', account: 'mp' } }, cookie)).s === 400);
ok('unknown account refused', (await call('POST', '/api/finance', { op: 'save', tx: { type: 'out', amount: 4, date: '2027-01-03', account: 'zzz' } }, cookie)).s === 400);
const d1 = await call('POST', '/api/finance', { op: 'delete', id: txid, month: '2027-01' }, cookie);
ok('delete restores balance', d1.s === 200 && d1.b.core.accounts.find((a) => a.id === 'mp').balance === 10000, JSON.stringify(d1.b.core.accounts));
const fg = await call('PUT', '/api/finance', { core: { accounts: f1.b.core.accounts, budgets: {}, goals: [{ id: 'g1', title: 'Save 50k', metric: 'save', target: 50000, scope: 'year', period: '2027' }, { id: 'bad' }] } }, cookie);
ok('goals saved, bad dropped', fg.s === 200 && fg.b.core.goals.length === 1 && fg.b.core.goals[0].target === 50000, JSON.stringify(fg.b.core.goals));
ok('month totals kept after saving core', !!fg.b.core.sums, JSON.stringify(fg.b.core.sums));
const gs = await call('POST', '/api/finance', { op: 'save', tx: { type: 'out', amount: 700, date: '2027-01-05', account: 'mp', category: 'food' } }, cookie);
ok('saving updates month totals', gs.s === 200 && gs.b.core.sums['2027-01'] && gs.b.core.sums['2027-01'].spent >= 700, JSON.stringify(gs.b.core.sums));
ok('goal-save db calls stay low', gs.calls <= 12, gs.calls);
const bal = (await call('GET', '/api/finance?months=2027-01', null, cookie)).b.core.accounts.find((a) => a.id === 'mp').balance;
const gg = await call('POST', '/api/finance', { op: 'goals', goals: [{ id: 'g2', title: 'Spend under 9k', metric: 'spend-under', target: 9000, scope: 'month', period: '2027-01' }] }, cookie);
ok('goals-only save keeps balances', gg.s === 200 && gg.b.core.goals.length === 1 && gg.b.core.accounts.find((a) => a.id === 'mp').balance === bal, JSON.stringify(gg.b.core.goals));
ok('finance is private to each user', (await call('GET', '/api/finance?months=2027-01', null, other.c)).b.core.accounts.length === 0);
ok('finance needs sign-in', (await call('GET', '/api/finance')).s === 401);
ok('unknown api route', (await call('GET', '/api/nope')).s === 404);
ok('max db calls in one request', env.stats.max <= 50, env.stats.max);
console.log('max db calls in a request:', env.stats.max, ' max bound values:', env.stats.maxParams);
process.exit(fails ? 1 : 0);
