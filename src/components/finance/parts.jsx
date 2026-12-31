import Ico from './Ico';
import { catOf, kes } from '../../utils/finance';

export const Pill = ({ children, color = '#4FD8E8', icon }) => (
  <span className="fin-pill" style={{ background: `${color}22`, color }}>{icon && <Ico n={icon} size={12} sw={2} />}{children}</span>
);

export const Chip = ({ icon, color, size = 36 }) => (
  <span className="fin-chip" style={{ width: size, height: size, borderRadius: Math.round(size / 3), background: `${color}22`, color }}><Ico n={icon} size={Math.round(size * 0.55)} /></span>
);

export function Money({ value, tone, size = 'md', prefix }) {
  return (
    <span className={`fin-money ${size}`} style={tone ? { color: tone } : undefined}>{prefix}{kes(value)}</span>
  );
}

export function Ring({ pct, size = 84, stroke = 8, color = 'url(#finRing)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct || 0));
  return (
    <div className="fin-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${p} percent`}>
        <defs><linearGradient id="finRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4FD8E8" /><stop offset="1" stopColor="#8B7FFF" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(var(--tint-rgb),.12)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="fin-ring-in">{children}</div>
    </div>
  );
}

export function Spark({ values, color = '#4FD8E8', w = 56, h = 22 }) {
  if (!values || values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (w - 4) + 2},${h - 3 - ((v - min) / (max - min || 1)) * (h - 6)}`).join(' ');
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

// One transaction row (shared by Overview and Transactions).
export function TxRow({ tx, accounts, onClick }) {
  const c = catOf(tx.category);
  const from = accounts.find((a) => a.id === tx.account);
  const to = accounts.find((a) => a.id === tx.toAccount);
  const isIn = tx.type === 'in';
  const sub = tx.type === 'transfer' ? `${from?.name || 'Account'} → ${to?.name || 'Account'}` : `${c.name} · ${from?.name || 'Deleted account'}`;
  const whyColor = { impulse: '#FF8DA6', planned: '#4FD8E8', needed: '#3DDC97' }[tx.why];
  return (
    <button type="button" className="fin-tx" onClick={onClick} aria-label={`Edit ${tx.note || c.name}`}>
      <Chip icon={c.icon} color={c.color} />
      <div className="fin-tx-main">
        <div className="fin-tx-t">{tx.note || c.name}</div>
        <div className="fin-tx-s"><span>{sub}</span>{tx.why && <Pill color={whyColor}>{tx.why[0].toUpperCase() + tx.why.slice(1)}</Pill>}</div>
      </div>
      <Money value={tx.amount} prefix={isIn ? '+' : tx.type === 'out' ? '−' : ''} tone={isIn ? '#3DDC97' : tx.why === 'impulse' ? '#FF8DA6' : undefined} />
    </button>
  );
}

export function Empty({ title, children }) {
  return <div className="fin-empty"><b>{title}</b><p>{children}</p></div>;
}
