// One row per week of a month: dates, how many entries, the week's total and a
// bar sized against the busiest week. `weeks` = [{ label, range, total, count }].
export default function WeekList({ weeks, fmt, unit = 'entry', plural = 'entries' }) {
  const max = Math.max(0, ...weeks.map((w) => Math.abs(w.total)));
  return (
    <div className="wk-list">
      {weeks.map((w) => {
        const tone = !w.count ? 'none' : w.total > 0 ? 'pos' : w.total < 0 ? 'neg' : 'flat';
        return (
          <div key={w.label} className={`wk-row ${tone}`}>
            <div className="wk-name"><b>{w.label}</b><small>{w.range}</small></div>
            <div className="wk-bar" aria-hidden="true">{w.count > 0 && max > 0 && <i style={{ width: `${Math.max(4, (Math.abs(w.total) / max) * 100)}%` }} />}</div>
            <div className="wk-num"><b>{w.count ? fmt(w.total) : '—'}</b><small>{w.count} {w.count === 1 ? unit : plural}</small></div>
          </div>
        );
      })}
    </div>
  );
}

// Splits the month grid (rows of {dateId, dayNum}|null) into week summaries.
export function summariseWeeks(grid, valueOf) {
  return grid.map((week, i) => {
    let total = 0, count = 0;
    const days = week.filter(Boolean);
    days.forEach((c) => { const d = valueOf(c.dateId); if (d) { total += d.v; count += d.count; } });
    const short = (c) => new Date(`${c.dateId}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return { label: `Week ${i + 1}`, range: days.length ? `${short(days[0])} – ${short(days[days.length - 1])}` : '', total, count };
  });
}
