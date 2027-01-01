import { useMemo } from 'react';
import Ico from './Ico';
import CountUp from '../CountUp';
import { Pill, Chip, Money, Ring, Spark, TxRow, Empty } from './parts';
import { summarize, netWorth, kes, compact, monthName, shiftMonth, budgetState, journalStreak, daysInMonth } from '../../utils/finance';
import { toDateId } from '../../utils/dateHelpers';
import { totalsFor } from '../../utils/financeGoals';

function Tile({ label, icon, color, value, tone, pill, spark }) {
  return (
    <div className="fin-card fin-tile" style={{ '--glow': color }}>
      <div className="fin-lbl fin-tile-l"><Chip icon={icon} color={color} size={24} />{label}</div>
      <Money value={value} tone={tone} size="lg" />
      <div className="fin-tile-f">{pill}<Spark values={spark} color={color} /></div>
    </div>
  );
}

export default function Overview({ month, core, months, onAdd, onEdit, onGo, firstName }) {
  const cur = months[month] || [];
  const s = useMemo(() => summarize(cur, core.budgets), [cur, core.budgets]);
  const p = useMemo(() => totalsFor(core.sums || {}, 'month', shiftMonth(month, -1)), [core.sums, month]);
  const nw = netWorth(core.accounts);
  const six = useMemo(() => Array.from({ length: 6 }, (_, i) => totalsFor(core.sums || {}, 'month', shiftMonth(month, i - 5))), [core.sums, month]);
  const allDates = Object.values(core.sums || {}).flatMap((x) => x.dates || []);
  const streak = journalStreak(allDates);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const isNow = month === toDateId().slice(0, 7);
  const left = isNow ? daysInMonth(month) - new Date().getDate() : 0;
  const delta = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);
  const incD = delta(s.income, p.income);
  const spD = delta(s.spent, p.spent);

  if (!core.accounts.length) {
    return (
      <div className="fin-card fin-welcome">
        <h2>Welcome to your finance journal</h2>
        <p>Start by adding the places your money lives: M-Pesa, bank, cash, SACCO, crypto, your trading account. Then log what comes in and goes out. A few seconds a day is all it takes.</p>
        <button type="button" className="btn btn-primary" onClick={() => onGo('accounts')}>Add your accounts</button>
      </div>
    );
  }
  const rateGood = s.rate !== null && s.rate >= 20;
  const dRate = s.rate !== null && p.rate !== null ? s.rate - p.rate : null;
  const budgetCats = s.cats.filter((c) => c.spent > 0 || c.budget > 0);
  const budgetLeft = s.budgetTotal ? s.budgetTotal - s.spent : null;

  return (
    <div className="fin-stack">
      <div className="fin-greet">
        <div><div className="fin-sub">{hello}{firstName ? `, ${firstName}` : ''}</div></div>
        <span className="fin-streak" title="Days in a row with an entry"><Ico n="flame" size={16} color="#FFB454" />{streak} {streak === 1 ? 'day' : 'days'}</span>
      </div>

      <div className="fin-card fin-hero">
        <div>
          <div className="fin-lbl">Saved in {monthName(month)}</div>
          <div className="fin-hero-val"><span>KES</span><b className={s.saved < 0 ? 'neg' : ''}><CountUp value={s.saved} format={(v) => kes(v)} /></b></div>
          <div className="fin-hero-f">
            {dRate !== null && <Pill color={dRate >= 0 ? '#3DDC97' : '#FF8DA6'} icon={dRate >= 0 ? 'up' : 'down'}>{Math.abs(dRate)} {Math.abs(dRate) === 1 ? 'pt' : 'pts'} vs {monthName(shiftMonth(month, -1))}</Pill>}
            {dRate === null && <span className="fin-sub">{s.count ? 'Income minus spending' : 'Nothing logged yet this month'}</span>}
          </div>
        </div>
        <Ring pct={s.rate === null ? 0 : s.rate}><b>{s.rate === null ? '–' : `${s.rate}%`}</b></Ring>
      </div>

      <div className="fin-quick" aria-label="Shortcuts">
        <button type="button" onClick={() => onGo('goals')}><Ico n="target" size={16} color="#3DDC97" />Goals</button>
        <button type="button" onClick={() => onGo('recaps')}><Ico n="pie" size={16} color="#8B7FFF" />{monthName(month)} recap</button>
        <button type="button" onClick={() => onGo('streaks')}><Ico n="flame" size={16} color="#FFB454" />Streak</button>
        <button type="button" onClick={() => onGo('learn')}><Ico n="chart" size={16} color="#4FD8E8" />Learn</button>
      </div>

      <div className="fin-tiles">
        <Tile label="Income" icon="down" color="#3DDC97" value={s.income} tone="#3DDC97" spark={six.map((x) => x.income)} pill={incD !== null ? <Pill color={incD >= 0 ? '#3DDC97' : '#FF8DA6'}>{incD >= 0 ? 'up' : 'down'} {Math.abs(incD)}%</Pill> : <Pill color="#9AA0C0">this month</Pill>} />
        <Tile label="Spent" icon="up" color="#FF8DA6" value={s.spent} spark={six.map((x) => x.spent)} pill={spD !== null ? <Pill color={spD <= 0 ? '#3DDC97' : '#FFB454'}>{spD <= 0 ? 'down' : 'up'} {Math.abs(spD)}%</Pill> : <Pill color="#9AA0C0">this month</Pill>} />
        <Tile label="Net worth" icon="wallet" color="#4FD8E8" value={nw.net} spark={null} pill={<Pill color={nw.owed ? '#FFB454' : '#3DDC97'}>{nw.owed ? `owe ${compact(nw.owed)}` : 'no debt'}</Pill>} />
        <Tile label="Impulse" icon="flame" color="#FFB454" value={s.impulse} spark={six.map((x) => x.impulse)} pill={<Pill color="#9AA0C0">{s.spent ? `${Math.round((s.impulse / s.spent) * 100)}% of spending` : 'none yet'}</Pill>} />
      </div>

      <div className="fin-two">
        <div className="fin-card">
          <div className="fin-h"><h3><i style={{ background: '#4FD8E8' }} />Where it went</h3>{budgetLeft !== null && <span className={`fin-small ${budgetLeft < 0 ? 'neg' : 'pos'}`}>{budgetLeft < 0 ? `${kes(-budgetLeft)} over` : `${kes(budgetLeft)} left`}{isNow ? (left > 0 ? ` · ${left} ${left === 1 ? 'day' : 'days'}` : ' · last day') : ''}</span>}</div>
          {!budgetCats.length ? <Empty title="No spending yet">Log your first expense with the + button.</Empty> : (
            <div className="fin-bars">
              {budgetCats.map((c) => {
                const st = budgetState(c.spent, c.budget);
                const pct = c.budget ? Math.min(100, (c.spent / c.budget) * 100) : (s.spent ? (c.spent / s.spent) * 100 : 0);
                return (
                  <div key={c.id} className="fin-bar-row">
                    <Chip icon={c.icon} color={c.color} />
                    <div className="fin-bar-main">
                      <div className="fin-bar-top"><span>{c.name}</span><span className="fin-money md" style={st === 'over' ? { color: '#FF8DA6' } : undefined}>{kes(c.spent)}{c.budget ? <i> / {kes(c.budget)}</i> : null}</span></div>
                      <div className="fin-bar"><div style={{ width: `${pct}%`, background: st === 'over' ? '#FF6B8A' : st === 'near' ? '#FFB454' : c.color }} /></div>
                      {c.budget > 0 && <div className="fin-bar-f"><span className={st === 'over' ? 'neg' : ''}>{st === 'over' ? `${kes(c.spent - c.budget)} over budget` : `${kes(c.budget - c.spent)} left`}</span></div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="fin-stack">
          <div className="fin-card">
            <div className="fin-h"><h3><i style={{ background: '#8B7FFF' }} />The 50/30/20 rule</h3></div>
            {s.split ? (
              <>
                <div className="fin-split">
                  <div style={{ width: `${Math.min(100, s.split.needs)}%`, background: '#4FD8E8' }} />
                  <div style={{ width: `${Math.min(100, s.split.wants)}%`, background: '#FFB454' }} />
                  <div style={{ width: `${Math.max(0, Math.min(100, s.split.saves))}%`, background: '#3DDC97' }} />
                </div>
                <div className="fin-split-l"><span><i style={{ background: '#4FD8E8' }} />Needs {s.split.needs}%</span><span><i style={{ background: '#FFB454' }} />Wants {s.split.wants}%</span><span><i style={{ background: '#3DDC97' }} />Saved {s.split.saves}%</span></div>
                <p className="fin-sub" style={{ marginTop: 10 }}>{rateGood ? 'You are saving more than the 20% guide. Keep it going.' : 'The guide is 50% needs, 30% wants and 20% saved. Small trims in wants move the last number fastest.'}</p>
              </>
            ) : <p className="fin-sub">Log some income and this fills in.</p>}
          </div>
          <div className="fin-card">
            <div className="fin-h"><h3><i style={{ background: '#3DDC97' }} />Latest</h3><button type="button" className="fin-link" onClick={() => onGo('transactions')}>See all</button></div>
            {cur.length ? [...cur].slice(0, 5).map((t) => <TxRow key={t.id} tx={t} accounts={core.accounts} onClick={() => onEdit(t)} />) : <Empty title="Nothing yet">Tap + to add your first entry.</Empty>}
          </div>
        </div>
      </div>
    </div>
  );
}
