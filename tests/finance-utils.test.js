import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, netWorth, payoutSplit, journalStreak, kes, budgetState, shiftMonth } from '../src/utils/finance.js';

const list = [
  { type: 'in', amount: 100000, date: '2026-12-01', category: 'payout' },
  { type: 'out', amount: 25000, date: '2026-12-02', category: 'rent', why: 'needed' },
  { type: 'out', amount: 2800, date: '2026-12-27', category: 'fun', why: 'impulse' },
  { type: 'transfer', amount: 9000, date: '2026-12-28', account: 'a', toAccount: 'b' },
];
test('summarize: income, spent, saved, rate, split; transfers ignored', () => {
  const s = summarize(list, { rent: 25000 });
  assert.equal(s.income, 100000);
  assert.equal(s.spent, 27800);
  assert.equal(s.saved, 72200);
  assert.equal(s.rate, 72);
  assert.equal(s.impulse, 2800);
  assert.deepEqual(s.split, { needs: 25, wants: 3, saves: 72 });
  assert.equal(s.cats.find((c) => c.id === 'rent').budget, 25000);
  assert.equal(summarize([]).rate, null);
});
test('net worth subtracts debts', () => {
  assert.deepEqual(netWorth([{ balance: 1000 }, { balance: 500, debt: true }]), { assets: 1000, owed: 500, net: 500 });
});
test('payout split adds up exactly', () => {
  const p = payoutSplit(60001);
  assert.equal(p.needs + p.wants + p.saves, 60001);
  assert.equal(payoutSplit(60000).saves, 12000);
});
test('journal streak counts back from today or yesterday', () => {
  assert.equal(journalStreak(['2026-12-29', '2026-12-30', '2026-12-31'], '2026-12-31'), 3);
  assert.equal(journalStreak(['2026-12-29', '2026-12-30'], '2026-12-31'), 2);
  assert.equal(journalStreak(['2026-12-20'], '2026-12-31'), 0);
});
test('formatting and states', () => {
  assert.equal(kes(1234567), '1,234,567');
  assert.equal(kes(-50), '−50');
  assert.equal(budgetState(120, 100), 'over');
  assert.equal(budgetState(90, 100), 'near');
  assert.equal(budgetState(10, 0), 'none');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
});

import { evaluateGoal, totalsFor, periodOver, periodEndId } from '../src/utils/financeGoals.js';
const sums = { '2026-12': { income: 100000, spent: 40000, impulse: 3000 }, '2026-11': { income: 100000, spent: 50000, impulse: 0 } };
const base = { id: 'g', scope: 'month', period: '2026-12', done: false };
test('goals: save ticks when reached', () => {
  assert.equal(evaluateGoal({ ...base, metric: 'save', target: 50000 }, { sums, accounts: [] }, '2026-12-20').state, 'done');
  assert.equal(evaluateGoal({ ...base, metric: 'save', target: 90000 }, { sums, accounts: [] }, '2026-12-20').state, 'progress');
  assert.equal(evaluateGoal({ ...base, metric: 'save', target: 90000 }, { sums, accounts: [] }, '2027-01-02').state, 'missed');
});
test('goals: "under" goals only tick when the period ends; break at once when exceeded', () => {
  const g = { ...base, metric: 'spend-under', target: 80000 };
  assert.equal(evaluateGoal(g, { sums, accounts: [] }, '2026-12-20').state, 'progress');
  assert.equal(evaluateGoal(g, { sums, accounts: [] }, '2027-01-01').state, 'done');
  assert.equal(evaluateGoal({ ...g, target: 30000 }, { sums, accounts: [] }, '2026-12-20').state, 'missed');
});
test('goals: yearly totals, account, debt, manual, already done', () => {
  assert.equal(totalsFor(sums, 'year', '2026').saved, 110000);
  const accounts = [{ id: 'a', balance: 420000 }, { id: 'd', balance: 62000, debt: true }];
  assert.equal(evaluateGoal({ id: 'x', scope: 'year', period: '2026', metric: 'account', account: 'a', target: 500000, done: false }, { sums, accounts }, '2026-12-20').pct, 84);
  assert.equal(evaluateGoal({ id: 'x', scope: 'year', period: '2026', metric: 'debt', account: 'd', target: 0, done: false }, { sums, accounts }, '2026-12-20').state, 'progress');
  assert.equal(evaluateGoal({ id: 'x', scope: 'year', period: '2026', metric: 'manual', done: false }, { sums, accounts }, '2026-12-20').state, 'manual');
  assert.equal(evaluateGoal({ ...base, metric: 'save', target: 1, done: true, doneAt: '2026-12-01' }, { sums, accounts }, '2026-12-20').reached, false);
  assert.equal(periodEndId('month', '2026-02'), '2026-02-28');
  assert.equal(periodOver('year', '2026', '2027-01-01'), true);
});
