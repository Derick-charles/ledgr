import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanTx, cleanCore, applyTx, effect } from '../netlify/functions/_finance-utils.js';

const accts = [{ id: 'a', name: 'Bank', kind: 'bank', balance: 1000 }, { id: 'd', name: 'Fuliza', kind: 'other', debt: true, balance: 500 }];

test('cleanTx accepts a good expense and rejects bad ones', () => {
  const t = cleanTx({ type: 'out', amount: '2800.456', date: '2026-12-27', account: 'a', category: 'Fun!', why: 'impulse', note: ' hi ' });
  assert.equal(t.amount, 2800.46);
  assert.equal(t.category, 'fun');
  assert.equal(t.why, 'impulse');
  assert.equal(t.note, 'hi');
  for (const bad of [{ type: 'out', amount: 0, date: '2026-12-27', account: 'a' }, { type: 'out', amount: 5, date: '2026-13-01', account: 'a' }, { type: 'x', amount: 5, date: '2026-12-27', account: 'a' }, { type: 'out', amount: 5, date: '2026-12-27' }, { type: 'transfer', amount: 5, date: '2026-12-27', account: 'a', toAccount: 'a' }]) assert.equal(cleanTx(bad), null);
  assert.equal(cleanTx({ type: 'in', amount: 5, date: '2026-12-27', account: 'a', why: 'impulse' }).why, null);
});

test('balances: income, expense, transfer, debt accounts', () => {
  let a = applyTx(accts, { type: 'in', amount: 200, account: 'a' });
  assert.equal(a[0].balance, 1200);
  a = applyTx(a, { type: 'out', amount: 50, account: 'a' });
  assert.equal(a[0].balance, 1150);
  a = applyTx(a, { type: 'out', amount: 100, account: 'd' }); // spending on credit raises what you owe
  assert.equal(a[1].balance, 600);
  a = applyTx(a, { type: 'transfer', amount: 300, account: 'a', toAccount: 'd' }); // paying the debt
  assert.equal(a[0].balance, 850);
  assert.equal(a[1].balance, 300);
});

test('reversing a transaction restores the balances', () => {
  const tx = { type: 'transfer', amount: 123.45, account: 'a', toAccount: 'd' };
  assert.deepEqual(applyTx(applyTx(accts, tx, 1), tx, -1), accts);
  assert.deepEqual(effect({ type: 'in', amount: 5, account: 'zz' }, accts), { zz: 5 });
});

test('cleanCore fixes a bad 50/30/20 split and drops junk', () => {
  const c = cleanCore({ accounts: [{ id: 'x', name: 'M-Pesa', kind: 'mpesa', balance: '10' }, { id: 'x', name: 'dup', balance: 1 }, { name: 'noid', balance: 1 }], budgets: { food: 100, 'Bad Key': 5, rent: -1 }, rules: { needs: 60, wants: 60, saves: 10 } });
  assert.equal(c.accounts.length, 1);
  assert.deepEqual(c.budgets, { food: 100 });
  assert.deepEqual(c.rules, { needs: 50, wants: 30, saves: 20 });
});

import { monthSums, cleanGoal } from '../netlify/functions/_finance-utils.js';
test('monthSums totals a month, ignores transfers in the money totals, keeps daily spending', () => {
  const s = monthSums([
    { type: 'in', amount: 1000, date: '2026-12-01', category: 'payout' },
    { type: 'out', amount: 200, date: '2026-12-02', category: 'food', why: 'impulse' },
    { type: 'out', amount: 100, date: '2026-12-02', category: 'fun' },
    { type: 'transfer', amount: 50, date: '2026-12-03', account: 'a', toAccount: 'b' },
  ]);
  assert.equal(s.income, 1000); assert.equal(s.spent, 300); assert.equal(s.impulse, 200); assert.equal(s.n, 4);
  assert.deepEqual(s.daily, { '2026-12-02': 300 });
  assert.deepEqual(s.dates, ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.equal(s.cats.food, 200);
});
test('cleanGoal keeps good goals and drops bad ones', () => {
  assert.equal(cleanGoal({ id: 'g', title: 'Save', scope: 'month', period: '2026-12', metric: 'save', target: 5000 }).target, 5000);
  assert.equal(cleanGoal({ id: 'g', title: 'Save', scope: 'month', period: '2026-13', metric: 'save', target: 5 }), null);
  assert.equal(cleanGoal({ id: 'g', title: 'X', scope: 'year', period: '2026', metric: 'nope', target: 5 }), null);
  assert.equal(cleanGoal({ id: 'g', title: 'Tick', scope: 'year', period: '2026', metric: 'manual', done: true, doneAt: '2026-05-01' }).doneAt, '2026-05-01');
});
