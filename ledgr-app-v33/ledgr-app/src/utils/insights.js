import { fmtMoney } from './stats';

// Rule-based observations drawn from the person's own trades. No AI and no
// network: everything is computed here, so it is free and works offline.
// Each insight: { id, kicker, title, body, action, basis, weight }.

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const sortChrono = (a) => [...a].sort((x, y) => (x.date || '').localeCompare(y.date || '') || (x.time || '').localeCompare(y.time || '') || (x.createdAt || 0) - (y.createdAt || 0));
const money = (v) => fmtMoney(Math.round(v));

export const GENERAL_TIPS = [
  { id: 'g-process', title: 'Judge the process, not the P&L', body: 'A good trade is one that followed your plan, win or lose. A winning trade that broke your rules is a bad habit that happened to pay once.', action: 'Before you close the day, ask: did I follow my plan on every trade?' },
  { id: 'g-pause', title: 'Two losses is a signal to pause', body: 'The urge to win it back is strongest right after a loss. Decisions made in that state are rarely your best.', action: 'After two losses in a row, step away from the chart for 10 minutes.' },
  { id: 'g-size', title: 'Keep your size boring', body: 'Raising your size after a win or a loss lets emotion decide your risk. Steady size keeps one bad day from undoing a good month.', action: 'Use the same risk on every trade today.' },
  { id: 'g-fomo', title: 'There is always another setup', body: 'Chasing a move that already left is usually fear of missing out. The market gives a new setup most days.', action: 'If you missed the entry, write it down as a missed trade and wait for the next one.' },
  { id: 'g-stop', title: 'Set the stop before you enter', body: 'A stop you decide on after the trade starts is just a feeling. A stop you set first is a plan.', action: 'Place your stop before you click buy or sell.' },
  { id: 'g-journal', title: 'Journal while it is fresh', body: 'Notes written the same day capture how you felt. Notes written a week later only capture what happened.', action: 'Write today\'s entry before you shut the laptop.' },
  { id: 'g-less', title: 'Fewer trades, better trades', body: 'More trades rarely means more profit. It usually means more fees and more chances to break your rules.', action: 'Set a daily trade limit and stop when you reach it.' },
  { id: 'g-green', title: 'A green day is not a reason to keep going', body: 'After a good day, overconfidence is the quiet risk. Taking extra trades to make it a great day often gives it back.', action: 'When you hit your daily goal, close the platform.' },
  { id: 'g-red', title: 'A red day does not define you', body: 'One losing day is part of the math of trading. Reacting to it is what turns it into a losing week.', action: 'Review the day, note one lesson, and start fresh tomorrow.' },
  { id: 'g-sleep', title: 'Trade rested', body: 'Tiredness shortens patience and widens mistakes. Skipping a session costs nothing; a sloppy one does.', action: 'If you slept badly, trade smaller or sit today out.' },
  { id: 'g-wait', title: 'Patience is a position', body: 'Waiting for your setup is part of the trade. Not trading is a decision, and often the right one.', action: 'Write down the exact setup you are waiting for today.' },
  { id: 'g-review', title: 'Review your losses first', body: 'Wins feel good to look at, but losses hold the lessons. Look for the one rule that would have saved the trade.', action: 'Open your last losing trade and find that rule.' },
];

