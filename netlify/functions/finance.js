import { stores, json, uuid } from './_blobs.js';
import { protect } from './_auth.js';
import { cleanCore, cleanTx, applyTx, monthOf, isMonth, monthSums, MAX_TX_PER_MONTH, DEFAULT_RULES } from './_finance-utils.js';

// The personal finance journal. Everything belongs to the signed-in PERSON
// (not a trading account). Storage, kept small on purpose:
//   fin-core:<user>        → { accounts, budgets, rules }   (balances live here)
//   fin-tx:<user>:<month>  → { tx: [...] }                  (one record per month)
//
//   GET  /api/finance?months=2026-12,2026-11 → { core, months: { '2026-12': [...] } }
//   POST /api/finance { op:'save', tx, prevMonth? } → { tx, core, month, list }
//   POST /api/finance { op:'delete', id, month }    → { core, month, list }
//   PUT  /api/finance { core }                      → { core }

const coreKey = (u) => `fin-core:${u}`;
const txKey = (u, m) => `fin-tx:${u}:${m}`;

async function readCore(settings, userId) {
  const saved = await settings.get(coreKey(userId), { type: 'json' });
  return saved ? cleanCore(saved) : { accounts: [], budgets: {}, rules: { ...DEFAULT_RULES }, goals: [], sums: {} };
}
async function readMonth(settings, userId, m) {
  const saved = await settings.get(txKey(userId, m), { type: 'json' });
  return saved && Array.isArray(saved.tx) ? saved.tx : [];
}

export const handler = protect(async (event, ctx) => {
  const { settings } = stores(event);
  const u = ctx.user.id;
  try {
    if (event.httpMethod === 'GET') {
      const wanted = String((event.queryStringParameters || {}).months || '').split(',').filter(isMonth).slice(0, 12);
      const core = await readCore(settings, u);
      const months = {};
      await Promise.all(wanted.map(async (m) => { months[m] = await readMonth(settings, u, m); }));
      // Keep the monthly totals honest (first load after an update, or after an old save).
      let fixed = false;
      for (const m of wanted) {
        const have = core.sums[m];
        if ((!have && months[m].length) || (have && have.n !== months[m].length)) { core.sums[m] = monthSums(months[m]); fixed = true; }
      }
      if (fixed) {
        // Re-read just before writing, and change only the totals, so a save that
        // landed in between is never overwritten with an older copy.
        const latest = await readCore(settings, u);
        latest.sums = { ...latest.sums, ...Object.fromEntries(wanted.filter((m) => core.sums[m]).map((m) => [m, core.sums[m]])) };
        await settings.setJSON(coreKey(u), latest);
        core.accounts = latest.accounts; core.goals = latest.goals; core.budgets = latest.budgets;
      }
      return json(200, { core, months });
    }
    if (event.httpMethod === 'PUT') {
      const body = JSON.parse(event.body || '{}');
      const existing = await readCore(settings, u);
      const core = cleanCore({ ...body.core, sums: existing.sums });
      await settings.setJSON(coreKey(u), core);
      return json(200, { core });
    }
    if (event.httpMethod === 'POST') {
      const body = JSON.parse(event.body || '{}');
      let core = await readCore(settings, u);
      if (body.op === 'save') {
        const tx = cleanTx(body.tx);
        if (!tx) return json(400, { error: 'That entry is not valid. Check the amount, date and account.' });
        const ids = new Set(core.accounts.map((a) => a.id));
        if (!ids.has(tx.account) || (tx.toAccount && !ids.has(tx.toAccount))) return json(400, { error: 'Pick an account that exists.' });
        const month = monthOf(tx.date);
        const prevMonth = isMonth(body.prevMonth) ? body.prevMonth : month;
        let list = await readMonth(settings, u, month);
        let old = null;
        let oldList = null;
        if (tx.id) {
          oldList = prevMonth === month ? list : await readMonth(settings, u, prevMonth);
          old = oldList.find((x) => x.id === tx.id) || null;
        }
        if (!old && list.length >= MAX_TX_PER_MONTH) return json(400, { error: 'This month is full.' });
        if (!tx.id) tx.id = uuid();
        tx.createdAt = old ? old.createdAt || Date.now() : Date.now();
        if (old) core.accounts = applyTx(core.accounts, old, -1);
        core.accounts = applyTx(core.accounts, tx, 1);
        if (old && prevMonth !== month) {
          await settings.setJSON(txKey(u, prevMonth), { tx: oldList.filter((x) => x.id !== tx.id) });
        }
        list = [tx, ...list.filter((x) => x.id !== tx.id)].sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1));
        core.sums[month] = monthSums(list);
        if (old && prevMonth !== month) core.sums[prevMonth] = monthSums(oldList.filter((x) => x.id !== tx.id));
        await settings.setJSON(txKey(u, month), { tx: list });
        await settings.setJSON(coreKey(u), core);
        return json(200, { tx, core, month, list });
      }
      if (body.op === 'delete') {
        if (!isMonth(body.month)) return json(400, { error: 'Missing month.' });
        const list = await readMonth(settings, u, body.month);
        const old = list.find((x) => x.id === body.id);
        if (!old) return json(404, { error: 'Entry not found.' });
        core.accounts = applyTx(core.accounts, old, -1);
        const next = list.filter((x) => x.id !== body.id);
        core.sums[body.month] = monthSums(next);
        await settings.setJSON(txKey(u, body.month), { tx: next });
        await settings.setJSON(coreKey(u), core);
        return json(200, { core, month: body.month, list: next });
      }
      if (body.op === 'goals') {
        // Only the goals change; balances and entries are never touched by this.
        core = cleanCore({ ...core, goals: body.goals });
        await settings.setJSON(coreKey(u), core);
        return json(200, { core });
      }
      return json(400, { error: 'Unknown action.' });
    }
    return json(405, { error: 'Method not allowed' });
  } catch (e) {
    console.error('[finance]', e);
    return json(e.statusCode || 500, { error: e.message || 'Server error' });
  }
}, { account: 'none' });
