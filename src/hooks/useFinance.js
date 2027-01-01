import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { registerFailedLoad } from '../utils/errorBus';
import { useLiveRefresh } from './useLiveRefresh';
import { shiftMonth } from '../utils/finance';

const EMPTY_CORE = { accounts: [], budgets: {}, rules: { needs: 50, wants: 30, saves: 20 }, goals: [], sums: {} };
let counter = 0;
const newAccountId = () => `acc-${Date.now().toString(36)}-${counter++}`;

// The finance journal's data: accounts + budgets (core) and the entries of the
// months being looked at. `month` is the month on screen; the five before it
// are loaded too (for comparisons and the little charts).
export function useFinance(month) {
  const [core, setCore] = useState(EMPTY_CORE);
  const [months, setMonths] = useState({});
  const [loading, setLoading] = useState(true);
  const have = useRef(new Set());
  const wanted = useRef([]);
  const writes = useRef(0); // counts saves, so an older read can never overwrite a newer save
  wanted.current = [month];

  const load = useCallback(async ({ silent, all } = {}) => {
    const first = !have.current.size && !all;
    const base = all ? wanted.current : wanted.current.filter((m) => !have.current.has(m));
    // the first load also checks the two months before, so the yearly totals are complete
    const need = first ? [...new Set([...base, shiftMonth(month, -1), shiftMonth(month, -2)])] : base;
    if (!need.length && !all) { setLoading(false); return; }
    const stamp = writes.current;
    try {
      const data = await api.get(`/api/finance?months=${need.join(',')}`);
      if (stamp !== writes.current) { setLoading(false); return load({ silent: true, all: true }); } // something was saved while this was loading: its answer is out of date, so ask again
      setCore(data.core);
      setMonths((prev) => ({ ...prev, ...data.months }));
      need.forEach((m) => have.current.add(m));
    } catch (e) {
      console.error('Failed to load finances:', e);
      if (!silent) registerFailedLoad(() => load({ all: true }));
    } finally {
      setLoading(false);
    }
  }, [month]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(() => load({ silent: true, all: true }));

  const save = useCallback(async (tx, prevMonth) => {
    writes.current++;
    const data = await api.post('/api/finance', { op: 'save', tx, prevMonth });
    writes.current++;
    setCore(data.core);
    have.current.add(data.month);
    setMonths((prev) => {
      const next = { ...prev, [data.month]: data.list };
      if (prevMonth && prevMonth !== data.month && prev[prevMonth]) next[prevMonth] = prev[prevMonth].filter((t) => t.id !== data.tx.id);
      return next;
    });
    return data.tx;
  }, []);

  const remove = useCallback(async (tx) => {
    const m = tx.date.slice(0, 7);
    writes.current++;
    const data = await api.post('/api/finance', { op: 'delete', id: tx.id, month: m });
    writes.current++;
    setCore(data.core);
    setMonths((prev) => ({ ...prev, [m]: data.list }));
  }, []);

  const saveGoals = useCallback(async (goals) => {
    writes.current++;
    setCore((c) => ({ ...c, goals }));
    try {
      const data = await api.post('/api/finance', { op: 'goals', goals });
      writes.current++;
      setCore(data.core);
    } catch (e) { load({ all: true }); throw e; }
  }, [load]);

  const saveCore = useCallback(async (next) => {
    writes.current++;
    setCore(next);
    try {
      const data = await api.put('/api/finance', { core: next });
      writes.current++;
      setCore(data.core);
    } catch (e) { load({ all: true }); throw e; }
  }, [load]);

  const addAccount = (a) => saveCore({ ...core, accounts: [...core.accounts, { id: newAccountId(), debt: false, ...a }] });
  const updateAccount = (id, patch) => saveCore({ ...core, accounts: core.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
  const removeAccount = (id) => saveCore({ ...core, accounts: core.accounts.filter((a) => a.id !== id) });
  const setBudget = (cat, amount) => {
    const budgets = { ...core.budgets };
    if (!amount) delete budgets[cat]; else budgets[cat] = amount;
    return saveCore({ ...core, budgets });
  };

  return { core, months, loading, save, remove, saveCore, saveGoals, addAccount, updateAccount, removeAccount, setBudget };
}
