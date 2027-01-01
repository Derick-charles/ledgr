import Ico from './Ico';
import { Pill } from './parts';
import { TIP_CATS, setFinTipsOff } from '../../utils/financeTips';
import { useEscape } from '../../hooks/useEscape';

// The once-a-day tip. "Got it" closes it, "Turn tips off" stops them (switch back on in Learn).
export default function FinanceTip({ tip, streak, onClose, onLearn }) {
  useEscape(onClose);
  const c = TIP_CATS[tip.cat] || TIP_CATS.money;
  const max = tip.bars ? Math.max(...tip.bars.map((b) => b[1])) : 0;
  return (
    <div className="modal-overlay open" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card glass fin-tip" role="dialog" aria-modal="true" aria-label="Today's tip">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="fin-lbl" style={{ color: c.color, display: 'flex', alignItems: 'center', gap: 8 }}><Ico n={tip.kind === 'data' ? 'chart' : 'target'} size={16} color={c.color} />{tip.kind === 'data' ? 'Today\'s tip · from your data' : `${c.name} · Kenya`}</span>
          {streak > 0 && <Pill color="#FFB454" icon="flame">{streak}-day streak</Pill>}
        </div>
        <h2 className="fin-tip-h">{tip.title}</h2>
        {tip.big && (
          <div className="fin-tip-big"><b>{tip.big}</b>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="fin-sub" style={{ marginBottom: tip.bars ? 8 : 0 }}>{tip.bigNote}</div>
              {tip.bars && tip.bars.map(([l, v], i) => <div key={l} style={{ marginTop: 8 }}><div className="fin-bar-top" style={{ fontSize: 13 }}><span>{l}</span><span className="fin-money md">{v.toLocaleString('en-KE')}</span></div><div className="fin-bar"><div style={{ width: `${(v / max) * 100}%`, background: i === 0 ? '#FF6B8A' : '#4FD8E8' }} /></div></div>)}
            </div>
          </div>
        )}
        <p className="fin-sub" style={{ fontSize: 14.5, lineHeight: 1.6, marginTop: 14 }}>{tip.body}</p>
        {tip.tryThis && <div className="fin-tip-try"><span style={{ color: '#3DDC97' }}><Ico n="target" size={20} /></span><div><b>Try this:</b> {tip.tryThis}</div></div>}
        {tip.cat === 'taxes' && <p className="fin-sub" style={{ marginTop: 10, fontSize: 12 }}>General education, not tax advice. Rules change, so check kra.go.ke or ask a tax adviser.</p>}
        <div className="fin-form-actions" style={{ marginTop: 18, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost" onClick={() => { setFinTipsOff(true); onClose(); }}>Turn tips off</button>
          <span style={{ flex: 1 }} />
          {tip.kind === 'library' && <button type="button" className="btn btn-ghost" onClick={() => { onClose(); onLearn(); }}>Learn more</button>}
          <button type="button" className="btn btn-primary" onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>
  );
}
