// All the money maths. Pure functions: no page access, and no rates or limits written here.
// S = settings merged with live market data (see resolve). st = what the person entered.

function resolve(settings, market, changes = {}) {
  const S = {};
  for (const g of Object.values(settings)) for (const [k, item] of Object.entries(g.items)) S[k] = changes[k] ?? market.rules?.[k] ?? item.v;
  return Object.assign(S, { bsd: market.bsd, absd: market.absd, ssd: market.ssd, propertyTax: market.propertyTax, propertyTaxOther: market.propertyTaxOther, incomeTax: market.incomeTax,
    mortgageDuty: market.mortgageDuty, leaseDutyPct: market.leaseDutyPct, sora: market.sora, hdbAv: market.hdbAv.av, hdbRent: market.hdbRent.by, lenders: market.lenders,
    hdbRate: changes.hdbRate ?? S.cpfRate + S.hdbMargin });
}

const n0 = x => (Number.isFinite(Number(x)) ? Number(x) : 0);
const sum = a => a.reduce((t, x) => t + x, 0);
const people = st => (st.couple ? st.people : st.people.slice(0, 1));
const isHdb = t => t === 'hdb';
// Buying without selling: st.now says where they live today (rent, family, or a home they keep).
const buyOnly = st => st.path === 'buy';
const rentNow = st => (st.now.live === 'rent' ? n0(st.now.rent) : 0);

function pmt(loan, rate, years) {
  if (loan <= 0 || years <= 0) return 0;
  const r = rate / 1200, n = years * 12;
  return r ? loan * r / (1 - (1 + r) ** -n) : loan / n;
}
function loanFor(monthly, rate, years) {
  if (monthly <= 0 || years <= 0) return 0;
  const r = rate / 1200, n = years * 12;
  return r ? monthly * (1 - (1 + r) ** -n) / r : monthly * n;
}
// bands: [[width, percent], ..., [null, percent]]
function tiered(amount, bands) {
  let left = Math.max(0, amount), tax = 0;
  for (const [width, pct] of bands) {
    const part = width === null ? left : Math.min(left, width);
    tax += part * pct / 100;
    left -= part;
    if (left <= 0) break;
  }
  return tax;
}
const bsd = (price, S) => Math.max(price > 0 ? 1 : 0, Math.floor(tiered(price, S.bsd) + 1e-6));

function addYears(iso, y) {
  const [a, b, c] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(a + y, b - 1, c));
  if (d.getUTCMonth() !== b - 1) d.setUTCDate(0); // 29 Feb in a normal year
  return d.toISOString().slice(0, 10);
}
function ssdPct(bought, sold, S) {
  if (!bought) return 0;
  const plan = S.ssd.find(p => bought >= p.from && (!p.to || bought <= p.to));
  const band = plan && plan.bands.find(([y]) => sold < addYears(bought, y)); // the anniversary itself is already in the next band
  return band ? band[1] : 0;
}
// The next day seller's stamp duty gets cheaper, so they can see what waiting would save.
function ssdDrop(bought, sold, S) {
  const plan = bought && S.ssd.find(p => bought >= p.from && (!p.to || bought <= p.to)), i = plan ? plan.bands.findIndex(([y]) => sold < addYears(bought, y)) : -1;
  return i < 0 ? null : { on: addYears(bought, plan.bands[i][0]), pct: plan.bands[i + 1]?.[1] ?? 0 };
}

// ABSD follows the buyer with the highest rate. mode "buy" = the old home is still owned on the day of purchase.
function absdPct(st, S, mode, type, price = 0) {
  const ps = people(st), extra = mode === 'buy' ? 1 : 0;
  const count = Math.floor(n0(st.money.otherHomes)) + extra;
  const pct = c => Math.max(...ps.map(p => S.absd[p.cit][Math.min(c, 2)]));
  const spouses = st.couple && st.married && ps.some(p => p.cit === 'SC');
  if (spouses && count === 0) return { pct: 0, refund: 0 };
  // HDB makes buyers sell their old home within 6 months, so ABSD for the old home is waived upfront.
  if (extra && isHdb(type)) {
    const c = count - 1;
    return { pct: spouses && c === 0 ? 0 : pct(c), refund: 0 };
  }
  const p = pct(count);
  // Single citizens aged 55 or older also get it back when they move to a cheaper private home.
  const senior = !st.couple && ps[0].cit === 'SC' && n0(ps[0].age) >= S.cpfAge && price < n0(st.home.price);
  return { pct: p, refund: extra && count === 1 && (spouses || senior) ? p : 0 };
}

const bandOf = (age, S) => S.ageTo.findIndex(a => age <= a);
const income = p => n0(p.fixed) + n0(p.variable);
const localWorker = p => p.cit !== 'FR';
// Monthly pay that CPF is counted on. Fixed pay has a monthly ceiling; bonuses fill what is left of the yearly one. scale = pay rises so far.
function cpfPay(p, S, scale = 1) {
  if (!localWorker(p)) return 0;
  const fixed = Math.min(n0(p.fixed) * scale, S.wageCap);
  return fixed + Math.min(n0(p.variable) * scale, S.cpfYearCap / 12 - fixed);
}
const oaMonthly = (p, S, age = n0(p.age), scale = 1) => cpfPay(p, S, scale) * S.oaPct[bandOf(age, S)] / 100;
const ownCpf = (p, S, age, scale = 1) => cpfPay(p, S, scale) * S.ownPct[bandOf(age, S)] / 100;
function takeHome(p, S, age = n0(p.age), scale = 1) {
  if (p.takeHome !== null && p.takeHome !== undefined && p.takeHome !== '') return n0(p.takeHome) * scale;
  return income(p) * scale - ownCpf(p, S, age, scale);
}

// Income tax for a year at this monthly pay. Counts CPF and earned income relief only, so real tax is often lower.
function incomeTax(p, S, age = n0(p.age), scale = 1) {
  return tiered((income(p) * scale - ownCpf(p, S, age, scale)) * 12 - S.relief[S.reliefAge.findIndex(a => age <= a)], S.incomeTax);
}

// Banks use the income-weighted average age of joint borrowers.
function loanAgeOf(st) {
  const ps = people(st), total = sum(ps.map(income));
  return total ? sum(ps.map(p => n0(p.age) * income(p))) / total : Math.max(...ps.map(p => n0(p.age)));
}
// Share of CPF (and of the HDB loan limit) allowed when the lease will not last the youngest buyer to 95.
function leaseShare(lease, st, S) {
  if (lease >= 900) return 1;
  if (lease <= S.leaseFloor) return 0;
  const need = S.leaseAge - Math.min(...people(st).map(p => n0(p.age)));
  return lease >= need ? 1 : (lease - S.leaseFloor) / (need - S.leaseFloor);
}

