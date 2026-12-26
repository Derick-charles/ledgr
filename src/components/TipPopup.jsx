import { useEffect, useMemo, useState } from 'react';
import { useTrades } from '../hooks/useTrades';
import { useEscape } from '../hooks/useEscape';
import { tipForDay } from '../utils/insights';
import { toDateId, addDays } from '../utils/dateHelpers';
import { markTipSeen, setTipsOff, tipSeenToday, tipsOff } from '../utils/tips';

// Once a day, when the journal opens: one observation or tip. Built from the
// last 90 days of your own trades (all accounts), or a general tip when there
// isn't enough data yet.
export default function TipPopup() {
  const todayId = toDateId();
  const skip = tipsOff() || tipSeenToday(todayId);
  const { trades, loading } = useTrades(skip ? null : 'all', addDays(todayId, -90), todayId);
  const [open, setOpen] = useState(!skip);
  const tip = useMemo(() => (loading ? null : tipForDay(trades, todayId)), [loading, trades, todayId]);
  const close = () => { markTipSeen(todayId); setOpen(false); };
  useEscape(close, open && !!tip);
  useEffect(() => { if (!open) return undefined; const t = setTimeout(() => document.querySelector('.tip-card .btn-primary')?.focus(), 50); return () => clearTimeout(t); }, [open, !!tip]);
  if (!open || !tip) return null;
  const dateLabel = new Date(todayId + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal-card glass tip-card" role="dialog" aria-modal="true" aria-labelledby="tip-title" style={{ maxWidth: 440 }}>
        <div className="tip-body">
          <div className="tip-top"><span className="tip-kicker">{tip.kicker}</span><span className="tip-date">{dateLabel}</span></div>
          <h3 id="tip-title" className="tip-title">{tip.title}</h3>
          <p className="tip-text">{tip.body}</p>
          <div className="tip-action"><div className="tip-action-label">Try this today</div>{tip.action}</div>
          {tip.data && <div className="tip-basis">Based on your last 90 days · {tip.basis}</div>}
        </div>
        <div className="tip-foot">
          <button type="button" className="btn btn-ghost" onClick={() => { setTipsOff(true); close(); }}>Turn tips off</button>
          <button type="button" className="btn btn-primary" onClick={close}>Got it</button>
        </div>
        <div className="tip-note">One tip a day. You can switch tips back on in Account.</div>
      </div>
    </div>
  );
}
