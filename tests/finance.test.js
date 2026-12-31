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
