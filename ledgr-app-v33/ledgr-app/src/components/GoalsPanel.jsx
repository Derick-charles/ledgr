import { useEffect, useMemo, useState } from 'react';
import { useGoals } from '../hooks/useGoals';
import { useTrades } from '../hooks/useTrades';
import { useBacktests } from '../hooks/useBacktests';
import { METRIC_DEFS, metricDef, evaluateGoal, periodLabel, periodEnd } from '../utils/goals';
import { toDateId } from '../utils/dateHelpers';
import { reportError } from '../utils/errorBus';
import InfoTooltip from './InfoTooltip';
import EmptyState from './EmptyState';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function defaultTitle(metric, target) {
  const def = metricDef(metric);
  if (!def) return '';
  const n = Number(target).toLocaleString();
  if (metric === 'profit') return `Make a profit of $${n}`;
  if (metric === 'r') return `Earn ${n}R`;
  if (metric === 'winrate') return `Reach a ${n}% win rate`;
  if (metric === 'max_trades_day') return `Max ${n} trades a day`;
  if (metric === 'trades') return `Log ${n} trades`;
  if (metric === 'green_days') return `Have ${n} green days`;
  if (metric === 'clean_trades') return `Take ${n} mistake-free trades`;
  if (metric === 'challenges_passed') return `Pass ${n} ${Number(target) === 1 ? 'challenge' : 'challenges'}`;
  return `${def.label} ${n}`;
}

function AddGoalForm({ journal, scope, period, onAdd, onCancel }) {
  const [kind, setKind] = useState('auto');
  const metrics = METRIC_DEFS.filter((m) => m.journals.includes(journal));
  const [metric, setMetric] = useState(metrics[0].id);
  const [target, setTarget] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const def = metricDef(metric);
  const targetNum = Number(target);
  const valid = kind === 'manual' ? title.trim().length > 0 : (target !== '' && Number.isFinite(targetNum) && targetNum >= 0 && (title.trim() || def));

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const base = { scope, period, journal, kind };
    try {
      if (kind === 'manual') await onAdd({ ...base, title: title.trim() });
      else await onAdd({ ...base, metric, target: targetNum, title: title.trim() || defaultTitle(metric, targetNum) });
      onCancel();
    } catch (err) {
      reportError(`Couldn't save that goal: ${err.message}`);
      setBusy(false);
    }
  }

  return (
    <form className="goal-form" onSubmit={submit}>
      <div className="goal-form-row">
        <div className="chart-toggle" role="group" aria-label="Goal type">
          <button type="button" className={kind === 'auto' ? 'active' : ''} aria-pressed={kind === 'auto'} onClick={() => setKind('auto')}>Tracks itself</button>
          <button type="button" className={kind === 'manual' ? 'active' : ''} aria-pressed={kind === 'manual'} onClick={() => setKind('manual')}>I tick it</button>
        </div>
        <span className="goal-form-for">for {periodLabel(scope, period)}</span>
      </div>
      {kind === 'auto' && (
        <div className="goal-form-row">
          <select aria-label="What to track" value={metric} onChange={(e) => setMetric(e.target.value)}>
            {metrics.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
          <input type="number" inputMode="decimal" min="0" step="any" aria-label="Target" placeholder="Target" value={target} onChange={(e) => setTarget(e.target.value)} />
          <span className="goal-form-unit">{def.unit}</span>
        </div>
      )}
      {kind === 'auto' && <div className="goal-form-hint">{def.hint}</div>}
      <input
        type="text" className="goal-form-title" maxLength={120} aria-label="Goal name"
        placeholder={kind === 'manual' ? 'Write your goal, e.g. Save $5,000 from payouts' : `Name (optional): ${target !== '' ? defaultTitle(metric, targetNum) : 'e.g. Make a profit of $5,000'}`}
        value={title} onChange={(e) => setTitle(e.target.value)}
      />
      <div className="goal-form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? 'Saving…' : 'Add goal'}</button>
      </div>
    </form>
  );
}