// The day the buyer commits, if they start selling as planned. Seller's stamp duty depends on it.
const saleDate = (st, S) => buyOnly(st) ? st.plan.start : addDays(st.plan.start, (st.plan.mode === 'buy' ? S.prepDays + S.findDays + Math.min(S.optionHdb, S.optionPrivate) : 7) + S.sellDays + (isHdb(st.home.type) ? S.optionHdb : S.optionPrivate));

// HDB charges half for 1- and 2-room flats.
const resaleFee = (h, S) => (/^[12] /.test(h.flat || '') ? S.hdbFee / 2 : S.hdbFee);

function sale(st, S, today) {
  if (buyOnly(st)) return { price: 0, cash: 0, drop: null, cpfBack: 0, cpfShort: 0, oaAfter: people(st).map(p => n0(p.oa)), toRa: 0, ssd: 0, pctSsd: 0, fees: 0, lines: [] };
  const h = st.home, hdb = isHdb(h.type), price = n0(h.price), loan = n0(h.loan);
  const agent = price * n0(S.sellAgent) / 100 * (1 + S.gst / 100);
  const legal = hdb ? S.legalSellHdb : S.legalSellPrivate;
  const pctSsd = ssdPct(h.bought, today, S), drop = ssdDrop(h.bought, today, S);
  const ssd = Math.floor(price * pctSsd / 100);
  const penalty = h.lockIn ? loan * S.earlyRepay / 100 : 0;
  const clawback = n0(h.clawback), other = n0(h.otherSell), hdbFee = hdb ? resaleFee(h, S) : 0;
  const owedCpf = people(st).map(p => n0(p.cpfUsed));
  const afterLoan = price - loan - penalty - clawback;
  // If the price does not cover the loan and the CPF refund, CPF takes what is left (no top-up when sold at market value).
  const cpfBack = Math.min(sum(owedCpf), Math.max(0, afterLoan));
  const share = sum(owedCpf) ? cpfBack / sum(owedCpf) : 0;
  const cash = afterLoan - cpfBack - ssd - agent - legal - hdbFee - other;
  const oaAfter = people(st).map((p, i) => n0(p.oa) + owedCpf[i] * share - (n0(p.age) >= S.cpfAge ? Math.min(owedCpf[i] * share, n0(p.frsGap)) : 0));
  const toRa = sum(people(st).map((p, i) => n0(p.oa) + owedCpf[i] * share - oaAfter[i])); // still theirs, but locked for retirement
  const lines = [
    ['Selling price', price, 'What you expect a buyer to really pay'],
    ['Repay home loan', -loan, 'The balance on your loan statement'],
    ['Early repayment penalty', -penalty, h.lockIn ? `${S.earlyRepay}% of the loan, because you are in a lock-in period` : 'None: not in a lock-in period'],
    ['Return bank subsidies', -clawback, 'Legal or valuation subsidies the bank takes back'],
    ["Seller's stamp duty", -ssd, pctSsd ? `${pctSsd}% because of how recently you bought. Falls to ${drop.pct}% if your buyer commits on or after ${drop.on}` : ''],
    ['Agent fee', -agent, `${S.sellAgent}% of the price plus ${S.gst}% GST`],
    ['Lawyer', -legal, 'Typical fee; ask for a quote'],
    ['HDB application fee', -hdbFee, hdb ? "Seller's share" : 'Not an HDB flat'],
    ['Other selling costs', -other, 'Anything you added yourself'],
    ['Return to your CPF', -cpfBack, cpfBack < sum(owedCpf) ? 'The price does not cover all the CPF you used, so CPF takes what is left' : 'CPF you used plus interest. It is still your money'],
  ].filter(l => l[0] === 'Selling price' || Math.abs(l[1]) >= 0.5);
  return { price, cash, drop, cpfBack, cpfShort: sum(owedCpf) - cpfBack, oaAfter, toRa, ssd, pctSsd, fees: agent + legal + ssd + penalty + clawback + hdbFee + other, lines };
}

// let: the owner lives somewhere else, so the higher property tax bands apply.
function running(h, S, loan = 0, let_ = false) {
  const flat = String(h.flat || '4 ROOM');
  const avName = /^[12] /.test(flat) ? '1 or 2 Room' : /^([345]) /.test(flat) ? flat[0] + ' Room' : 'Executive & Others';
  const fee = h.fee !== null && h.fee !== undefined && h.fee !== '' ? n0(h.fee)
    : isHdb(h.type) ? S.feeHdb[flat] ?? S.feeHdb['4 ROOM'] : h.type === 'landed' ? S.feeLanded : n0(h.sqft || 1000) * S.feeCondoSqft;
  const av = isHdb(h.type) ? S.hdbAv[avName] : n0(h.price) * S.avPrivate / 100;
  const tax = tiered(av, let_ ? S.propertyTaxOther : S.propertyTax) / 12;
  const insurance = S.homeInsurance + loan / 1e5 * S.loanInsurance;
  return { fee, av, tax, insurance, total: fee + tax + insurance };
}

const planRate = (st, S, hdbLoan) => (st.plan.rate !== null && st.plan.rate !== undefined && st.plan.rate !== '' ? n0(st.plan.rate) : hdbLoan ? S.hdbRate : soraAfter(S));

// A bank package they picked. The key leaves the rate out, so a package keeps its place in the plan when its rate is refreshed.
const packKey = l => [l.bank, l.pack, l.note, l.min].join('|');
const packFits = (l, loan, hdb) => loan >= l.min && (!l.hdbOnly || hdb) && !maxOf(l, loan);
const soraAfter = S => S.sora['3M'] + S.floatSpread;
// Yearly rate of a package. Years it does not state use SORA plus the usual margin.
const packRate = (l, S) => y => { const s = l.steps.find(x => x.to === null || y <= x.to); return s ? s.pct + (s.base ? S.sora[s.base] : 0) : soraAfter(S); };
// Monthly payment in each year. The bank works it out again on what is left whenever the rate changes.
function payments(loan, rateAt, years) {
  const out = []; let bal = loan;
  for (let y = 1; y <= years; y++) { const p = pmt(bal, rateAt(y), years - y + 1), r = rateAt(y) / 1200, g = (1 + r) ** 12; out.push(p); bal = r ? bal * g - p * (g - 1) / r : bal - p * 12; }
  return out;
}

