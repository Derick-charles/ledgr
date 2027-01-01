import { useState } from 'react';
import Ico from './Ico';
import { Chip, Pill, Ring } from './parts';
import { GOAL_TEMPLATES, templateOf, evaluateGoal, newGoalId, periodLabel } from '../../utils/financeGoals';
import { monthName } from '../../utils/finance';
import { toDateId } from '../../utils/dateHelpers';

const STATE_COLOR = { done: '#3DDC97', progress: '#4FD8E8', missed: '#FF8DA6', manual: '#9AA0C0' };

function GoalForm({ scope, period, accounts, onSave, onCancel }) {
  const options = GOAL_TEMPLATES.filter((t) => t.scopes.includes(scope));
  const [metric, setMetric] = useState(options[0].metric);
  const t = templateOf(metric);
  const accs = accounts.filter((a) => (t.debt ? a.debt : !a.debt));
  const [account, setAccount] = useState('');
  const [target, setTarget] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(String(target).replace(/,/g, ''));
  const accId = account || accs[0]?.id || '';
  const accName = accounts.find((a) => a.id === accId)?.name;
  const auto = t.title(Number.isFinite(n) ? n : 0, accName);
  const finalTitle = (title.trim() || auto).slice(0, 60);
  const ok = metric === 'manual' ? !!title.trim() : Number.isFinite(n) && n >= 0 && target !== '' && (!t.needsAccount || accId);
  async function submit(e) {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    try { await onSave({ id: newGoalId(), scope, period, metric, target: metric === 'manual' ? 0 : n, account: t.needsAccount ? accId : '', title: finalTitle, done: false, doneAt: null }); } catch { setBusy(false); }
  }
  return (
    <form className="fin-card fin-form" onSubmit={submit}>
      <h3>New {scope === 'year' ? 'yearly' : 'monthly'} goal <span className="fin-sub">· {periodLabel(scope, period)}</span></h3>
      <label><span className="fin-lbl">Goal type</span><select value={metric} onChange={(e) => { setMetric(e.target.value); setAccount(''); }}>{options.map((o) => <option key={o.metric} value={o.metric}>{o.label}{o.metric === 'manual' ? '' : ` ${o.unit}`}</option>)}</select></label>
      {t.needsAccount && <label><span className="fin-lbl">{t.debt ? 'Which debt' : 'Which account'}</span>{accs.length ? <select value={accId} onChange={(e) => setAccount(e.target.value)}>{accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select> : <span className="fin-sub">Add a {t.debt ? 'debt' : 'savings'} account in Accounts first.</span>}</label>}
      {metric !== 'manual' && <label><span className="fin-lbl">Target{t.unit ? ` (${t.unit})` : ''}</span><input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder={t.unit === '%' ? '20' : '100000'} autoFocus /></label>}
      <label><span className="fin-lbl">{metric === 'manual' ? 'What is the goal?' : 'Name (optional)'}</span><input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={metric === 'manual' ? 'e.g. Review all subscriptions' : auto} /></label>
      <div className="fin-form-actions"><span style={{ flex: 1 }} /><button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button><button type="submit" className="btn btn-primary" disabled={!ok || busy}>{busy ? 'Saving…' : 'Add goal'}</button></div>
    </form>
  );
}

function GoalRow({ goal, ev, onToggle, onDelete }) {
  const c = STATE_COLOR[ev.state];
  const done = ev.state === 'done';
  const manual = goal.metric === 'manual';
  return (
    <div className={`fin-goal${done ? ' done' : ''}`}>
      <button type="button" className="fin-goal-chk" disabled={!manual} onClick={onToggle} aria-label={manual ? (goal.done ? 'Mark not done' : 'Mark done') : done ? 'Done' : 'Not done yet'} aria-pressed={done} style={done ? { background: 'linear-gradient(135deg,#3DDC97,#4FD8E8)', borderColor: 'transparent' } : undefined}>
        {done && <Ico n="check" size={16} color="#0A0C16" sw={3} />}
      </button>
      <div className="fin-goal-main">
        <div className="fin-goal-top">
          <span className="fin-goal-t">{goal.title}<Pill color={manual ? '#9AA0C0' : '#4FD8E8'}>{manual ? 'Manual' : 'Auto'}</Pill></span>
          {ev.value !== null && <b className="fin-money md" style={{ color: done ? '#3DDC97' : ev.state === 'missed' ? '#FF8DA6' : undefined }}>{ev.value}</b>}
        </div>
        {!manual && <div className="fin-bar"><div style={{ width: `${Math.max(2, ev.pct)}%`, background: c }} /></div>}
        <div className="fin-goal-f"><span style={ev.state === 'missed' ? { color: '#FF8DA6' } : undefined}>{ev.state === 'missed' && !/over/.test(ev.meta) ? `Missed · ${ev.meta}` : ev.meta}</span><button type="button" className="fin-link" onClick={onDelete} aria-label={`Delete goal ${goal.title}`}><Ico n="trash" size={14} /></button></div>
      </div>
    </div>
  );
}

export default function Goals({ month, core, saveCore }) {
  const today = toDateId();
  const year = month.slice(0, 4);
  const [form, setForm] = useState(null); // null | 'year' | 'month'
  const data = { sums: core.sums || {}, accounts: core.accounts };
  const ys = core.goals.filter((g) => g.scope === 'year' && g.period === year);
  const ms = core.goals.filter((g) => g.scope === 'month' && g.period === month);
  const evs = (list) => list.map((g) => ({ g, ev: evaluateGoal(g, data, today) }));
  const Y = evs(ys); const M = evs(ms);
  const doneCount = (L) => L.filter((x) => x.ev.state === 'done').length;
  const lastYearGoals = core.goals.filter((g) => g.scope === 'year' && g.period === String(Number(year) - 1));
  const update = (goals) => saveCore({ ...core, goals });
  const toggle = (g) => update(core.goals.map((x) => (x.id === g.id ? { ...x, done: !x.done, doneAt: !x.done ? today : null } : x)));
  const del = (g) => { if (window.confirm(`Delete the goal "${g.title}"?`)) update(core.goals.filter((x) => x.id !== g.id)); };
  const copy = () => update([...core.goals, ...lastYearGoals.map((g) => ({ ...g, id: newGoalId(), period: year, done: false, doneAt: null }))]);

  const list = (L) => L.map(({ g, ev }) => <GoalRow key={g.id} goal={g} ev={ev} onToggle={() => toggle(g)} onDelete={() => del(g)} />);
  const pct = (L) => (L.length ? Math.round((doneCount(L) / L.length) * 100) : 0);

  return (
    <div className="fin-stack">
      <div className="fin-tiles three">
        <div className="fin-card fin-tile fin-ringtile"><Ring pct={pct(Y)} color="#3DDC97"><b>{pct(Y)}%</b></Ring><div><div className="fin-lbl">{year} goals</div><b className="fin-money lg">{doneCount(Y)} of {Y.length || 0}</b><div style={{ marginTop: 6 }}><Pill color="#4FD8E8">{Y.length - doneCount(Y)} in progress</Pill></div></div></div>
        <div className="fin-card fin-tile fin-ringtile"><Ring pct={pct(M)} color="#FFB454"><b>{pct(M)}%</b></Ring><div><div className="fin-lbl">{monthName(month)} goals</div><b className="fin-money lg">{doneCount(M)} of {M.length || 0}</b><div style={{ marginTop: 6 }}><Pill color="#FFB454">{M.length - doneCount(M)} to go</Pill></div></div></div>
        <div className="fin-card fin-tile fin-plan"><div className="fin-lbl" style={{ color: '#B3A9FF' }}>Plan ahead</div><b className="fin-money lg fin-grad">Set your goals</b><div className="fin-plan-b"><button type="button" className="btn btn-primary" onClick={() => setForm('year')}>+ Yearly goal</button><button type="button" className="btn btn-ghost" onClick={() => setForm('month')}>+ Monthly goal</button></div></div>
      </div>

      {form && <GoalForm key={form} scope={form} period={form === 'year' ? year : month} accounts={core.accounts} onCancel={() => setForm(null)} onSave={async (g) => { await update([...core.goals, g]); setForm(null); }} />}

      <div className="fin-two even">
        <div className="fin-card">
          <div className="fin-h"><h3><i style={{ background: '#3DDC97' }} />{year} goals</h3><button type="button" className="fin-link" onClick={() => setForm('year')}>+ Add</button></div>
          {Y.length ? list(Y) : <div className="fin-empty"><b>No yearly goals yet</b><p>Try "Save 1,000,000" or "Emergency fund to 500,000".</p>{lastYearGoals.length > 0 && <button type="button" className="btn btn-ghost" onClick={copy}>Copy {Number(year) - 1} goals</button>}</div>}
        </div>
        <div className="fin-card">
          <div className="fin-h"><h3><i style={{ background: '#FFB454' }} />{monthName(month)} goals</h3><button type="button" className="fin-link" onClick={() => setForm('month')}>+ Add</button></div>
          {M.length ? list(M) : <div className="fin-empty"><b>No goals for {monthName(month)}</b><p>Try "Spend under 80,000" or "Impulse buys under 5,000".</p></div>}
        </div>
      </div>
      <p className="fin-sub" style={{ textAlign: 'center' }}>Auto goals watch your entries and tick themselves. "Spend under" and savings-rate goals tick when the period ends.</p>
    </div>
  );
}
