// Daily money tips. The library is written for Kenya and is general education only:
// no rates, prices or returns are quoted, because those change. Where a rule matters
// (taxes especially) the tip points to the official source.
import { toDateId } from './dateHelpers.js';

export const TIP_CATS = { money: { name: 'Money basics', color: '#4FD8E8' }, taxes: { name: 'Taxes', color: '#FFB454' }, growth: { name: 'Growth', color: '#3DDC97' } };

// [category, title, body, try this]
const RAW = [
  // ---- money basics ----
  ['money', 'Pay yourself first', 'When money arrives, move your savings share before you spend anything. What is left is yours to spend without guilt.', 'Right after your next payout, move your savings share to a separate account.'],
  ['money', 'Know your number', 'Your monthly "must pay" total (rent, food, transport, data, debt payments) is the floor everything else sits on.', 'Add up your must-pay costs in Budget. Write the total down.'],
  ['money', 'The 24-hour wait', 'Most impulse buys lose their pull after a day. If it still matters tomorrow, it is probably a real want.', 'Next time you feel the urge, note it and wait 24 hours.'],
  ['money', 'Log it in 10 seconds', 'The habit matters more than the precision. An entry logged today beats a perfect entry you never make.', 'Log your last purchase right now, even if the amount is approximate.'],
  ['money', 'Separate spending from saving', 'Money kept in the same M-Pesa balance as your daily cash gets spent. Put savings where you cannot tap them by accident.', 'Keep savings in a SACCO, bank or savings account, not your M-Pesa.'],
  ['money', 'An emergency fund is boring and brilliant', 'A cushion for surprises stops a small problem from becoming a debt. Three to six months of must-pay costs is the usual target.', 'Set an "Emergency fund" goal in Goals with your own number.'],
  ['money', 'Small leaks sink big ships', 'Subscriptions, data bundles and airtime top-ups feel small but repeat every month.', 'Scan the last month in Transactions for anything that repeats. Cancel one.'],
  ['money', 'Mobile loans are expensive money', 'Quick mobile loans are convenient but their fees are high compared with most other credit. Use them for true emergencies, not for wants.', 'Check the full cost (fees and repayment date) before accepting any mobile loan.'],
  ['money', 'Fuliza is a loan, not a balance', 'Fuliza overdraft is borrowed money with daily charges. It is easy to forget because it takes itself back from your next deposit.', 'Add Fuliza as a debt account so you can see what you owe.'],
  ['money', 'Your CRB record follows you', 'Missed loan payments can be listed with credit reference bureaus. A bad record makes future loans harder or dearer.', 'Request your free credit report and read it once a year.'],
  ['money', 'Pay the smallest debt first, or the dearest', 'Clearing the smallest debt gives a quick win. Clearing the most expensive one saves the most money. Either beats drifting.', 'Pick one debt to attack first and say why.'],
  ['money', 'Cash leaves no trail', 'Cash spending disappears from memory. If you spend cash, log it the same day.', 'Make a "Cash" account and log what you spend from it.'],
  ['money', 'Needs, wants, savings', 'A simple guide is 50% needs, 30% wants and 20% saved. Your own split can differ. The point is to choose it on purpose.', 'Look at the 50/30/20 card on Overview. Which number is furthest from your plan?'],
  ['money', 'Budget for irregular income', 'When income comes in lumps (payouts, freelance), budget from your lowest normal month, and treat the rest as a bonus to save.', 'Set your budget limits against a quiet month, not a great one.'],
  ['money', 'Sinking funds beat surprise bills', 'School fees, insurance, rent deposits and repairs are predictable. Save a little each month toward each instead of scrambling.', 'List one big bill due in the next six months and divide it by the months left.'],
  ['money', 'Review weekly, not yearly', 'Five minutes each week with your numbers catches problems while they are small.', 'Pick a weekly day and open Overview for five minutes.'],
  ['money', 'Track why, not only what', 'Noting whether a purchase was needed, planned or impulse shows you your patterns better than the amount does.', 'Tag your next five expenses with a reason.'],
  ['money', 'Protect your PIN and your SIM', 'Mobile money fraud usually starts with someone asking for a PIN or a code. No genuine provider ever asks for it.', 'Never share your PIN. Set a SIM lock if you have not.'],
  ['money', 'Insurance is for what you cannot afford to lose', 'Health, motor and life cover exist for the big, rare events. Insure the things that would wreck you, not the ones that would only annoy you.', 'Write down the one loss that would hurt most. Is it covered?'],
  ['money', 'Gifts and harambees need a line', 'Social giving is part of life in Kenya. Give on purpose by giving it a monthly budget line, so it does not ambush the rest.', 'Add a small "Other" budget that covers social giving.'],
  ['money', 'Round up in your head', 'When you log a spend, round up. A slightly pessimistic budget is a safe one.', 'Round your next three entries up to the nearest 100.'],
  ['money', 'Automate the good stuff', 'Standing orders and SACCO deductions save you from relying on willpower.', 'Set up one automatic transfer or deduction, even a small one.'],
  ['money', 'Savings rate beats income', 'Someone earning less who keeps a big share can out-build someone earning more who keeps little. Watch the percentage.', 'Check your savings-rate ring on Overview and beat last month by one point.'],
  ['money', 'Keep the receipt habit', 'Screenshots of M-Pesa confirmations make month-end clean-up easy and help if a transaction is disputed.', 'Keep a folder or album for receipts you might need.'],
  ['money', 'Track trading money separately', 'Money in your trading account is risk capital, not savings. Keep it apart from rent money.', 'Make sure your trading account is its own account here, and never your emergency fund.'],
  ['money', 'Treat payouts like a paycheck', 'A prop payout is not a windfall. Decide its split before it lands so the money has a job.', 'Set your payout split in mind now: needs, wants, savings.'],
  ['money', 'Review debts monthly', 'Know what you owe, to whom, and the due date. Debts you ignore only grow.', 'Open Accounts and check that every debt is listed with the right balance.'],
  ['money', 'Celebrate small wins', 'A goal ticked, a week logged, a month under budget. Noticing progress keeps you going.', 'Look at your streak and goals and acknowledge one win today.'],
  ['money', 'Tomorrow-you is a stranger', 'People undervalue future needs. Make decisions that help the version of you who will be living with the result.', 'Before a non-essential spend, ask what your future self would choose.'],
  // ---- taxes ----
  ['taxes', 'Get your KRA PIN early', 'Almost every formal money step needs a KRA PIN: employment, business, even some bank and land matters. It is free to register on iTax.', 'Confirm you have a PIN and can log into iTax.'],
  ['taxes', 'File returns by 30 June', 'If you have a PIN and earned income in the year, your return is due on iTax by 30 June. Even a nil return should be filed.', 'Put "file KRA returns" in your calendar for early June.'],
  ['taxes', 'Late filing costs money', 'Filing late or not at all can attract penalties and interest. The fix is simple: file on time, even if you cannot pay everything yet.', 'If you missed a year, file it now and ask KRA about payment options.'],
  ['taxes', 'Keep records for years', 'Keep income records and receipts for at least the period KRA requires. Your journal and statements are a good start.', 'Export your statements every quarter and store them safely.'],
  ['taxes', 'PAYE is tax taken from your pay', 'If you are employed, your employer deducts income tax and sends it to KRA. Your payslip shows it. Check it matches your P9 form at year end.', 'Download your P9 each January and keep it.'],
  ['taxes', 'Side income can be taxable', 'Money earned outside a job, such as freelance work, is generally income for tax purposes. The detail depends on its type and size.', 'List your income streams and ask KRA or an adviser how each is treated.'],
  ['taxes', 'Trading income needs a proper answer', 'How trading or prop payouts are taxed depends on their nature and the current rules. Do not guess. Ask KRA or a tax adviser and keep clean records.', 'Export your payout history and book a short chat with a tax adviser.'],
  ['taxes', 'Pay tax as you go', 'Some people pay instalment tax during the year so there is no big bill at the end. Ask KRA whether it applies to you.', 'Put a little aside from each payout for tax, in its own account.'],
  ['taxes', 'Set tax money aside', 'Money that may be owed to KRA is not yours to spend. Park an estimate in a separate account as it arrives.', 'Create a "Tax set-aside" account and add to it with each payout.'],
  ['taxes', 'Check the KRA page itself', 'Tax rules change with each Finance Act. For rates, deadlines and forms, use kra.go.ke rather than social media.', 'Bookmark kra.go.ke and use it as your first stop.'],
  ['taxes', 'Withholding tax is credit, not a loss', 'Some payers withhold tax before paying you. That amount can usually be credited against what you owe when you file.', 'Keep withholding certificates and claim them on your return.'],
  ['taxes', 'NSSF is your pension base', 'Contributions to NSSF build a retirement benefit. Check your statement to see that your employer pays what they should.', 'Register on the NSSF portal and check your contributions.'],
  ['taxes', 'Health cover contributions', 'Kenya moved from NHIF to SHIF, paid as a share of income. Keep it current: it is what lets you use public health services when you need them.', 'Check your SHA or SHIF status and make sure payments are up to date.'],
  ['taxes', 'The housing levy is on payslips too', 'Employees and employers pay a levy toward affordable housing. It is one of the deductions that cut take-home pay.', 'Read each line of your payslip once and know what it is.'],
  ['taxes', 'Business vs personal money', 'If you run a business, keep its money separate from your own. It makes tax time and your own budgeting far simpler.', 'Open a separate account for any business income.'],
  ['taxes', 'Turnover tax in short', 'Small businesses may pay a tax on turnover instead of a full profit-based tax. Whether it fits you depends on size and type.', 'If you run a small business, ask KRA which regime you should be in.'],
  ['taxes', 'VAT registration has a threshold', 'Businesses above a set turnover must register for VAT and charge it. Below it, registration is usually optional.', 'Check the current threshold at kra.go.ke if your business is growing.'],
  ['taxes', 'Tax compliance certificate', 'A tax compliance certificate shows KRA that you are up to date. Some tenders, licences and visas ask for one.', 'Learn how to apply for one before you need it in a hurry.'],
  ['taxes', 'Interest earned is taxed', 'Interest from bank accounts, bonds and funds is generally taxed, often at source. Returns you see may be after tax or before, so check.', 'When comparing options, ask whether the quoted return is before or after tax.'],
  ['taxes', 'Gifts, inheritance and windfalls', 'Rules on gifts and inheritance differ from income. If a large sum comes your way, get advice before spending it.', 'Park any windfall in savings for 30 days while you check the tax position.'],
  ['taxes', 'Keep your iTax password safe', 'Your iTax account is the door to your tax record. Use a strong password and the right email and phone.', 'Confirm the email and phone on your iTax profile are current.'],
  ['taxes', 'Use the official channels', 'KRA will never ask for your password by SMS or social media. Scam "refund" messages are common.', 'Report suspicious messages. Never click links in unexpected tax texts.'],
  ['taxes', 'Bank and M-Pesa statements are evidence', 'If KRA asks where money came from, statements and your own log make it easy to answer.', 'Log the source of every large deposit in the note.'],
  ['taxes', 'Ask before you guess', 'A short paid chat with a tax adviser often costs less than one mistake. Bring your records.', 'List your three biggest tax questions and ask them once.'],
  ['taxes', 'Year-end is a good reset', 'December is the time to gather documents for your return while memories and paperwork are fresh.', 'Create a "2027 tax" folder and start dropping documents in it.'],
  ['taxes', 'Tax is a share, not a punishment', 'Planning for tax as a normal cost, like rent, removes the fear. The surprise is what hurts.', 'Add tax to your monthly plan as a line.'],
  // ---- growth ----
  ['growth', 'Start with the boring base', 'Before investing, have a budget, an emergency fund and no expensive debt. It is what lets investments run without being cashed out early.', 'Check the three boxes before you put money to work.'],
  ['growth', 'SACCOs reward regular savers', 'A SACCO lets you save, borrow against your savings and often earn a yearly dividend. Check that it is registered with SASRA.', 'Look up a SACCO on the SASRA list before you join.'],
  ['growth', 'T-bills and T-bonds are loans to government', 'You lend to the government and it pays you interest. Bills are short term, bonds longer. You can buy through the Central Bank.', 'Read the beginner guide on centralbank.go.ke.'],
  ['growth', 'M-Akiba starts small', 'M-Akiba is a government bond sold in small amounts over mobile money. It is a gentle way to practise investing.', 'Find the current M-Akiba details on the Central Bank site.'],
  ['growth', 'Money market funds hold cash-like assets', 'A money market fund pools money into short-term instruments. It is usually easy to get your money out. Check that the manager is regulated by the CMA.', 'Compare at least two licensed funds on fees and withdrawal time.'],
  ['growth', 'Fees quietly eat returns', 'A small yearly fee, repeated for years, takes a big bite out of growth. Always ask: what does it cost me every year?', 'Write down the total annual cost of any product before buying.'],
  ['growth', 'Higher return means higher risk', 'If a promise of returns sounds far better than what banks and government offer, there is a catch. Check the risk.', 'Ask: who is paying these returns, and how?'],
  ['growth', 'Pyramid schemes look friendly', 'Schemes that pay you mainly for bringing in others are not investments. Many people lose everything.', 'Check the company is licensed by the CMA or CBK before you send money.'],
  ['growth', 'Check who regulates it', 'Banks are regulated by CBK, investment firms and funds by CMA, SACCOs by SASRA, insurers by IRA. No regulator, no protection.', 'Before any investment, find the regulator and check the licence.'],
  ['growth', 'Time in the market', 'Growth compounds. Starting small and early usually beats waiting to start big.', 'Start a tiny regular investment this month, even a token amount.'],
  ['growth', 'Diversify your eggs', 'Spreading money over different kinds of assets limits the damage when one of them falls.', 'List where your savings sit. Is everything in one place?'],
  ['growth', 'Stocks are part-ownership', 'Buying a share on the NSE makes you a part-owner of a company. Prices move up and down, so think in years.', 'Read the NSE beginner guide before you buy anything.'],
  ['growth', 'You need a broker and a CDS account', 'To buy NSE shares you use a licensed stockbroker, and your shares are held in a CDS account.', 'Compare licensed brokers on fees and service.'],
  ['growth', 'Dividends are a share of profit', 'Some companies pay part of their profit to shareholders. Payment is never guaranteed.', 'Look up how often a company you like has paid dividends.'],
  ['growth', 'Never invest money you need soon', 'Money for rent or fees in the next year belongs somewhere safe, not somewhere that can dip.', 'Sort your money by when you need it: now, soon, later.'],
  ['growth', 'Land and property are slow and costly to exit', 'Property can grow but is hard to sell quickly and has costs. Verify titles and use a lawyer.', 'Never pay for land without a search at the land registry.'],
  ['growth', 'Crypto is very volatile', 'Crypto can move sharply in a day. Only put in what you can afford to watch fall, and keep it separate from savings.', 'Write down the most you would accept losing, and stick to it.'],
  ['growth', 'Your biggest investment is you', 'Skills that raise your income often return more than any fund. Learning to trade, code or sell pays for years.', 'Set one learning goal for this quarter.'],
  ['growth', 'Pay off costly debt before investing', 'Paying off a loan is a guaranteed return equal to its interest rate. Expensive debt should go first.', 'Compare your loan interest with a realistic investment return.'],
  ['growth', 'Index and pooled funds spread risk', 'Pooled funds let you own a slice of many assets at once, with less effort than picking one by one.', 'Ask a licensed manager how a pooled fund is priced and what it costs.'],
  ['growth', 'Inflation shrinks idle cash', 'When prices rise, cash that earns nothing buys less each year. Emergency money can sit safe, but long-term money should aim to beat price rises.', 'Separate your emergency cash from your long-term money.'],
  ['growth', 'Rebalance once a year', 'Over time some holdings grow faster. A yearly check keeps your mix of safe and risky assets as you planned.', 'Put "review investments" on a fixed date each December.'],
  ['growth', 'Retirement starts now', 'Pension and provident funds are built over decades. Small, steady contributions matter most early.', 'Ask whether you can add a voluntary pension contribution.'],
  ['growth', 'Avoid get-rich-quick', 'Real wealth usually arrives slowly: earn, save, invest, repeat. A fast route is mostly a fast way to lose.', 'Say no to any offer that asks you to decide today.'],
  ['growth', 'Write down why you invest', 'A purpose (school fees, land, freedom) keeps you steady when markets wobble.', 'Write your reason for investing in one sentence.'],
  ['growth', 'Learn one product at a time', 'Do not spread across six things you half understand. Learn one well, start small, then add.', 'Pick one product to study this month.'],
  ['growth', 'Check the exit before you enter', 'Before you put money in, know how and how fast you can get it out, and what it costs.', 'Ask every provider: how do I withdraw, and how long does it take?'],
  ['growth', 'Net worth is the real score', 'What you own minus what you owe shows whether you are building. Watch it rise over the year, not day to day.', 'Look at net worth on Accounts and note it for the start of the month.'],
];

