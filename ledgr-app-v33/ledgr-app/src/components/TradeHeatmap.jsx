import { useMemo, useRef, useState } from 'react';
import { computeStreaks, fmtMoney } from '../utils/stats';
import { toDateId, formatLong } from '../utils/dateHelpers';
import InfoTooltip from './InfoTooltip';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// A year of trading days, one small square per day (green = won, red = lost,
// darker = bigger). The four streak numbers sit on top of it. On a phone the
// squares are hidden (too small to tap) and a "previous trading day" card is
// shown instead.
export default function TradeHeatmap({ trades, year, onYear, onDayClick, pickedDay }) {
  const wrapRef = useRef(null);
  const [hover, setHover] = useState(null); // { id, left, top }
  const todayId = toDateId();
  const thisYear = new Date().getFullYear();

  const byDay = useMemo(() => {
    const m = {};
    trades.forEach((t) => {
      if (!t.date) return;
      const d = m[t.date] || (m[t.date] = { pnl: 0, count: 0 });
      d.pnl += t.pnl || 0;
      d.count += 1;
    });
    return m;
  }, [trades]);

  const layout = useMemo(() => {
    const first = new Date(year, 0, 1);
    const offset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInYear = Math.round((new Date(year + 1, 0, 1) - first) / 86400000);
    const weeks = Math.ceil((offset + daysInYear) / 7);
    const cells = new Array(weeks * 7).fill(null);
    for (let i = 0; i < daysInYear; i++) cells[offset + i] = toDateId(new Date(year, 0, 1 + i));
    const monthCols = MONTHS.map((label, m) => ({ label, col: Math.floor((offset + Math.round((new Date(year, m, 1) - first) / 86400000)) / 7) }));
    return { cells, weeks, monthCols };
  }, [year]);

  const maxAbs = useMemo(() => Math.max(1, ...Object.values(byDay).map((d) => Math.abs(d.pnl))), [byDay]);
  const stats = useMemo(() => computeStreaks(trades), [trades]);
  const summary = useMemo(() => {
    const days = Object.values(byDay);
    return { total: days.length, green: days.filter((d) => d.pnl > 0).length, red: days.filter((d) => d.pnl < 0).length };
  }, [byDay]);

  const hasCurrent = stats.currentType !== null;
  const currentLabel = hasCurrent ? `${stats.currentCount}${stats.currentType === 'win' ? 'W' : 'L'}` : '—';
  const currentClass = stats.currentType === 'win' ? 'pos' : stats.currentType === 'loss' ? 'neg' : '';

  function tierClass(d) {
    if (!d) return '';
    if (d.pnl === 0) return 'hm-be';
    const r = Math.abs(d.pnl) / maxAbs;
    const tier = r > 0.66 ? 3 : r > 0.33 ? 2 : 1;
    return `hm-${d.pnl > 0 ? 'pos' : 'neg'}-${tier}`;
  }

  function showTip(e, id) {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const w = wrap.getBoundingClientRect();
    const c = e.currentTarget.getBoundingClientRect();
    setHover({ id, left: Math.min(Math.max(c.left - w.left + c.width / 2, 70), w.width - 70), top: c.top - w.top });
  }

  // Phone card: the day picked in the P&L calendar, else the latest trading
  // day before today (or the year's last trading day when browsing the past).
  const cardDay = useMemo(() => {
    const ids = Object.keys(byDay).sort();
    if (pickedDay && byDay[pickedDay]) return { id: pickedDay, picked: true };
    const prior = year === thisYear ? ids.filter((id) => id < todayId) : ids;
    return prior.length ? { id: prior[prior.length - 1], picked: false } : null;
  }, [byDay, pickedDay, year, thisYear, todayId]);
  const cardData = cardDay ? byDay[cardDay.id] : null;
  const cardLabel = cardDay?.picked ? 'Selected day' : year === thisYear ? 'Previous trading day' : `Last trading day of ${year}`;

  const hoverData = hover ? byDay[hover.id] : null;

  return (
    <div className="glass panel hm-panel" style={{ marginBottom: 14 }} ref={wrapRef}>
      <div className="panel-head">
        <h2>
          <span className="hm-title-wide">Trading heatmap</span><span className="hm-title-narrow">Win/Loss Streaks</span>{' '}
          <InfoTooltip text="Every trading day of the year as a square: green for a winning day, red for a losing day, darker for a bigger one. Click a day to open it. The numbers above are your win/loss streaks for the year shown." />
        </h2>
        <div className="hm-year" role="group" aria-label="Year">
          <button type="button" aria-label="Previous year" onClick={() => onYear(year - 1)}>‹</button>
          <b className="mono">{year}</b>
          <button type="button" aria-label="Next year" disabled={year >= thisYear} onClick={() => onYear(year + 1)}>›</button>
        </div>
      </div>

      <div className="streak-stat-grid hm-streaks">
        <div className="streak-stat"><div className="streak-stat-label">Current Streak</div><div className={`streak-stat-value mono ${currentClass}`}>{currentLabel}</div></div>
        <div className="streak-stat"><div className="streak-stat-label">Best Win Streak</div><div className="streak-stat-value mono pos">{stats.bestWinStreak}W</div></div>
        <div className="streak-stat"><div className="streak-stat-label">Worst Loss Streak</div><div className="streak-stat-value mono neg">{stats.worstLossStreak}L</div></div>
        <div className="streak-stat">
          <div className="streak-stat-label">Avg Win / Avg Loss</div>
          <div className="streak-stat-value combo mono">
            <span className="pos">{fmtMoney(stats.avgWin)}</span>
            <span style={{ color: 'var(--text-tertiary)', margin: '0 4px' }}>/</span>
            <span className="neg">{fmtMoney(stats.avgLoss)}</span>
          </div>
        </div>
      </div>

      <div className="hm-body">
        <div className="hm-grid-wrap">
          <div className="hm-weekdays" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span></div>
          <div className="hm-scroll">
            <div className="hm-months" aria-hidden="true">
              {layout.monthCols.map((m) => <span key={m.label} style={{ left: `${(m.col / layout.weeks) * 100}%` }}>{m.label}</span>)}
            </div>
            <div className="hm-grid" style={{ gridTemplateColumns: `repeat(${layout.weeks}, minmax(0, 1fr))` }}>
              {layout.cells.map((id, i) => {
                if (!id) return <span key={i} className="hm-cell hm-blank" />;
                const d = byDay[id];
                const cls = `hm-cell ${tierClass(d)}${id > todayId ? ' hm-future' : ''}${id === todayId ? ' hm-today' : ''}`;
                if (!d) return <span key={i} className={cls} />;
                return (
                  <button
                    key={i} type="button" className={`${cls} hm-click`}
                    aria-label={`${formatLong(id)}: ${fmtMoney(d.pnl)}, ${d.count} ${d.count === 1 ? 'trade' : 'trades'}`}
                    onMouseEnter={(e) => showTip(e, id)} onMouseLeave={() => setHover(null)}
                    onFocus={(e) => showTip(e, id)} onBlur={() => setHover(null)}
                    onClick={() => onDayClick && onDayClick(id)}
                  />
                );
              })}
            </div>
          </div>
        </div>
        <div className="hm-foot">
          <span>{summary.total ? `${summary.total} trading days · ${summary.green} green · ${summary.red} red · click a day to open it` : `No trades logged in ${year} yet`}</span>
          <span className="hm-legend" aria-hidden="true">Loss <i className="hm-neg-3" /><i className="hm-neg-1" /><i className="hm-empty" /><i className="hm-pos-1" /><i className="hm-pos-3" /> Win</span>
        </div>
      </div>

      {hover && hoverData && (
        <div className="hm-tip" style={{ left: hover.left, top: hover.top }} role="status">
          <b>{formatLong(hover.id)}</b><br />
          <span className={`mono ${hoverData.pnl > 0 ? 'pos' : hoverData.pnl < 0 ? 'neg' : ''}`}>{fmtMoney(hoverData.pnl)}</span> · {hoverData.count} {hoverData.count === 1 ? 'trade' : 'trades'}
        </div>
      )}

      {cardDay && cardData && (
        <div className="hm-daycard">
          <div>
            <div className="hm-daycard-label">{cardLabel}</div>
            <div className="hm-daycard-main"><b>{formatLong(cardDay.id).replace(/,\s\d{4}$/, '')}</b></div>
            <div className="hm-daycard-sub"><span className={`mono ${cardData.pnl > 0 ? 'pos' : cardData.pnl < 0 ? 'neg' : ''}`}>{fmtMoney(cardData.pnl)}</span> · {cardData.count} {cardData.count === 1 ? 'trade' : 'trades'}</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => onDayClick && onDayClick(cardDay.id)}>Open day</button>
        </div>
      )}
    </div>
  );
}
