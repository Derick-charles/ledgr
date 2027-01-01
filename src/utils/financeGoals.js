import { netWorth } from './finance.js';

export const GOAL_TEMPLATES = [
  { metric: 'save', label: 'Save at least', unit: 'KES', scopes: ['month', 'year'], title: (t) => `Save ${t.toLocaleString('en-KE')}` },
  { metric: 'rate', label: 'Savings rate of at least', unit: '%', scopes: ['month', 'year'], title: (t) => `Save ${t}% of income` },
  { metric: 'spend-under', label: 'Spend less than', unit: 'KES', scopes: ['month'], title: (t) => `Spend under ${t.toLocaleString('en-KE')}` },
  { metric: 'impulse-under', label: 'Impulse spending under', unit: 'KES', scopes: ['month', 'year'], title: (t) => `Impulse buys under ${t.toLocaleString('en-KE')}` },
  { metric: 'account', label: 'Grow an account to', unit: 'KES', scopes: ['year', 'month'], needsAccount: true, title: (t, a) => `${a || 'Account'} to ${t.toLocaleString('en-KE')}` },
  { metric: 'debt', label: 'Bring a debt down to', unit: 'KES', scopes: ['year', 'month'], needsAccount: true, debt: true, title: (t, a) => `${a || 'Debt'} down to ${t.toLocaleString('en-KE')}` },
  { metric: 'net-worth', label: 'Net worth of at least', unit: 'KES', scopes: ['year'], title: (t) => `Net worth ${t.toLocaleString('en-KE')}` },
  { metric: 'manual', label: 'Something I tick myself', unit: '', scopes: ['month', 'year'], title: () => '' },
];
export const templateOf = (m) => GOAL_TEMPLATES.find((t) => t.metric === m);

export const periodOfNow = (scope, today) => (scope === 'year' ? today.slice(0, 4) : today.slice(0, 7));
export function periodEndId(scope, period) {
  if (scope === 'year') return `${period}-12-31`;
  const last = new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0).getDate();
  return `${period}-${String(last).padStart(2, '0')}`;
}
export const periodOver = (scope, period, today) => today > periodEndId(scope, period);
export const periodLabel = (scope, period) => (scope === 'year' ? period : new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));

export function totalsFor(sums, scope, period) {
  const keys = Object.keys(sums).filter((k) => (scope === 'year' ? k.startsWith(`${period}-`) : k === period));
  let income = 0, spent = 0, impulse = 0;
  for (const k of keys) { income += sums[k].income; spent += sums[k].spent; impulse += sums[k].impulse; }
  return { income, spent, impulse, saved: income - spent, rate: income > 0 ? Math.round(((income - spent) / income) * 100) : null };
}

// state: 'done' | 'progress' | 'missed' | 'manual'.  `reached` is true the first time an
// auto goal is satisfied, so the page can save the tick (and the date) once.
export function evaluateGoal(goal, { sums, accounts }, today) {
  if (goal.done) return { state: 'done', pct: 100, value: null, meta: goal.doneAt ? `Reached on ${goal.doneAt}` : 'Done', reached: false };
  if (goal.metric === 'manual') return { state: 'manual', pct: 0, value: null, meta: 'Tick it yourself when done', reached: false };
  const over = periodOver(goal.scope, goal.period, today);
  const t = totalsFor(sums, goal.scope, goal.period);
  const fmt = (n) => Math.round(n).toLocaleString('en-KE');
  const out = (o) => ({ reached: o.state === 'done', ...o });
  switch (goal.metric) {
    case 'save': {
      const v = Math.max(0, t.saved); const pct = goal.target ? Math.min(100, (v / goal.target) * 100) : 0;
      return out({ state: v >= goal.target ? 'done' : over ? 'missed' : 'progress', pct, value: `${fmt(t.saved)}`, meta: v >= goal.target ? 'Reached' : `${fmt(goal.target - v)} to go` });
    }
    case 'net-worth': case 'account': case 'debt': {
      const acc = accounts.find((a) => a.id === goal.account);
      if (goal.metric !== 'net-worth' && !acc) return { state: 'progress', pct: 0, value: '–', meta: 'That account was removed', reached: false };
      const v = goal.metric === 'net-worth' ? netWorth(accounts).net : acc.balance;
      if (goal.metric === 'debt') {
        const ok = v <= goal.target;
        return out({ state: ok ? 'done' : over ? 'missed' : 'progress', pct: ok ? 100 : Math.max(0, Math.min(99, (goal.target / Math.max(v, 1)) * 100)), value: fmt(v), meta: ok ? 'Reached' : `${fmt(v - goal.target)} to clear` });
      }
      const ok = v >= goal.target;
      return out({ state: ok ? 'done' : over ? 'missed' : 'progress', pct: goal.target ? Math.max(0, Math.min(100, (v / goal.target) * 100)) : 0, value: fmt(v), meta: ok ? 'Reached' : `${fmt(goal.target - v)} to go` });
    }
    case 'rate': {
      const r = t.rate;
      if (over) return out({ state: r !== null && r >= goal.target ? 'done' : 'missed', pct: r === null ? 0 : Math.min(100, (r / goal.target) * 100), value: r === null ? '–' : `${r}%`, meta: r !== null && r >= goal.target ? 'Reached' : `Ended at ${r === null ? 'no income' : `${r}%`}` });
      return { state: 'progress', pct: r === null ? 0 : Math.max(0, Math.min(100, (r / goal.target) * 100)), value: r === null ? '–' : `${r}%`, meta: 'Ticks itself when the period ends on target', reached: false };
    }
    case 'spend-under': case 'impulse-under': {
      const v = goal.metric === 'spend-under' ? t.spent : t.impulse;
      if (v > goal.target) return { state: 'missed', pct: 100, value: fmt(v), meta: `${fmt(v - goal.target)} over`, reached: false };
      if (over) return out({ state: 'done', pct: 100, value: fmt(v), meta: 'Kept it under' });
      return { state: 'progress', pct: goal.target ? (v / goal.target) * 100 : 0, value: fmt(v), meta: `${fmt(goal.target - v)} left · ticks itself when the period ends`, reached: false };
    }
    default: return { state: 'progress', pct: 0, value: '–', meta: '', reached: false };
  }
}

export const newGoalId = () => `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