export const TIPS = RAW.map(([c, t, b, y], i) => ({ id: `lib-${i}`, kind: 'library', cat: c, title: t, body: b, tryThis: y }));

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* remembered for this visit only */ } };
export const finTipsOff = () => get('ledgr:fin-tips-off') === '1';
export const setFinTipsOff = (off) => { set('ledgr:fin-tips-off', off ? '1' : null); window.dispatchEvent(new Event('ledgr:fin-tips-pref')); };
export const finTipSeen = (d) => get('ledgr:fin-tip-seen') === d;
export const markFinTipSeen = (d) => set('ledgr:fin-tip-seen', d);

const dayIndex = (dateId) => Math.floor(new Date(`${dateId}T12:00:00Z`).getTime() / 86400000);
export const libraryTipFor = (dateId) => TIPS[dayIndex(dateId) % TIPS.length];

// Spending on the day after a losing trading day vs every other day (needs daily spend from the sums).
export function redDayInsight(sums, tradeDays, today) {
  const spendByDay = {};
  Object.values(sums).forEach((s) => Object.assign(spendByDay, s.daily || {}));
  const reds = Object.entries(tradeDays).filter(([, pnl]) => pnl < 0).map(([d]) => d);
  const next = new Set(reds.map((d) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + 1); return toDateId(x); }));
  const after = [], other = [];
  const from = new Date(`${today}T12:00:00`); from.setDate(from.getDate() - 90);
  const fromId = toDateId(from);
  const logged = new Set(Object.values(sums).flatMap((s) => s.dates || []));
  logged.forEach((d) => { if (d < fromId || d > today) return; const v = spendByDay[d] || 0; (next.has(d) ? after : other).push(v); });
  if (reds.length < 5 || after.length < 4 || other.length < 10) return null;
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const a = avg(after), o = avg(other);
  if (!o || a / o < 1.25) return null;
  return { afterAvg: Math.round(a), otherAvg: Math.round(o), pct: Math.round((a / o - 1) * 100), redDays: reds.length };
}