// Living in a home they keep: the next one is a second home.
const secondHome = st => buyOnly(st) && st.now.live === 'own';
function nowMonthly(st, S) {
  if (buyOnly(st)) return { loan: 0, run: { fee: 0, tax: 0, insurance: 0, total: rentNow(st) }, total: rentNow(st), pocket: rentNow(st) };
  const h = st.home;
  const loan = pmt(n0(h.loan), n0(h.rate), n0(h.years));
  const run = running({ ...h }, S, n0(h.loan));
  // pocket: cash that leaves the bank account after monthly CPF pays its share of the loan.
  return { loan, run, total: loan + run.total, pocket: loan + run.total - Math.min(loan, sum(people(st).map(p => oaMonthly(p, S)))) };
}

// Selling a private home now, or in the last 30 months, rules out an HDB loan and first-timer grants.
const hadPrivate = st => (buyOnly(st) ? st.now.soldPrivate : !isHdb(st.home.type));
function hdbLoanAllowed(st, S) {
  const total = sum(people(st).map(income));
  if (n0(st.money.otherHomes) > 0) return 'HDB does not lend to people who own another home';
  if (hadPrivate(st)) return 'HDB does not lend to people who owned a private home in the last 30 months';
  if (total > (st.couple ? S.hdbIncomeFamily : S.hdbIncomeSingle)) return 'Your income is above the HDB loan ceiling';
  if (!people(st).some(p => p.cit === 'SC')) return 'An HDB loan needs at least one Singapore Citizen';
  return '';
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const given = v => v !== null && v !== undefined && v !== '';
const keepAside = (st, S) => (given(st.money.keep) ? n0(st.money.keep) : S.keepMonths * n0(st.money.spending));
// Their own choices. Nothing is assumed.
const renoOf = (h, st, S) => (given(st.plan.reno) ? n0(st.plan.reno) : 0);
const moveOf = (st, S) => n0(st.plan.move);
// Rent for a home like the one being sold. Private: the annual value is the taxman's estimate of a year's rent.
function rentOf(st, S) {
  if (buyOnly(st)) return rentNow(st);
  if (given(st.plan.rent)) return n0(st.plan.rent);
  const h = st.home;
  return isHdb(h.type) ? S.hdbRent[`${h.town}|${h.flat}`] ?? S.hdbRent[h.flat] ?? S.hdbRent['4 ROOM'] : Math.round(n0(h.price) * S.avPrivate / 1200 / 50) * 50;
}

// Who is not allowed to buy what. Returns the reason, or '' when it is fine.
function cannotBuy(type, st, S) {
  const ps = people(st), sc = ps.filter(p => p.cit === 'SC');
  if (type === 'landed' && !sc.length) return 'Only Singapore Citizens can buy a landed home without government approval';
  if (!isHdb(type)) return '';
  if (n0(st.money.otherHomes) > 0) return 'HDB will not let you buy a flat while you keep another home';
  if (ps.every(p => p.cit === 'FR')) return 'Foreigners cannot buy an HDB resale flat';
  if (!st.couple && !sc.length) return 'A Permanent Resident buying alone cannot buy an HDB resale flat';
  if (!st.couple && n0(ps[0].age) < S.singleAge) return `Singles can buy an HDB resale flat only from age ${S.singleAge}`;
  if (st.couple && !st.married && (sc.length < 2 || ps.some(p => n0(p.age) < S.singleAge))) return `Unmarried partners can buy an HDB resale flat together only if both are citizens aged ${S.singleAge} or older`;
  return '';
}

// Grants for an HDB resale flat. Assumes HDB approves them; they go into CPF and pay part of the price.
function grantsFor(h, st, S) {
  const ps = people(st), sc = ps.filter(p => p.cit === 'SC').length;
  if (!isHdb(h.type) || !sc) return { near: 0, first: 0, total: 0 };
  // A single, or a citizen with a foreign spouse, gets the singles' amount: half.
  const half = !st.couple || !st.married || ps.some(p => p.cit === 'FR');
  const near = ({ with: S.grantWith, near: S.grantNear }[st.plan.parents] || 0) / (half ? 2 : 1);
  const pay = sum(ps.map(income)), big = /^5|EXEC|MULTI/.test(h.flat || ''), who = st.plan.firstTimer;
  // A private home in the last 30 months, keeping another home, or a high income rules out first-timer grants.
  if (!who || who === 'none' || hadPrivate(st) || n0(st.money.otherHomes) > 0 || pay > (st.couple ? S.hdbIncomeFamily : S.hdbIncomeSingle) || (st.couple && !st.married) || n0(h.lease) <= S.leaseFloor) return { near, first: 0, total: near };
  const mixed = half || who === 'one', i = big ? 1 : 0;
  const base = !st.couple && /EXEC|MULTI/.test(h.flat || '') ? 0 : mixed ? S.grantMixed[i] : S.grantFirst[i] - (sc < 2 ? S.grantPrLess : 0);
  const band = S.ehgTo.findIndex(top => (st.couple ? pay : pay * 2) <= top), extra = band < 0 || !base ? 0 : S.ehg[band] / (mixed ? 2 : 1) * leaseShare(n0(h.lease), st, S);
  return { near, first: base + extra, total: near + base + extra };
}

// Key dates, counted in days from the start.
function schedule(h, st, S, buyFirst) {
  const sellHdb = isHdb(st.home.type), buyHdb = isHdb(h.type);
  const option = hdb => (hdb ? S.optionHdb : S.optionPrivate), finish = hdb => (hdb ? S.acceptHdb + S.completeHdb : S.completePrivate);
  const sellFrom = from => { const found = from + S.sellDays, exercised = found + option(sellHdb); return { from, found, exercised, done: exercised + finish(sellHdb) }; };
  const buyFrom = (from, notBefore = 0) => { const found = from + S.findDays, exercised = found + option(buyHdb); return { from, found, exercised, done: Math.max(notBefore, exercised + finish(buyHdb)) }; };
  if (buyOnly(st)) { const b = buyFrom(S.prepDays), moveIn = b.done + (renoOf(h, st, S) > 0 ? S.renoDays : 7), gapDays = rentNow(st) ? moveIn - b.done : 0; return { sold: null, bought: b, moveIn, gapDays, gapMonths: Math.ceil(gapDays / 30) }; }
  const bought1 = buyFirst && buyFrom(S.prepDays), sold = sellFrom(buyFirst ? bought1.exercised : 7);
  const bought = bought1 || buyFrom(Math.max(sold.exercised, S.prepDays), sold.done);
  const moveIn = bought.done + (renoOf(h, st, S) > 0 ? S.renoDays : 7), gapDays = Math.max(0, moveIn - sold.done);
  return { sold, bought, moveIn, gapDays, gapMonths: Math.ceil(gapDays / 30) };
}

const keepsCpf = st => buyOnly(st) && st.now.live === 'own' && st.now.cpfKept;
// Can they buy this home, how, and what does it cost?
// level: "comfort" (keeps savings aside and stays within the monthly limit), "stretch" (keeps savings aside), "max" (rules only)
function evaluate(h, st, S, o) {
  const mode = o.mode || 'sell', level = o.level || 'stretch', sl = o.sale, blocked = cannotBuy(h.type, st, S);
  const hdb = isHdb(h.type), price = n0(h.price), ps = people(st);
  const hdbLoan = hdb && st.plan.lender === 'hdb' && !hdbLoanAllowed(st, S);
  const over = hdb ? Math.min(price, n0(st.plan.cov)) : 0, value = price - over;
  const share = leaseShare(n0(h.lease), st, S);
  const buying = mode === 'buy';

  // While the old home still holds their CPF, CPF Board wants the Basic Retirement Sum left untouched before more goes into a second home.
  const oa = buying ? sum(ps.map(p => Math.max(0, n0(p.oa) - (n0(p.cpfUsed) > 0 ? Math.max(0, S.brs - n0(p.sa)) : 0))))
    : keepsCpf(st) ? sum(ps.map(p => Math.max(0, n0(p.oa) - Math.max(0, S.brs - n0(p.sa))))) : sum(sl.oaAfter), oaAll = buying || keepsCpf(st) ? sum(ps.map(p => n0(p.oa))) : oa;
  const saleCash = buying ? 0 : sl.cash;
  const bridge = buying ? Math.min(Math.max(0, sl.cash) + sl.cpfBack, price * S.bridgeMax / 100) : 0;
  const cash0 = n0(st.money.savings) + saleCash;
  const cpfIn = sum(ps.map(p => oaMonthly(p, S)));
  // Comfortable also means savings can cover every year their pay does not, with this home's costs, including after they stop work.
  const working = (p, y) => n0(p.age) + y < n0(p.retire || 65);
  const netIn = ps.map(p => takeHome(p, S) - incomeTax(p, S) / 12), oaIn = ps.map(p => oaMonthly(p, S));
  const drain = (pay, run, cpfPays) => sum(Array.from({ length: S.safeYears }, (_, y) => 12 * Math.max(0, n0(st.money.spending) + (y < n0(st.money.debtYears) ? n0(st.money.debts) : 0) + run + pay
    - (cpfPays ? Math.min(pay, sum(ps.map((p, i) => (working(p, y) ? oaIn[i] : 0)))) : 0) - sum(ps.map((p, i) => (working(p, y) ? netIn[i] : n0(p.pension)))))));
  const keep = level === 'max' || buying ? 0 : keepAside(st, S);

  const ab = absdPct(st, S, mode, h.type, price);
  const gst = 1 + S.gst / 100;
  const duty = bsd(value > 0 ? price : 0, S), absd = Math.floor(price * ab.pct / 100);
  const legal = hdb ? S.legalBuyHdb : S.legalBuyPrivate;
  const rentMonths = buying ? 0 : given(st.plan.rentMonths) ? n0(st.plan.rentMonths) : schedule(h, st, S, false).gapMonths, rent = buyOnly(st) || st.plan.stay === 'rent' ? rentMonths * rentOf(st, S) : 0;
  const reno = renoOf(h, st, S), move = moveOf(st, S);
  const grants = grantsFor(h, st, S), grant = grants.total;
  const cpfCosts = [
    ["Buyer's stamp duty", duty, 'Tax on every home purchase, worked out in steps'],
    ['Extra stamp duty (ABSD)', absd, ab.refund ? `${ab.pct}%, refundable if you sell your old home within ${S.absdMonths} months` : `${ab.pct}% for your citizenship and number of homes`],
    ['Lawyer', legal, 'Typical fee; ask for a quote'],
  ];
  const agent = price * (hdb ? S.buyAgentHdb : S.buyAgentPrivate) / 100 * gst;
  const cashCosts = [
    ['Agent fee', agent, `${hdb ? S.buyAgentHdb : S.buyAgentPrivate}% of the price plus GST`],
    ['Valuation', hdb ? S.valueHdb : S.valuePrivate, ''],
    ['HDB application fee', hdb ? resaleFee(h, S) : 0, ''],
    ['Paid above valuation', over, 'Must be in cash'],
    ['Renovation and furniture', reno, 'Your budget'],
    ['Moving', move, ''],
    [buyOnly(st) ? 'Rent while you renovate' : 'Rent between homes', rent, `${rentMonths} months at $${rentOf(st, S).toLocaleString('en-SG')}, ${buyOnly(st) ? 'when you already own the new home' : 'while you wait and renovate'}`],
    ['Stamp duty on that rent', buyOnly(st) ? 0 : Math.floor(rent * S.leaseDutyPct / 100), ''],
    ['Bridging loan interest', bridge * S.bridgeRate / 100 * S.bridgeMonths / 12, `${S.bridgeMonths} months at ${S.bridgeRate}%`],
  ];
  const A = sum(cpfCosts.map(c => c[1])), B = sum(cashCosts.map(c => c[1]));

  const age = hdbLoan ? sum(ps.map(p => n0(p.age))) / ps.length : loanAgeOf(st), flat = planRate(st, S, hdbLoan), pack = !hdbLoan && !given(st.plan.rate) && st.plan.pack ? S.lenders.find(l => packKey(l) === st.plan.pack) : null;
  const salary = sum(ps.map(p => n0(p.fixed) + n0(p.variable) * (1 - S.varHaircut / 100)));
  const oldLoan = buying ? nowMonthly(st, S).loan : 0;
  const tdsrPay = salary * S.tdsr / 100 - n0(st.money.debts) - oldLoan, msrPay = salary * S.msr / 100 - oldLoan;
  const nLoans = Math.min(2, Math.floor(n0(st.money.otherLoans)) + (buying && n0(st.home.loan) > 0 ? 1 : 0));
  const stdYears = hdb ? S.yearsStdHdb : S.yearsStd;
  const mostYears = Math.floor(Math.min(hdbLoan ? S.yearsStdHdb : hdb ? S.yearsMaxHdb : S.yearsMax, (hdbLoan ? S.loanAge : S.bankMaxAge) - age, h.lease < 900 ? h.lease - S.leaseFloor : 99));
  const wish = n0(st.plan.years);
  const normal = Math.floor(Math.min(stdYears, S.loanAge - age, mostYears));
  // Comfortable never relies on a loan that runs past the normal length or into retirement, unless they asked for it.
  const tries = [...new Set((wish ? [Math.min(wish, mostYears)] : level === 'comfort' ? [normal] : [normal, mostYears]).filter(y => y >= 1))];
  if (!tries.length) tries.push(0);

  const one = years => {
    const long = years > stdYears || age + years > S.loanAge;
    const ltv = hdbLoan ? S.ltvHdb * share : (long ? S.ltvLong : S.ltv)[nLoans];
    const cashPct = hdbLoan ? 0 : (long ? S.minCashLong : S.minCash)[nLoans];
    // A picked package counts only for loans it accepts; otherwise we plan with the usual rate.
    const ratesFor = L => (pack && packFits(pack, L, hdb) ? packRate(pack, S) : () => flat);
    const paysFor = L => { const p = pack && packFits(pack, L, hdb) ? payments(L, packRate(pack, S), years) : [pmt(L, flat, years)]; return { first: p[0] || 0, top: Math.max(0, ...p) }; };
    const highest = pack ? Math.max(flat, ...Array.from({ length: Math.max(1, years) }, (_, y) => packRate(pack, S)(y + 1))) : flat;
    const stress = Math.max(hdbLoan ? S.stressHdb : S.stressBank, highest);
    const caps = { ltv: value * ltv / 100, tdsr: loanFor(tdsrPay, stress, years) };
    if (hdb) caps.msr = loanFor(msrPay, stress, years);
    if (hdbLoan) caps.sale = Math.max(0, value - sum(sl.oaAfter.map(x => Math.max(0, x - S.hdbOaKeep))) - Math.max(0, Math.min(sl.cash - S.hdbCashKeep, sl.cash * S.hdbCashShare / 100)));
    const capBy = Object.keys(caps).reduce((a, b) => (caps[b] < caps[a] ? b : a));
    const cap = Math.max(0, Math.min(...Object.values(caps)));
    const mortgageDuty = L => (L > 0 ? Math.min(S.mortgageDuty.cap, Math.floor(L * S.mortgageDuty.pct / 100)) : 0);
    const split = L => {
      const minCash = Math.min(value, Math.max(L > 0 ? value * cashPct / 100 : 0, hdb ? S.depositHdb : 0)); // a flat's deposit is always cash
      const need = Math.max(0, value - L - minCash - grant); // price still to be paid from CPF, bridging or cash
      const cpfHome = Math.min(oa, need, value * share);
      const cpfFees = Math.min(oa - cpfHome, A);
      const bridged = Math.min(bridge, need - cpfHome);
      const cash = B + mortgageDuty(L) + minCash + (need - cpfHome - bridged) + (A - cpfFees);
      return { minCash, cpfHome, cpfFees, bridged, cash };
    };
    const reserveAt = L => (level === 'comfort' && !buying ? Math.max(keep, drain(paysFor(L).top, running(h, S, L, secondHome(st)).total, value * share - split(L).cpfHome > 0)) : keep);
    const over0 = L => split(L).cash + reserveAt(L) - cash0;
    // The smallest loan that leaves enough savings.
    let L = 0;
    if (over0(0) > 0) {
      let lo = 0, hi = cap;
      if (over0(cap) > 0) L = cap;
      else { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (over0(m) > 0) lo = m; else hi = m; } L = Math.min(cap, Math.ceil(hi - 1e-3)); }
    }
    const s = split(L), reserve = reserveAt(L), short = Math.max(0, over0(L));
    const run = running(h, S, L, secondHome(st)), { first: pay, top: payTop } = paysFor(L), monthly = pay + run.total, monthlyTop = payTop + run.total, rateAt = ratesFor(L);
    const was = nowMonthly(st, S), now = was.total, limit = was.pocket + n0(st.money.extra), pocketTop = monthlyTop - (value * share - s.cpfHome > 0 ? Math.min(payTop, cpfIn) : 0);
    const why = blocked ? ['rule'] : [];
    if (short > 1) why.push(reserve > keep ? 'living' : capBy === 'ltv' || capBy === 'sale' ? 'upfront' : capBy === 'msr' || capBy === 'tdsr' ? 'income' : 'upfront');
    if (level === 'comfort' && pocketTop > limit + 0.5) why.push('monthly');
    return { years, long, ltv, capBy, cap, L, ...s, mortgageDuty: mortgageDuty(L), short, reserve, run, pay, payTop, monthly, monthlyTop, pocketTop, rateAt, rate: rateAt(1), stress, pack: pack && packFits(pack, L, hdb) ? pack : null, packOff: !!pack && L > 0 && !packFits(pack, L, hdb), now, limit, change: monthly - now, why, ok: !why.length };
  };
  const runs = tries.map(one);
  const best = runs.find(r => r.ok) || runs.reduce((a, b) => (b.short < a.short || (b.short === a.short && b.monthly < a.monthly) ? b : a));
  const cpfUsed = best.cpfHome + best.cpfFees;
  // Part of the loan their monthly CPF can pay, so they see what really leaves the bank account.
  const nowHome = nowMonthly(st, S);
  const fromCpf = value * share - best.cpfHome > 0 ? Math.min(best.pay, cpfIn) : 0, pocket = best.monthly - fromCpf, pocketNow = nowHome.pocket;
  const upfront = [...cpfCosts, ...cashCosts, ['Stamp duty on the loan', best.mortgageDuty, '']].filter(c => c[1] >= 0.5);
  return { ...best, blocked, reno, move, rent, rentMonths, fromCpf, pocket, pocketChange: pocket - pocketNow, price, share, hdbLoan, grant, absdPct: ab.pct, absd, absdRefund: Math.floor(price * ab.refund / 100), bridge,
    upfront, fees: sum(upfront.map(c => c[1])) - over, cpfUsed, oaLeft: oaAll - cpfUsed, oaHeld: oaAll - oa, grants, cashLeft: cash0 - best.cash, cash0, oa,
    down: value - best.L, tests: { tdsr: salary ? (best.L ? pmt(best.L, best.stress, best.years) : 0) / salary * 100 : 0 } };
}

