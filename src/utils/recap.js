import { dayRows, evaluateGoal } from './goals';
import { computeInsights, GENERAL_TIPS } from './insights';
import { fmtMoney, fmtR } from './stats';

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const longDate = (id) => new Date(id + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const dayName = (id) => WEEKDAYS[new Date(id + 'T00:00:00').getDay()];

// "Amount" shown for a day/period: dollars when you have them and private mode
// is off; otherwise R (always for backtests, which only have R).
export function makeFmt({ journal, priv }) {
  const asR = journal === 'backtests' || priv;
  return {
    asR,
    amt: (o) => (asR ? fmtR(o.r) : fmtMoney(o.pnl)),
    val: (o) => (asR ? o.r : o.pnl),
    second: (o) => (asR ? null : fmtR(o.r)),
  };
}

// Everything the recap slides show, for one period ('2027' or '2027-03').
export function computeRecap({ journal, trades = [], backtests = [] }, period) {
  const data = { journal, trades, backtests };
  const rows = dayRows(data, period).sort((a, b) => a.date.localeCompare(b.date));
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  const mine = journal === 'live' ? trades.filter((t) => t.date && t.date.startsWith(period) && t.side !== 'missed') : [];
  const decided = mine.filter((t) => t.pnl !== 0);
  const green = rows.filter((r) => r.pnl > 0);
  const red = rows.filter((r) => r.pnl < 0);
  const byDay = Object.fromEntries(rows.map((r) => [r.date, r]));

  // Longest run of consecutive green trading days.
  let best = { n: 0, from: null, to: null }, cur = { n: 0, from: null };
  rows.forEach((r) => {
    if (r.pnl > 0) { if (!cur.n) cur.from = r.date; cur.n++; if (cur.n > best.n) best = { n: cur.n, from: cur.from, to: r.date }; } else cur = { n: 0, from: null };
  });

  // Best week (Mon-start).
  const weeks = {};
  rows.forEach((r) => { const d = new Date(r.date + 'T00:00:00'); const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const k = mon.toISOString().slice(0, 10); (weeks[k] = weeks[k] || { start: k, pnl: 0, r: 0, green: 0 }); weeks[k].pnl += r.pnl; weeks[k].r += r.r; if (r.pnl > 0) weeks[k].green++; });
  const bestWeek = Object.values(weeks).sort((a, b) => b.pnl - a.pnl)[0] || null;

  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `${period.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`;
    const mr = rows.filter((r) => r.date.startsWith(key));
    return { i, key, pnl: mr.reduce((s, r) => s + r.pnl, 0), r: mr.reduce((s, r) => s + r.r, 0), days: mr.length, count: mr.reduce((s, r) => s + r.count, 0) };
  });
  const active = months.filter((m) => m.days > 0);

  const mistakes = {};
  mine.forEach((t) => { if (t.mistake) { const m = mistakes[t.mistake] || (mistakes[t.mistake] = { name: t.mistake, n: 0, net: 0 }); m.n++; m.net += t.pnl; } });
  const topMistake = Object.values(mistakes).sort((a, b) => a.net - b.net)[0] || null;
  const busiest = rows.slice().sort((a, b) => b.count - a.count)[0] || null;
  const wd = {};
  rows.forEach((r) => { const k = new Date(r.date + 'T00:00:00').getDay(); (wd[k] = wd[k] || { k, pnl: 0, r: 0, n: 0 }); wd[k].pnl += r.pnl; wd[k].r += r.r; wd[k].n++; });
  const bestWeekday = Object.values(wd).sort((a, b) => b.pnl - a.pnl)[0] || null;

  return {
    empty: rows.length === 0,
    total: { pnl: sum('pnl'), r: sum('r') },
    trades: sum('count'), days: rows.length, byDay,
    winRate: decided.length ? Math.round((decided.filter((t) => t.pnl > 0).length / decided.length) * 100) : null,
    green: green.length, red: red.length,
    bestDay: rows.slice().sort((a, b) => b.pnl - a.pnl)[0] || null,
    worstDay: rows.slice().sort((a, b) => a.pnl - b.pnl)[0] || null,
    greenRun: best, bestWeek, months, bestMonth: active.slice().sort((a, b) => b.pnl - a.pnl)[0] || null, worstMonth: active.slice().sort((a, b) => a.pnl - b.pnl)[0] || null,
    greenMonths: active.filter((m) => m.pnl > 0).length, activeMonths: active.length,
    cleanPct: mine.length ? Math.round((mine.filter((t) => !t.mistake).length / mine.length) * 100) : null,
    topMistake, busiest, avgPerDay: rows.length ? sum('count') / rows.length : 0, bestWeekday,
  };
}

// One thing to work on next, from the period's own trades.
export function focusFor(trades) {
  const ins = computeInsights(trades);
  if (ins.length) return { ...ins[0], data: true };
  return { ...GENERAL_TIPS[0], kicker: 'Trading psychology', data: false };
}

// Results of the goals set for this period, plus how the year's goals moved.
export function goalResults(goals, data, scope, period, todayId) {
  const mine = goals.filter((g) => g.scope === scope && g.period === period && g.journal === data.journal);
  const list = mine.map((g) => {
    const res = evaluateGoal(g, data, todayId);
    const hit = g.done || res.achieved;
    return { goal: g, res, hit };
  });
  return { list, hit: list.filter((x) => x.hit).length };
}

export function yearGoalMovement(goals, data, year, monthKey, todayId) {
  const start = `${monthKey}-01`;
  const end = `${monthKey}-31`;
  return goals.filter((g) => g.scope === 'year' && g.period === year && g.journal === data.journal && g.kind === 'auto').map((g) => {
    const before = evaluateGoal(g, { ...data, before: start }, todayId);
    const after = evaluateGoal(g, { ...data, upTo: end }, todayId);
    return { goal: g, before: before.progress, after: after.progress, achievedNow: after.achieved && !before.achieved, label: after.label };
  });
}
export { longDate };
