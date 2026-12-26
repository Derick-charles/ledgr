import { useState } from 'react';
import RecapModal from './RecapModal';
import { MONTH_NAMES } from '../utils/recap';

// Entry point for the recaps: a monthly one and a year-in-review. Opens the
// story in a popup.
export default function RecapPanel() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [open, setOpen] = useState(null); // { kind, year, monthIndex }
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  const step = (d) => { const i = year * 12 + month + d; if (i > nowIdx) return; setYear(Math.floor(i / 12)); setMonth(i % 12); };

  function goalsFor(monthIndex, y) {
    window.dispatchEvent(new CustomEvent('ledgr:goals-go', { detail: { monthIndex, year: y } }));
  }

  return (
    <section className="recap-section" id="section-recaps" aria-label="Recaps">
      <div className="goals-head"><div><h2 className="goals-title">Recaps</h2><div className="goals-sub">Look back at a month or a whole year, from the trades you journaled.</div></div></div>
      <div className="goals-grid recap-grid">
        <div className="glass panel recap-card">
          <div className="recap-label">Monthly recap</div>
          <div className="recap-pick">
            <button type="button" aria-label="Previous month" onClick={() => step(-1)}>‹</button>
            <b>{MONTH_NAMES[month]} {year}</b>
            <button type="button" aria-label="Next month" disabled={year * 12 + month >= nowIdx} onClick={() => step(1)}>›</button>
          </div>
          <p>Your numbers, how the month flowed, the goals you set and one thing to work on.</p>
          <button type="button" className="btn btn-primary" onClick={() => setOpen({ kind: 'month', year, monthIndex: month })}>Open {MONTH_NAMES[month]} recap</button>
        </div>
        <div className="glass panel recap-card">
          <div className="recap-label">Year in review</div>
          <div className="recap-pick">
            <button type="button" aria-label="Previous year" onClick={() => setYear(year - 1)}>‹</button>
            <b>{year}</b>
            <button type="button" aria-label="Next year" disabled={year >= now.getFullYear()} onClick={() => setYear(year + 1)}>›</button>
          </div>
          <p>Your whole year: best and worst months, your trading days, habits and goals.</p>
          <button type="button" className="btn btn-primary" onClick={() => setOpen({ kind: 'year', year, monthIndex: 0 })}>Open {year} in review</button>
        </div>
      </div>
      {open && <RecapModal {...open} onClose={() => setOpen(null)} onSetGoals={goalsFor} />}
    </section>
  );
}