// The safest way this home can be bought: comfortable if possible, then a stretch, then the most the rules allow.
function judge(h, st, S, sl, mode = 'sell') {
  for (const level of ['comfort', 'stretch', 'max']) {
    const deal = evaluate(h, st, S, { sale: sl, level, mode });
    if (deal.ok) return { level, deal };
    if (level === 'max') return { level: 'no', deal };
  }
}

// Highest price that passes, to the nearest $1,000 below.
function budget(kind, st, S, o) {
  const test = k => (o.test || (h => evaluate(h, st, S, o)))({ ...kind, price: k * 1000 });
  if (!test(50).ok) return { price: 0, why: test(50).why, blocked: test(50).blocked };
  let lo = 50, hi = 30000;
  while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (test(m).ok) lo = m; else hi = m; }
  return { price: lo * 1000, why: test(lo + 1).why, at: test(lo) };
}

// One answer for every page. Buying first must work while they own both homes, and leave them fine after the old one is sold.
const HARDER = { comfort: 0, stretch: 1, max: 2, no: 3 };
function decide(h, st, S, sl, mode = 'sell') {
  const x = judge(h, st, S, sl);
  if (mode !== 'buy' || buyOnly(st) || x.deal.blocked) return x;
  const b = evaluate(h, st, S, { sale: sl, level: 'max', mode: 'buy' });
  if (!b.ok) return { level: 'no', deal: b };
  const cashLeft = b.cashLeft + sl.cash - Math.max(0, b.bridged - sl.cpfBack) + b.absdRefund, own = cashLeft < 0 ? 'no' : cashLeft < keepAside(st, S) ? 'max' : b.pocketTop > b.limit + 0.5 ? 'stretch' : 'comfort';
  const level = HARDER[own] > HARDER[x.level] ? own : x.level;
  return { level, deal: { ...b, short: Math.max(0, -cashLeft), cashLeft, oaLeft: b.oaLeft + Math.max(0, sl.cpfBack - b.bridged), why: level === 'comfort' ? [] : x.deal.why.length ? x.deal.why : [own === 'stretch' ? 'monthly' : 'upfront'] } };
}

