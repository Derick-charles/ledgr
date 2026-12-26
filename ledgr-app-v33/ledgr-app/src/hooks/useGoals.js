import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { registerFailedLoad } from '../utils/errorBus';
import { useLiveRefresh } from './useLiveRefresh';

let counter = 0;
const newId = () => `goal-${Date.now().toString(36)}-${counter++}`;

// The person's goals (yearly and monthly, live and backtests). The whole list
// is small, so every change saves the full list.
export function useGoals() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const latest = useRef([]);
  const saving = useRef(0);

  const load = useCallback(async ({ silent } = {}) => {
    try {
      const data = await api.get('/api/goals');
      if (saving.current === 0) { latest.current = data.goals || []; setGoals(latest.current); }
    } catch (e) {
      console.error('Failed to load goals:', e);
      if (!silent) registerFailedLoad(load);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(() => load({ silent: true }));

  const persist = useCallback(async (next) => {
    latest.current = next;
    setGoals(next);
    saving.current++;
    try {
      const data = await api.put('/api/goals', { goals: next });
      if (saving.current === 1) { latest.current = data.goals; setGoals(data.goals); }
    } catch (e) {
      console.error('Failed to save goals:', e);
      load();
      throw e;
    } finally {
      saving.current--;
    }
  }, [load]);

  const addGoal = (goal) => persist([...latest.current, { ...goal, id: newId(), done: false, doneAt: null }]);
  const removeGoal = (id) => persist(latest.current.filter((g) => g.id !== id));
  const setDone = (id, done, doneAt) => persist(latest.current.map((g) => (g.id === id ? { ...g, done, doneAt: done ? doneAt : null } : g)));
  // Stamps several auto goals as achieved in one save.
  const markAchieved = (ids, doneAt) => persist(latest.current.map((g) => (ids.includes(g.id) ? { ...g, done: true, doneAt } : g)));

  return { goals, loading, addGoal, removeGoal, setDone, markAchieved };
}
