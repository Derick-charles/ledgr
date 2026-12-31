import { useMemo, useState } from 'react';
import Ico from './Ico';
import { TxRow, Empty, Money } from './parts';
import { dayLabel, kes, catOf } from '../../utils/finance';

const FILTERS = [['all', 'All'], ['out', 'Spent'], ['in', 'Income'], ['impulse', 'Impulse']];

export default function Transactions({ month, core, months, onEdit, onAdd }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const list = months[month] || [];
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return list.filter((t) => {
      if (filter === 'out' && t.type !== 'out') return false;
      if (filter === 'in' && t.type !== 'in') return false;
      if (filter === 'impulse' && t.why !== 'impulse') return false;
      if (!needle) return true;
      return `${t.note} ${catOf(t.category).name} ${core.accounts.find((a) => a.id === t.account)?.name || ''}`.toLowerCase().includes(needle);
    });
  }, [list, filter, q, core.accounts]);
  const days = useMemo(() => {
    const m = new Map();
    shown.forEach((t) => { if (!m.has(t.date)) m.set(t.date, []); m.get(t.date).push(t); });
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [shown]);

  return (
    <div className="fin-stack">
      <div className="fin-toolbar">
        <div className="fin-filters" role="group" aria-label="Filter">
          {FILTERS.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
        <label className="fin-search"><Ico n="search" size={16} color="var(--text-secondary)" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search entries" /></label>
      </div>
      {!days.length ? (
        <div className="fin-card"><Empty title={list.length ? 'No matches' : 'Nothing logged this month'}>{list.length ? 'Try another filter.' : 'Tap + to add an entry.'}</Empty><div style={{ textAlign: 'center' }}>{!list.length && <button type="button" className="btn btn-primary" onClick={onAdd}>Add an entry</button>}</div></div>
      ) : days.map(([date, txs]) => {
        const net = txs.reduce((a, t) => a + (t.type === 'in' ? t.amount : t.type === 'out' ? -t.amount : 0), 0);
        return (
          <div key={date}>
            <div className="fin-day"><span className="fin-lbl">{dayLabel(date)}</span><span className="fin-money md" style={{ color: net < 0 ? '#FF8DA6' : net > 0 ? '#3DDC97' : undefined }}>{net ? `${net < 0 ? '−' : '+'}${kes(Math.abs(net))}` : '0'}</span></div>
            <div className="fin-card fin-list">{txs.map((t) => <TxRow key={t.id} tx={t} accounts={core.accounts} onClick={() => onEdit(t)} />)}</div>
          </div>
        );
      })}
    </div>
  );
}
