import { useMemo, useState } from 'react';
import Ico from './Ico';
import { Pill } from './parts';
import { journalStreak } from '../../utils/finance';
import { toDateId, addDays } from '../../utils/dateHelpers';

export const BADGES = [[3, 'Getting started'], [7, 'One week'], [14, 'Two weeks'], [30, 'One month'], [60, 'Two months'], [100, 'Century'], [365, 'A full year']];

export function bestStreak(dateSet) {
  const all = [...dateSet].sort();
  let best = 0, run = 0, prev = null;
  for (const d of all) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

export default function Streaks({ core, month }) {
  const today = toDateId();
  const dates = useMemo(() => new Set(Object.values(core.sums || {}).flatMap((s) => s.dates || [])), [core.sums]);
  const cur = journalStreak([...dates], today);
  const best = Math.max(bestStreak(dates), cur);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const yearDays = [...dates].filter((d) => d.startsWith(`${year}-`)).length;
  const loggedToday = dates.has(today);
  const next = BADGES.find(([n]) => n > cur);

  // 53 week columns, Monday first.
  const grid = useMemo(() => {
    const first = new Date(year, 0, 1);
    const offset = (first.getDay() + 6) % 7;
    const cells = [];
    for (let i = 0; i < 53 * 7; i++) {
      const d = new Date(year, 0, 1 - offset + i);
      const id = toDateId(d);
      cells.push({ id, inYear: d.getFullYear() === year, on: dates.has(id), future: id > today });
    }
    return cells;
  }, [year, dates, today]);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return (
    <div className="fin-stack">
      <div className="fin-card fin-streak-hero">
        <div className="fin-flame"><Ico n="flame" size={54} color="#FFB454" sw={1.6} /></div>
        <div>
          <div className="fin-lbl" style={{ color: '#FFB454' }}>Journaling streak</div>
          <div className="fin-streak-n"><b>{cur}</b><span>{cur === 1 ? 'day' : 'days'} in a row</span></div>
          <div className="fin-hero-f">
            <Pill color="#4FD8E8">Best: {best} {best === 1 ? 'day' : 'days'}</Pill>
            {!loggedToday && cur > 0 && <Pill color="#FFB454">Log something today to keep it</Pill>}
            {loggedToday && <Pill color="#3DDC97" icon="check">Logged today</Pill>}
            {next && <Pill color="#8B7FFF">{next[0] - cur} to "{next[1]}"</Pill>}
          </div>
        </div>
      </div>

      <div className="fin-card">
        <div className="fin-h"><h3><i style={{ background: '#3DDC97' }} />Days you logged</h3>
          <div className="fin-month" role="group" aria-label="Year"><button type="button" onClick={() => setYear(year - 1)} aria-label="Previous year"><Ico n="left" size={16} /></button><span style={{ minWidth: 60 }}>{year}</span><button type="button" onClick={() => setYear(year + 1)} disabled={year >= Number(today.slice(0, 4))} aria-label="Next year"><Ico n="chev" size={16} /></button></div>
        </div>
        <div className="fin-heat-scroll">
          <div className="fin-heat-months">{months.map((m) => <span key={m}>{m}</span>)}</div>
          <div className="fin-heat" role="img" aria-label={`${yearDays} days logged in ${year}`}>
            {grid.map((c) => <i key={c.id} title={c.inYear ? c.id : ''} className={!c.inYear ? 'x' : c.on ? 'on' : c.future ? 'f' : ''} />)}
          </div>
        </div>
        <div className="fin-split-l" style={{ marginTop: 12 }}><span><b className="fin-money md">{yearDays}</b>&nbsp;days logged in {year}</span></div>
      </div>

      <div className="fin-card">
        <div className="fin-h"><h3><i style={{ background: '#FFB454' }} />Badges</h3></div>
        <div className="fin-badges">
          {BADGES.map(([n, label]) => {
            const got = best >= n;
            return <div key={n} className={`fin-badge${got ? ' on' : ''}`}><Ico n={got ? 'flame' : 'target'} size={22} color={got ? '#FFB454' : 'var(--text-tertiary)'} /><b>{n}</b><span>{label}</span></div>;
          })}
        </div>
      </div>
    </div>
  );
}
