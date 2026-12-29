// Run: node test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { checkCpfShare, districtPrices, parseAbsdMonths, parseBrs, parseCpfRate, parseGrants, parseGst, parseIncomeTax, parseLoanRules, parseRelief, parsePropertyTax, parseRate, parseSora, parseStampDuty } from './update.mjs';
const require = createRequire(import.meta.url);
const C = require('./calc.js'), P = require('./parse.js'), { SETTINGS } = require('./settings.js');
const load = (f, name) => vm.runInNewContext(readFileSync(new URL(f, import.meta.url), 'utf8') + ';' + name, {});
const MARKET = load('data.js', 'MARKET'), SALES = load('areas.js', 'HDB_SALES'), GURU = existsSync(new URL('listings.js', import.meta.url)) ? load('listings.js', 'GURU_LISTINGS') : { rows: [] };

// Fixed rates, so these tests check the maths and keep passing when live rates change.
const fixed = { ...structuredClone(MARKET), rules: {},
  bsd: [[180000, 1], [180000, 2], [640000, 3], [500000, 4], [1500000, 5], [null, 6]],
  absd: { SC: [0, 20, 30], SPR: [5, 30, 35], FR: [60, 60, 60] },
  ssd: [{ from: '2017-03-11', to: '2025-07-03', bands: [[1, 12], [2, 8], [3, 4]] }, { from: '2025-07-04', to: null, bands: [[1, 16], [2, 12], [3, 8], [4, 4]] }],
  incomeTax: [[20000, 0], [10000, 2], [10000, 3.5], [40000, 7], [40000, 11.5], [40000, 15], [40000, 18], [40000, 19], [40000, 19.5], [40000, 20], [180000, 22], [500000, 23], [null, 24]],
  propertyTax: [[12000, 0], [28000, 4], [10000, 6], [25000, 10], [10000, 14], [15000, 20], [40000, 26], [null, 32]],
  propertyTaxOther: [[30000, 12], [15000, 20], [15000, 28], [null, 36]],
  sora: { '1M': 1.5, '3M': 1.4, '6M': 1.3 }, hdbRate: 2.6, mortgageDuty: { pct: 0.4, cap: 500 }, leaseDutyPct: 0.4,
  hdbRent: { by: { '4 ROOM': 3300, 'TAMPINES|4 ROOM': 3500 } }, hdbAv: { year: 2025, av: { '1 or 2 Room': 9000, '3 Room': 13200, '4 Room': 17280, '5 Room': 18240, 'Executive & Others': 18900 } } };
