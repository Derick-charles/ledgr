import { useEffect, useMemo, useState } from 'react';
import Ico from './Ico';
import { OUT_CATS, IN_CATS, kes } from '../../utils/finance';
import { toDateId } from '../../utils/dateHelpers';
import { useEscape } from '../../hooks/useEscape';

const TYPES = [['out', 'Spent', 'up', '#FF8DA6'], ['in', 'Income', 'down', '#3DDC97'], ['transfer', 'Transfer', 'swap', '#4FD8E8']];
const WHY = [['needed', 'Needed', 'check', '#3DDC97'], ['planned', 'Planned', 'target', '#4FD8E8'], ['impulse', 'Impulse', 'flame', '#FF8DA6']];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];

// The "add transaction" sheet: type, amount on a keypad, a note, category, and
// (for spending) why you spent it. Also used to edit an existing entry.
export default function QuickAdd({ accounts, initial, lastAccount, onSave, onClose, onDelete }) {
  useEscape(onClose);
  const editing = !!(initial && initial.id);
  const [type, setType] = useState(initial?.type || 'out');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [note, setNote] = useState(initial?.note || '');
  const [category, setCategory] = useState(initial?.category || 'food');
  const [why, setWhy] = useState(initial?.why || null);
  const [account, setAccount] = useState(initial?.account || lastAccount || accounts[0]?.id || '');
  const [toAccount, setToAccount] = useState(initial?.toAccount || accounts.find((a) => a.id !== (initial?.account || lastAccount || accounts[0]?.id))?.id || '');
  const [date, setDate] = useState(initial?.date || toDateId());
  const [payout, setPayout] = useState(initial?.payout || false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const press = (k) => setAmount((a) => {
    if (k === 'del') return a.slice(0, -1);
    if (a.length >= 11) return a;
    return (a === '0' ? '' : a) + k;
  });
  // The keyboard works too (on a laptop).
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cats = type === 'in' ? IN_CATS : OUT_CATS;
  useEffect(() => { if (!cats.some((c) => c.id === category)) setCategory(type === 'in' ? 'payout' : 'food'); }, [type]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPayout(type === 'in' && category === 'payout'); }, [type, category]);

  const num = Number(amount);
  const tone = TYPES.find((t) => t[0] === type)[3];
  const acct = useMemo(() => accounts.find((a) => a.id === account), [accounts, account]);
  const canSave = num > 0 && account && (type !== 'transfer' || (toAccount && toAccount !== account));

  async function submit() {
    if (!canSave || busy) return;
    setBusy(true); setErr('');
    try {
      const tx = { id: initial?.id, type, amount: num, date, account, note: note.trim(), category: type === 'transfer' ? 'transfer' : category, why: type === 'out' ? why : null, payout: type === 'in' && category === 'payout' && payout, toAccount: type === 'transfer' ? toAccount : undefined };
      await onSave(tx, initial?.date ? initial.date.slice(0, 7) : undefined, editing);
    } catch (e) { setErr(e.message || 'Could not save.'); setBusy(false); }
  }

  return (
    <div className="modal-overlay open fin-sheet-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fin-sheet glass" role="dialog" aria-modal="true" aria-label={editing ? 'Edit entry' : 'Add transaction'}>
        <div className="fin-sheet-grab" />
        <div className="fin-sheet-head">
          <h2>{editing ? 'Edit entry' : 'Add transaction'}</h2>
          <button type="button" className="fin-x" onClick={onClose} aria-label="Close"><Ico n="close" size={18} /></button>
        </div>
        <div className="fin-seg">
          {TYPES.map(([id, label, icon, c]) => (
            <button key={id} type="button" aria-pressed={type === id} className={type === id ? 'on' : ''} style={type === id ? { borderColor: c, background: `${c}22`, color: c } : undefined} onClick={() => setType(id)}>
              <Ico n={icon} size={16} sw={2} />{label}
            </button>
          ))}
        </div>
        <div className="fin-amount">
          <div className="fin-lbl">Amount</div>
          <div className="fin-amount-val"><span>KES</span><b style={{ backgroundImage: type === 'out' ? 'linear-gradient(90deg,#FF8DA6,#FFB454)' : type === 'in' ? 'linear-gradient(90deg,#3DDC97,#4FD8E8)' : 'linear-gradient(90deg,#4FD8E8,#8B7FFF)' }}>{amount ? Number(amount).toLocaleString('en-KE') : '0'}</b></div>
        </div>
        <label className="fin-note"><Ico n="pencil" size={16} color="var(--text-secondary)" />
          <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={type === 'transfer' ? 'Note (optional)' : 'What was it?'} aria-label="Note" />
        </label>

        {type !== 'transfer' && (
          <>
            <div className="fin-lbl" style={{ marginTop: 12 }}>Category</div>
            <div className="fin-cats">
              {cats.map((c) => (
                <button key={c.id} type="button" aria-pressed={category === c.id} className={category === c.id ? 'on' : ''} style={category === c.id ? { borderColor: c.color, background: `${c.color}26` } : undefined} onClick={() => setCategory(c.id)}>
                  <span style={{ color: c.color }}><Ico n={c.icon} size={22} /></span>{c.name}
                </button>
              ))}
            </div>
          </>
        )}
        {type === 'out' && (
          <>
            <div className="fin-lbl" style={{ marginTop: 12 }}>Why did you spend it?</div>
            <div className="fin-why">
              {WHY.map(([id, label, icon, c]) => (
                <button key={id} type="button" aria-pressed={why === id} style={why === id ? { borderColor: c, background: `${c}22`, color: c, fontWeight: 600 } : undefined} onClick={() => setWhy(why === id ? null : id)}>
                  <Ico n={icon} size={16} sw={2} />{label}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="fin-row2">
          <label><span className="fin-lbl">{type === 'in' ? 'Into' : type === 'transfer' ? 'From' : 'From'}</span>
            <select value={account} onChange={(e) => setAccount(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
          {type === 'transfer'
            ? <label><span className="fin-lbl">To</span><select value={toAccount} onChange={(e) => setToAccount(e.target.value)}>{accounts.filter((a) => a.id !== account).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            : <label><span className="fin-lbl">Date</span><input type="date" value={date} max="2099-12-31" onChange={(e) => e.target.value && setDate(e.target.value)} /></label>}
        </div>
        {type === 'transfer' && <label className="fin-row1"><span className="fin-lbl">Date</span><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>}

        <div className="fin-keys">
          {KEYS.map((k) => (
            <button key={k} type="button" className="fin-key" aria-label={k === 'del' ? 'Delete' : k} onClick={() => press(k)}>{k === 'del' ? <Ico n="back" size={24} color="var(--text-secondary)" /> : k}</button>
          ))}
        </div>
        {err && <div className="fin-err" role="alert">{err}</div>}
        {editing && onDelete && <button type="button" className="fin-del" onClick={async () => { try { await onDelete(); } catch (e) { setErr(e.message || 'Could not delete.'); } }}><Ico n="trash" size={16} />Delete this entry</button>}
        <button type="button" className="fin-save" disabled={!canSave || busy} onClick={submit} style={{ boxShadow: canSave ? `0 8px 22px ${tone}44` : 'none' }}>
          <Ico n="check" size={20} color="var(--on-accent)" sw={2.4} />{busy ? 'Saving…' : editing ? 'Save changes' : `Save${acct ? `, from ${acct.name}` : ''}${num > 0 ? ` · KES ${kes(num)}` : ''}`}
        </button>
      </div>
    </div>
  );
}
