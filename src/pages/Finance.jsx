import { useEffect, useState } from 'react';
import Sidebar, { FINANCE_TABS } from '../components/Sidebar';
import Ico from '../components/finance/Ico';
import Overview from '../components/finance/Overview';
import Transactions from '../components/finance/Transactions';
import Budget from '../components/finance/Budget';
import Accounts from '../components/finance/Accounts';
import QuickAdd from '../components/finance/QuickAdd';
import PayoutSplit from '../components/finance/PayoutSplit';
import Goals from '../components/finance/Goals';
import Recaps from '../components/finance/Recaps';
import Streaks from '../components/finance/Streaks';
import Learn from '../components/finance/Learn';
import FinanceTip from '../components/finance/FinanceTip';
import { useTrades } from '../hooks/useTrades';
import { evaluateGoal, periodEndId } from '../utils/financeGoals';
import { journalStreak } from '../utils/finance';
import { pickTip, finTipsOff, finTipSeen, markFinTipSeen } from '../utils/financeTips';
import { useFinance } from '../hooks/useFinance';
import { useOffline } from '../hooks/useOffline';
import { monthId, shiftMonth, monthTitle } from '../utils/finance';
import { toDateId } from '../utils/dateHelpers';
import '../styles/finance.css';

const TAB_ICON = { overview: 'home', transactions: 'list', budget: 'pie', accounts: 'wallet', goals: 'target', recaps: 'pie', streaks: 'flame', learn: 'chart' };
const MAIN_TABS = ['overview', 'transactions', 'budget', 'accounts'];