function GoalRow({ goal, result, onTick, onRemove }) {
  const done = goal.done || result.achieved;
  const state = done ? 'done' : result.failed ? 'failed' : 'open';
  const manual = goal.kind === 'manual';
  const meta = done && goal.doneAt ? `Done ${new Date(goal.doneAt + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}${manual ? '' : ` · ${result.label}`}` : result.label;
  return (
    <div className={`goal-row ${state}`}>
      {manual ? (
        <button type="button" className="goal-check" role="checkbox" aria-checked={goal.done} aria-label={`${goal.title}: ${goal.done ? 'ticked' : 'not ticked'}`} onClick={() => onTick(!goal.done)}>{goal.done ? '✓' : ''}</button>
      ) : (
        <span className="goal-check" aria-hidden="true">{done ? '✓' : state === 'failed' ? '✕' : ''}</span>
      )}
      <div className="goal-main">
        <div className="goal-top">
          <span className="goal-title">{goal.title}</span>
          <span className="goal-chip">{manual ? 'Manual' : 'Auto'}</span>
          <button type="button" className="goal-remove" aria-label={`Remove goal: ${goal.title}`} onClick={onRemove}>×</button>
        </div>
        {!manual && <div className="goal-bar"><div style={{ width: `${Math.round(result.progress * 100)}%` }} /></div>}
        <div className="goal-meta mono">{meta}</div>
      </div>
    </div>
  );
}

function GoalList({ title, right, scope, period, journal, goalsApi, data, loadingData, todayId }) {
  const [adding, setAdding] = useState(false);
  const list = useMemo(() => goalsApi.goals.filter((g) => g.scope === scope && g.period === period && g.journal === journal), [goalsApi.goals, scope, period, journal]);
  const results = useMemo(() => Object.fromEntries(list.map((g) => [g.id, evaluateGoal(g, data, todayId)])), [list, data, todayId]);
  const doneCount = list.filter((g) => g.done || results[g.id].achieved).length;

  // The first time an auto goal's numbers reach its target, stamp today's
  // date on it so the milestone keeps its completion date.
  useEffect(() => {
    if (loadingData || goalsApi.loading) return;
    const newly = list.filter((g) => g.kind === 'auto' && !g.done && results[g.id].achieved).map((g) => g.id);
    if (newly.length) goalsApi.markAchieved(newly, todayId).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, loadingData, goalsApi.loading]);

  return (
    <div className="glass panel goal-panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {right}
      </div>
      {list.length > 0 && <div className="goal-count mono">{doneCount} of {list.length} done</div>}
      {list.length === 0 && !adding && (
        <EmptyState
          title={scope === 'year' ? 'No goals for this year yet' : 'No goals for this month yet'}
        >
          {scope === 'year' ? 'Set the milestones you want to hit, like a profit target or a win rate.' : 'Pick one or two things to focus on this month.'}
        </EmptyState>
      )}
      {list.map((g) => (
        <GoalRow
          key={g.id} goal={g} result={results[g.id]}
          onTick={(v) => goalsApi.setDone(g.id, v, todayId).catch((e) => reportError(`Couldn't save: ${e.message}`))}
          onRemove={() => { if (window.confirm(`Remove the goal "${g.title}"?`)) goalsApi.removeGoal(g.id).catch((e) => reportError(`Couldn't remove it: ${e.message}`)); }}
        />
      ))}
      {adding
        ? <AddGoalForm journal={journal} scope={scope} period={period} onAdd={goalsApi.addGoal} onCancel={() => setAdding(false)} />
        : <button type="button" className="btn btn-ghost goal-add" onClick={() => setAdding(true)}>+ Add a goal</button>}
    </div>
  );
}

function Stepper({ label, onPrev, onNext, nextDisabled }) {
  return (
    <div className="hm-year" role="group" aria-label={label}>
      <button type="button" aria-label={`Previous ${label}`} onClick={onPrev}>‹</button>
      <button type="button" aria-label={`Next ${label}`} disabled={nextDisabled} onClick={onNext}>›</button>
    </div>
  );
}