// Selling first and buying first, for the same home.
function timing(h, st, S, sl) {
  const sell = evaluate(h, st, S, { sale: sl, level: 'max' });
  const buy = evaluate(h, st, S, { sale: sl, level: 'max', mode: 'buy' });
  // Once sold: the bridging loan is repaid from the CPF refund first, then cash, and any ABSD refund arrives.
  const back = buy.cashLeft + sl.cash - Math.max(0, buy.bridged - sl.cpfBack) + buy.absdRefund;
  return { sell, buy, overlapMonthly: buy.pay + nowMonthly(st, S).loan, afterBoth: back };
}

// Year-by-year picture. plan: {kind:'stay'} | {kind:'rent', rent} | {kind:'move', home, deal}
function timeline(plan, st, S, sl, o = {}) {
  // With no home to sell, "stay" means carrying on as they live today.
  if (plan.kind === 'stay' && buyOnly(st)) plan = { kind: 'rent', rent: rentNow(st), here: true };
  const years = o.years || 25, events = o.events || [], stress = o.stress || {};
  const ps = people(st);
  let value, loan, rate, left, savings, oa, cpfRoom, runBase, area;
  if (plan.kind === 'stay') {
    const h = st.home;
    value = n0(h.price); loan = n0(h.loan); rate = n0(h.rate); left = n0(h.years); savings = n0(st.money.savings);
    oa = sum(ps.map(p => n0(p.oa))); cpfRoom = Infinity; area = h;
  } else if (plan.kind === 'rent') {
    value = 0; loan = 0; rate = 0; left = 0; savings = n0(st.money.savings) + sl.cash - (plan.here ? 0 : moveOf(st, S)); oa = sum(sl.oaAfter); cpfRoom = 0; area = null;
  } else {
    const d = plan.deal;
    value = d.price; loan = d.L; rate = d.rate; left = d.years; savings = d.cashLeft; oa = d.oaLeft;
    cpfRoom = Math.max(0, d.price * d.share - d.cpfHome); area = plan.home;
  }
  // From 55 part of the CPF refund moves to the Retirement Account. It is still theirs, so it still counts.
  let ra = plan.kind === 'stay' ? 0 : n0(sl.toRa);
  const rows = [{ year: 0, value, loan, savings, oa, worth: value - loan + savings + oa + ra }];
  for (let y = 1; y <= years; y++) {
    const payUp = (1 + S.payRise / 100) ** (y - 1), costUp = (1 + S.inflation / 100) ** (y - 1);
    let earn = 0, oaIn = 0;
    ps.forEach((p, i) => {
      const age = n0(p.age) + y - 1;
      if (age >= n0(p.retire || 65)) earn += n0(p.pension) * 12;
      if (age >= n0(p.retire || 65) || (stress.jobLoss && y === 1 && i === (ps[1] && income(ps[1]) > income(ps[0]) ? 1 : 0))) return;
      earn += takeHome(p, S, age, payUp) * 12 - incomeTax(p, S, age, payUp);
      oaIn += oaMonthly(p, S, age, payUp) * 12;
    });
    const r = (plan.deal ? plan.deal.rateAt(y) : rate) + n0(stress.rate);
    const due = left > 0 ? pmt(loan, r, left) * 12 : 0;
    let interest = 0;
    for (let m = 0; m < 12 && loan > 0.005 && left > 0; m++) {
      const i = loan * r / 1200;
      interest += i;
      loan = Math.max(0, loan - (due / 12 - i));
    }
    left = Math.max(0, left - 1);
    if (left === 0) loan = 0;
    oa = oa * (1 + S.cpfRate / 100) + oaIn; ra *= 1 + S.cpfRate / 100;
    const fromCpf = Math.min(oa, due, cpfRoom);
    oa -= fromCpf; cpfRoom -= fromCpf;
    if (y === 1 && stress.price) value *= 1 - stress.price / 100;
    value *= 1 + S.homeGrowth / 100;
    const run = area ? running({ ...area, price: value }, S, loan, plan.kind === 'move' && secondHome(st)) : null;
    const housing = plan.kind === 'rent' ? n0(plan.rent) * 12 * costUp : (run.fee + run.insurance) * 12 * costUp + run.tax * 12;
    const ev = sum(events.map(e => {
      const from = n0(e.year), to = e.years ? from + n0(e.years) - 1 : years;
      return (y === from ? n0(e.once) : 0) + (y >= from && y <= to ? n0(e.monthly) * 12 : 0);
    }));
    const debts = y <= n0(st.money.debtYears) ? n0(st.money.debts) * 12 : 0;
    const out = n0(st.money.spending) * 12 * costUp + debts + housing + (due - fromCpf);
    savings = savings * (1 + (savings > 0 ? S.saveRate / 100 : 0)) + earn + ev - out;
    // From 55, CPF savings can top up what is missing.
    if (savings < 0 && oa > 0 && ps.some(p => n0(p.age) + y >= S.cpfAge)) { const top = Math.min(oa, -savings); oa -= top; savings += top; }
    rows.push({ year: y, value, loan, savings, oa, worth: value - loan + savings + oa + ra, earn, out, due, fromCpf, interest, housing });
  }
  return { rows, broke: rows.find(r => r.savings < 0)?.year ?? null };
}