export function computeInsights(allTrades) {
  const trades = sortChrono(allTrades.filter((t) => t.side !== 'missed' && t.date));
  const out = [];
  if (trades.length < 8) return out;

  // 1. Bigger trades right after losses.
  const risks = trades.map((t) => Number(t.risk)).filter((r) => r > 0);
  if (risks.length >= 8) {
    const base = median(risks);
    const after = [];
    for (let i = 2; i < trades.length; i++) {
      if (trades[i - 1].pnl < 0 && trades[i - 2].pnl < 0 && Number(trades[i].risk) > 0 && Number(trades[i].risk) >= base * 1.5) after.push(trades[i]);
    }
    if (after.length >= 3) {
      const ratio = after.reduce((s, t) => s + Number(t.risk), 0) / after.length / base;
      const net = after.reduce((s, t) => s + t.pnl, 0);
      out.push({
        id: 'oversize-after-losses', kicker: 'Trading psychology', title: 'Your trades get bigger right after losses',
        body: `After two losses in a row, ${after.length} of your next trades risked ${ratio.toFixed(1)}× your usual amount. Together they netted ${money(net)}.`,
        action: 'After two losses, close the chart for 10 minutes and re-read your checklist before the next entry.',
        basis: `${trades.length} trades`, weight: 60 + Math.min(30, after.length * 4) + (net < 0 ? 20 : 0),
      });
    }
  }

  // 2. Overtrading days.
  const days = {};
  trades.forEach((t) => { const d = days[t.date] || (days[t.date] = { n: 0, pnl: 0 }); d.n++; d.pnl += t.pnl; });
  const dayList = Object.values(days);
  if (dayList.length >= 8) {
    const limit = Math.max(3, Math.ceil(median(dayList.map((d) => d.n)) * 1.5));
    const busy = dayList.filter((d) => d.n > limit);
    const calm = dayList.filter((d) => d.n <= limit);
    if (busy.length >= 3 && calm.length >= 3) {
      const avgBusy = busy.reduce((s, d) => s + d.pnl, 0) / busy.length;
      const avgCalm = calm.reduce((s, d) => s + d.pnl, 0) / calm.length;
      if (avgBusy < avgCalm) {
        out.push({
          id: 'overtrading', kicker: 'Trading psychology', title: `Days with more than ${limit} trades cost you`,
          body: `On the ${busy.length} days you took more than ${limit} trades, you averaged ${money(avgBusy)} a day. On your other days you averaged ${money(avgCalm)}.`,
          action: `Set a limit of ${limit} trades a day and stop when you reach it.`,
          basis: `${dayList.length} trading days`, weight: 55 + (avgBusy < 0 ? 20 : 0),
        });
      }
    }
  }

  // 3. A weekday that keeps losing.
  const wd = {};
  Object.entries(days).forEach(([date, d]) => { const k = new Date(date + 'T00:00:00').getDay(); const w = wd[k] || (wd[k] = { n: 0, pnl: 0 }); w.n++; w.pnl += d.pnl; });
  const worst = Object.entries(wd).filter(([, w]) => w.n >= 4).sort((a, b) => a[1].pnl - b[1].pnl)[0];
  if (worst && worst[1].pnl < 0) {
    const best = Object.entries(wd).filter(([, w]) => w.n >= 4).sort((a, b) => b[1].pnl - a[1].pnl)[0];
    out.push({
      id: 'weekday', kicker: 'Your patterns', title: `${WEEKDAYS[worst[0]]} are your hardest day`,
      body: `Across ${worst[1].n} ${WEEKDAYS[worst[0]].toLowerCase()}, you netted ${money(worst[1].pnl)}.${best && best[1].pnl > 0 ? ` Your best day is ${WEEKDAYS[best[0]].toLowerCase()}, at ${money(best[1].pnl)}.` : ''}`,
      action: `Trade smaller, or only A+ setups, on ${WEEKDAYS[worst[0]].toLowerCase()}.`,
      basis: `${dayList.length} trading days`, weight: 40,
    });
  }

  // 4. The mistake that costs the most.
  const mistakes = {};
  trades.forEach((t) => { if (t.mistake) { const m = mistakes[t.mistake] || (mistakes[t.mistake] = { n: 0, pnl: 0 }); m.n++; m.pnl += t.pnl; } });
  const costly = Object.entries(mistakes).filter(([, m]) => m.n >= 3 && m.pnl < 0).sort((a, b) => a[1].pnl - b[1].pnl)[0];
  if (costly) {
    out.push({
      id: 'costly-mistake', kicker: 'Your patterns', title: `"${costly[0]}" is your costliest mistake`,
      body: `${costly[1].n} trades were tagged "${costly[0]}" and they netted ${money(costly[1].pnl)}.`,
      action: `Write one rule that stops "${costly[0]}" and add it to your checklist.`,
      basis: `${trades.length} trades`, weight: 65 + Math.min(20, costly[1].n),
    });
  }

  // 5. Clean trades vs tagged ones.
  const clean = trades.filter((t) => !t.mistake);
  const tagged = trades.filter((t) => t.mistake);
  if (clean.length >= 5 && tagged.length >= 5) {
    const avgClean = clean.reduce((s, t) => s + t.pnl, 0) / clean.length;
    const avgTagged = tagged.reduce((s, t) => s + t.pnl, 0) / tagged.length;
    if (avgClean > avgTagged) {
      out.push({
        id: 'clean-vs-tagged', kicker: 'Your patterns', title: 'Your clean trades are your profitable trades',
        body: `Trades with no mistake tag average ${money(avgClean)}. Trades with a mistake average ${money(avgTagged)}.`,
        action: 'Today, aim for zero mistake tags. The profit follows the discipline.',
        basis: `${trades.length} trades`, weight: 35,
      });
    }
  }
  return out.sort((a, b) => b.weight - a.weight);
}

// One tip for the day: a data-driven insight when there is one, otherwise a
// general tip. The day number rotates the choice so it changes daily.
export function tipForDay(allTrades, dateId) {
  const day = Math.floor(new Date(dateId + 'T00:00:00').getTime() / 86400000);
  const insights = computeInsights(allTrades);
  if (insights.length && day % 3 !== 2) return { ...insights[day % Math.min(insights.length, 3)], data: true };
  const tip = GENERAL_TIPS[day % GENERAL_TIPS.length];
  return { ...tip, kicker: 'Trading psychology', data: false };
}