function GoalsView({ journal, goalsApi, data, loadingData, nav }) {
  const todayId = toDateId();
  const now = new Date();
  const { year, setYear, month, setMonth } = nav;
  const monthPeriod = `${year}-${String(month + 1).padStart(2, '0')}`;
  const atNow = year >= now.getFullYear() + 1;
  const monthDaysLeft = (() => {
    const end = new Date(periodEnd('month', monthPeriod) + 'T00:00:00');
    const n = Math.round((end - new Date(todayId + 'T00:00:00')) / 86400000);
    return n >= 0 && n < 32 ? `${n} ${n === 1 ? 'day' : 'days'} left` : '';
  })();
  return (
    <div className="goals-grid">
      <GoalList
        title={`${year} goals`} scope="year" period={String(year)} journal={journal} goalsApi={goalsApi} data={data} loadingData={loadingData} todayId={todayId}
        right={<Stepper label="year" onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} nextDisabled={atNow} />}
      />
      <GoalList
        title={`${MONTH_NAMES[month]} goals`} scope="month" period={monthPeriod} journal={journal} goalsApi={goalsApi} data={data} loadingData={loadingData} todayId={todayId}
        right={<span className="goal-right">{monthDaysLeft && <span className="goal-days mono">{monthDaysLeft}</span>}<Stepper
          label="month"
          onPrev={() => (month === 0 ? (setMonth(11), setYear(year - 1)) : setMonth(month - 1))}
          onNext={() => (month === 11 ? (setMonth(0), setYear(year + 1)) : setMonth(month + 1))}
          nextDisabled={year > now.getFullYear() || (year === now.getFullYear() && month >= 11)}
        /></span>}
      />
    </div>
  );
}

function LiveGoals({ goalsApi, nav }) {
  const { trades, loading } = useTrades('all', `${nav.year}-01-01`, `${nav.year}-12-31`);
  const data = useMemo(() => ({ trades }), [trades]);
  return <GoalsView journal="live" goalsApi={goalsApi} data={data} loadingData={loading} nav={nav} />;
}

function BacktestGoals({ goalsApi, nav }) {
  const { items, loading } = useBacktests();
  const data = useMemo(() => ({ backtests: items }), [items]);
  return <GoalsView journal="backtests" goalsApi={goalsApi} data={data} loadingData={loading} nav={nav} />;
}

// The Goals section. Year goals and this month's goals, for the live journal
// or for backtests. Trades are read for the year being viewed, from every
// account together.
export default function GoalsPanel() {
  const goalsApi = useGoals();
  const [journal, setJournal] = useState('live');
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const nav = { year, setYear, month, setMonth };
  // The recap's "Set next month's goals" button jumps here.
  useEffect(() => {
    const go = (e) => {
      const d = e.detail || {};
      if (typeof d.year === 'number') setYear(d.year);
      if (typeof d.monthIndex === 'number') setMonth(d.monthIndex);
      setTimeout(() => document.getElementById('section-goals')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    };
    window.addEventListener('ledgr:goals-go', go);
    return () => window.removeEventListener('ledgr:goals-go', go);
  }, []);
  return (
    <section className="goals-section" id="section-goals" aria-label="Goals">
      <div className="goals-head">
        <div>
          <h2 className="goals-title">Goals <InfoTooltip text="Set yearly and monthly goals. Goals that track themselves tick off the moment your numbers reach the target; manual goals you tick yourself. Finished goals keep their completion date." /></h2>
          <div className="goals-sub">LEDGR ticks them off as your numbers hit the target.</div>
        </div>
        <div className="chart-toggle" role="group" aria-label="Journal">
          <button type="button" className={journal === 'live' ? 'active' : ''} aria-pressed={journal === 'live'} onClick={() => setJournal('live')}>Live</button>
          <button type="button" className={journal === 'backtests' ? 'active' : ''} aria-pressed={journal === 'backtests'} onClick={() => setJournal('backtests')}>Backtests</button>
        </div>
      </div>
      {journal === 'live' ? <LiveGoals goalsApi={goalsApi} nav={nav} key="live" /> : <BacktestGoals goalsApi={goalsApi} nav={nav} key="bt" />}
    </section>
  );
}
