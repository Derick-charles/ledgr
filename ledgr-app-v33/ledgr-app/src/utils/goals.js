import { fmtMoney, fmtR, tradeR } from './stats';

// What an auto-ticking goal can measure. `journals` says where it applies:
// real trades (live) and/or backtest sessions.
export const METRIC_DEFS = [
  { id: 'profit', label: 'Make a profit of', unit: '$', journals: ['live'], hint: 'Net P&L across all your accounts' },
  { id: 'r', label: 'Earn a total of', unit: 'R', journals: ['live', 'backtests'], hint: 'Total R (trades that have a risk amount)' },
  { id: 'winrate', label: 'Reach a win rate of', unit: '%', journals: ['live'], hint: 'Counts once you have 10+ trades in the period' },
  { id: 'trades', label: 'Log this many trades', unit: 'trades', journals: ['live', 'backtests'], hint: 'Trades logged in the period' },
  { id: 'green_days', label: 'Have this many green days', unit: 'days', journals: ['live', 'backtests'], hint: 'Days that ended in profit' },
  { id: 'clean_trades', label: 'Take this many mistake-free trades', unit: 'trades', journals: ['live'], hint: 'Trades with no mistake tag' },
  { id: 'max_trades_day', label: 'Never take more than', unit: 'trades a day', journals: ['live', 'backtests'], hint: 'A limit: ticks when the period ends without breaking it' },
  { id: 'challenges_passed', label: 'Pass this many challenges', unit: 'challenges', journals: ['backtests'], hint: 'Backtest sessions that passed the challenge' },
];
export const metricDef = (id) => METRIC_DEFS.find((m) => m.id === id);

export const periodOf = (scope, d = new Date()) => (scope === 'year' ? String(d.getFullYear()) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
export const periodLabel = (scope, period) => (scope === 'year' ? period : new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }));
// The last day of the period as YYYY-MM-DD (for "has it ended yet" and days left).
export function periodEnd(scope, period) {
  const y = Number(period.slice(0, 4));
  const last = scope === 'year' ? new Date(y, 11, 31) : new Date(y, Number(period.slice(5, 7)), 0);
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`;
}

// Per-day rows { date, pnl, r, count, clean } for the period, from either
// real trades or backtest summaries.
// `before` (exclusive) and `upTo` (inclusive) optionally cap the dates counted.
const inCap = (date, c) => (!c.before || date < c.before) && (!c.upTo || date <= c.upTo);
export function dayRows({ journal, trades = [], backtests = [], before, upTo }, period) {
  const cap = { before, upTo };
  const days = {};
  const row = (date) => days[date] || (days[date] = { date, pnl: 0, r: 0, count: 0, clean: 0 });
  if (journal === 'backtests') {
    backtests.forEach((b) => Object.entries(b.daily || {}).forEach(([date, d]) => {
      if (!date.startsWith(period) || !inCap(date, cap)) return;
      const x = row(date); x.r += d.v || 0; x.pnl += d.v || 0; x.count += d.count || 0;
    }));
  } else {
    trades.forEach((t) => {
      if (!t.date || !t.date.startsWith(period) || !inCap(t.date, cap) || t.side === 'missed') return;
      const x = row(t.date);
      x.pnl += t.pnl || 0; x.count += 1;
      const r = tradeR(t); if (r !== null) x.r += r;
      if (!t.mistake) x.clean += 1;
    });
  }
  return Object.values(days);
}

const pct = (v, target) => (target > 0 ? Math.max(0, Math.min(1, v / target)) : 0);

// → { achieved, failed, progress (0-1), label }
export function evaluateGoal(goal, data, todayId) {
  if (goal.kind === 'manual') return { achieved: !!goal.done, failed: false, progress: goal.done ? 1 : 0, label: goal.done ? 'Ticked off' : 'Tick it yourself when you get there' };
  const rows = dayRows({ ...data, journal: goal.journal }, goal.period);
  const t = goal.target;
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  switch (goal.metric) {
    case 'profit': { const v = sum('pnl'); return { achieved: v >= t, failed: false, progress: pct(v, t), label: `${fmtMoney(v)} / $${t.toLocaleString()}` }; }
    case 'r': { const v = sum('r'); return { achieved: v >= t, failed: false, progress: pct(v, t), label: `${fmtR(v)} / ${fmtR(t)}` }; }
    case 'winrate': return winRate(goal, data);
    case 'trades': { const v = sum('count'); return { achieved: v >= t, failed: false, progress: pct(v, t), label: `${v} / ${t} trades` }; }
    case 'green_days': { const v = rows.filter((r) => r.pnl > 0).length; return { achieved: v >= t, failed: false, progress: pct(v, t), label: `${v} / ${t} green days` }; }
    case 'clean_trades': { const v = sum('clean'); return { achieved: v >= t, failed: false, progress: pct(v, t), label: `${v} / ${t} clean trades` }; }
    case 'max_trades_day': {
      const worst = rows.reduce((m, r) => Math.max(m, r.count), 0);
      const over = rows.filter((r) => r.count > t).length;
      const ended = todayId > periodEnd(goal.scope, goal.period);
      if (over) return { achieved: false, failed: true, progress: 0, label: `${over} ${over === 1 ? 'day' : 'days'} over the limit (busiest: ${worst})` };
      return { achieved: ended, failed: false, progress: ended ? 1 : daysIn(goal, todayId), label: ended ? 'Limit never broken' : `On track · busiest day ${worst} / ${t}` };
    }
    case 'challenges_passed': {
      const v = (data.backtests || []).filter((b) => b.challenge && b.challenge.overall === 'passed' && String(new Date(b.createdAt || 0).toISOString()).startsWith(goal.period)).length;
      return { achieved: v >= t, failed: false, progress: pct(v, t), label: `${v} / ${t} passed` };
    }
    default: return { achieved: false, failed: false, progress: 0, label: '' };
  }
}

// How far through the period we are (0-1) — the progress bar for a limit goal.
function daysIn(goal, todayId) {
  const start = goal.scope === 'year' ? `${goal.period}-01-01` : `${goal.period}-01`;
  const a = new Date(start + 'T00:00:00'), b = new Date(periodEnd(goal.scope, goal.period) + 'T00:00:00'), n = new Date(todayId + 'T00:00:00');
  return Math.max(0, Math.min(1, (n - a) / (b - a || 1)));
}

function winRate(goal, data) {
  const cap = { before: data.before, upTo: data.upTo };
  const mine = (data.trades || []).filter((t) => t.date && t.date.startsWith(goal.period) && inCap(t.date, cap) && t.side !== 'missed');
  const wins = mine.filter((t) => t.pnl > 0).length;
  const total = mine.filter((t) => t.pnl !== 0).length;
  const rate = total ? (wins / total) * 100 : 0;
  const enough = total >= 10;
  return { achieved: enough && rate >= goal.target, failed: false, progress: pct(rate, goal.target), label: enough ? `${Math.round(rate)}% now · target ${goal.target}%` : `${total} / 10 trades needed first` };
}