// Picks today's tip: a tip from the person's own data when there is one worth saying, otherwise a library tip.
export function pickTip({ core, today, streak, tradeDays }) {
  const sums = core.sums || {};
  const m = today.slice(0, 7);
  const prevD = new Date(`${today}T12:00:00`); prevD.setDate(1); prevD.setMonth(prevD.getMonth() - 1);
  const pm = toDateId(prevD).slice(0, 7);
  const cur = sums[m]; const prev = sums[pm];
  const lastData = get('ledgr:fin-tip-last-data');
  const candidates = [];
  const red = tradeDays ? redDayInsight(sums, tradeDays, today) : null;
  if (red) candidates.push({ id: 'data-red', kind: 'data', cat: 'money', title: 'You spend more the day after a losing trade.', big: `+${red.pct}%`, bigNote: 'on the day after a red day', bars: [['After a red day', red.afterAvg], ['Every other day', red.otherAvg]], body: `Across the last 90 days, you spent about KES ${red.afterAvg.toLocaleString('en-KE')} on the day after a losing trading day, against KES ${red.otherAvg.toLocaleString('en-KE')} on other days.`, tryThis: 'After a red day, wait 24 hours before any purchase that is not rent, food or bills.' });
  const src = cur && cur.spent > 0 ? cur : prev;
  if (src && src.spent > 0 && src.impulse / src.spent >= 0.25) {
    const pct = Math.round((src.impulse / src.spent) * 100);
    candidates.push({ id: 'data-impulse', kind: 'data', cat: 'money', title: `${pct}% of your spending was impulse.`, big: `${pct}%`, bigNote: `KES ${Math.round(src.impulse).toLocaleString('en-KE')} tagged as impulse`, body: 'Impulse spending is the easiest part to trim, because you did not plan it in the first place.', tryThis: 'For the next week, wait a day before any purchase you did not plan.' });
  }
  const budgets = core.budgets || {};
  const over = cur && Object.entries(budgets).map(([k, b]) => [k, b, (cur.cats || {})[k] || 0]).filter(([, b, s]) => b > 0 && s > b).sort((a, b) => b[2] / b[1] - a[2] / a[1])[0];
  if (over) candidates.push({ id: 'data-over', kind: 'data', cat: 'money', title: `${over[0][0].toUpperCase()}${over[0].slice(1)} is over its limit this month.`, big: `${Math.round((over[2] / over[1]) * 100)}%`, bigNote: 'of its monthly limit', body: `You have spent KES ${Math.round(over[2]).toLocaleString('en-KE')} against a limit of KES ${Math.round(over[1]).toLocaleString('en-KE')}.`, tryThis: 'Decide now: trim the rest of the month, or raise the limit on purpose.' });
  if (cur && prev && cur.income > 0 && prev.income > 0) {
    const r = (x) => Math.round(((x.income - x.spent) / x.income) * 100);
    if (r(cur) - r(prev) >= 5) candidates.push({ id: 'data-rate', kind: 'data', cat: 'money', title: 'Your savings rate is climbing.', big: `${r(cur)}%`, bigNote: `up from ${r(prev)}% last month`, body: 'A rising savings rate is the clearest sign your system works.', tryThis: 'Lock the gain in by moving the extra to savings now.' });
  }
  if ([7, 14, 30, 60, 100, 365].includes(streak)) candidates.push({ id: `data-streak-${streak}`, kind: 'data', cat: 'money', title: `${streak} days of logging in a row.`, big: String(streak), bigNote: 'day streak', body: 'The habit is what makes the numbers trustworthy. Keep the chain going.', tryThis: 'Look at your streak page and pick the next badge to chase.' });
  const pick = candidates.find((c) => c.id !== lastData) || null;
  if (pick) { set('ledgr:fin-tip-last-data', pick.id); return pick; }
  return libraryTipFor(today);
}
