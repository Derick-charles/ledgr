// Pure helpers for the finance journal (kept apart from the handler so they can be tested).
export const ACCOUNT_KINDS = ['cash', 'mpesa', 'bank', 'sacco', 'crypto', 'trading', 'savings', 'other'];
export const MAX_ACCOUNTS = 30;
export const MAX_TX_PER_MONTH = 2000;

const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const money = (v) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) ? n : null; };
export const isDate = (s) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(s || ''));
export const monthOf = (date) => String(date).slice(0, 7);
export const isMonth = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));

export const GOAL_METRICS = ['save', 'rate', 'spend-under', 'impulse-under', 'net-worth', 'account', 'debt', 'manual'];
export const MAX_GOALS = 60;
export const DEFAULT_RULES = { needs: 50, wants: 30, saves: 20 };

export function cleanAccount(a) {
  if (!a || typeof a !== 'object') return null;
  const id = str(a.id, 60);
  const name = str(a.name, 40);
  const balance = money(a.balance);
  if (!id || !name || balance === null || Math.abs(balance) > 1e12) return null;
  return { id, name, kind: ACCOUNT_KINDS.includes(a.kind) ? a.kind : 'other', debt: !!a.debt, balance };
}

export function cleanCore(c) {
  const accounts = [];
  const seen = new Set();
  for (const a of (Array.isArray(c && c.accounts) ? c.accounts : []).slice(0, MAX_ACCOUNTS)) {
    const x = cleanAccount(a);
    if (x && !seen.has(x.id)) { seen.add(x.id); accounts.push(x); }
  }
  const budgets = {};
  if (c && c.budgets && typeof c.budgets === 'object') {
    for (const [k, v] of Object.entries(c.budgets).slice(0, 40)) {
      const n = money(v);
      if (/^[a-z0-9-]{1,24}$/.test(k) && n !== null && n >= 0 && n <= 1e10) budgets[k] = n;
    }
  }
  const r = (c && c.rules) || {};
  let rules = { needs: Math.round(Number(r.needs)), wants: Math.round(Number(r.wants)), saves: Math.round(Number(r.saves)) };
  if (![rules.needs, rules.wants, rules.saves].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) || rules.needs + rules.wants + rules.saves !== 100) rules = { ...DEFAULT_RULES };
  const goals = [];
  const gids = new Set();
  for (const g of (Array.isArray(c && c.goals) ? c.goals : []).slice(0, MAX_GOALS)) {
    const x = cleanGoal(g);
    if (x && !gids.has(x.id)) { gids.add(x.id); goals.push(x); }
  }
  return { accounts, budgets, rules, goals, sums: cleanSums(c && c.sums) };
}

export function cleanGoal(g) {
  if (!g || typeof g !== 'object') return null;
  const id = str(g.id, 60);
  const title = str(g.title, 60);
  const scope = g.scope === 'year' ? 'year' : g.scope === 'month' ? 'month' : null;
  const period = scope === 'year' ? (/^\d{4}$/.test(g.period) ? g.period : null) : (isMonth(g.period) ? g.period : null);
  const metric = GOAL_METRICS.includes(g.metric) ? g.metric : null;
  const target = metric === 'manual' ? 0 : money(g.target);
  if (!id || !title || !scope || !period || !metric || target === null || target < 0 || target > 1e11) return null;
  return { id, title, scope, period, metric, target, account: str(g.account, 60), done: !!g.done, doneAt: g.done && isDate(g.doneAt) ? g.doneAt : null };
}

// Monthly totals kept in the core record, so the year, streaks, goals and recaps
// never have to load twelve months of entries.
export function cleanSums(v) {
  const out = {};
  if (!v || typeof v !== 'object') return out;
  for (const [m, x] of Object.entries(v).slice(0, 240)) {
    if (!isMonth(m) || !x || typeof x !== 'object') continue;
    const n = (k) => (Number.isFinite(Number(x[k])) ? Math.round(Number(x[k]) * 100) / 100 : 0);
    const cats = {};
    for (const [k, val] of Object.entries(x.cats || {}).slice(0, 20)) if (/^[a-z0-9-]{1,24}$/.test(k) && Number.isFinite(Number(val))) cats[k] = Math.round(Number(val) * 100) / 100;
    const daily = {};
    for (const [d, val] of Object.entries(x.daily || {}).slice(0, 31)) if (isDate(d) && Number.isFinite(Number(val))) daily[d] = Math.round(Number(val) * 100) / 100;
    out[m] = { income: n('income'), spent: n('spent'), impulse: n('impulse'), n: Math.round(n('n')), cats, daily, dates: (Array.isArray(x.dates) ? x.dates : []).filter(isDate).slice(0, 31) };
  }
  return out;
}

export function monthSums(list) {
  const x = { income: 0, spent: 0, impulse: 0, n: list.length, cats: {}, daily: {}, dates: [] };
  const days = new Set();
  for (const t of list) {
    days.add(t.date);
    if (t.type === 'in') x.income += t.amount;
    else if (t.type === 'out') { x.spent += t.amount; x.daily[t.date] = (x.daily[t.date] || 0) + t.amount; x.cats[t.category] = (x.cats[t.category] || 0) + t.amount; if (t.why === 'impulse') x.impulse += t.amount; }
  }
  x.dates = [...days].sort();
  return cleanSums({ '0000-01': x })['0000-01'];
}

export function cleanTx(t) {
  if (!t || typeof t !== 'object') return null;
  const type = ['in', 'out', 'transfer'].includes(t.type) ? t.type : null;
  const amount = money(t.amount);
  if (!type || amount === null || amount <= 0 || amount > 1e10 || !isDate(t.date)) return null;
  const account = str(t.account, 60);
  if (!account) return null;
  const out = {
    id: str(t.id, 60), type, amount, date: t.date, account,
    category: str(t.category, 24).toLowerCase().replace(/[^a-z0-9-]/g, '') || (type === 'in' ? 'income' : 'other'),
    note: str(t.note, 120),
    why: type === 'out' && ['needed', 'planned', 'impulse'].includes(t.why) ? t.why : null,
    payout: type === 'in' && t.payout === true,
  };
  if (type === 'transfer') {
    out.toAccount = str(t.toAccount, 60);
    if (!out.toAccount || out.toAccount === account) return null;
    out.category = 'transfer';
  }
  return out;
}

// How a transaction moves balances: { accountId: delta }.
// A debt account's balance is "amount owed": spending on it raises what you owe.
export function effect(tx, accounts) {
  const debt = (id) => { const a = accounts.find((x) => x.id === id); return a && a.debt ? -1 : 1; };
  const d = {};
  const add = (id, v) => { d[id] = (d[id] || 0) + v; };
  if (tx.type === 'in') add(tx.account, tx.amount * debt(tx.account));
  else if (tx.type === 'out') add(tx.account, -tx.amount * debt(tx.account));
  else { add(tx.account, -tx.amount * debt(tx.account)); add(tx.toAccount, tx.amount * debt(tx.toAccount)); }
  return d;
}

// Applies (sign = 1) or reverses (sign = -1) a transaction on the accounts.
export function applyTx(accounts, tx, sign = 1) {
  const d = effect(tx, accounts);
  return accounts.map((a) => (d[a.id] ? { ...a, balance: Math.round((a.balance + sign * d[a.id]) * 100) / 100 } : a));
}
