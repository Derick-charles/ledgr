import { useState } from 'react';
import Ico from './Ico';
import { Chip, Pill } from './parts';
import { netWorth, kes, ACCOUNT_PRESETS, KIND_ICON } from '../../utils/finance';

const KIND_COLOR = { cash: '#3DDC97', mpesa: '#3DDC97', bank: '#4FD8E8', sacco: '#8B7FFF', crypto: '#FFB454', trading: '#B3A9FF', savings: '#3DDC97', other: '#9AA0C0' };
const KINDS = [['mpesa', 'M-Pesa'], ['cash', 'Cash'], ['bank', 'Bank'], ['sacco', 'SACCO'], ['savings', 'Savings'], ['crypto', 'Crypto'], ['trading', 'Trading account'], ['other', 'Other']];

function AccountForm({ initial, isNew, onSave, onCancel, onDelete }) {
  const [name, setName] = useState(initial?.name || '');
  const [kind, setKind] = useState(initial?.kind || 'bank');
  const [debt, setDebt] = useState(!!initial?.debt);
  const [bal, setBal] = useState(initial && !isNew ? String(initial.balance) : '');
  const [busy, setBusy] = useState(false);
  const n = Number(String(bal).replace(/,/g, ''));
  const ok = name.trim() && Number.isFinite(n) && bal !== '';
  async function submit(e) {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    try { await onSave({ name: name.trim(), kind, debt, balance: n }); } catch { setBusy(false); }
  }
  return (
    <form className="fin-card fin-form" onSubmit={submit}>
      <h3>{isNew ? 'Add an account' : 'Edit account'}</h3>
      <label><span className="fin-lbl">Name</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. M-Pesa" autoFocus /></label>
      <label><span className="fin-lbl">Type</span><select value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
      <label><span className="fin-lbl">{debt ? 'Amount you owe (KES)' : !isNew ? 'Balance now (KES)' : 'Balance today (KES)'}</span><input inputMode="decimal" value={bal} onChange={(e) => setBal(e.target.value)} placeholder="0" /></label>
      {kind === 'crypto' && <p className="fin-sub">Type what it is worth in KES today. Update it whenever you like.</p>}
      <label className="fin-check"><input type="checkbox" checked={debt} onChange={(e) => setDebt(e.target.checked)} /> This is a debt (Fuliza, a loan, a card)</label>
      <div className="fin-form-actions">
        {onDelete && <button type="button" className="btn btn-ghost fin-danger" onClick={onDelete}>Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={!ok || busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function Accounts({ core, addAccount, updateAccount, removeAccount }) {
  const [form, setForm] = useState(null); // null | 'new' | account
  const nw = netWorth(core.accounts);
  const assets = core.accounts.filter((a) => !a.debt);
  const debts = core.accounts.filter((a) => a.debt);
  const have = new Set(core.accounts.map((a) => a.name.toLowerCase()));

  const row = (a) => (
    <button type="button" key={a.id} className="fin-acct" onClick={() => setForm(a)} aria-label={`Edit ${a.name}`}>
      <Chip icon={KIND_ICON[a.kind] || 'wallet'} color={a.debt ? '#FF8DA6' : KIND_COLOR[a.kind]} size={40} />
      <div className="fin-tx-main"><div className="fin-tx-t">{a.name}</div><div className="fin-tx-s"><span>{KINDS.find((k) => k[0] === a.kind)?.[1] || 'Account'}{a.debt ? ' · debt' : ''}</span></div></div>
      <span className="fin-money lg" style={a.debt && a.balance > 0 ? { color: '#FF8DA6' } : undefined}>{a.debt && a.balance > 0 ? '−' : ''}{kes(a.balance)}</span>
    </button>
  );

  return (
    <div className="fin-stack">
      <div className="fin-card fin-hero">
        <div>
          <div className="fin-lbl">Net worth</div>
          <div className="fin-hero-val"><span>KES</span><b>{kes(nw.net)}</b></div>
          <div className="fin-hero-f"><Pill color="#3DDC97" icon="up">{kes(nw.assets)} owned</Pill>{nw.owed > 0 && <Pill color="#FF8DA6" icon="down">{kes(nw.owed)} owed</Pill>}</div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setForm('new')}>+ Add account</button>
      </div>

      {form && (
        <AccountForm
          key={form === 'new' ? 'new' : form._preset ? `p-${form.name}` : form.id}
          isNew={form === 'new' || !!form._preset}
          initial={form === 'new' ? null : form}
          onCancel={() => setForm(null)}
          onSave={async (v) => { if (form === 'new' || form._preset) await addAccount(v); else await updateAccount(form.id, v); setForm(null); }}
          onDelete={form !== 'new' && !form._preset ? async () => { if (window.confirm(`Delete "${form.name}"? Past entries stay, but they will show "Deleted account".`)) { await removeAccount(form.id); setForm(null); } } : null}
        />
      )}

      {core.accounts.length < 3 && (
        <div className="fin-card">
          <div className="fin-h"><h3><i style={{ background: '#4FD8E8' }} />Quick start</h3></div>
          <p className="fin-sub">Tap the places you keep money. You can set balances after.</p>
          <div className="fin-presets">
            {ACCOUNT_PRESETS.map((p) => <button key={p.name} type="button" disabled={have.has(p.name.toLowerCase())} onClick={() => setForm({ ...p, balance: 0, id: null, _preset: true })}><Chip icon={KIND_ICON[p.kind]} color={KIND_COLOR[p.kind]} size={30} />{p.name}</button>)}
          </div>
        </div>
      )}

      {assets.length > 0 && <div className="fin-card fin-list"><div className="fin-h"><h3><i style={{ background: '#3DDC97' }} />What you have</h3></div>{assets.map(row)}</div>}
      {debts.length > 0 && <div className="fin-card fin-list"><div className="fin-h"><h3><i style={{ background: '#FF8DA6' }} />What you owe</h3></div>{debts.map(row)}</div>}
      {core.accounts.length > 0 && <p className="fin-sub" style={{ textAlign: 'center' }}>Tap an account to rename it or correct its balance.</p>}
    </div>
  );
}