const S = C.resolve(SETTINGS, fixed);
const TODAY = '2026-12-29';
const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const base = () => ({
  home: { type: 'hdb', flat: '4 ROOM', town: 'TAMPINES', price: 640000, sqft: 990, lease: 65, bought: '2016-05-20', loan: 180000, rate: 2.6, years: 15, lockIn: false, clawback: 0, otherSell: 0, fee: null },
  couple: true, married: true,
  people: [{ age: 38, cit: 'SC', fixed: 7000, variable: 0, oa: 40000, cpfUsed: 100000, frsGap: 0, retire: 65, takeHome: null }, { age: 36, cit: 'SC', fixed: 5000, variable: 0, oa: 30000, cpfUsed: 80000, frsGap: 0, retire: 65, takeHome: null }],
  money: { savings: 80000, spending: 4000, debts: 0, debtYears: 0, keep: null, extra: 800, otherHomes: 0, otherLoans: 0 },
  plan: { lender: 'bank', years: null, rate: null, reno: 50000, move: 3000, rentMonths: 0, rent: 3500, stay: 'rent', parents: 'no', cov: 0 },
});
const edit = f => { const s = base(); f(s); return s; };
const tests = {
  "buyer's stamp duty at every step": () => {
    for (const [p, d] of [[180000, 1800], [360000, 5400], [1000000, 24600], [1500000, 44600], [3000000, 119600], [4000000, 179600]]) assert.equal(C.bsd(p, S), d);
  },
  "seller's stamp duty changes on the right day": () => {
    const f = (a, b) => C.ssdPct(a, b, S);
    assert.equal(f('2025-07-04', '2026-07-03'), 16); assert.equal(f('2025-07-04', '2026-07-04'), 12);
    assert.equal(f('2025-07-07', '2029-07-06'), 4); assert.equal(f('2025-07-07', '2029-07-07'), 0); // IRAS example
    assert.equal(f('2025-07-03', '2026-12-29'), 8); assert.equal(f('2024-02-29', '2025-02-27'), 12);
    assert.equal(f('2016-05-20', TODAY), 0);
  },
  'ABSD by buyer, and who gets it back': () => {
    const a = (f, mode, type) => C.absdPct(edit(f), S, mode, type);
    assert.deepEqual(a(() => {}, 'sell', 'condo'), { pct: 0, refund: 0 });
    assert.deepEqual(a(() => {}, 'buy', 'condo'), { pct: 20, refund: 20 });
    assert.deepEqual(a(() => {}, 'buy', 'hdb'), { pct: 0, refund: 0 });
    assert.deepEqual(a(s => { s.married = false; }, 'buy', 'condo'), { pct: 20, refund: 0 });
    assert.deepEqual(a(s => { s.people[1].cit = 'SPR'; }, 'sell', 'condo'), { pct: 0, refund: 0 });      // SC + PR spouses, no home
    assert.deepEqual(a(s => { s.people[1].cit = 'SPR'; }, 'buy', 'condo'), { pct: 30, refund: 30 });      // IRAS FAQ example
    assert.deepEqual(a(s => { s.couple = false; s.people[0].cit = 'SPR'; }, 'buy', 'hdb'), { pct: 5, refund: 0 }); // IRAS FAQ: PR downgrading to HDB
    assert.deepEqual(a(s => { s.couple = false; }, 'buy', 'condo'), { pct: 20, refund: 0 });
    assert.equal(a(s => { s.money.otherHomes = 1; }, 'buy', 'condo').pct, 30);
  },
  'second-home property tax reads the current table, not an expired one': () => {
    const page = 'Non-owner-occupier residential tax rates\nAnnual Value ($) | Effective 1 Jan 2024 | \nFirst 30,000\nNext $15,000\n | 12%\n20%\n | \nNext $15,000\n | -\n28%\n | \nAbove $60,000\n | -\n36%\n | \nHistorical Non-Owner-Occupier Residential Tax Rates\nNon-Owner-Occupier Residential Tax Rates (Effective 1 Jan 2023 to 31 Dec 2023)\nFirst $30,000 | 11%\nAbove $60,000 | 27%';
    const bands = parsePropertyTax(page, true); assert.deepEqual(bands, [[30000, 12], [15000, 20], [15000, 28], [null, 36]]);
    near(C.tiered(36000, bands), 4800, 0.01); // IRAS Example 3
  },
  'property tax matches the IRAS worked example ($84,000 annual value = $5,480)': () => { near(C.tiered(84000, S.propertyTax), 5480, 0.01); near(C.tiered(36000, S.propertyTax), 960, 0.01); },
  'people are never offered a home they may not buy': () => {
    const no = (f, type) => C.cannotBuy(type, edit(f), S);
    assert.match(no(s => { s.couple = false; s.people[0].cit = 'SPR'; }, 'hdb'), /Permanent Resident buying alone/); assert.equal(no(s => { s.couple = false; s.people[0].cit = 'SPR'; }, 'condo'), '');
    assert.match(no(s => { s.couple = false; s.people[0].age = 34; }, 'hdb'), /35/); assert.equal(no(s => { s.couple = false; }, 'hdb'), '');
    assert.match(no(s => { s.people.forEach(p => { p.cit = 'FR'; }); }, 'hdb'), /Foreigners/); assert.equal(no(s => { s.people[1].cit = 'FR'; }, 'hdb'), '');
    assert.match(no(s => { s.married = false; s.people[1].age = 30; }, 'hdb'), /Unmarried/); assert.match(no(s => { s.people.forEach(p => { p.cit = 'SPR'; }); }, 'landed'), /approval/);
    const st = edit(s => { s.couple = false; s.people[0].cit = 'SPR'; }), sale = C.sale(st, S, TODAY);
    assert.equal(C.budget({ type: 'hdb', flat: '4 ROOM', lease: 70, sqft: 990 }, st, S, { sale, level: 'max' }).price, 0);
  },
  'comfortable means pay and savings really cover it': () => {
    const st = edit(s => { s.people = [{ ...s.people[0], age: 63, fixed: 3000, cpfUsed: 0 }, { ...s.people[1], age: 62, fixed: 0, cpfUsed: 0 }]; s.home.loan = 0; s.home.price = 900000; s.money.savings = 200000; s.money.spending = 3000; }), sale = C.sale(st, S, TODAY);
    const h = { type: 'hdb', flat: '4 ROOM', lease: 70, sqft: 990 }, b = C.budget(h, st, S, { sale, level: 'comfort' });
    assert.ok(b.price < 900000); assert.ok(b.at.cashLeft > 100000);
    const t = C.timeline({ kind: 'move', home: { ...h, price: b.price }, deal: b.at }, st, S, sale); assert.ok(!t.broke || t.broke > 8, 'broke in year ' + t.broke);
  },
  'a small gap between pay and spending is judged by savings, not refused outright': () => {
    const st = edit(s => { s.people = [{ ...s.people[0], fixed: 1800 }, { ...s.people[1], fixed: 0 }]; s.money.savings = 3000; s.money.spending = 1700; s.money.extra = 1200; }), sale = C.sale(st, S, TODAY);
    const b = sqft => C.budget({ type: 'hdb', flat: '4 ROOM', lease: 70, sqft }, st, S, { sale, level: 'comfort' });
    assert.ok(Math.abs(b(1087).price - b(1270).price) < 40000, `${b(1087).price} against ${b(1270).price}`); assert.ok(b(1087).at.cashLeft >= b(1087).at.reserve - 2);
  },
  'rules the reviews caught': () => {
    const keep = edit(s => { s.money.otherHomes = 1; }); assert.match(C.cannotBuy('hdb', keep, S), /keep another home/); assert.match(C.hdbLoanAllowed(keep, S), /another home/);
    const pr = edit(s => { s.people.forEach(p => { p.cit = 'SPR'; }); s.plan.parents = 'with'; }); assert.equal(C.evaluate({ type: 'hdb', flat: '4 ROOM', price: 600000, lease: 70, sqft: 990 }, pr, S, { sale: C.sale(pr, S, TODAY), level: 'max' }).grant, 0);
    const old = edit(s => { s.money.savings = 900000; }), e = C.evaluate({ type: 'hdb', flat: '4 ROOM', price: 900000, lease: 70, sqft: 990 }, old, S, { sale: C.sale(old, S, TODAY), level: 'max', mode: 'buy' });
    near(Math.min(e.cap, C.loanFor(12000 * 0.3 - C.nowMonthly(old, S).loan, 4, e.years)), e.cap);
    assert.deepEqual(C.ssdDrop('2025-07-04', '2026-07-05', S), { on: '2027-07-04', pct: 8 });
    const single = edit(s => { s.couple = false; s.people[0].age = 60; s.home.price = 1500000; }); assert.equal(C.absdPct(single, S, 'buy', 'condo', 900000).refund, 20); assert.equal(C.absdPct(single, S, 'buy', 'condo', 1600000).refund, 0);
    const slow = { ...S, sellDays: 200 }, st = edit(s => { s.money.savings = 900000; }), m = C.movePlan({ type: 'condo', price: 1000000, lease: 80, sqft: 900 }, st, slow, C.sale(st, S, TODAY), { start: '2027-01-04', mode: 'buy' });
    assert.ok(m.late && !m.steps.some(x => /refund arrives/.test(x.title)));
  },
  'agents\' wording does not change the facts': () => {
    const page = extra => `The Example\n8 Sample Road, 448872\nS$ 1.7M Negotiable\n3\nBeds\n2\nBaths\n1,001\nsqft\nProperty details\nCondominium for sale\n99-year lease\nTOP in 2016\n${extra}\nAbout this property\nGreat for HDB upgraders\nCheaper than freehold projects nearby\nIn a quiet landed estate`;
    const l = P.parsePaste(page('Great for HDB upgraders'), 2026, null).listings[0];
    assert.deepEqual([l.type, l.price, l.lease, l.district], ['condo', 1700000, 89, 15]);
    assert.equal(P.parsePaste('The Example\nS$ 900,000\n3\nBeds\n93 sqm\nProperty details\nCondominium', 2026, null).listings[0].sqft, 1001);
    assert.match(P.parsePaste('The Example\nS$ 900,000\nProperty details\nCondominium', 2026, null).problem, /not the size/);
  },
  'rent, renovation and movers count only when the person says so': () => {
    const st = edit(s => { s.plan.rent = null; s.plan.reno = null; s.plan.rentMonths = null; s.plan.move = null; }), sale = C.sale(st, S, TODAY);
    assert.equal(C.rentOf(st, S), 3500); assert.equal(C.renoOf({ sqft: 1200 }, st, S), 0);
    const h = { type: 'hdb', flat: '5 ROOM', price: 700000, lease: 80, sqft: 1200 }, e = C.evaluate(h, st, S, { sale, level: 'max' }), m = C.movePlan(h, st, S, sale, { start: '2027-01-04', mode: 'sell' });
    assert.equal(e.rentMonths, m.gapMonths); assert.equal(e.rent, m.gapMonths * 3500); assert.ok(e.upfront.some(u => /Rent between/.test(u[0])));
    assert.equal(C.evaluate(h, edit(s => { s.plan.rentMonths = 0; }), S, { sale, level: 'max' }).rent, 0);
  },
  'live search carries their own filters and nothing else': () => {
    const u = P.liveSearch({ type: 'hdb', towns: ['TAMPINES', 'PASIR RIS'], price: 986000, beds: 3, sqft: 900 });
    assert.equal(u, 'https://www.propertyguru.com.sg/property-for-sale?listingType=sale&propertyTypeGroup=H&maxPrice=990000&bedrooms=3&bedrooms=4&bedrooms=5&minSize=900&hdbEstate=24&hdbEstate=17');
    assert.match(P.liveSearch({ type: 'condo', districts: [9, 18, 18], price: 1291000 }), /maxPrice=1300000&districtCode=D09&districtCode=D18$/);
  },
  'rules are read from official pages, and a changed page is never guessed at': () => {
    const ms = 'x\nYour monthly loan instalment must not exceed 30% of your gross monthly income. not exceed the TDSR threshold of 55%.\nNone\n | 75% or 55%\n | 5% (for LTV of 75%), 10% (for LTV of 55%)\n | \n1\n | 45% or 25%\n | 25%\n | \n2 or more\n | 35% or 15%\n | 25%\n | \nApply the lowest LTV limit if the loan tenure exceeds 30 years (or 25 years for HDB flats) or the loan period extends beyond the borrower\'s age of 65 years.\nWith an HDB loan, you may borrow up to 75% of the price. Pegged at 0.1% above the prevailing CPF interest rate';
    const loan = parseLoanRules(ms), typed = Object.assign({}, ...Object.values(SETTINGS).map(g => g.items));
    for (const [k, v] of Object.entries(loan)) assert.deepEqual(v, typed[k].v, k);
    assert.deepEqual(parseLoanRules(ms.replace('45% or 25%', '40% or 20%')).ltv, [75, 40, 35]);
    assert.throws(() => parseLoanRules(ms.replace('45% or 25%', 'lower'))); assert.throws(() => parseLoanRules(ms.replace('75% or 55%', '15% or 55%')));
    assert.equal(parseCpfRate('Ordinary Account interest rate\nInterest rate from 1 January 2027 to 31 March 2027: 2.75% per annum').cpfRate, 2.75);
    const sums = 'Your BRS is\n | Your FRS is\n | |\n2026\n | $110,200\n | $220,400\n | |\n2027\n | $114,100\n | $228,200\n';
    assert.equal(parseBrs(sums, '2026-06-01').brs, 110200); assert.equal(parseBrs(sums, '2026-12-29').brs, 114100); assert.throws(() => parseBrs(sums, '2027-12-29'));
    const share = (year, x) => `Contribution rates from 1 January ${year}\n55 and below\n | 17\n | 20\n | 37\nAbove 55 to 60\n | 16\n | ${x}\n | 35\nAbove 60 to 65\n | 12.5\n | 13\n | 25\nAbove 65 to 70\n | 9\n | 7.5\n | 16.5\nAbove 70\n | 7.5\n | 5\n | 12.5\n`;
    checkCpfShare(share(2026, 18), typed); checkCpfShare(share(2027, 19), typed); assert.throws(() => checkCpfShare(share(2028, 20), typed), /update ownPct/);
    const grants = '\nEligible for up to $120,000 in EHG\nMonthly household income ceiling: $9,000*\nMarried couples/ families\n |\n $30,000\n |\n $20,000\n |';
    assert.deepEqual(parseGrants(grants, typed), { grantWith: 30000, grantNear: 20000 }); assert.throws(() => parseGrants(grants.replace('120,000', '130,000'), typed), /update ehg/);
    assert.equal(parseGst('The current GST rate in Singapore is 9%.').gst, 9); assert.equal(parseAbsdMonths('is sold within 6 months after').absdMonths, 6);
    assert.deepEqual(parseRelief('Below 55\n | $1,000\n | \n55 to 59\n | $6,000\n | \n60 and above\n | $8,000').relief, [1000, 6000, 8000]);
    for (const f of [parseLoanRules, parseCpfRate, parseGst, parseRelief, parseAbsdMonths]) assert.throws(() => f('a page that changed its layout'));
    const live = C.resolve(SETTINGS, { ...fixed, rules: { tdsr: 50 } }); assert.equal(live.tdsr, 50); assert.equal(live.msr, 30);
  },
  'income tax matches the IRAS table totals': () => {
    for (const [pay, tax] of [[40000, 550], [80000, 3350], [120000, 7950], [200000, 21150], [320000, 44550], [1000000, 199150]]) near(C.tiered(pay, S.incomeTax), tax, 0.01);
    near(C.incomeTax({ age: 38, cit: 'SC', fixed: 7000 }, S), C.tiered(7000 * 0.8 * 12 - 1000, S.incomeTax), 0.01);
    assert.throws(() => parseIncomeTax('a page that changed its layout'));
  },
  'comfortable never means a loan into retirement': () => {
    for (const age of [35, 45, 58]) for (const type of ['hdb', 'condo']) {
      const st = edit(s => { s.people.forEach(p => { p.age = age; }); s.money.extra = 5000; }), sale = C.sale(st, S, TODAY);
      const b = C.budget({ type, flat: '5 ROOM', lease: 90, sqft: 1000 }, st, S, { sale, level: 'comfort' });
      if (b.price) assert.ok(b.at.L === 0 || age + b.at.years <= 65);
    }
  },
  'upgrade means better for a similar size': () => {
    const now = { type: 'hdb', sqft: 1000 };
    assert.equal(C.direction({ type: 'condo', sqft: 500 }, now), 'down'); assert.equal(C.direction({ type: 'condo', sqft: 750 }, now), 'same');
    assert.equal(C.direction({ type: 'condo', sqft: 950 }, now), 'up'); assert.equal(C.direction({ type: 'hdb', sqft: 1300 }, now), 'up');
    assert.equal(C.direction({ type: 'hdb', sqft: 1000 }, { type: 'condo', sqft: 1000 }), 'down');
    assert.equal(C.direction({ type: 'hdb', sqft: 700, price: 1170000 }, { type: 'hdb', sqft: 1000, price: 660000 }), 'same');
  },
  'loan payment and its reverse': () => {
    near(C.pmt(400000, 3, 25), 1896.85, 0.01); near(C.pmt(400000, 4, 25), 2111.35, 0.01); // published by interest.sg
    near(C.loanFor(C.pmt(500000, 4, 25), 4, 25), 500000, 0.01); near(C.pmt(120000, 0, 10), 1000, 0.01);
  },
  'CPF share matches CPF Board and MND examples': () => {
    const share = (age, lease) => C.leaseShare(lease, edit(s => { s.couple = false; s.people[0].age = age; }), S);
    for (const [age, lease, want] of [[25, 65, 0.9], [25, 55, 0.7], [25, 75, 1], [45, 50, 1], [25, 60, 0.8], [35, 50, 0.75], [45, 40, 2 / 3], [35, 20, 0], [30, 999, 1]]) near(share(age, lease), want, 1e-9);
  },
  'sale adds up, line by line': () => {
    const r = C.sale(base(), S, TODAY);
    near(r.cash, 640000 - 180000 - 180000 - 640000 * 0.02 * 1.09 - 1800 - 80, 0.01);
    assert.ok(!r.lines.some(l => /stamp duty/.test(l[0]))); near(r.lines.reduce((t, l) => t + l[1], 0), r.cash, 0.01);
    near(r.oaAfter[0], 140000); near(r.oaAfter[1], 110000);
  },
  'sale that cannot cover the loan and CPF': () => {
    const r = C.sale(edit(s => { s.home.price = 300000; }), S, TODAY);
    assert.equal(r.cpfBack, 120000); assert.equal(r.cpfShort, 60000); assert.ok(r.cash < 0);
    near(r.oaAfter[0] + r.oaAfter[1], 70000 + 120000);
    const under = C.sale(edit(s => { s.home.price = 150000; }), S, TODAY);
    assert.equal(under.cpfBack, 0); near(under.cash, -30000 - 150000 * 0.0218 - 1880, 0.01);
  },
  'from 55, returned CPF fills the Retirement Account first': () => {
    const r = C.sale(edit(s => { s.people[0].age = 56; s.people[0].frsGap = 60000; }), S, TODAY);
    near(r.oaAfter[0], 40000 + 100000 - 60000);
  },
  'every purchase balances: money in = money out': () => {
    for (const type of ['hdb', 'condo', 'landed']) for (const price of [300000, 700000, 1200000, 2500000]) for (const mode of ['sell', 'buy']) for (const lender of ['bank', 'hdb']) {
      const st = edit(s => { s.plan.lender = lender; s.plan.parents = 'near'; s.plan.cov = 10000; }), sale = C.sale(st, S, TODAY);
      const e = C.evaluate({ type, flat: '5 ROOM', price, lease: 60, sqft: 1100 }, st, S, { sale, mode, level: 'max' });
      const spent = price + e.upfront.reduce((t, l) => t + l[1], 0) - (type === 'hdb' ? 10000 : 0);
      const paid = e.L + e.cpfUsed + e.cash + e.bridged + e.grant;
      if (e.L + e.minCash + e.grant <= price) near(paid, spent, 2);
      assert.ok(e.cpfUsed <= e.oa + 0.01 && e.oaLeft >= -0.01);
      assert.ok(e.L <= e.cap + 1);
    }
  },
  'bank limits: 75% loan, 5% cash, income tests': () => {
    const st = base(), sale = C.sale(st, S, TODAY);
    const e = C.evaluate({ type: 'condo', price: 2000000, lease: 90, sqft: 1000 }, st, S, { sale, level: 'max' });
    assert.equal(e.ltv, 75); assert.equal(e.minCash, 100000); assert.equal(e.capBy, 'tdsr');
    near(e.cap, C.loanFor(12000 * 0.55, 4, e.years));
    const h = C.evaluate({ type: 'hdb', flat: '5 ROOM', price: 2000000, lease: 90, sqft: 1200 }, st, S, { sale, level: 'max' });
    assert.equal(h.capBy, 'msr'); near(h.cap, C.loanFor(12000 * 0.3, 4, h.years));
    const long = C.evaluate({ type: 'condo', price: 1000000, lease: 90, sqft: 1000 }, edit(s => { s.plan.years = 34; }), S, { sale, level: 'max' });
    assert.equal(long.ltv, 55);
    const buy = C.evaluate({ type: 'condo', price: 1000000, lease: 90, sqft: 1000 }, st, S, { sale, level: 'max', mode: 'buy' });
    assert.equal(buy.ltv, 45); assert.equal(buy.absd, 200000);
  },
  'variable income counts at 70%': () => {
    const st = edit(s => { s.people[0].variable = 1000; }), sale = C.sale(st, S, TODAY);
    const e = C.evaluate({ type: 'condo', price: 3000000, lease: 90, sqft: 1000 }, st, S, { sale, level: 'max' });
    near(e.cap, C.loanFor(12700 * 0.55, 4, e.years));
  },
  'budget is the last price that passes, at all three levels': () => {
    for (const st of [base(), edit(s => { s.people[0].fixed = 15000; }), edit(s => { s.money.savings = 5000; s.money.keep = 0; }), edit(s => { s.people[0].age = 60; s.people[1].age = 58; })]) {
      const sale = C.sale(st, S, TODAY), got = [];
      for (const level of ['comfort', 'stretch', 'max']) for (const type of ['hdb', 'condo']) {
        const kind = { type, flat: '5 ROOM', lease: 80, sqft: 1100 }, b = C.budget(kind, st, S, { sale, level });
        if (b.price) { assert.ok(C.evaluate({ ...kind, price: b.price }, st, S, { sale, level }).ok); assert.ok(!C.evaluate({ ...kind, price: b.price + 1000 }, st, S, { sale, level }).ok); assert.ok(b.why.length); }
        got.push(b.price);
      }
      assert.ok(got[0] <= got[2] && got[2] <= got[4], 'comfort <= stretch <= max'); assert.ok(got[1] <= got[3] && got[3] <= got[5]);
    }
  },
  'comfortable means within today + the extra, and savings kept': () => {
    const st = base(), sale = C.sale(st, S, TODAY), b = C.budget({ type: 'condo', lease: 80, sqft: 1000 }, st, S, { sale, level: 'comfort' });
    assert.ok(b.at.pocketTop <= C.nowMonthly(st, S).pocket + 800 + 1); assert.ok(b.at.cashLeft >= 24000 - 1);
    const more = C.budget({ type: 'condo', lease: 80, sqft: 1000 }, edit(s => { s.money.extra = 1500; }), S, { sale, level: 'comfort' });
    assert.ok(more.price > b.price);
  },
  'staying with family adds no rent, and the plan says so': () => {
    const run = stay => { const st = edit(s => { s.plan.rentMonths = null; s.plan.stay = stay; s.plan.start = TODAY; }); return C.movePlan({ type: 'condo', price: 900000, sqft: 800, lease: 90 }, st, S, C.sale(st, S, TODAY), { start: TODAY, mode: 'sell' }); };
    const home = run('family'), rent = run('rent'), text = m => m.steps.map(s => s[2] ?? s.title ?? '').join('|');
    assert.equal(home.deal.rent, 0); assert.ok(rent.deal.rent > 0); near(home.low - rent.low >= 0 ? 1 : 0, 1, 0);
    assert.ok(JSON.stringify(home.steps).includes('No rent is counted')); assert.ok(!JSON.stringify(home.steps).includes('temporary'));
  },
  'every dated step says which pocket pays, even deadlines': () => {
    const st = edit(s => { s.plan.start = TODAY; s.money.savings = 900000; }), sale = C.sale(st, S, TODAY);
    for (const type of ['hdb', 'condo']) for (const mode of ['sell', 'buy']) for (const s of C.movePlan({ type, flat: '4 ROOM', price: 900000, sqft: 900, lease: 80 }, st, S, sale, { start: TODAY, mode }).steps) assert.ok(Array.isArray(s.pays), s.title);
  },
  'buying first is judged the same way on every page': () => {
    const st = edit(s => { s.plan.start = TODAY; }), sale = C.sale(st, S, TODAY), h = { type: 'condo', price: 1100000, sqft: 900, lease: 90 }, rank = { comfort: 0, stretch: 1, max: 2, no: 3 };
    assert.ok(rank[C.decide(h, st, S, sale, 'buy').level] >= rank[C.decide(h, st, S, sale, 'sell').level]);
  },
  'no income, no savings: no crash and no budget': () => {
    const st = edit(s => { s.people.forEach(p => { p.fixed = 0; p.oa = 0; p.cpfUsed = 0; }); s.money.savings = 0; s.home.price = 180000; });
    const sale = C.sale(st, S, TODAY);
    assert.equal(C.budget({ type: 'condo', lease: 80, sqft: 700 }, st, S, { sale, level: 'max' }).price, 0);
  },
  'HDB loan: only the $5,000 deposit is cash, lower limit on short leases, blocked for private owners': () => {
    const st = edit(s => { s.plan.lender = 'hdb'; }), sale = C.sale(st, S, TODAY);
    const e = C.evaluate({ type: 'hdb', flat: '5 ROOM', price: 900000, lease: 50, sqft: 1200 }, st, S, { sale, level: 'max' });
    assert.ok(e.hdbLoan); assert.equal(e.minCash, 5000); near(e.ltv, 75 * 30 / 39, 0.01); assert.ok(e.years <= 25);
    assert.match(C.hdbLoanAllowed(edit(s => { s.home.type = 'condo'; }), S), /private/);
    assert.match(C.hdbLoanAllowed(edit(s => { s.people[0].fixed = 12000; }), S), /ceiling/);
  },
  'future: loan ends on time, and nothing appears from nowhere': () => {
    const st = base(), sale = C.sale(st, S, TODAY);
    const stay = C.timeline({ kind: 'stay' }, st, S, sale);
    assert.equal(stay.rows.length, 26); near(stay.rows[15].loan, 0, 0.5); assert.ok(stay.rows[14].loan > 0);
    near(stay.rows[0].worth, 640000 - 180000 + 80000 + 70000);
    const paid = stay.rows.slice(1, 16).reduce((t, r) => t + r.due - r.interest, 0); near(paid, 180000, 1);
    const y1 = stay.rows[1];
    near(y1.savings, 80000 * 1.01 + y1.earn - y1.out, 0.01);
    near(y1.oa, 70000 * 1.025 + 12 * (7000 * 0.21 + 5000 * 0.21) - y1.fromCpf, 0.01);
    const worse = C.timeline({ kind: 'stay' }, st, S, sale, { events: [{ year: 2, once: -50000, monthly: -1000, years: 3 }] });
    near(stay.rows[2].savings - worse.rows[2].savings, 62000, 0.01);
    assert.ok(C.timeline({ kind: 'stay' }, st, S, sale, { stress: { jobLoss: true } }).rows[1].savings < y1.savings);
  },
  'move plan: dates in order, money ends where the purchase says it should': () => {
    assert.equal(C.addMonths('2026-08-31', 6), '2027-02-28');
    for (const from of ['hdb', 'condo']) for (const type of ['hdb', 'condo']) for (const mode of ['sell', 'buy']) {
      const st = edit(s => { s.home.type = from; s.money.savings = 600000; s.plan.rentMonths = 2; }), sale = C.sale(st, S, TODAY);
      const m = C.movePlan({ type, flat: '5 ROOM', price: 900000, lease: 80, sqft: 1100 }, st, S, sale, { start: '2027-01-04', mode });
      m.steps.forEach((x, i) => assert.ok(!i || x.date >= m.steps[i - 1].date));
      const end = m.steps.at(-1).balance, d = m.deal;
      near(end, d.cashLeft + (mode === 'buy' ? sale.cash - Math.max(0, d.bridged - sale.cpfBack) + d.absdRefund : 0), 5);
      const keys = m.steps.find(x => /Get the keys/.test(x.title)).date, handover = m.steps.find(x => /Hand over/.test(x.title)).date;
      if (mode === 'sell') { assert.ok(keys >= handover); assert.ok(m.gapDays >= 60); }
      assert.equal(!!m.deadline, mode === 'buy' && type === 'condo');
    }
  },
  'every published bank package can be priced': () => {
    const st = base(), all = C.lenderCosts(900000, 25, { type: 'hdb' }, st, C.resolve(SETTINGS, MARKET), MARKET.lenders);
    assert.ok(all.length >= 5);
    for (const l of all) { assert.ok(l.pay1 > 0 && l.total > l.interest5 && l.interest5 > 0, l.pack); }
    const flat = C.lenderCosts(400000, 25, { type: 'hdb' }, st, S, []).find(l => l.bank === 'HDB');
    near(flat.pay1, C.pmt(400000, 2.6, 25), 0.01); near(flat.total, C.pmt(400000, 2.6, 25) * 300 - 400000, 0.5);
    assert.ok(!C.lenderCosts(900000, 25, { type: 'condo' }, st, S, MARKET.lenders).some(l => l.hdbOnly || l.bank === 'HDB'));
    assert.ok(!all.some(l => /to S\$799,999/.test(l.pack)));
  },
  'bank rate wording becomes yearly rates': () => {
    assert.deepEqual(parseRate('2.05% p.a. in year 1, 3M SORA + 0.40% in years 2 and 3, 3M SORA + 0.75% thereafter'), [{ to: 1, base: null, pct: 2.05 }, { to: 3, base: '3M', pct: 0.4 }, { to: null, base: '3M', pct: 0.75 }]);
    assert.deepEqual(parseRate('3M Compounded SORA + 0.70% p.a. in years 1 to 2, + 0.80% in year 3, + 1.00% from year 4'), [{ to: 2, base: '3M', pct: 0.7 }, { to: 3, base: '3M', pct: 0.8 }, { to: null, base: '3M', pct: 1 }]);
    assert.deepEqual(parseRate('2.60% p.a.', '3-year fixed'), [{ to: 3, base: null, pct: 2.6 }]);
    assert.throws(() => parseStampDuty('a page that changed its layout'));
  },
  'PropertyGuru results page': () => {
    const t = `Buy\nRent\n98 HDB 5 Room Flats for Sale\nSome Agent\n16\n1\nS$ 850,000\n\nS$ 657.89 psf\n\n729 Tampines Street 71\n\n729 Tampines Street 71, Pasir Ris / Tampines\n\n4\n\n2\n\n1,292 sqft\n\nHDB Flat\n\n99-year Leasehold\n\nBuilt: 1996\n\n1.09 km (13 min) from DT32 Tampines MRT\nListed on Dec 27, 2026 (1d ago)\nContact\nWhatsApp\nAgent Two\n5.0\n(4)\n22\nS$ 1,720,000\nS$ 3,263.76 psf\nThe Example\n8 River Valley Close, Orchard / River Valley\n1\n1\n527 sqft\nCondominium\nFreehold\nBuilt: 2024\n620 m (7 min) from TE15 Great World MRT\nListed on Dec 26, 2026`;
    const { listings: [a, b], problem } = P.parsePaste(t, 2026, P.blockIndex(SALES.rows));
    assert.equal(problem, '');
    assert.deepEqual([a.type, a.flat, a.price, a.sqft, a.beds, a.baths, a.town, a.district], ['hdb', '5 ROOM', 850000, 1292, 4, 2, 'TAMPINES', 18]);
    assert.deepEqual([b.type, b.name, b.price, b.sqft, b.beds, b.lease, b.district], ['condo', 'The Example', 1720000, 527, 1, 999, 9]);
  },
  '99.co results page': () => {
    const t = `S$ 1 - S$ 2M\nVerified as real\n\nS$ 1,700,000\nS$ 2,507 psf\nExample Residences\n16 Siglap Link, 448872\n2 Beds\n1 Bath\n678 sqft\nApartment\nBuilt: 2021\n99 yrs\nTE 28\nSiglap MRT · 6 mins (469m)\nHigh Floor\nListed 6 hours ago by\nAgent\nCall\nS$ 1,470,000\nS$ 1,469 psf\nNEGO\nExample Gardens\n7 Siglap Road, 448909\n2 Beds\n2 Baths\n1,001 sqft\nCondo\nBuilt: 1986\n99 yrs`;
    const { listings: [a, b] } = P.parsePaste(t, 2026, null);
    assert.deepEqual([a.name, a.price, a.sqft, a.beds, a.baths, a.lease], ['Example Residences', 1700000, 678, 2, 1, 94]);
    assert.deepEqual([b.name, b.price, b.sqft, b.lease], ['Example Gardens', 1470000, 1001, 59]);
  },
  'one PropertyGuru listing ignores the similar homes below it': () => {
    const t = `Home\nBlk 729\n729 Tampines Street 71\nShow all media\nGallery\nOverview\nPrice History\n729 Tampines Street 71\n\n729 Tampines Street 71, Pasir Ris / Tampines\n\nS$ 850,000\n\n4\n\nBeds\n\n2\n\nBaths\n\n1,292\n\nsqft\n\nS$ 657.89\n\npsf\n\nCheck loan affordability est. S$ 2,535 / mo\nProperty details\n5I HDB for sale\nTOP in 1996\n99-year lease\nAbout this property\nS$ 212,500\nMore listings in this HDB\n730 Tampines Street 71\nS$ 710,000\n2\nBedrooms\nHDB Flat`;
    const { listings } = P.parsePaste(t, 2026, P.blockIndex(SALES.rows));
    assert.equal(listings.length, 1);
    assert.deepEqual([listings[0].name, listings[0].price, listings[0].sqft, listings[0].beds, listings[0].baths, listings[0].flat, listings[0].town], ['729 Tampines Street 71', 850000, 1292, 4, 2, '5 ROOM', 'TAMPINES']);
  },
  'bad pastes explain themselves': () => {
    assert.match(P.parsePaste('https://www.propertyguru.com.sg/listing/x-1', 2026).problem, /only the link/);
    assert.match(P.parsePaste('hello', 2026).problem, /could not find a price/); assert.match(P.parsePaste('  ', 2026).problem, /Nothing/);
  },
  'search links use addresses both sites accept': () => {
    const a = P.searchLinks({ type: 'hdb', flat: '5 ROOM', town: 'TAMPINES', price: 851000 });
    assert.equal(a.pg, 'https://www.propertyguru.com.sg/hdb-5-room-flat-for-sale/in-tampines/priced-under-900k-sgd');
    assert.equal(a.co, 'https://www.99.co/singapore/sale/hdb/5-room/tampines/price-under-900k');
    const b = P.searchLinks({ type: 'condo', district: 9, price: 1500000 });
    assert.equal(b.pg, 'https://www.propertyguru.com.sg/condo-for-sale/in-orchard-river-valley-d09/priced-under-2m-sgd');
    assert.equal(b.co, 'https://www.99.co/singapore/sale/condos-apartments/d9/price-under-2mil');
  },
  'CPF on bonuses stops at the yearly limit, and pay rises do not raise CPF past it': () => {
    const p = { age: 38, cit: 'SC', fixed: 7500, variable: 3000, takeHome: null };
    near(C.oaMonthly(p, S), 8500 * 0.21, 0.01); near(C.takeHome(p, S), 10500 - 1700, 0.01);
    near(C.takeHome({ ...p, fixed: 10000, variable: 0 }, S, 38, 1.5), 15000 - 1600, 0.01);
  },
  'a full HDB to condo move matches a separate hand calculation': () => {
    const s = edit(s => {
      Object.assign(s.home, { price: 680000, loan: 210000 }); Object.assign(s.money, { savings: 90000, keep: 30000, debts: 600 });
      Object.assign(s.people[0], { fixed: 7500, variable: 1000, oa: 60000, cpfUsed: 110000 }); Object.assign(s.people[1], { fixed: 5500, oa: 45000, cpfUsed: 80000 });
      Object.assign(s.plan, { reno: 40000, rentMonths: 3, rent: 3400, rate: 2.43 });
    }), h = { type: 'condo', price: 1450000, sqft: 1000, lease: 999, fee: 400 }, sl = C.sale(s, S, '2027-03-20'), e = C.evaluate(h, s, S, { sale: sl });
    near(sl.cash, 263296); near(e.L, 932044); near(e.pay, 3925.64, 0.02); near(e.cashLeft, 30000); near(e.monthly, 4548.82, 0.02); near(e.fees, 100340);
    assert.equal(C.budget(h, s, S, { sale: sl }).price, 1870000);
  },
  'buying without selling: nothing is sold, and today is rent, not a mortgage': () => {
    const buyer = (f = () => {}) => edit(s => { s.path = 'buy'; s.now = { live: 'rent', rent: 3200, own: 'hdb', soldPrivate: false, cpfKept: false }; s.plan.start = TODAY; s.plan.rentMonths = null; s.money.savings = 250000; f(s); });
    const h = { type: 'condo', price: 1200000, sqft: 900, lease: 80, fee: 350 }, st = buyer(), sl = C.sale(st, S, TODAY), e = C.evaluate(h, st, S, { sale: sl });
    assert.deepEqual([sl.cash, sl.fees, sl.cpfBack, sl.lines.length], [0, 0, 0, 0]); near(e.oa, 70000); near(e.now, 3200); near(e.change, e.monthly - 3200); assert.equal(e.absd, 0);
    near(e.rent, 2 * 3200); // 60 days of renovation while still renting
    near(e.L + e.cpfUsed + e.cash, 1200000 + e.fees); near(e.cashLeft, 250000 - e.cash);
    const m = C.movePlan(h, st, S, sl, { start: TODAY, mode: 'buy' }); assert.ok(!m.steps.some(x => x.side === 'sell') && m.spans.every(x => x[0] !== 'Sell') && !m.deadline); near(m.steps.at(-1).balance, m.deal.cashLeft, 2);
    const paid = kind => -m.steps.flatMap(x => x.pays).filter(p => p[0] === kind).reduce((t, p) => t + p[1], 0);
    near(paid('cpf'), m.deal.cpfUsed, 1); near(paid('loan'), m.deal.L, 1); near(paid('cash') + paid('cpf') + paid('loan') + paid('grant'), h.price + m.deal.fees, 3); // every dollar has a pocket
    const family = buyer(s => { s.now.live = 'family'; }), f = C.evaluate(h, family, S, { sale: sl }); assert.equal(f.now, 0); assert.equal(f.rent, 0);
    const stay = C.timeline({ kind: 'stay' }, st, S, sl).rows; near(stay[1].housing, 3200 * 12); near(stay[2].housing, 3200 * 12 * (1 + S.inflation / 100)); assert.equal(stay[5].loan, 0);
    const keep = buyer(s => { s.now.live = 'own'; s.now.cpfKept = true; s.money.otherHomes = 1; s.money.otherLoans = 1; s.people[0].oa = 200000; }), k = C.evaluate(h, keep, S, { sale: C.sale(keep, S, TODAY), level: 'max' });
    assert.equal(k.absdPct, 20); assert.equal(k.absdRefund, 0); assert.equal(k.ltv, 45); near(k.oa, 200000 - S.brs); assert.match(C.cannotBuy('hdb', keep, S), /keep another home/);
    assert.equal(C.hdbLoanAllowed(st, S), ''); assert.match(C.hdbLoanAllowed(buyer(s => { s.now.soldPrivate = true; }), S), /private/);
    assert.equal(C.grantsFor({ type: 'hdb', flat: '4 ROOM', lease: 80, price: 600000 }, buyer(s => { s.plan.firstTimer = 'both'; s.people[0].fixed = 4000; s.people[1].fixed = 2000; }), S).first, 130000);
    assert.equal(C.grantsFor({ type: 'hdb', flat: '4 ROOM', lease: 80, price: 600000 }, buyer(s => { s.plan.firstTimer = 'both'; s.now.soldPrivate = true; }), S).first, 0);
    assert.ok(!C.warnings(st, S, TODAY).some(w => /selling|purchase date/i.test(w.text)));
  },
  'MAS and URA figures are read correctly': () => {
    const row = (...c) => '<tr>' + c.map(x => `<td>${x}</td>`).join('') + '</tr>';
    assert.deepEqual(parseSora(row('&nbsp;', '&nbsp;', '24', '28', 'Dec', '2026', '2.2954', '1.1288789331', '1.7178', '1.5462', '1.3897', '1515') + row('&nbsp;', '&nbsp;', '28', '29', 'Dec', '2026', '1.9660', '1.1289397380', '1.7365', '1.5525', '1.3927', '1869')), { sora: { '1M': 1.7365, '3M': 1.5525, '6M': 1.3927 }, soraAsAt: '2026-12-29' });
    assert.throws(() => parseSora('<p>Maintenance</p>'));
    const sold = (price, o = {}) => ({ contractDate: price === 1.5e6 || price === 1.2e6 ? '1226' : '1126', area: '90', price: String(price), propertyType: 'Condominium', tenure: '99 yrs lease commencing from 2010', typeOfSale: '3', district: '18', noOfUnits: '1', ...o });
    const out = districtPrices([{ project: 'THE EXAMPLE', transaction: [1.2e6, 1.3e6, 1.4e6, 1.5e6, 1.6e6].map(p => sold(p)).concat(sold(9e6, { typeOfSale: '1' }), sold(9e6, { contractDate: '0124' }), sold(9e6, { noOfUnits: '3' }), sold(4e6, { propertyType: 'Terrace', area: '200' })) }], TODAY);
    assert.equal(out.rows.length, 1); const r = out.rows[0]; assert.deepEqual([r.d, r.type, r.beds, r.name, r.month, r.price, r.lo, r.hi, r.sqft, r.lease, r.n], [18, 'condo', 3, 'THE EXAMPLE', '2026-12', 1.5e6, 1.3e6, 1.5e6, 969, 83, 5]); // a real sale from the latest month
  },
  'grants follow the HDB tables': () => {
    const g = (f, h = {}) => C.grantsFor({ type: 'hdb', flat: '4 ROOM', lease: 80, price: 600000, ...h }, edit(s => { s.plan.firstTimer = 'both'; s.people[0].fixed = 4000; s.people[1].fixed = 2000; f(s); }), S);
    assert.equal(g(() => {}).first, 80000 + 50000); assert.equal(g(() => {}, { flat: '5 ROOM' }).first, 50000 + 50000);
    assert.equal(g(s => { s.people[1].cit = 'SPR'; }).first, 70000 + 50000); assert.equal(g(s => { s.plan.firstTimer = 'one'; }).first, 40000 + 25000);
    assert.equal(g(s => { s.couple = false; s.people[0].fixed = 3000; }).first, 40000 + 25000);   // single on $3,000: half of the $6,000 family amount
    assert.equal(g(s => { s.people[0].fixed = 12000; }).first, 80000); assert.equal(g(s => { s.people[0].fixed = 15000; }).first, 0); // over $16,000
    assert.equal(g(s => { s.home.type = 'condo'; }).first, 0); assert.equal(g(s => { s.plan.firstTimer = 'none'; }).total, 0);
    assert.equal(g(s => { s.plan.parents = 'with'; }).near, 30000); assert.equal(g(s => { s.plan.parents = 'with'; s.people[1].cit = 'FR'; }).near, 15000);
    assert.equal(g(s => { s.plan.parents = 'with'; s.people.forEach(p => { p.cit = 'SPR'; }); }).total, 0);
  },
  'a picked bank package drives the payment, and the limit uses its highest rate': () => {
    const pack = { bank: 'X', pack: '2-year fixed', note: '', min: 100000, hdbOnly: false, steps: [{ to: 2, base: null, pct: 1.5 }, { to: null, base: '3M', pct: 1.1 }] }, S2 = { ...S, lenders: [pack] };
    const s = edit(s => { s.plan.pack = C.packKey(pack); }), h = { type: 'condo', price: 1300000, sqft: 900, lease: 999, fee: 300 }, sl = C.sale(s, S2, '2027-03-20'), e = C.evaluate(h, s, S2, { sale: sl });
    near(e.pay, C.pmt(e.L, 1.5, e.years), 0.01); assert.ok(e.payTop > e.pay && e.pack === pack && e.rate === 1.5);
    const list = C.lenderCosts(e.L, e.years, h, s, S2, [pack])[0]; near(list.pay1, e.pay, 0.01); near(list.payTop, e.payTop, 0.01);
    const rows = C.timeline({ kind: 'move', home: h, deal: e }, s, S2, sl).rows; near(rows[1].due / 12, e.pay, 0.01); near(rows[3].due / 12, e.payTop, 0.01);
    assert.equal(C.evaluate(h, edit(s => { s.plan.pack = 'gone'; }), S2, { sale: sl }).pack, null);
  },
  'buying first leaves the Basic Retirement Sum in CPF': () => {
    const s = edit(s => { s.people[0].oa = 200000; s.people[1].oa = 50000; s.people[1].sa = 114100; }), e = C.evaluate({ type: 'condo', price: 900000, sqft: 900, lease: 999 }, s, S, { sale: C.sale(s, S, TODAY), mode: 'buy', level: 'max' });
    near(e.oa, 200000 - 114100 + 50000); near(e.oaHeld, 114100);
  },
  'every estate photo has an address, an author, a licence and a real town': () => {
    const { ESTATES } = require('./estates.js'), towns = new Set(SALES.rows.map(r => r[1]));
    for (const [town, list] of Object.entries(ESTATES.towns)) { assert.ok(towns.has(town), town); assert.ok(list.length); }
    for (const p of [...Object.values(ESTATES.towns).flat(), ...ESTATES.landed, ...ESTATES.heroes]) assert.ok(P.estateUrl(p.src) && p.file && p.by && p.licence, p.file);
    const known = ESTATES.heroes.filter(h => SALES.rows.some(r => r[1] === h.town && r[2] === h.flat && r[4].startsWith(h.street) && new RegExp(h.block).test(r[3])));
    assert.ok(known.length >= 5, 'the first page needs at least five estates with a recent sale');
    for (const bad of ['', '//evil.com/x.jpg', '0/0b/../../x.jpg', 'a/aa/x.svg', 'a/aa/x.jpg?y']) assert.equal(P.estateUrl(bad), null, bad);
  },
  'every page script can be read by a browser': () => {
    for (const f of ['settings', 'data', 'areas', 'calc', 'parse', 'estates', 'art', 'app']) new vm.Script(readFileSync(new URL(f + '.js', import.meta.url), 'utf8'), { filename: f + '.js' });
  },
  'data files are usable': () => {
    assert.ok(SALES.rows.length > 1000 && MARKET.sora['3M'] > 0 && MARKET.lenders.length >= 5);
    for (const g of GURU.rows) assert.ok(g.price > 1e5 && g.sqft > 200 && /^https:\/\/www\.propertyguru\.com\.sg\/listing\//.test(g.url), g.name);
    for (const [k, v] of Object.entries(C.resolve(SETTINGS, MARKET))) assert.ok(v !== undefined && !Number.isNaN(v), k);
  },
};
let bad = 0;
for (const [name, run] of Object.entries(tests)) {
  try { run(); console.log('pass ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n      ', e.message.split('\n').slice(0, 14).join('\n       ')); }
}
console.log(bad ? `\n${bad} failed` : `\nAll ${Object.keys(tests).length} passed`);
process.exitCode = bad ? 1 : 0;
