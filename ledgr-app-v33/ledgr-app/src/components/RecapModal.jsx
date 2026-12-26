import { useEffect, useMemo, useState } from 'react';
import { useTrades } from '../hooks/useTrades';
import { useBacktests } from '../hooks/useBacktests';
import { useGoals } from '../hooks/useGoals';
import { useEscape } from '../hooks/useEscape';
import { buildMonthGrid, toDateId } from '../utils/dateHelpers';
import { fmtR } from '../utils/stats';
import { periodEnd } from '../utils/goals';
import { MONTH_NAMES, computeRecap, dayName, focusFor, goalResults, longDate, makeFmt, yearGoalMovement } from '../utils/recap';
import { drawShareCard, downloadCanvas } from '../utils/shareImage';
import { reportError } from '../utils/errorBus';
import EmptyState from './EmptyState';

const toneOf = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

function Tile({ label, value, sub, tone }) {
  return (
    <div className="rc-tile">
      <div className="rc-tile-label">{label}</div>
      <div className={`rc-tile-value mono ${tone || ''}`}>{value}</div>
      {sub && <div className="rc-tile-sub">{sub}</div>}
    </div>
  );
}

function Slide({ kicker, title, sub, children, tone }) {
  return (
    <div className={`rc-slide ${tone || ''}`}>
      <div className="rc-kicker">{kicker}</div>
      <h2 className="rc-title">{title}</h2>
      {sub && <p className="rc-sub">{sub}</p>}
      {children}
    </div>
  );
}

function DayCell({ id, num, row, maxAbs, f }) {
  let cls = 'rc-day';
  if (row) {
    const v = f.val(row);
    const t = Math.abs(v) / maxAbs > 0.66 ? 3 : Math.abs(v) / maxAbs > 0.33 ? 2 : 1;
    cls += v === 0 ? ' hm-be' : ` hm-${v > 0 ? 'pos' : 'neg'}-${t}`;
  }
  return <div className={cls} title={row ? `${longDate(id)}: ${f.amt(row)}` : undefined}>{num}</div>;
}

function GoalLine({ item }) {
  const { goal, res, hit } = item;
  const ended = toDateId() > periodEnd(goal.scope, goal.period);
  return (
    <div className={`rc-goal ${hit ? 'hit' : res.failed || ended ? 'miss' : 'open'}`}>
      <span className="rc-goal-mark">{hit ? '✓' : res.failed || ended ? '✕' : '…'}</span>
      <div><div className="rc-goal-title">{goal.title}</div><div className="rc-goal-meta mono">{res.label}</div></div>
    </div>
  );
}