// What each bank package costs for this loan. null rows = package does not fit.
function lenderCosts(loan, years, h, st, S, lenders) {
  const list = lenders.map(l => ({ ...l }));
  const no = hdbLoanAllowed(st, S);
  if (isHdb(h.type)) list.push({ bank: 'HDB', pack: 'HDB housing loan', note: no || 'Needs HDB approval', lock: 'None', min: 0, steps: [{ to: null, base: null, pct: S.hdbRate }], blocked: no });
  return list.filter(l => loan > 0 && years > 0 && packFits(l, loan, isHdb(h.type))).map(l => {
    const known = l.steps.at(-1).to === null;
    const at = packRate(l, S);
    let bal = loan, interest5 = 0, total = 0;
    const pays = [];
    for (let y = 1; y <= years; y++) {
      const p = pmt(bal, at(y), years - y + 1);
      pays.push(p);
      for (let m = 0; m < 12; m++) { const i = bal * at(y) / 1200; bal -= p - i; total += i; if (y <= 5) interest5 += i; }
    }
    return { ...l, key: packKey(l), rate1: at(1), rateLater: at(years), known, pay1: pays[0], payTop: Math.max(...pays), interest5, total };
  }).sort((a, b) => !!a.blocked - !!b.blocked || a.interest5 - b.interest5);
}
// "loans S$200,000 to S$799,999" has a ceiling as well as a floor.
function maxOf(l, loan) {
  const m = /to S?\$?([\d,]+)/.exec(l.pack || '');
  return m ? loan > Number(m[1].replace(/,/g, '')) : false;
}