// The finance journal: where your money is, where it went, and what is left.
export default function Finance({ user, onSignOut, view, onViewChange }) {
  const offline = useOffline();
  const [tab, setTab] = useState(() => { try { return localStorage.getItem('ledgr:fin-tab') || 'overview'; } catch { return 'overview'; } });
  const [month, setMonth] = useState(monthId());
  const f = useFinance(month);
  const [sheet, setSheet] = useState(null); // null | { initial }
  const [payout, setPayout] = useState(null);
  const [lastAccount, setLastAccount] = useState(null);
  const [tip, setTip] = useState(null);
  const today = toDateId();

  // Auto goals tick themselves the first time they are reached (and remember the date).
  useEffect(() => {
    if (f.loading || !f.core.goals.length) return;
    const data = { sums: f.core.sums, accounts: f.core.accounts };
    let changed = false;
    const goals = f.core.goals.map((g) => {
      if (g.done || g.metric === 'manual') return g;
      const ev = evaluateGoal(g, data, today);
      if (ev.reached) { changed = true; return { ...g, done: true, doneAt: today > periodEndId(g.scope, g.period) ? periodEndId(g.scope, g.period) : today }; }
      return g;
    });
    if (changed) f.saveCore({ ...f.core, goals }).catch(() => {});
  }, [f.core.sums, f.core.accounts, f.core.goals, f.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Trading days, for the "spending after a red day" tip (last 90 days).
  const tipsWanted = !finTipsOff() && !finTipSeen(today);
  const from90 = (() => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - 90); return toDateId(d); })();
  const { trades: recentTrades } = useTrades(tipsWanted ? 'all' : null, from90, today);
  const [tradesReady, setTradesReady] = useState(false);
  useEffect(() => { if (recentTrades.length) setTradesReady(true); const t = setTimeout(() => setTradesReady(true), 2500); return () => clearTimeout(t); }, [recentTrades.length]);
  useEffect(() => {
    if (!tipsWanted || f.loading || !tradesReady || !f.core.accounts.length) return;
    const tradeDays = {};
    recentTrades.forEach((t) => { if (t.side !== 'missed' && t.date) tradeDays[t.date] = (tradeDays[t.date] || 0) + (t.pnl || 0); });
    const streak = journalStreak(Object.values(f.core.sums).flatMap((x) => x.dates || []));
    markFinTipSeen(today);
    setTip({ tip: pickTip({ core: f.core, today, streak, tradeDays: Object.keys(tradeDays).length ? tradeDays : null }), streak });
  }, [tipsWanted, f.loading, tradesReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id) => { setTab(id); try { localStorage.setItem('ledgr:fin-tab', id); } catch { /* fine */ } window.scrollTo?.(0, 0); document.querySelector('.main')?.scrollTo?.({ top: 0 }); };
  useEffect(() => {
    const on = (e) => go(e.detail);
    window.addEventListener('ledgr:fin-go', on);
    return () => window.removeEventListener('ledgr:fin-go', on);
  }, []);
  useEffect(() => { window.dispatchEvent(new CustomEvent('ledgr:fin-tab', { detail: tab })); }, [tab]);

  const needAccounts = !f.core.accounts.length;
  const openAdd = (initial = null) => {
    if (offline) return;
    if (needAccounts) { go('accounts'); return; }
    setSheet({ initial });
  };

  async function save(tx, prevMonth, editing) {
    const saved = await f.save(tx, prevMonth);
    setLastAccount(saved.account);
    setSheet(null);
    if (saved.date.slice(0, 7) !== month && !editing) setMonth(saved.date.slice(0, 7));
    if (!editing && saved.type === 'in' && saved.payout) setPayout(saved);
  }

  const inCurrent = month === monthId();
  const firstName = String(user?.name || '').split(' ')[0];
  const title = FINANCE_TABS.find((t) => t[0] === tab)?.[1] || 'Overview';

  return (
    <div className="app fin">
      <Sidebar user={user} onSignOut={onSignOut} view={view} onViewChange={onViewChange} />
      <main className="main">
        <div className="fin-head">
          <h1>{title}</h1>
          {!['accounts', 'learn', 'streaks'].includes(tab) && (
            <div className="fin-month" role="group" aria-label="Month">
              <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month"><Ico n="left" size={16} /></button>
              <span>{monthTitle(month)}</span>
              <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} disabled={inCurrent} aria-label="Next month"><Ico n="chev" size={16} /></button>
            </div>
          )}
          <button type="button" className="btn btn-primary fin-add-desktop" onClick={() => openAdd()} disabled={offline}><Ico n="plus" size={16} color="var(--on-accent)" sw={2.4} /> Add</button>
        </div>
        {offline && <div className="fin-sub" style={{ marginBottom: 10 }}>You are offline. You can read your finances, but saving needs a connection.</div>}

        {f.loading ? <div className="fin-sub">Loading…</div> : (
          <>
            {tab === 'overview' && <Overview month={month} core={f.core} months={f.months} onEdit={(t) => openAdd(t)} onGo={go} firstName={firstName} />}
            {tab === 'transactions' && <Transactions month={month} core={f.core} months={f.months} onEdit={(t) => openAdd(t)} onAdd={() => openAdd()} />}
            {tab === 'budget' && <Budget month={month} core={f.core} months={f.months} setBudget={f.setBudget} />}
            {tab === 'accounts' && <Accounts core={f.core} addAccount={f.addAccount} updateAccount={f.updateAccount} removeAccount={f.removeAccount} />}
            {tab === 'goals' && <Goals month={month} core={f.core} saveCore={f.saveCore} />}
            {tab === 'recaps' && <Recaps month={month} core={f.core} onGo={go} />}
            {tab === 'streaks' && <Streaks month={month} core={f.core} />}
            {tab === 'learn' && <Learn month={month} />}
          </>
        )}
      </main>

      <nav className="fin-tabbar" aria-label="Finance">
        {FINANCE_TABS.filter(([id]) => MAIN_TABS.includes(id)).slice(0, 2).map(([id, label]) => <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Ico n={TAB_ICON[id]} size={22} />{label}</button>)}
        <span />
        {FINANCE_TABS.filter(([id]) => MAIN_TABS.includes(id)).slice(2).map(([id, label]) => <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Ico n={TAB_ICON[id]} size={22} />{label}</button>)}
      </nav>
      <button type="button" className="fin-fab" aria-label="Add transaction" onClick={() => openAdd()} disabled={offline}><Ico n="plus" size={26} color="var(--on-accent)" sw={2.4} /></button>

      {sheet && (
        <QuickAdd
          accounts={f.core.accounts} initial={sheet.initial} lastAccount={lastAccount}
          onSave={save} onClose={() => setSheet(null)}
          onDelete={sheet.initial?.id ? async () => { if (window.confirm('Delete this entry?')) { await f.remove(sheet.initial); setSheet(null); } } : null}
        />
      )}
      {tip && <FinanceTip tip={tip.tip} streak={tip.streak} onClose={() => setTip(null)} onLearn={() => go('learn')} />}
      {payout && (
        <PayoutSplit tx={payout} accounts={f.core.accounts} rules={f.core.rules} onClose={() => setPayout(null)}
          onMove={async (to, amount) => { await f.save({ type: 'transfer', amount, date: payout.date, account: payout.account, toAccount: to, note: 'Savings share of payout' }); setPayout(null); }} />
      )}
    </div>
  );
}
