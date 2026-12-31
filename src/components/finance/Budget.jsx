import { useMemo, useState } from 'react';
import { Chip, Pill } from './parts';
import { summarize, kes, budgetState, OUT_CATS } from '../../utils/finance';

function Limit({ cat, onSet, spent }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState('');
  const st = budgetState(spent, cat.budget);
  const pct = cat.budget ? Math.min(100, (spent / cat.budget) * 100) : 0;
  async function commit() {
    const n = Math.round(Number(String(v).replace(/,/g, '')));
    setEdit(false);
    if (Number.isFinite(n) && n >= 0 && n !== cat.budget) { try { await onSet(cat.id, n); } catch { /* shown by the banner */ } }
  }
  return (
    <div className="fin-bar-row fin-budget-row">
      <Chip icon={cat.icon} color={cat.color} />
      <div className="fin-bar-main">
        <div className="fin-bar-top">
          <span>{cat.name}</span>
          <span className="fin-money md" style={st === 'over' ? { color: '#FF8DA6' } : undefined}>{kes(spent)}<i> / {cat.budget ? kes(cat.budget) : 'no limit'}</i></span>
        </div>
        <div className="fin-bar"><div style={{ width: `${pct}%`, background: st === 'over' ? '#FF6B8A' : st === 'near' ? '#FFB454' : cat.color }} /></div>
        <div className="fin-bar-f">
          <span className={st === 'over' ? 'neg' : ''}>{!cat.budget ? 'Set a monthly limit' : st === 'over' ? `${kes(spent - cat.budget)} over` : `${kes(cat.budget - spent)} left`}</span>
          {edit ? (
            <span className="fin-inline-edit"><input autoFocus inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEdit(false); }} onBlur={commit} aria-label={`${cat.name} monthly limit`} placeholder="KES" /></span>
          ) : <button type="button" className="fin-link" onClick={() => { setV(cat.budget ? String(cat.budget) : ''); setEdit(true); }}>{cat.budget ? 'Change limit' : 'Set limit'}</button>}
        </div>
      </div>
    </div>
  );
}

export default function Budget({ month, core, months, setBudget }) {
  const s = useMemo(() => summarize(months[month] || [], core.budgets), [months, month, core.budgets]);
  const cats = OUT_CATS.map((c) => ({ ...c, budget: core.budgets[c.id] || 0 }));
  const planned = s.budgetTotal;
  const left = planned - s.spent;
  return (
    <div className="fin-stack">
      <div className="fin-tiles three">
        <div className="fin-card fin-tile"><div className="fin-lbl">Monthly plan</div><b className="fin-money lg">{kes(planned)}</b><div className="fin-tile-f"><Pill color="#9AA0C0">{planned ? 'total of your limits' : 'no limits yet'}</Pill></div></div>
        <div className="fin-card fin-tile"><div className="fin-lbl">Spent so far</div><b className="fin-money lg">{kes(s.spent)}</b><div className="fin-tile-f"><Pill color="#4FD8E8">{s.count} entries</Pill></div></div>
        <div className="fin-card fin-tile"><div className="fin-lbl">{left < 0 ? 'Over plan' : 'Left to spend'}</div><b className="fin-money lg" style={{ color: planned ? (left < 0 ? '#FF8DA6' : '#3DDC97') : undefined }}>{planned ? kes(Math.abs(left)) : '–'}</b><div className="fin-tile-f"><Pill color={left < 0 ? '#FF8DA6' : '#3DDC97'}>{planned ? (left < 0 ? 'trim somewhere' : 'on track') : 'set limits below'}</Pill></div></div>
      </div>
      <div className="fin-card">
        <div className="fin-h"><h3><i style={{ background: '#FFB454' }} />Monthly limits</h3><span className="fin-small">Limits repeat every month</span></div>
        <div className="fin-bars">{cats.map((c) => <Limit key={c.id} cat={c} spent={s.cats.find((x) => x.id === c.id)?.spent || 0} onSet={setBudget} />)}</div>
      </div>
    </div>
  );
}