function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + Math.round(n)); return d.toISOString().slice(0, 10); }
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// Dated steps for selling and buying. cash = money leaving (-) or reaching (+) your bank account that day.
function movePlan(h, st, S, sl, { start, mode }) {
  const only = buyOnly(st), buyFirst = !only && mode === 'buy', sellHdb = !only && isHdb(st.home.type), buyHdb = isHdb(h.type);
  const e = judge(h, st, S, sl, buyFirst ? 'buy' : 'sell').deal, steps = [], t = schedule(h, st, S, buyFirst), { sold, bought } = t;
  // pays: which pocket each amount comes from or goes back to.
  const add = (n, side, title, detail, cash = 0, others = []) => steps.push({ date: addDays(start, n), side, title, detail, cash, pays: [['cash', cash], ...others].filter(p => Math.abs(p[1]) >= 0.5) });
  const bridged = buyFirst ? n0(e.bridged) : 0, grantUsed = Math.max(0, n0(h.price) + e.fees - e.L - e.cpfUsed - e.bridged - e.cash);
  const fees = (price, hdb) => (hdb ? [S.feeOptionHdb, S.depositHdb] : [price * S.feeOptionPrivate / 100, price * S.depositPrivate / 100]).map(Math.round);
  const option = hdb => (hdb ? S.optionHdb : S.optionPrivate);
  const [bOpt, bDep] = fees(n0(h.price), buyHdb), [sOpt, sDep] = fees(sl.price, sellHdb), duty = bsd(n0(h.price), S) + e.absd;

  add(0, 'both', buyHdb || sellHdb ? 'Check eligibility and loan approval' : 'Get loan approval in principle', `${buyHdb ? 'Apply for an HDB Flat Eligibility (HFE) letter. ' : ''}Allow about ${S.prepDays} days.${only ? '' : ' Ask your bank about lock-in and penalties too.'}`);
  if (sold) {
  add(sold.from, 'sell', 'Put your home up for sale', sellHdb ? 'Register your Intent to Sell with HDB first, at least 7 days before giving a buyer an option.' : 'Choose an agent or list it yourself, and take good photos.');
  add(sold.found, 'sell', 'Accept an offer', `Your buyer pays an option fee and has ${option(sellHdb)} days to decide.`, sOpt);
  add(sold.exercised, 'sell', 'Your buyer commits', sellHdb ? 'From here your sale is firm.' : 'From here your sale is firm. Your lawyer holds this deposit until completion.', sellHdb ? sDep - sOpt : 0);
  if (sellHdb) add(sold.exercised + 7, 'sell', 'Send the resale application', 'You and your buyer each submit your part on the HDB resale portal.');
  add(sold.done, 'sell', 'Hand over your old home', `Your loan is repaid, CPF is returned, and the rest of the cash is yours${buyFirst && e.bridged ? ', after the bridging loan is repaid' : ''}.`, sl.cash - (sellHdb ? sDep : sOpt) - (buyFirst ? Math.max(0, e.bridged - sl.cpfBack) : 0), [['cpf', Math.max(0, sl.cpfBack - bridged)], ['repaid', -n0(st.home.loan) - bridged]]);
  }
  add(bought.from, 'buy', 'Start viewing homes', 'Shortlist homes within your budget. Ask for past sale prices nearby.');
  add(bought.found, 'buy', 'Pay the option fee', `This reserves the home for ${option(buyHdb)} days. You lose it if you walk away.`, -bOpt);
  add(bought.exercised, 'buy', 'Commit to buy (exercise the option)', 'Have your loan approved in writing before this day.', -(bDep - bOpt));
  add(bought.exercised + S.dutyDays, 'buy', 'Pay stamp duty', `Due within ${S.dutyDays} days${e.absd ? '. Includes ABSD' : ''}. Plan to pay it in cash first.${e.cpfFees >= 1 ? ' Your CPF then pays back what it can when you get the keys.' : ''} Ask your lawyer if CPF can pay it directly.`, -duty);
  const later = e.reno + e.move, atKeys = Math.round(e.cash - bDep - duty - later - e.rent);
  add(bought.done, 'buy', 'Get the keys to your new home', atKeys < 0 ? 'CPF pays back part of the deposit or stamp duty you paid earlier.' : 'Pay the rest of the downpayment and fees. Your loan starts.', -atKeys, [['cpf', -e.cpfUsed], ['loan', -e.L], ['bridge', -bridged], ['grant', -grantUsed]]);
  if (only && e.rent) { add(bought.done, 'both', 'Keep renting while you renovate', `${e.rentMonths} months of rent, shown here in one sum. Check your lease for the notice you must give.`, -e.rent); }
  else if (t.gapDays > 7 && e.rent) add(sold.done, 'both', 'Rent a place until your home is ready', `${e.rentMonths} months at $${rentOf(st, S).toLocaleString('en-SG')}, shown here in one sum. You chose this.`, -e.rent);
  else if (t.gapDays > 7) add(sold.done, 'both', 'Stay with family', `About ${plural(t.gapMonths, 'month')}, until your new home is ready. No rent is counted.`);
  add(t.moveIn, 'both', 'Move in', e.reno > 0 ? `Your $${e.reno.toLocaleString('en-SG')} renovation budget is spent by now${e.move ? ', and the movers are paid' : ''}.` : e.move ? 'Movers are paid.' : '', -later);
  const deadline = e.absdRefund ? addMonths(addDays(start, bought.exercised), S.absdMonths) : null;
  if (deadline) steps.push({ date: deadline, side: 'both', title: 'Last day to sell your old home and get ABSD back', detail: `$${e.absdRefund.toLocaleString('en-SG')} is at stake. There are no extensions.`, cash: 0, pays: [] });
  if (buyFirst && buyHdb) steps.push({ date: addMonths(addDays(start, bought.done), S.absdMonths), side: 'both', title: 'Last day to sell your old home under HDB rules', detail: 'HDB wants your old home sold within 6 months of getting your new keys.', cash: 0, pays: [] });
  const late = !!deadline && !!sold && addDays(start, sold.exercised) > deadline;
  if (buyFirst && e.absdRefund && !late) add(sold.done + 42, 'both', 'ABSD refund arrives', 'About 6 weeks after your sale is stamped, if you meet every condition.', e.absdRefund);
  steps.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));

  let cash = n0(st.money.savings), low = cash, lowDate = start; // cash on hand through the move
  for (const s of steps) { cash += s.cash; s.balance = cash; if (cash < low) { low = cash; lowDate = s.date; } }
  const on = n => addDays(start, n);
  // Bars for the picture of the timeline.
  const spans = [...(sold ? [['Sell', on(sold.from), on(sold.done), 'sell']] : []), ['Buy', on(bought.from), on(bought.done), 'buy'],
    ...(e.reno > 0 ? [['Renovate', on(bought.done), on(t.moveIn), 'reno']] : []), ...(!sold ? [] : t.gapDays > 0 ? [['Stay elsewhere', on(sold.done), on(t.moveIn), 'gap']] : bought.done < sold.done ? [['Own both homes', on(bought.done), on(sold.done), 'gap']] : [])];
  return { steps, spans, low, lowDate, gapDays: t.gapDays, gapMonths: t.gapMonths, moveIn: on(t.moveIn), deadline, late, overlapDays: sold ? Math.max(0, sold.done - bought.done) : 0, deal: e };
}