export default function RecapModal({ kind, year, monthIndex = 0, initialJournal = 'live', onClose, onSetGoals }) {
  const [journal, setJournal] = useState(initialJournal);
  const [priv, setPriv] = useState(false);
  const [view, setView] = useState('story');
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  useEscape(onClose);

  const todayId = toDateId();
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const period = kind === 'month' ? monthKey : String(year);
  const { trades, loading: tl } = useTrades(journal === 'live' ? 'all' : null, `${year}-01-01`, `${year}-12-31`);
  const { items: backtests, loading: bl } = useBacktests();
  const goalsApi = useGoals();
  const loading = (journal === 'live' ? tl : bl) || goalsApi.loading;
  const data = useMemo(() => ({ journal, trades, backtests }), [journal, trades, backtests]);
  const f = makeFmt({ journal, priv });
  const recap = useMemo(() => computeRecap(data, period), [data, period]);
  const prevRecap = useMemo(() => {
    if (kind !== 'month') return null;
    const d = new Date(year, monthIndex - 1, 1);
    return d.getFullYear() === year ? computeRecap(data, `${year}-${String(d.getMonth() + 1).padStart(2, '0')}`) : null;
  }, [data, kind, year, monthIndex]);
  const goals = goalsApi.goals;
  const periodGoals = useMemo(() => goalResults(goals, data, kind, period, todayId), [goals, data, kind, period, todayId]);
  const moved = useMemo(() => (kind === 'month' ? yearGoalMovement(goals, data, String(year), monthKey, todayId) : []), [goals, data, kind, year, monthKey, todayId]);
  const yearMonthlyGoals = useMemo(() => {
    if (kind !== 'year') return { hit: 0, total: 0 };
    let hit = 0, total = 0;
    for (let m = 1; m <= 12; m++) { const r = goalResults(goals, data, 'month', `${year}-${String(m).padStart(2, '0')}`, todayId); hit += r.hit; total += r.list.length; }
    return { hit, total };
  }, [goals, data, kind, year, todayId]);
  const focus = useMemo(() => {
    const own = trades.filter((t) => t.date && t.date.startsWith(period));
    return focusFor(own.length >= 8 ? own : trades);
  }, [trades, period]);

  const name = kind === 'month' ? MONTH_NAMES[monthIndex] : String(year);
  const titleLabel = kind === 'month' ? `${MONTH_NAMES[monthIndex]} ${year}` : `${year} in review`;
  const nextLabel = kind === 'month' ? MONTH_NAMES[(monthIndex + 1) % 12] : String(year + 1);
  const maxAbs = Math.max(1e-9, ...Object.values(recap.byDay).map((r) => Math.abs(f.val(r))));
  const total = f.asR ? recap.total.r : recap.total.pnl;
  const headline = f.asR ? fmtR(recap.total.r) : f.amt(recap.total);
  const winSub = prevRecap && prevRecap.winRate !== null && recap.winRate !== null ? `${recap.winRate >= prevRecap.winRate ? 'up' : 'down'} from ${prevRecap.winRate}% in ${MONTH_NAMES[(monthIndex + 11) % 12]}` : null;

  // ---- slides -----------------------------------------------------------
  const kicker = `LEDGR · ${kind === 'month' ? `${name} recap` : `${year} in review`}`;
  const numbers = (
    <Slide kicker={kicker} title={kind === 'month' ? `${name}, in numbers` : `Your ${year}, in numbers`} sub={`From the ${recap.trades} ${recap.trades === 1 ? 'trade' : 'trades'} you journaled${kind === 'month' ? ' this month' : ' this year'}.`}>
      <div className="rc-tiles">
        <Tile label={f.asR ? 'Total R' : 'Net P&L'} value={headline} tone={toneOf(total)} sub={!f.asR ? fmtR(recap.total.r) : null} />
        <Tile label={recap.winRate !== null ? 'Win rate' : 'Green days'} value={recap.winRate !== null ? `${recap.winRate}%` : `${recap.green}`} sub={winSub || (recap.winRate !== null ? null : `of ${recap.days} trading days`)} />
        <Tile label="Trades" value={String(recap.trades)} sub={`across ${recap.days} trading ${recap.days === 1 ? 'day' : 'days'}`} />
      </div>
      <div className="rc-rows">
        {recap.bestDay && <div className="rc-row"><span>Best day · {longDate(recap.bestDay.date)}</span><b className={`mono ${toneOf(f.val(recap.bestDay))}`}>{f.amt(recap.bestDay)}</b></div>}
        {recap.worstDay && <div className="rc-row"><span>Worst day · {longDate(recap.worstDay.date)}</span><b className={`mono ${toneOf(f.val(recap.worstDay))}`}>{f.amt(recap.worstDay)}</b></div>}
      </div>
    </Slide>
  );

  let flow;
  if (kind === 'month') {
    const weeks = buildMonthGrid(year, monthIndex);
    flow = (
      <Slide kicker={kicker} title={`How ${name} flowed`} sub={`${recap.green} green ${recap.green === 1 ? 'day' : 'days'}, ${recap.red} red.${recap.bestWeek ? ` Your strongest week started ${longDate(recap.bestWeek.start)}.` : ''}`}>
        <div className="rc-flow">
          <div className="rc-cal">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="rc-cal-head">{d}</span>)}
            {weeks.flat().map((c, i) => (c ? <DayCell key={i} id={c.dateId} num={c.dayNum} row={recap.byDay[c.dateId]} maxAbs={maxAbs} f={f} /> : <span key={i} />))}
          </div>
          <div className="rc-side">
            {recap.bestWeek && <Tile label="Best week" value={f.amt(recap.bestWeek)} tone={toneOf(f.val(recap.bestWeek))} sub={`from ${longDate(recap.bestWeek.start)} · ${recap.bestWeek.green} green ${recap.bestWeek.green === 1 ? 'day' : 'days'}`} />}
            <Tile label="Longest green run" value={recap.greenRun.n ? `${recap.greenRun.n} ${recap.greenRun.n === 1 ? 'day' : 'days'}` : '—'} sub={recap.greenRun.n ? `${longDate(recap.greenRun.from)} to ${longDate(recap.greenRun.to)}` : 'no green days yet'} />
          </div>
        </div>
      </Slide>
    );
  } else {
    flow = (
      <Slide kicker={kicker} title={`How ${year} flowed`} sub={`${recap.days} trading days: ${recap.green} green, ${recap.red} red.`}>
        <YearGrid year={year} byDay={recap.byDay} maxAbs={maxAbs} f={f} />
        <div className="rc-rows">
          <div className="rc-row"><span>Longest green run</span><b className="mono pos">{recap.greenRun.n ? `${recap.greenRun.n} days` : '—'}</b></div>
          {recap.bestWeek && <div className="rc-row"><span>Best week · from {longDate(recap.bestWeek.start)}</span><b className={`mono ${toneOf(f.val(recap.bestWeek))}`}>{f.amt(recap.bestWeek)}</b></div>}
        </div>
      </Slide>
    );
  }

  const monthsSlide = kind === 'year' && (
    <Slide kicker={kicker} title="Best and worst months" sub={recap.activeMonths ? `${recap.greenMonths} of ${recap.activeMonths} months were profitable.` : ''}>
      <MonthBars months={recap.months} f={f} />
      <div className="rc-tiles two">
        {recap.bestMonth && <Tile label="Best month" value={MONTH_NAMES[recap.bestMonth.i]} tone="pos" sub={f.amt(recap.bestMonth)} />}
        {recap.worstMonth && <Tile label="Toughest month" value={MONTH_NAMES[recap.worstMonth.i]} tone={toneOf(f.val(recap.worstMonth))} sub={f.amt(recap.worstMonth)} />}
      </div>
    </Slide>
  );

  const habits = (
    <Slide kicker={kicker} title="Your habits" sub="What your journal says about how you trade.">
      <div className="rc-tiles">
        {recap.cleanPct !== null && <Tile label="Mistake-free trades" value={`${recap.cleanPct}%`} tone={recap.cleanPct >= 70 ? 'pos' : ''} sub={recap.topMistake ? `costliest: ${recap.topMistake.name}${f.asR ? '' : ` (${f.amt({ pnl: recap.topMistake.net, r: 0 })})`}` : 'no mistakes tagged'} />}
        <Tile label="Trades per day" value={recap.avgPerDay.toFixed(1)} sub={recap.busiest ? `busiest: ${longDate(recap.busiest.date)} (${recap.busiest.count})` : null} />
        {recap.bestWeekday && <Tile label="Best weekday" value={`${dayName(`2020-06-${String(7 + recap.bestWeekday.k).padStart(2, '0')}`)}s`} tone={toneOf(f.val(recap.bestWeekday))} sub={f.amt(recap.bestWeekday)} />}
      </div>
    </Slide>
  );

  const goalsSlide = periodGoals.list.length > 0 && (
    <Slide kicker={kicker} title={`You hit ${periodGoals.hit} of ${periodGoals.list.length} ${periodGoals.list.length === 1 ? 'goal' : 'goals'}`} sub={kind === 'month' ? `The goals you set for ${name}, checked against what you journaled.` : `The goals you set for ${year}.`}>
      <div className="rc-flow">
        <div className="rc-goals">{periodGoals.list.map((it) => <GoalLine key={it.goal.id} item={it} />)}</div>
        {(kind === 'month' ? moved.length > 0 : yearMonthlyGoals.total > 0) && (
          <div className="rc-side">
            {kind === 'month' ? (
              <div className="rc-tile"><div className="rc-tile-label">Your {year} goals moved</div>
                {moved.map((m) => (
                  <div key={m.goal.id} className="rc-move">
                    <div>{m.goal.title}</div>
                    <div className="goal-bar"><div style={{ width: `${Math.round(m.after * 100)}%` }} /></div>
                    <div className="rc-tile-sub mono">{Math.round(m.before * 100)}% to {Math.round(m.after * 100)}% this month{m.achievedNow ? ' · done!' : ''}</div>
                  </div>
                ))}
              </div>
            ) : <Tile label="Monthly goals" value={`${yearMonthlyGoals.hit} / ${yearMonthlyGoals.total}`} tone="pos" sub="hit across the year" />}
          </div>
        )}
      </div>
    </Slide>
  );

  const focusSlide = (
    <Slide kicker={kicker} title={kind === 'month' ? `Your focus for ${nextLabel}` : `Heading into ${nextLabel}`} tone="violet">
      <p className="rc-focus-title">{focus.title}</p>
      <p className="rc-sub strong">{focus.body}</p>
      <div className="tip-action"><div className="tip-action-label">Try this</div>{focus.action}</div>
      <div className="rc-cta">
        <div><b>Set your {nextLabel} goals</b><small>Start with this one, or pick your own.</small></div>
        <button type="button" className="btn btn-primary" onClick={() => { onClose(); onSetGoals && onSetGoals(kind === 'month' ? (monthIndex + 1) % 12 : 0, kind === 'month' ? (monthIndex === 11 ? year + 1 : year) : year + 1); }}>Set {nextLabel} goals</button>
      </div>
    </Slide>
  );

  const slides = kind === 'month'
    ? [numbers, flow, goalsSlide, habits, focusSlide]
    : [numbers, monthsSlide, flow, habits, goalsSlide, focusSlide];
  const live = slides.filter(Boolean);
  const last = live.length - 1;
  const cur = Math.min(idx, last);

  useEffect(() => {
    if (view !== 'story') return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(i + 1, last));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(i - 1, 0));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [view, last]);

  async function share() {
    setBusy(true);
    try {
      const tiles = [
        { label: recap.winRate !== null ? 'Win rate' : 'Green days', value: recap.winRate !== null ? `${recap.winRate}%` : String(recap.green) },
        { label: 'Trades', value: String(recap.trades) },
        recap.bestDay ? { label: 'Best day', value: f.amt(recap.bestDay), tone: toneOf(f.val(recap.bestDay)) } : { label: 'Trading days', value: String(recap.days) },
      ];
      const spec = {
        kicker: kind === 'month' ? `LEDGR · ${name} recap` : `LEDGR · ${year} in review`,
        title: kind === 'month' ? `${name} ${year}` : `My ${year}`,
        label: f.asR ? 'Total R' : 'Net P&L',
        headline: headline, headTone: toneOf(total), headSub: !f.asR ? fmtR(recap.total.r) : null,
        tiles,
        bars: kind === 'year' ? recap.months.map((m) => ({ label: MONTH_NAMES[m.i].slice(0, 1), value: f.val(m), empty: m.days === 0 })) : null,
        goalsLine: periodGoals.list.length ? `${periodGoals.hit} of ${periodGoals.list.length} ${periodGoals.list.length === 1 ? 'goal' : 'goals'} hit` : null,
        footer: f.asR && journal === 'live' ? 'Private mode: amounts shown in R · Made with LEDGR' : 'Made with LEDGR',
      };
      await downloadCanvas(drawShareCard(spec), `ledgr-${period}${priv ? '-private' : ''}.png`);
    } catch (e) { reportError(`Couldn't make the image: ${e.message}`); }
    setBusy(false);
  }

  const summaryGoals = periodGoals.list.length > 0;
  return (
    <div className="modal-overlay open rc-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="rc-card" role="dialog" aria-modal="true" aria-label={titleLabel}>
        <div className="rc-bar">
          <div className="rc-controls">
            <div className="chart-toggle" role="group" aria-label="Journal">
              <button type="button" className={journal === 'live' ? 'active' : ''} aria-pressed={journal === 'live'} onClick={() => { setJournal('live'); setIdx(0); }}>Live</button>
              <button type="button" className={journal === 'backtests' ? 'active' : ''} aria-pressed={journal === 'backtests'} onClick={() => { setJournal('backtests'); setIdx(0); }}>Backtests</button>
            </div>
            <label className={`rc-priv${journal === 'backtests' ? ' off' : ''}`} title={journal === 'backtests' ? 'Backtests are always shown in R' : 'Show R instead of dollar amounts'}>
              <input type="checkbox" checked={priv || journal === 'backtests'} disabled={journal === 'backtests'} onChange={(e) => setPriv(e.target.checked)} /> Private mode
            </label>
            <div className="chart-toggle" role="group" aria-label="Layout">
              <button type="button" className={view === 'story' ? 'active' : ''} aria-pressed={view === 'story'} onClick={() => setView('story')}>Story</button>
              <button type="button" className={view === 'summary' ? 'active' : ''} aria-pressed={view === 'summary'} onClick={() => setView('summary')}>Summary</button>
            </div>
          </div>
          <div className="rc-controls">
            <button type="button" className="btn btn-ghost glass" onClick={share} disabled={busy || loading || recap.empty}>{busy ? 'Making…' : 'Download image'}</button>
            <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        <div className="rc-stage">
          {loading ? <div className="rc-slide"><p className="rc-sub">Loading your recap…</p></div>
            : recap.empty ? <div className="rc-slide"><EmptyState title={`Nothing journaled in ${kind === 'month' ? `${name} ${year}` : year} yet`}>{journal === 'live' ? 'Log some trades and this recap fills itself in.' : 'Add backtest entries for this period and the recap fills itself in.'}</EmptyState></div>
            : view === 'story' ? live[cur]
            : (
              <div className="rc-summary">
                <div className="rc-kicker">{kicker}</div>
                <div className="rc-tiles">
                  <Tile label={f.asR ? 'Total R' : 'Net P&L'} value={headline} tone={toneOf(total)} sub={!f.asR ? fmtR(recap.total.r) : null} />
                  <Tile label={recap.winRate !== null ? 'Win rate' : 'Green days'} value={recap.winRate !== null ? `${recap.winRate}%` : String(recap.green)} />
                  <Tile label="Trades" value={String(recap.trades)} sub={`${recap.days} trading days`} />
                  <Tile label="Green / red days" value={`${recap.green} / ${recap.red}`} />
                </div>
                <div className="rc-rows">
                  {recap.bestDay && <div className="rc-row"><span>Best day · {longDate(recap.bestDay.date)}</span><b className={`mono ${toneOf(f.val(recap.bestDay))}`}>{f.amt(recap.bestDay)}</b></div>}
                  {recap.worstDay && <div className="rc-row"><span>Worst day · {longDate(recap.worstDay.date)}</span><b className={`mono ${toneOf(f.val(recap.worstDay))}`}>{f.amt(recap.worstDay)}</b></div>}
                  {kind === 'year' && recap.bestMonth && <div className="rc-row"><span>Best month · {MONTH_NAMES[recap.bestMonth.i]}</span><b className="mono pos">{f.amt(recap.bestMonth)}</b></div>}
                  {recap.cleanPct !== null && <div className="rc-row"><span>Mistake-free trades</span><b className="mono">{recap.cleanPct}%</b></div>}
                </div>
                {summaryGoals && <div className="rc-goals">{periodGoals.list.map((it) => <GoalLine key={it.goal.id} item={it} />)}</div>}
                <div className="rc-sum-focus"><b>Focus: {focus.title}</b><span>{focus.action}</span></div>
              </div>
            )}
        </div>

        {view === 'story' && !loading && !recap.empty && (
          <div className="rc-nav">
            <button type="button" className="btn btn-ghost glass" onClick={() => setIdx(Math.max(cur - 1, 0))} disabled={cur === 0}>Back</button>
            <div className="rc-dots" role="tablist" aria-label="Slides">{live.map((_, i) => <button key={i} type="button" role="tab" aria-selected={i === cur} aria-label={`Slide ${i + 1}`} className={i === cur ? 'on' : ''} onClick={() => setIdx(i)} />)}</div>
            <button type="button" className="btn btn-primary" onClick={() => (cur === last ? onClose() : setIdx(cur + 1))}>{cur === last ? 'Done' : 'Next'}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function MonthBars({ months, f }) {
  const max = Math.max(1e-9, ...months.map((m) => Math.abs(f.val(m))));
  return (
    <div className="rc-bars" role="img" aria-label="Result for each month">
      {months.map((m) => {
        const v = f.val(m);
        return (
          <div key={m.i} className="rc-bar-col" title={`${MONTH_NAMES[m.i]}: ${m.days ? f.amt(m) : 'no trades'}`}>
            <div className="rc-bar-half top">{v > 0 && <i className="hm-pos-3" style={{ height: `${(v / max) * 100}%` }} />}</div>
            <div className="rc-bar-half bottom">{v < 0 && <i className="hm-neg-3" style={{ height: `${(-v / max) * 100}%` }} />}</div>
            <span>{MONTH_NAMES[m.i].slice(0, 3)}</span>
          </div>
        );
      })}
    </div>
  );
}

function YearGrid({ year, byDay, maxAbs, f }) {
  const cells = useMemo(() => {
    const first = new Date(year, 0, 1);
    const offset = (first.getDay() + 6) % 7;
    const n = Math.round((new Date(year + 1, 0, 1) - first) / 86400000);
    const weeks = Math.ceil((offset + n) / 7);
    const out = new Array(weeks * 7).fill(null);
    for (let i = 0; i < n; i++) out[offset + i] = toDateId(new Date(year, 0, 1 + i));
    return { out, weeks };
  }, [year]);
  return (
    <div className="rc-year" style={{ gridTemplateColumns: `repeat(${cells.weeks}, minmax(0, 1fr))` }}>
      {cells.out.map((id, i) => {
        if (!id) return <span key={i} className="hm-cell hm-blank" />;
        const row = byDay[id];
        let cls = 'hm-cell';
        if (row) { const v = f.val(row); const r = Math.abs(v) / maxAbs; cls += v === 0 ? ' hm-be' : ` hm-${v > 0 ? 'pos' : 'neg'}-${r > 0.66 ? 3 : r > 0.33 ? 2 : 1}`; }
        return <span key={i} className={cls} />;
      })}
    </div>
  );
}
