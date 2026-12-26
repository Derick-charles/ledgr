import { stores, json, uuid } from './_blobs.js';
import { protect } from './_auth.js';

// Goals belong to the PERSON (they span every trading account and the
// backtests), so they are keyed by the signed-in user's id.
//
//   GET /api/goals          → { goals: [...] }
//   PUT /api/goals          → { goals: [...] }  replaces the whole (small) list
//
// A goal: { id, scope: 'year'|'month', period: '2027' | '2027-03',
//           journal: 'live'|'backtests', title, kind: 'auto'|'manual',
//           metric, target, done, doneAt }
// "done" for an auto goal is stamped by the page the first time the numbers
// reach the target, so the completion date is remembered.

const MAX_GOALS = 300;
export const METRICS = ['profit', 'r', 'winrate', 'trades', 'green_days', 'clean_trades', 'max_trades_day', 'challenges_passed'];

const key = (userId) => `goals:${userId}`;
const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

export function cleanGoal(g) {
  if (!g || typeof g !== 'object') return null;
  const scope = g.scope === 'month' ? 'month' : 'year';
  const period = str(g.period, 7);
  if (scope === 'year' ? !/^\d{4}$/.test(period) : !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return null;
  const title = str(g.title, 120);
  if (!title) return null;
  const kind = g.kind === 'manual' ? 'manual' : 'auto';
  const out = {
    id: str(g.id, 60) || uuid(), scope, period, title, kind,
    journal: g.journal === 'backtests' ? 'backtests' : 'live',
    done: !!g.done, doneAt: /^\d{4}-\d{2}-\d{2}$/.test(String(g.doneAt || '')) ? g.doneAt : null,
  };
  if (kind === 'auto') {
    if (!METRICS.includes(g.metric)) return null;
    const target = Number(g.target);
    if (!Number.isFinite(target) || target < 0 || target > 1e9) return null;
    out.metric = g.metric;
    out.target = target;
  }
  if (!out.done) out.doneAt = null;
  return out;
}

export const handler = protect(async (event, ctx) => {
  const { settings } = stores(event);
  const k = key(ctx.user.id);
  try {
    if (event.httpMethod === 'GET') {
      const saved = await settings.get(k, { type: 'json' });
      return json(200, { goals: saved && Array.isArray(saved.goals) ? saved.goals : [] });
    }
    if (event.httpMethod === 'PUT') {
      const body = JSON.parse(event.body || '{}');
      const list = Array.isArray(body.goals) ? body.goals.slice(0, MAX_GOALS) : [];
      const seen = new Set();
      const goals = [];
      for (const g of list) {
        const c = cleanGoal(g);
        if (c && !seen.has(c.id)) { seen.add(c.id); goals.push(c); }
      }
      await settings.setJSON(k, { goals });
      return json(200, { goals });
    }
    return json(405, { error: 'Method not allowed' });
  } catch (e) {
    console.error('[goals]', e);
    return json(e.statusCode || 500, { error: e.message || 'Server error' });
  }
}, { account: 'none' });