const RANK = { hdb: 0, ec: 1, condo: 2, landed: 3 };
// up / same / down compared with the home being sold. A grander type in a much smaller size is a swap, not an upgrade. A smaller home that costs more is a swap too.
function direction(h, now) {
  const d = byKind(h, now);
  return d === 'down' && n0(h.price) > n0(now.price) && n0(h.sqft) > 0.6 * n0(now.sqft) ? 'same' : d;
}
function byKind(h, now) {
  const a = RANK[h.type], b = RANK[now.type], size = n0(h.sqft) / Math.max(1, n0(now.sqft)) - 1;
  if (a > b) return size < -0.4 ? 'down' : size < -0.2 ? 'same' : 'up';
  if (a < b) return size > 0.4 ? 'up' : size > 0.2 ? 'same' : 'down';
  return size > 0.1 ? 'up' : size < -0.1 ? 'down' : 'same';
}

function warnings(st, S, today) {
  const h = st.home, out = [], ps = people(st), add = (level, text) => out.push({ level, text }), only = buyOnly(st);
  if (only && st.now.live === 'own' && st.now.own === 'hdb') add('warn', ps.some(p => p.cit === 'SC') ? `You must have lived in your HDB flat for ${S.mop} years before you can buy a private home and keep the flat.` : 'Permanent Residents must sell their HDB flat within 6 months of buying a private home.');
  const free = h.bought && addYears(h.bought, S.mop);
  if (!only && (h.type === 'hdb' || h.type === 'ec') && free && st.plan.start < free && saleDate(st, S) < free) {
    out.push({ level: 'bad', start: free, text: `You usually must live in an HDB flat or EC for ${S.mop} years before selling. Based on your purchase date, that is ${addYears(h.bought, S.mop)}. Check the exact date with HDB, because it counts from key collection.` });
  }
  if (!only && !h.bought) add('bad', "Add your purchase date. Selling within 4 years of buying can mean seller's stamp duty of up to 16% of the price, which is not counted yet.");
  for (const type of ['hdb', 'landed']) { const no = cannotBuy(type, st, S); if (no) add('warn', no + '.'); }
  const pay = sum(ps.map(income)), cap = st.couple ? S.hdbIncomeFamily : S.hdbIncomeSingle;
  if (['both', 'one'].includes(st.plan.firstTimer) && ps.some(p => p.cit === 'SC') && !cannotBuy('hdb', st, S) && !hadPrivate(st) && pay > cap) add('info', `Your pay is above the $${cap.toLocaleString('en-SG')} a month limit for first-timer HDB grants, so none are counted.`);
  if (st.couple && ps.every(p => p.cit !== 'SC') && ps.some(p => p.cit === 'SPR')) add('warn', 'Permanent Residents buying an HDB resale flat need to have held PR status for 3 years.');
  if (!only && ps.some(p => n0(p.age) >= S.cpfAge)) add('warn', 'From age 55, CPF returned from your sale tops up your Retirement Account first. Enter how much yours is short by, so we do not count that money twice.');
  return out;
}

if (typeof module !== 'undefined') module.exports = { buyOnly, decide, saleDate, warnings, direction, grantsFor, resolve, packKey, payments, packRate, pmt, loanFor, tiered, bsd, addYears, ssdPct, absdPct, leaseShare, takeHome, oaMonthly, loanAgeOf, sale, running, nowMonthly, hdbLoanAllowed, keepAside, cannotBuy, renoOf, moveOf, rentOf, schedule, planRate, ssdDrop, evaluate, budget, timing, judge, incomeTax, timeline, movePlan, addDays, addMonths, lenderCosts, people };
