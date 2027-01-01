import { useState, useEffect } from 'react';
import Ico from './Ico';
import { Chip, Pill } from './parts';
import { LESSONS } from '../../utils/financeLessons';
import { TIP_CATS, TIPS, finTipsOff, setFinTipsOff } from '../../utils/financeTips';
import { MONTH_NAMES } from '../../utils/finance';

const READ = 'ledgr:fin-lessons-read';
const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(READ) || '[]')); } catch { return new Set(); } };

export default function Learn({ month }) {
  const nowM = Number(month.slice(5, 7));
  const year = Number(month.slice(0, 4));
  const [open, setOpen] = useState(null);
  const [read, setRead] = useState(readSet);
  const [off, setOff] = useState(finTipsOff());
  const [filter, setFilter] = useState('all');
  useEffect(() => { const on = () => setOff(finTipsOff()); window.addEventListener('ledgr:fin-tips-pref', on); return () => window.removeEventListener('ledgr:fin-tips-pref', on); }, []);
  const mark = (m) => { const n = new Set(read); n.add(m); setRead(n); try { localStorage.setItem(READ, JSON.stringify([...n])); } catch { /* remembered for this visit */ } };

  if (open) {
    const l = LESSONS.find((x) => x.m === open);
    const c = TIP_CATS[l.cat];
    return (
      <div className="fin-stack fin-lesson">
        <button type="button" className="fin-link" onClick={() => setOpen(null)} style={{ alignSelf: 'flex-start' }}><Ico n="left" size={14} /> All lessons</button>
        <div className="fin-card fin-lesson-hero" style={{ '--glow': c.color }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Pill color={c.color}>{c.name}</Pill><span className="fin-sub">{MONTH_NAMES[l.m - 1]} lesson</span></div>
          <h2>{l.title}</h2>
          <p className="fin-sub" style={{ fontSize: 14.5 }}>{l.intro}</p>
        </div>
        <div className="fin-card">{l.parts.map(([h, p], i) => <div key={h} className="fin-lp"><span className="fin-lp-n" style={{ background: `${c.color}22`, color: c.color }}>{i + 1}</span><div><b>{h}</b><p>{p}</p></div></div>)}</div>
        <div className="fin-story-note"><b>Try this:</b> {l.do}</div>
        <p className="fin-sub">General education, not financial or tax advice. Rules and rates change, so check: {l.source}.</p>
        <div className="fin-form-actions"><span style={{ flex: 1 }} /><button type="button" className="btn btn-primary" onClick={() => { mark(l.m); setOpen(null); }}>{read.has(l.m) ? 'Done' : 'Mark as read'}</button></div>
      </div>
    );
  }

  const tips = TIPS.filter((t) => filter === 'all' || t.cat === filter).slice(0, 12);
  return (
    <div className="fin-stack">
      <div className="fin-card fin-hero">
        <div>
          <div className="fin-lbl">Learn · {year}</div>
          <div className="fin-hero-val"><b style={{ fontSize: 30 }}>{read.size} of 12</b></div>
          <div className="fin-hero-f"><span className="fin-sub">One short lesson a month on money, taxes and growth, made for Kenya.</span></div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(nowM)}>This month's lesson</button>
      </div>
      <div className="fin-lessons">
        {LESSONS.map((l) => {
          const c = TIP_CATS[l.cat];
          const isNow = l.m === nowM;
          return (
            <button type="button" key={l.m} className={`fin-lcard${isNow ? ' now' : ''}`} onClick={() => setOpen(l.m)} style={{ '--glow': c.color }}>
              <div className="fin-lcard-top"><Chip icon={l.icon} color={c.color} size={38} /><span className="fin-lbl">{MONTH_NAMES[l.m - 1].slice(0, 3)}</span>{read.has(l.m) ? <Pill color="#3DDC97" icon="check">Read</Pill> : isNow ? <Pill color="#4FD8E8">This month</Pill> : null}</div>
              <b>{l.title}</b>
              <span style={{ color: c.color, fontSize: 12, fontWeight: 600 }}>{c.name}</span>
            </button>
          );
        })}
      </div>
      <div className="fin-card">
        <div className="fin-h"><h3><i style={{ background: '#8B7FFF' }} />Daily tips</h3>
          <button type="button" className="btn btn-ghost" onClick={() => setFinTipsOff(!off)}>{off ? 'Turn tips on' : 'Turn tips off'}</button></div>
        <p className="fin-sub">{TIPS.length} tips in the library, plus tips built from your own entries. One appears each day when you open Finance.</p>
        <div className="fin-filters" style={{ margin: '12px 0' }}>{[['all', 'All'], ...Object.entries(TIP_CATS).map(([k, v]) => [k, v.name])].map(([k, n]) => <button key={k} type="button" className={filter === k ? 'on' : ''} aria-pressed={filter === k} onClick={() => setFilter(k)}>{n}</button>)}</div>
        {tips.map((t) => <div key={t.id} className="fin-tipline"><span style={{ background: TIP_CATS[t.cat].color }} /><div><b>{t.title}</b><p>{t.body}</p></div></div>)}
      </div>
    </div>
  );
}
