import { useEffect, useMemo, useState } from 'react';
import Ico from './Ico';
import { Pill, Ring } from './parts';
import { kes, monthName, monthTitle, shiftMonth, catOf } from '../../utils/finance';
import { totalsFor } from '../../utils/financeGoals';
import { evaluateGoal } from '../../utils/financeGoals';
import { bestStreak } from './Streaks';
import { toDateId } from '../../utils/dateHelpers';

const Stat = ({ label, icon, color, value }) => (
  <div className="fin-rstat" style={{ background: `${color}14`, borderColor: `${color}33` }}>
    <div className="fin-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Ico n={icon} size={13} color={color} sw={2} />{label}</div>
    <b className="fin-money lg" style={{ color }}>{value}</b>
  </div>
);

function topCats(sums, keys, n = 4) {
  const tot = {};
  keys.forEach((k) => Object.entries(sums[k]?.cats || {}).forEach(([c, v]) => { tot[c] = (tot[c] || 0) + v; }));
  const all = Object.values(tot).reduce((a, b) => a + b, 0);
  return { all, list: Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, n).map(([c, v]) => ({ ...catOf(c), v, pct: all ? Math.round((v / all) * 100) : 0 })) };
}

function CatBars({ cats, m }) {
  return (
    <div className="fin-bars" style={{ marginTop: 14 }}>
      {cats.list.map((c) => (
        <div key={c.id} className="fin-bar-row">
          <div className="fin-bar-main">
            <div className="fin-bar-top"><span>{c.name}</span><span className="fin-money md">{m(c.v)} <i>· {c.pct}%</i></span></div>
            <div className="fin-bar"><div style={{ width: `${c.pct}%`, background: c.color }} /></div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function monthSlides({ core, month, m, today }) {
  const sums = core.sums || {};
  const t = totalsFor(sums, 'month', month);
  const prev = totalsFor(sums, 'month', shiftMonth(month, -1));
  const s = sums[month] || { n: 0, dates: [], cats: {}, impulse: 0 };
  const cats = topCats(sums, [month]);
  const goals = core.goals.filter((g) => g.scope === 'month' && g.period === month);
  const doneG = goals.filter((g) => evaluateGoal(g, { sums, accounts: core.accounts }, today).state === 'done').length;
  const dRate = t.rate !== null && prev.rate !== null ? t.rate - prev.rate : null;
  const impPct = t.spent ? Math.round((t.impulse / t.spent) * 100) : 0;
  return [
    { kicker: `${monthName(month)} in one line`, title: t.income || t.spent ? `You earned ${m(t.income)} and kept ${m(Math.max(0, t.saved))}.` : 'Nothing logged yet this month.', body: (
      <div className="fin-rstats"><Stat label="Came in" icon="down" color="#3DDC97" value={m(t.income)} /><Stat label="Went out" icon="up" color="#FF8DA6" value={m(t.spent)} /><Stat label="Kept" icon="wallet" color="#4FD8E8" value={m(t.saved)} /></div>), note: `${s.n} entries on ${s.dates.length} days.` },
    { kicker: 'The savings rate', title: t.rate === null ? 'Log some income to see your savings rate.' : `You kept ${t.rate} cents of every shilling.`, body: (
      <div className="fin-rring"><Ring pct={Math.max(0, t.rate || 0)} size={190} stroke={16}><span className="fin-rring-n">{t.rate === null ? '–' : `${t.rate}%`}</span></Ring></div>), pill: dRate !== null ? <Pill color={dRate >= 0 ? '#3DDC97' : '#FF8DA6'} icon={dRate >= 0 ? 'up' : 'down'}>{Math.abs(dRate)} {Math.abs(dRate) === 1 ? 'pt' : 'pts'} vs {monthName(shiftMonth(month, -1))}</Pill> : null, note: t.rate !== null && t.rate >= 20 ? 'That is above the 20% savings guide.' : 'The 50/30/20 guide saves 20% of income.' },
    { kicker: 'Where it went', title: cats.list.length ? `${cats.list[0].name} took the biggest share.` : 'No spending logged.', body: <CatBars cats={cats} m={m} />, note: cats.all ? `${m(cats.all)} spent in total.` : '' },
    { kicker: 'Your habits', title: s.dates.length ? `You logged on ${s.dates.length} days.` : 'Log a few days to see your habits.', body: (
      <div className="fin-rstats"><Stat label="Days logged" icon="flame" color="#FFB454" value={String(s.dates.length)} /><Stat label="Impulse" icon="target" color="#FF8DA6" value={m(t.impulse)} /><Stat label="Of spending" icon="pie" color="#8B7FFF" value={`${impPct}%`} /></div>), note: impPct > 25 ? 'More than a quarter of spending was impulse. Try a 24-hour wait on non-essentials.' : 'Impulse spending stayed in check.' },
    { kicker: 'Goals and next month', title: goals.length ? `${doneG} of ${goals.length} goals hit.` : 'No goals set for this month.', body: (
      <div className="fin-rstats"><Stat label="Goals done" icon="check" color="#3DDC97" value={`${doneG} / ${goals.length}`} /></div>), cta: true, note: `${monthName(shiftMonth(month, 1))} starts fresh. Set its goals while this month is clear in your head.` },
  ];
}

export function yearSlides({ core, year, m, today }) {
  const sums = core.sums || {};
  const keys = Object.keys(sums).filter((k) => k.startsWith(`${year}-`)).sort();
  const t = totalsFor(sums, 'year', year);
  const rows = keys.map((k) => ({ k, ...totalsFor(sums, 'month', k) })).filter((r) => r.income || r.spent);
  const bestM = [...rows].sort((a, b) => b.saved - a.saved)[0];
  const worstM = [...rows].sort((a, b) => a.saved - b.saved)[0];
  const cats = topCats(sums, keys, 5);
  const dates = new Set(keys.flatMap((k) => sums[k].dates));
  const goals = core.goals.filter((g) => g.scope === 'year' && g.period === year);
  const doneG = goals.filter((g) => evaluateGoal(g, { sums, accounts: core.accounts }, today).state === 'done').length;
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.saved)));
  const impPct = t.spent ? Math.round((t.impulse / t.spent) * 100) : 0;
  return [
    { kicker: `${year} in numbers`, title: t.income ? `You earned ${m(t.income)} and kept ${m(Math.max(0, t.saved))}.` : `Nothing logged for ${year} yet.`, body: <div className="fin-rstats"><Stat label="Came in" icon="down" color="#3DDC97" value={m(t.income)} /><Stat label="Went out" icon="up" color="#FF8DA6" value={m(t.spent)} /><Stat label="Kept" icon="wallet" color="#4FD8E8" value={m(t.saved)} /></div>, note: t.rate !== null ? `A yearly savings rate of ${t.rate}%.` : '' },
    { kicker: 'Best and toughest months', title: bestM ? `${monthName(bestM.k)} was your best month.` : 'Not enough months yet.', body: rows.length ? (
      <div className="fin-rstats"><Stat label="Best" icon="up" color="#3DDC97" value={bestM ? `${monthName(bestM.k).slice(0, 3)} · ${m(bestM.saved)}` : '–'} /><Stat label="Toughest" icon="down" color="#FF8DA6" value={worstM ? `${monthName(worstM.k).slice(0, 3)} · ${m(worstM.saved)}` : '–'} /></div>) : null, note: '' },
    { kicker: 'How the year flowed', title: 'Saved each month.', body: rows.length ? (
      <div className="fin-yearbars">{rows.map((r) => <div key={r.k} className="fin-ybar"><div className="fin-ybar-col"><i style={{ height: `${Math.max(4, (Math.abs(r.saved) / max) * 100)}%`, background: r.saved >= 0 ? 'linear-gradient(180deg,#4FD8E8,#8B7FFF)' : '#FF6B8A' }} /></div><span>{monthName(r.k).slice(0, 1)}</span></div>)}</div>) : null, note: '' },
    { kicker: 'Where the year went', title: cats.list.length ? `${cats.list[0].name} was your biggest cost.` : 'No spending logged.', body: <CatBars cats={cats} m={m} />, note: '' },
    { kicker: 'Your habits', title: `You logged on ${dates.size} days.`, body: <div className="fin-rstats"><Stat label="Days logged" icon="flame" color="#FFB454" value={String(dates.size)} /><Stat label="Best streak" icon="target" color="#4FD8E8" value={`${bestStreak(dates)} d`} /><Stat label="Impulse" icon="pie" color="#FF8DA6" value={`${impPct}%`} /></div>, note: '' },
    { kicker: 'Closing the year', title: goals.length ? `${doneG} of ${goals.length} yearly goals reached.` : `A full year of money, in your hands.`, body: <div className="fin-rstats"><Stat label="Goals done" icon="check" color="#3DDC97" value={`${doneG} / ${goals.length}`} /></div>, cta: true, note: 'Next year starts blank. Copy these goals or set new ones.' },
  ];
}

export default function Recaps({ month, core, onGo }) {
  const today = toDateId();
  const [mode, setMode] = useState('month');
  const [i, setI] = useState(0);
  const [hide, setHide] = useState(false);
  const year = month.slice(0, 4);
  const m = (n) => (hide ? '•••' : kes(n));
  const slides = useMemo(() => (mode === 'month' ? monthSlides({ core, month, m, today }) : yearSlides({ core, year, m, today })), [mode, core, month, year, hide]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setI(0); }, [mode, month]);
  const s = slides[Math.min(i, slides.length - 1)];
  const last = i >= slides.length - 1;
  useEffect(() => {
    const on = (e) => { if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return; if (e.key === 'ArrowRight') setI((x) => Math.min(slides.length - 1, x + 1)); if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [slides.length]);
  const [copied, setCopied] = useState(false);
  async function copy() {
    const txt = `${mode === 'month' ? monthTitle(month) : year} recap\n` + slides.map((x) => x.title).join('\n');
    try { await navigator.clipboard.writeText(txt); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  }

  return (
    <div className="fin-stack">
      <div className="fin-toolbar">
        <div className="fin-filters" role="group" aria-label="Recap type">
          <button type="button" className={mode === 'month' ? 'on' : ''} aria-pressed={mode === 'month'} onClick={() => setMode('month')}>{monthName(month)} recap</button>
          <button type="button" className={mode === 'year' ? 'on' : ''} aria-pressed={mode === 'year'} onClick={() => setMode('year')}>{year} in review</button>
        </div>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-ghost" aria-pressed={hide} onClick={() => setHide(!hide)}>{hide ? 'Show amounts' : 'Hide amounts'}</button>
        <button type="button" className="btn btn-ghost" onClick={copy}>{copied ? 'Copied' : 'Copy summary'}</button>
      </div>
      <div className="fin-story">
        <div className="fin-story-segs">{slides.map((_, k) => <i key={k} className={k <= i ? 'on' : ''} />)}</div>
        <div className="fin-story-top"><span className="fin-lbl" style={{ color: 'var(--cyan)' }}>{s.kicker} · {Math.min(i, slides.length - 1) + 1} of {slides.length}</span>{s.pill}</div>
        <h2 className="fin-story-t">{s.title}</h2>
        <div className="fin-story-body">{s.body}</div>
        {s.note && <div className="fin-story-note">{s.note}</div>}
        <div className="fin-story-nav">
          <button type="button" className="btn btn-ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>Back</button>
          <div className="fin-dots">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
          {last ? (s.cta ? <button type="button" className="btn btn-primary" onClick={() => onGo('goals')}>{mode === 'month' ? 'Set next goals' : 'Plan next year'}</button> : <button type="button" className="btn btn-primary" onClick={() => setI(0)}>Start again</button>)
            : <button type="button" className="btn btn-primary" onClick={() => setI(i + 1)}>Next</button>}
        </div>
      </div>
    </div>
  );
}
