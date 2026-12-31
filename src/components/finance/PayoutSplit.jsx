import { useState } from 'react';
import { kes, payoutSplit } from '../../utils/finance';
import { useEscape } from '../../hooks/useEscape';

// Shown after a payout is saved. Nothing moves unless you confirm.
export default function PayoutSplit({ tx, accounts, rules, onMove, onClose }) {
  useEscape(onClose);
  const sp = payoutSplit(tx.amount, rules);
  const options = accounts.filter((a) => a.id !== tx.account && !a.debt);
  const guess = options.find((a) => ['savings', 'sacco'].includes(a.kind)) || options[0];
  const [to, setTo] = useState(guess?.id || '');
  const [busy, setBusy] = useState(false);
  const row = (label, color, v, pct) => <div className="fin-payrow"><i style={{ background: color }} /><span>{label} <small>{pct}%</small></span><b className="fin-money md">{kes(v)}</b></div>;
  return (
    <div className="modal-overlay open" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card glass fin-pay" role="dialog" aria-modal="true" aria-label="Split this payout">
        <div className="modal-head"><h2>Split this payout?</h2><button className="modal-close" onClick={onClose} aria-label="Close">×</button></div>
        <p className="fin-sub">You got <b>KES {kes(tx.amount)}</b>. Here is a suggested split. Nothing moves unless you say so.</p>
        <div className="fin-payrows">{row('Needs', '#4FD8E8', sp.needs, rules.needs)}{row('Wants', '#FFB454', sp.wants, rules.wants)}{row('Save', '#3DDC97', sp.saves, rules.saves)}</div>
        {options.length > 0 ? (
          <label className="fin-row1"><span className="fin-lbl">Move the savings share to</span>
            <select value={to} onChange={(e) => setTo(e.target.value)}>{options.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
        ) : <p className="fin-sub">Add a savings account in Accounts to move money there.</p>}
        <div className="fin-form-actions">
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>Not now</button>
          <button type="button" className="btn btn-primary" disabled={!to || busy || sp.saves <= 0} onClick={async () => { setBusy(true); try { await onMove(to, sp.saves); } catch { setBusy(false); } }}>{busy ? 'Moving…' : `Move ${kes(sp.saves)}`}</button>
        </div>
      </div>
    </div>
  );
}
