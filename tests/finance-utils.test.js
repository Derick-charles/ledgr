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
