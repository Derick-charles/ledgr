import { toDateId } from './dateHelpers.js';

// ---- categories --------------------------------------------------------
// group: which part of the 50/30/20 split a category belongs to.
export const OUT_CATS = [
  { id: 'rent', name: 'Rent', icon: 'home', color: '#4FD8E8', group: 'needs' },
  { id: 'food', name: 'Food', icon: 'food', color: '#B3A9FF', group: 'needs' },
  { id: 'transport', name: 'Transport', icon: 'bus', color: '#4FD8E8', group: 'needs' },
  { id: 'wifi', name: 'Wifi', icon: 'wifi', color: '#8B7FFF', group: 'needs' },
  { id: 'trading', name: 'Trading', icon: 'chart', color: '#3DDC97', group: 'wants' },
  { id: 'fun', name: 'Fun', icon: 'game', color: '#FFB454', group: 'wants' },
  { id: 'other', name: 'Other', icon: 'dots', color: '#9AA0C0', group: 'wants' },
];
export const IN_CATS = [
  { id: 'payout', name: 'Payout', icon: 'bank', color: '#3DDC97' },
  { id: 'salary', name: 'Salary', icon: 'wallet', color: '#4FD8E8' },
  { id: 'income', name: 'Other', icon: 'plus', color: '#B3A9FF' },
];
const ALL = [...OUT_CATS, ...IN_CATS, { id: 'transfer', name: 'Transfer', icon: 'swap', color: '#4FD8E8' }];
export const catOf = (id) => ALL.find((c) => c.id === id) || { id, name: id || 'Other', icon: 'dots', color: '#9AA0C0', group: 'wants' };

export const ACCOUNT_PRESETS = [
  { name: 'M-Pesa', kind: 'mpesa' }, { name: 'Cash', kind: 'cash' }, { name: 'Bank', kind: 'bank' },
  { name: 'SACCO', kind: 'sacco' }, { name: 'Crypto', kind: 'crypto' }, { name: 'Trading account', kind: 'trading' },
];
export const KIND_ICON = { cash: 'wallet', mpesa: 'phone', bank: 'bank', sacco: 'bank', crypto: 'coin', trading: 'chart', savings: 'shield', other: 'wallet' };

// ---- money & dates -----------------------------------------------------
export const kes = (n, { sign = false } = {}) => {
  const v = Math.round(Number(n) || 0);
  const s = Math.abs(v).toLocaleString('en-KE');
  return sign ? `${v < 0 ? '−' : '+'}${s}` : (v < 0 ? `−${s}` : s);
};
export const compact = (n) => {
  const v = Math.abs(Number(n) || 0);
  return v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(Math.round(v));
};
export const monthId = (d = new Date()) => toDateId(d).slice(0, 7);
export const shiftMonth = (m, by) => { const [y, mo] = m.split('-').map(Number); return monthId(new Date(y, mo - 1 + by, 1)); };
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m) => MONTH_NAMES[Number(m.slice(5, 7)) - 1];
export const monthTitle = (m) => `${monthName(m)} ${m.slice(0, 4)}`;
export const daysInMonth = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
export const dayLabel = (dateId) => {
  const d = new Date(`${dateId}T12:00:00`);
  return `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
};

// ---- numbers -----------------------------------------------------------
// Everything the Overview needs from one month's entries.
export function summarize(list = [], budgets = {}) {
  let income = 0, spent = 0, impulse = 0, needs = 0, wants = 0;
  const byCat = {};
  const days = new Set();
  for (const t of list) {
    days.add(t.date);
    if (t.type === 'in') income += t.amount;
    else if (t.type === 'out') {
      spent += t.amount;
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
      if (t.why === 'impulse') impulse += t.amount;
      if (catOf(t.category).group === 'needs') needs += t.amount; else wants += t.amount;
    }
  }
  const saved = income - spent;
  const rate = income > 0 ? Math.round((saved / income) * 100) : null;
  const split = income > 0 ? { needs: Math.round((needs / income) * 100), wants: Math.round((wants / income) * 100), saves: Math.max(0, Math.round((saved / income) * 100)) } : null;
  const cats = OUT_CATS.map((c) => ({ ...c, spent: byCat[c.id] || 0, budget: budgets[c.id] || 0 }))
    .concat(Object.keys(byCat).filter((k) => !OUT_CATS.some((c) => c.id === k)).map((k) => ({ ...catOf(k), spent: byCat[k], budget: budgets[k] || 0 })));
  const budgetTotal = Object.values(budgets).reduce((a, b) => a + b, 0);
  return { income, spent, saved, rate, impulse, split, cats, days: days.size, count: list.length, budgetTotal };
}

export const netWorth = (accounts = []) => {
  let assets = 0, owed = 0;
  for (const a of accounts) { if (a.debt) owed += Math.max(0, a.balance); else assets += a.balance; }
  return { assets, owed, net: assets - owed };
};

// The suggested split of a payout (confirm-each-time, never automatic).
export function payoutSplit(amount, rules = { needs: 50, wants: 30, saves: 20 }) {
  const needs = Math.round((amount * rules.needs) / 100);
  const wants = Math.round((amount * rules.wants) / 100);
  return { needs, wants, saves: amount - needs - wants };
}

// Days in a row (ending today, or yesterday if nothing is logged yet today) with at least one entry.
export function journalStreak(dateIds, today = toDateId()) {
  const set = new Set(dateIds);
  const d = new Date(`${today}T12:00:00`);
  if (!set.has(toDateId(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(toDateId(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Spending as a share of the budget for one category: 'ok' | 'near' | 'over'.
export const budgetState = (spent, budget) => (!budget ? 'none' : spent > budget ? 'over' : spent / budget >= 0.85 ? 'near' : 'ok');
