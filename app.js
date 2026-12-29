'use strict';
const KEY = 'nexthome.v1';
const $ = id => document.getElementById(id);
const now = new Date();
const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const YEAR = now.getFullYear();

// ---------- small helpers ----------
// Builds page elements. Text always goes in as text, so pasted listings can never run as page code.
function el(tag, props, ...kids) {
  const [, name, cls] = /^(\w+)(?:\.(.+))?$/.exec(tag), n = document.createElement(name);
  if (cls) n.className = cls.split('.').join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value') n.value = v; else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false && k !== ''));
  return n;
}
const $$ = n => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-SG');
const signed = n => (Math.abs(n) < 0.5 ? 'Same' : (n > 0 ? '+' : '-') + '$' + Math.abs(Math.round(n)).toLocaleString('en-SG'));
const short = n => { const a = Math.abs(n), s = n < 0 ? '-$' : '$'; return a >= 1e6 ? s + (a / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : a >= 1000 ? s + Math.round(a / 1000) + 'k' : s + Math.round(a); };
const commas = n => (n === null || n === undefined || n === '' ? '' : Number(n).toLocaleString('en-SG', { maximumFractionDigits: 3 }));
const day = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
const title = s => s.toLowerCase().replace(/(^|[\s/])\w/g, c => c.toUpperCase());
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const FLATS = { '2 ROOM': '2-room flat', '3 ROOM': '3-room flat', '4 ROOM': '4-room flat', '5 ROOM': '5-room flat', 'EXECUTIVE': 'Executive flat', 'MULTI-GENERATION': '3Gen flat' };
const FLAT_BEDS = { '1 ROOM': 1, '2 ROOM': 1, '3 ROOM': 2, '4 ROOM': 3, '5 ROOM': 3, 'EXECUTIVE': 3, 'MULTI-GENERATION': 4 };
const TYPES = { hdb: 'HDB flat', ec: 'Executive condo', condo: 'Condo', landed: 'Landed home' };
const leaseText = l => (l === null || l === undefined ? 'lease not stated, so we assume 99 years' : l >= 900 ? 'freehold or 999-year' : `about ${l} years of lease left`);

// One list of places people know, linked to HDB towns and condo districts.
const PLACES = [
  ['Central', [['Bishan', 'BISHAN', [20]], ['Bukit Merah', 'BUKIT MERAH', [3, 4]], ['Bukit Timah', 'BUKIT TIMAH', [10, 21]], ['City and Marina', 'CENTRAL AREA', [1, 2, 6, 7]], ['Geylang', 'GEYLANG', [14]], ['Kallang and Whampoa', 'KALLANG/WHAMPOA', [8, 12]], ['Newton and Novena', null, [11]], ['Orchard and River Valley', null, [9]], ['Potong Pasir', null, [13]], ['Queenstown', 'QUEENSTOWN', [3]], ['Toa Payoh', 'TOA PAYOH', [12]]]],
  ['East', [['Bedok', 'BEDOK', [16]], ['Changi', null, [17]], ['Marine Parade and Katong', 'MARINE PARADE', [15]], ['Pasir Ris', 'PASIR RIS', [18]], ['Tampines', 'TAMPINES', [18]]]],
  ['North-East', [['Ang Mo Kio', 'ANG MO KIO', [20]], ['Hougang', 'HOUGANG', [19]], ['Punggol', 'PUNGGOL', [19]], ['Seletar', null, [28]], ['Sengkang', 'SENGKANG', [19, 28]], ['Serangoon', 'SERANGOON', [19]]]],
  ['North', [['Sembawang', 'SEMBAWANG', [27]], ['Upper Thomson', null, [26]], ['Woodlands', 'WOODLANDS', [25]], ['Yishun', 'YISHUN', [27]]]],
  ['West', [['Bukit Batok', 'BUKIT BATOK', [23]], ['Bukit Panjang', 'BUKIT PANJANG', [23]], ['Choa Chu Kang', 'CHOA CHU KANG', [23]], ['Clementi', 'CLEMENTI', [5, 21]], ['Jurong East', 'JURONG EAST', [22]], ['Jurong West', 'JURONG WEST', [22]]]],
];
const ALL_PLACES = PLACES.flatMap(p => p[1]);

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- what the person entered ----------
const person = () => ({ age: null, cit: 'SC', fixed: null, variable: null, oa: null, cpfUsed: null, sa: null, frsGap: null, retire: 65, pension: null, takeHome: null });
const blank = () => ({
  v: 1, path: 'sell', step: 0, reached: 0, example: false,
  now: { live: 'rent', rent: null, own: 'hdb', soldPrivate: false, cpfKept: false }, // buying without selling
  home: { type: 'hdb', flat: '', town: '', district: 0, name: '', block: '', price: null, asking: null, sqft: null, lease: null, bought: '', loan: null, rate: BASE.hdbRate, years: null, lockIn: false, clawback: null, otherSell: null, fee: null },
  couple: true, married: true, people: [person(), person()],
  money: { savings: null, spending: null, debts: null, debtYears: null, keep: null, extra: 0, otherHomes: 0, otherLoans: 0 },
  plan: { lender: 'bank', years: null, rate: null, reno: null, move: null, rentMonths: null, rent: null, parents: 'no', cov: 0, start: TODAY, mode: 'sell', stay: '', homeRent: null, pack: '', firstTimer: '' },
  wish: { dir: 'any', types: [], places: [], beds: 0, sqft: 0, show: 'comfort', sort: 'best' },
  listings: [], saved: [], pick: null, events: [], stress: { rate: 0, price: 0, jobLoss: false }, rates: {},
});
const EXAMPLE = () => {
  const s = blank();
  Object.assign(s, { example: true, step: 6, reached: 10 });
  Object.assign(s.home, { flat: '4 ROOM', town: 'TAMPINES', price: 660000, sqft: 1001, lease: 66, bought: '2017-03-15', loan: 190000, years: 15 });
  s.people = [{ ...person(), age: 38, fixed: 6500, variable: 500, oa: 45000, cpfUsed: 110000 }, { ...person(), age: 36, fixed: 5200, oa: 38000, cpfUsed: 85000 }];
  Object.assign(s.money, { savings: 90000, spending: 4200, debts: 0, extra: 1200 });
  s.wish.beds = 3; Object.assign(s.plan, { reno: 40000, stay: 'family' });
  return s;
};
const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d >= '1960-01-01' && d < '2100-01-01';
const goodHome = h => !!h && typeof h === 'object' && h.type in TYPES && h.price > 0 && h.sqft > 0 && typeof h.name === 'string' && typeof h.id === 'string';
const sameShape = (a, b) => (Array.isArray(a) ? Array.isArray(b) && b.length === a.length && b.every(Number.isFinite) : typeof a === 'object' ? !!b && typeof b === 'object' && Object.keys(a).every(k => Number.isFinite(b[k])) : Number.isFinite(b));
const BASE = resolve(SETTINGS, MARKET);
const STEPS = { sell: ['home', 'owe', 'who', 'money', 'wish'], buy: ['live', 'who', 'money', 'wish'] }, stepOf = key => STEPS[st.path].indexOf(key) + 1;
const STEP_NAMES = { home: 'Home', owe: 'Loan', live: 'Now', who: 'People', money: 'Money', wish: 'Wishes' };
// Visitors may change estimates and typical costs for their own plan. Official rates and limits are read-only, even in an opened file.
const GUESSES = new Set(Object.entries(SETTINGS).flatMap(([g, { items }]) => Object.entries(items).filter(([, it]) => typeof it.v === 'number' && (it.how === 'estimate' || (it.how === 'guide' && ['fees', 'timing', 'living'].includes(g)))).map(([k]) => k)));
// Keep only known fields of the right kind, so an old or edited file cannot break the page.
function merge(into, from) {
  if (!from || typeof from !== 'object') return into;
  for (const k of Object.keys(into)) {
    const a = into[k], b = from[k];
    if (b === undefined) continue;
    if (k === 'people') into[k] = [0, 1].map(i => merge(person(), b?.[i]));
    else if (k === 'rates') into[k] = Object.fromEntries(Object.entries(b || {}).filter(([n, v]) => GUESSES.has(n) && sameShape(BASE[n], v)));
    else if (k === 'listings' || k === 'saved') into[k] = Array.isArray(b) ? b.filter(goodHome).slice(0, 200) : a;
    else if (k === 'events') into[k] = Array.isArray(b) ? b.filter(x => x && ['year', 'once', 'monthly', 'years'].every(n => Number.isFinite(x[n]))).slice(0, 20) : a;
    else if (k === 'pick') into[k] = goodHome(b) ? b : null;
    else if (k === 'bought' || k === 'start') into[k] = isDate(b) ? b : a;
    else if (Array.isArray(a)) into[k] = Array.isArray(b) ? b.filter(x => typeof x === 'string') : a;
    else if (a && typeof a === 'object') merge(a, b);
    else if (a === null) { if (b === null || Number.isFinite(b)) into[k] = b; }
    else if (typeof a === 'number') { if (Number.isFinite(b)) into[k] = b; }
    else if (typeof a === typeof b) into[k] = b;
  }
  for (const [k, ok] of [['path', ['sell', 'buy']], ['live', ['rent', 'family', 'own']], ['mode', ['sell', 'buy']], ['lender', ['bank', 'hdb']], ['dir', ['any', 'up', 'same', 'down']], ['stay', ['', 'family', 'rent']]]) if (into[k] !== undefined && !ok.includes(into[k])) into[k] = ok[0];
  if (into.cit && !['SC', 'SPR', 'FR'].includes(into.cit)) into.cit = 'SC';
  if (into.type !== undefined && !(into.type in TYPES)) into.type = 'hdb';
  if (into.types) into.types = into.types.filter(t => t in TYPES); if (into.places) into.places = into.places.filter(p => ALL_PLACES.some(x => x[0] === p));
  for (const k of ['otherHomes', 'otherLoans']) if (into[k]) into[k] = Math.max(0, Math.floor(into[k]));
  if (into.v === 1 && into.plan) { if (into.plan.start < TODAY) into.plan.start = TODAY; if (!Number.isInteger(into.step) || into.step < 0 || into.step > 11) into.step = 0; if (into.step > 0 && into.step < 6) into.step = Math.min(into.step, STEPS[into.path].length); }
  return into;
}

let st = blank(), saveFailed = false;
try { const raw = localStorage.getItem(KEY); if (raw) st = merge(blank(), JSON.parse(raw)); } catch { saveFailed = true; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); saveFailed = false; } catch { saveFailed = true; } }

// ---------- homes on the market ----------
// Prices come only from a PropertyGuru listing or a recorded sale, never from an average.
const BLOCKS = blockIndex(HDB_SALES.rows), monthName = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-SG', { month: 'short', year: 'numeric' }), addressOf = r => `Blk ${r[3]} ${title(r[4])}`;
// The latest month's sale nearest the usual price, so one odd sale does not mislead.
const lastSold = rows => { const mid = median(rows.map(r => r[8])), latest = rows.reduce((m, r) => (r[0] > m ? r[0] : m), ''); return rows.filter(r => r[0] === latest).reduce((x, y) => (Math.abs(y[8] - mid) < Math.abs(x[8] - mid) ? y : x)); };
const HDB_AREAS = (() => {
  const groups = new Map(), out = [];
  for (const r of HDB_SALES.rows) { const k = r[1] + '|' + r[2]; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  for (const [k, rows] of groups) {
    const [town, flat] = k.split('|');
    if (rows.length < 5 || !FLATS[flat]) continue;
    const prices = rows.map(r => r[8]).sort((x, y) => x - y), last = lastSold(rows);
    out.push({ id: 'area|' + k, src: 'area', type: 'hdb', flat, town, name: `${title(town)} ${FLATS[flat]}`, sold: `${addressOf(last)}, ${monthName(last[0])}`, price: last[8], lo: prices[Math.floor(prices.length / 4)], hi: prices[Math.floor(prices.length * 3 / 4)],
      sqft: Math.round(last[6] * 10.7639), lease: last[7], beds: FLAT_BEDS[flat], n: rows.length, rows });
  }
  return out;
})();
const PRIVATE_AREAS = PRIVATE_SALES.rows.map(r => ({ id: `area|D${r.d}|${r.type}|${r.beds}`, src: 'area', type: r.type, flat: null, district: r.d, name: `${districtName(r.d)} ${{ condo: 'condo', ec: 'EC', landed: 'landed home' }[r.type]}`, sold: `${title(r.name)}, ${monthName(r.month)}`, price: r.price, lo: r.lo, hi: r.hi, sqft: r.sqft, lease: r.lease, beds: r.beds, n: r.n }));
const AREAS = [...HDB_AREAS, ...PRIVATE_AREAS];
// The saved examples go stale, so they disappear after two weeks.
const EXAMPLES_OK = (Date.parse(TODAY) - Date.parse(GURU_LISTINGS.date)) / 864e5 <= 14;
const GURU = EXAMPLES_OK ? GURU_LISTINGS.rows.map(r => ({ ...r, id: r.url, src: 'guru', beds: r.beds ?? null })) : [];
const old = date => (Date.parse(TODAY) - Date.parse(date)) / 864e5 > 14;
const forMaths = h => ({ ...h, lease: h.lease ?? 99, sqft: h.sqft || 1000 });
// A pasted home whose area we could not read is shown, not hidden.
const inPlaces = (h, places) => !places.length || !(h.type === 'hdb' ? h.town : h.district) || ALL_PLACES.some(([name, town, ds]) => places.includes(name) && (h.type === 'hdb' ? h.town === town : ds.includes(h.district)));
function districtName(d) { return ALL_PLACES.filter(p => p[2].includes(d)).map(p => p[0]).slice(0, 2).join(', ') || (d ? `District ${d}` : ''); }
const placeName = h => (h.type === 'hdb' ? title(h.town || 'HDB flat') : districtName(h.district) || TYPES[h.type]);
const wantsType = (h, types) => !types.length || types.includes(h.type);
const kindsWanted = () => { const t = st.wish.types.length ? st.wish.types : ['hdb', 'condo']; return ['hdb', 'condo', 'landed'].filter(k => t.includes(k) || (k === 'condo' && t.includes('ec'))); };

// Everything the pages show, worked out once per change.
let memo = null;
function calc() {
  if (memo) return memo;
  const S = resolve(SETTINGS, MARKET, st.rates), sl = sale(st, S, saleDate(st, S)), today = nowMonthly(st, S), w = st.wish;
  const mode = modeNow(), rated = new Map(); // each home is checked once per change of answers
  const rate = h => { if (!rated.has(h)) rated.set(h, { h, ...decide(forMaths(h), st, S, sl, mode), dir: buyOnly(st) ? 'any' : direction(h, st.home) }); return rated.get(h); };
  // Homes on file of the kind they asked for: their areas, bedrooms and size.
  const onFile = type => { const all = [...AREAS, ...GURU, ...st.listings].filter(h => h.type === type && h.sqft), fit = all.filter(h => inPlaces(h, w.places) && (h.beds ?? 0) >= w.beds && h.sqft >= w.sqft); return fit.length ? fit : all; };
  const shape = (type, use) => ({ type, flat: use[0].flat, lease: median(use.map(h => h.lease ?? 99)), sqft: median(use.map(h => h.sqft)) });
  // One usual home for each flat size: grants, renovation and lease change what they can pay.
  const shapes = type => { const by = {}; for (const h of onFile(type)) (by[h.flat || ''] ||= []).push(h); const all = Object.values(by).map(g => shape(type, g)); return all.length ? all : [{ type, lease: type === 'landed' ? 999 : S.condoLease, sqft: Math.max(w.sqft, type === 'landed' ? S.landedSqft : S.condoSqft) }]; };
  const budgets = {};
  for (const k of ['hdb', 'condo', 'landed']) { const kinds = shapes(k), homes = [...onFile(k), ...(k === 'condo' && (!w.types.length || w.types.includes('ec')) ? onFile('ec') : [])]; budgets[k] = Object.fromEntries(['comfort', 'stretch', 'max'].map(level => {
    const o = { sale: sl, level, test: mode === 'buy' ? h => { const x = decide(h, st, S, sl, mode); return { ok: ORDER[x.level] <= ORDER[level], why: x.deal.why, blocked: x.deal.blocked }; } : null }, most = (a, b) => (b.price > a.price ? b : a); let top = kinds.map(x => budget(x, st, S, o)).reduce(most);
    // A real home that passes at a higher price lifts the budget, so the headline never contradicts the homes shown.
    for (const h of homes) if (h.price > top.price && ORDER[rate(h).level] <= ORDER[level]) { const b = budget(forMaths(h), st, S, o); top = most(top, { ...b, price: Math.max(b.price, h.price) }); }
    // Below the cheapest home on file, the number is real but nothing sells for it.
    const low = Math.min(...homes.map(h => h.price)), rare = homes.length > 0 && top.price > 0 && top.price < low;
    return [level, { ...top, low, rare, real: rare ? 0 : top.price }];
  })); }
  return memo = { S, sl, today, rate, budgets };
}
const topKind = () => { const { budgets } = calc(), open = kindsWanted().filter(k => !budgets[k].comfort.blocked); return (open.length ? open : kindsWanted()).reduce((a, b) => (budgets[b].comfort.real > budgets[a].comfort.real ? b : a)); };

const ORDER = { comfort: 0, stretch: 1, max: 2, no: 3 };
function matches(list, w = st.wish) {
  const { rate } = calc();
  const all = list.filter(h => wantsType(h, w.types) && inPlaces(h, w.places) && (!w.beds || (h.beds ?? 0) >= w.beds) && (!w.sqft || h.sqft >= w.sqft)).map(rate).filter(x => w.dir === 'any' || x.dir === 'any' || x.dir === w.dir);
  const shown = all.filter(x => w.show === 'all' || x.level === 'comfort' || (w.show === 'stretch' && x.level === 'stretch'));
  // People who downgrade want cash out, not the dearest home they can afford.
  const best = w.dir === 'down' && !buyOnly(st) ? (a, b) => b.deal.cashLeft - a.deal.cashLeft : (a, b) => b.h.price - a.h.price;
  const by = { best: (a, b) => ORDER[a.level] - ORDER[b.level] || (a.level === 'no' ? a.deal.short - b.deal.short : a.level === 'comfort' ? best(a, b) : a.deal.monthly - b.deal.monthly), cheap: (a, b) => a.deal.monthly - b.deal.monthly, big: (a, b) => b.h.sqft - a.h.sqft, saved: (a, b) => b.deal.cashLeft - a.deal.cashLeft }[w.sort];
  return { all, shown: by ? shown.sort(by) : shown };
}
// The home used on the Loans, Plan and Future pages: their choice, or the best match, or the nearest miss.
function bestFor(w) {
  for (const show of ['comfort', 'all']) for (const list of [[...st.listings, ...GURU], AREAS]) {
    const x = matches(list, { ...w, show, sort: 'best' }).shown.find(y => !y.deal.blocked);
    if (x && (show === 'all' || x.level === 'comfort')) { if (x.level === 'no') { const area = matches(AREAS, { ...w, show, sort: 'best' }).shown.find(y => !y.deal.blocked); return area && ORDER[area.level] < 3 ? area : x; } return x; }
  }
  return null;
}
// The same search with fewer rooms allowed, when nothing with their size works.
const roomier = w => { const x = bestFor(w); if (x?.level === 'comfort') return x; const y = bestFor({ ...w, beds: 0, sqft: 0 }); return y && (!x || y.level === 'comfort') ? y : x; };
// Two people start from two bedrooms unless they said otherwise.
const homeFor = w => (st.couple && !w.beds && roomier({ ...w, beds: 2 })) || roomier(w);
const smaller = h => (h.beds ?? 0) < st.wish.beds || h.sqft < st.wish.sqft;
const chosen = () => { if (st.pick) return st.pick; const c = calc(); return (c.best ??= homeFor(st.wish) || false) ? c.best.h : null; };
const fitting = () => { const w = { ...st.wish, show: 'comfort' }; return { homes: matches([...st.listings, ...GURU], w).shown.length, areas: matches(AREAS, w).shown.length }; };
const moveCost = deal => calc().sl.fees + deal.fees;
// What is left of their pay each month today, after tax, CPF, living costs, home and loans.
const spare = () => { const { S, today } = calc(); return Math.max(0, people(st).reduce((t, p) => t + takeHome(p, S) - incomeTax(p, S) / 12, 0) - (st.money.spending || 0) - (st.money.debts || 0) - Math.max(0, today.pocket)); };

// Live PropertyGuru searches built from their answers.
function searches() {
  const { budgets } = calc(), w = st.wish, picked = ALL_PLACES.filter(p => w.places.includes(p[0]));
  return kindsWanted().filter(k => !budgets[k].comfort.blocked).map(type => {
    const price = budgets[type].comfort.price || budgets[type].stretch.price || budgets[type].max.price;
    return { type, price, url: liveSearch({ type, ec: !w.types.length || w.types.includes('ec') ? (w.types.includes('ec') && !w.types.includes('condo') ? 'only' : true) : false, towns: picked.map(p => p[1]).filter(Boolean), districts: picked.flatMap(p => p[2]), price, beds: w.beds, sqft: w.sqft }) };
  });
}

const opened = Date.now();
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - opened > 6 * 36e5 && !saveFailed && !$('sheet').open) location.reload(); });

// ---------- changing answers ----------
const read = path => path.split('.').reduce((o, k) => o[k], st);
function write(path, v) { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], st)[last] = v; changed(); }
let lives = [], timer;
function changed() { memo = null; save(); clearTimeout(timer); timer = setTimeout(refresh, 60); }
const fill = (node, fn) => node.replaceChildren(...[fn()].flat(9).filter(Boolean));
function refresh() {
  const id = document.activeElement?.id;
  for (const l of lives) { const open = [...l.node.querySelectorAll('details')].map(d => d.open); fill(l.node, l.fn); l.node.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; }); }
  if (id && document.activeElement?.id !== id) $(id)?.focus({ preventScroll: true });
}
// A part of the page that updates while you type, without disturbing the box you are typing in.
function live(fn, tag = 'div') { const node = el(tag); lives.push({ node, fn }); fill(node, fn); return node; }
// A number that rolls from its last value to the new one.
const rolled = {};
function roll(key, value, show = $$) {
  const from = rolled[key] ?? 0, face = el('span', { 'aria-hidden': 'true' }, show(CALM ? value : from)); rolled[key] = value;
  if (!CALM && from !== value) { const t0 = performance.now(), step = t => { const p = Math.min(1, (t - t0) / 650), e = 1 - (1 - p) ** 4; face.textContent = show(from + (value - from) * e); if (p < 1 && face.isConnected) requestAnimationFrame(step); else face.textContent = show(value); }; requestAnimationFrame(step); setTimeout(() => { face.textContent = show(value); }, 900); }
  return el('span.roll', null, face, el('span.sr', null, show(value)));
}
// One short message at a time. It can carry an Undo, and waits while the pointer is on it.
function toast(text, undo) {
  const t = $('toast'), close = () => { clearTimeout(toast.t); t.hidePopover?.(); t.classList.remove('on'); }, wait = ms => { clearTimeout(toast.t); toast.t = setTimeout(close, ms); };
  t.replaceChildren(svg('0 0 40 40', LOGO), el('span', null, text), undo && el('button', { type: 'button', onclick: () => { undo(); close(); } }, 'Undo') || '', el('button.x', { type: 'button', 'aria-label': 'Close message', onclick: close }, '\u00d7'));
  t.hidePopover?.(); t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); t.showPopover?.(); t.onpointerenter = () => clearTimeout(toast.t); t.onpointerleave = () => wait(2500); wait(undo ? 7000 : 4500);
}

const fid = path => 'f-' + path.replace(/\./g, '-');
function numField(path, label, o = {}) {
  const id = fid(path);
  const input = el('input', { id, inputmode: 'decimal', autocomplete: 'off', placeholder: o.placeholder, value: commas(read(path)), 'aria-describedby': o.hint ? id + '-h' : null, 'data-need': o.need ? 1 : null, 'data-label': label,
    oninput: e => { const raw = e.target.value.replace(/[^\d.]/g, ''); write(path, raw === '' || !Number.isFinite(Number(raw)) ? (o.zero ? 0 : null) : Number(raw)); right(e.target); o.after?.(); },
    onblur: e => { e.target.value = commas(read(path)); } });
  return el('div.field' + (o.wide ? '.wide' : ''), { id: id + '-box', hidden: o.hidden }, el('label', { for: id }, label),
    el('div.affix' + (o.pre ? '.has-pre' : '') + (o.post ? '.has-post' : ''), null, o.pre && el('span.pre', null, o.pre), input, o.post && el('span.post', null, o.post)),
    o.hint && el('span.hint', { id: id + '-h' }, o.hint));
}
const textField = (path, label, o = {}) => el('div.field', null, el('label', { for: fid(path) }, label), el('input', { id: fid(path), maxlength: 60, autocomplete: 'off', placeholder: o.placeholder, value: read(path), oninput: e => write(path, e.target.value) }), o.hint && el('span.hint', null, o.hint));
const money = (path, label, o) => numField(path, label, { pre: '$', ...o });
function selectField(path, label, options, o = {}) {
  const id = fid(path), cur = read(path);
  return el('div.field', null, el('label', { for: id }, label), el('select', { id, 'data-need': o.need ? 1 : null, 'data-label': label, onchange: e => { write(path, o.number ? (e.target.value ? Number(e.target.value) : null) : typeof cur === 'number' ? Number(e.target.value) : e.target.value); right(e.target); } },
    o.need && !cur && el('option', { value: '', selected: true }, 'Choose'), options.map(([v, t]) => el('option', { value: String(v), selected: String(v) === String(cur) }, t))), o.hint && el('span.hint', null, o.hint));
}
function dateField(path, label, o = {}) {
  const id = fid(path), min = o.future ? TODAY : '1960-01-01', max = o.future ? addYears(TODAY, 5) : TODAY;
  return el('div.field', null, el('label', { for: id }, label), el('input', { id, type: 'date', value: read(path), min, max, 'data-need': o.need ? 1 : null, 'data-label': label,
    onchange: e => { const v = e.target.value; if (isDate(v)) { write(path, v < min ? min : v > max ? max : v); right(e.target); } else write(path, o.future ? TODAY : ''); }, onblur: e => { e.target.value = read(path); } }), o.hint && el('span.hint', null, o.hint));
}
const checkField = (path, label, o = {}) => el('label.check', null, el('input', { type: 'checkbox', id: fid(path), checked: read(path), onchange: e => { write(path, e.target.checked); if (o.redraw) draw(); } }), label);
function chips(path, options, o = {}) {
  const many = Array.isArray(read(path)), id = 'c-' + path.replace(/\./g, '-') + '-' + (o.tag || '');
  return el('div.chips' + (o.pics ? '.pics' : ''), { role: 'group', 'aria-label': o.label }, options.map(([v, t], i) => {
    const on = many ? read(path).includes(v) : read(path) === v;
    return el('button.chip', { type: 'button', id: id + i, 'aria-pressed': String(on), onclick: () => { const cur = read(path); write(path, many ? (cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v]) : v); o.after?.(v); draw(); } }, o.pics && building(o.pics[v]?.[0] || v, 'x'), o.pics?.[v] && icon(o.pics[v][1]), t);
  }));
}
const group = (label, ...kids) => el('div.group', null, el('span.lab', null, label), kids);
const more = (text, ...kids) => el('details', null, el('summary', null, text), kids);
// Slide to spend more or less each month.
const extraSlider = () => {
  const r = el('input', { id: 'f-extra', type: 'range', min: 0, step: 50, oninput: e => { write('money.extra', Number(e.target.value)); paint(); } }), paint = () => r.style.setProperty('--at', `${st.money.extra / r.max * 100}%`);
  r.max = Math.max(5000, st.money.extra, Math.ceil(spare() / 500) * 500); r.value = st.money.extra; paint();
  return el('div.drive', null, el('label', { for: 'f-extra' }, live(() => { const { today } = calc(), only = buyOnly(st); return only ? ['Up to ', el('b', null, $$(today.pocket + st.money.extra)), ' cash a month for the new home'] : [el('b', null, `+${$$(st.money.extra)}`), ' cash a month more than today']; }, 'span')), r);
};
const outside = (href, text, cls = 'btn', o = {}) => el('a.' + cls, { href: safeUrl(href), target: '_blank', rel: 'noopener noreferrer', ...o }, text);

// Missing or impossible answers, with the question they belong to.
function problems() {
  const out = [], add = (key, path, text) => out.push({ step: stepOf(key), path, text }), need = (key, path, text) => { const v = read(path); if (v === null || v === '' || v === 0 && path === 'home.district') add(key, path, text); };
  if (buyOnly(st)) {
    if (st.now.live === 'rent') need('live', 'now.rent', 'Please add your rent');
    if (st.now.live === 'own' && !st.money.otherHomes) add('live', 'money.otherHomes', 'Please add how many homes you are keeping');
  } else {
    if (st.home.type === 'hdb') { need('home', 'home.flat', 'Please choose your flat type'); need('home', 'home.town', 'Please choose your town'); } else need('home', 'home.district', 'Please choose your area');
    need('home', 'home.sqft', 'Please add the size'); need('home', 'home.price', 'Please add a price, or use our suggestion');
    need('owe', 'home.loan', 'Type 0 if your home is fully paid'); need('owe', 'home.bought', 'An approximate date is fine'); need('owe', 'home.rate', 'Please add your interest rate');
    if (st.home.loan > 0 && !st.home.years) add('owe', 'home.years', 'Please add how many years are left on the loan');
    people(st).forEach((p, i) => need('owe', `people.${i}.cpfUsed`, 'Type 0 if no CPF was used'));
  }
  people(st).forEach((p, i) => {
    if (p.age >= (p.retire || 65) && p.fixed > 0) add('who', `people.${i}.retire`, 'Still working? Add the age you plan to stop');
    need('who', `people.${i}.fixed`, 'Type 0 if there is no pay');
    if (!(p.age >= 21 && p.age <= 99)) add('who', `people.${i}.age`, 'Buyers must be between 21 and 99');
    need('who', `people.${i}.oa`, 'Type 0 if there is none');
  });
  if (buyOnly(st)) need('who', 'plan.firstTimer', 'Please choose one. It decides your grants');
  need('money', 'money.savings', 'Please add your savings'); need('money', 'money.spending', 'Please add what you spend'); need('money', 'plan.reno', 'Type 0 if you will not renovate');
  if (st.money.otherLoans > 0 && !st.money.debts) add('money', 'money.debts', 'Include the loan on the home you are keeping');
  if (st.money.debts > 0 && !st.money.debtYears) add('money', 'money.debtYears', 'Please add how many years are left');
  if (!buyOnly(st) && !st.plan.stay) add('money', 'plan.stay', 'Please choose one'); if (!buyOnly(st) && st.plan.stay === 'rent') need('money', 'plan.rent', 'Please add the monthly rent');
  if (buyOnly(st) && st.now.live !== 'rent' && !st.money.extra) add('money', 'money.extra', 'Please choose what you are OK to pay each month');
  return out.sort((x, y) => x.step - y.step);
}
const ready = () => !problems().length;
function right(input) { input.removeAttribute('aria-invalid'); const f = input.closest('.field'); f?.classList.remove('wrong'); f?.querySelector('.need-msg')?.remove(); }

// The listing itself, for homes that came from one.
const listingUrl = h => (h.src !== 'area' && h.url && safeUrl(h.url)) || '';
const nameOf = h => { const link = listingUrl(h); return link ? outside(link, h.name, 'name') : h.name; };
// Photos of the estate around a home, openly licensed, from Wikimedia Commons. The same home always gets the same one.
const townOf = h => (h.type === 'hdb' ? h.town : (places => places.find(p => String(h.name).toUpperCase().includes(p[1])) || places[0])(ALL_PLACES.filter(p => p[2].includes(h.district) && ESTATES.towns[p[1]]))?.[1]);
const estateOf = h => { if (h.estate) return { ...h.estate, place: /^(Block|Waterway|The )/.test(h.name) ? h.name : `${h.name} area` }; const town = townOf(h), own = h.type === 'landed' ? ESTATES.landed : ESTATES.towns[town]; return own?.length ? { ...own[[...h.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % own.length], place: h.type === 'landed' ? 'A landed estate' : `${h.type === 'hdb' ? title(town) : districtName(h.district)} area` } : null; };
// What a home looks like from the street: its estate, or a drawing if there is no photo or you are offline.
function picture(h, inside) {
  const e = inside ? null : estateOf(h), src = inside ? photoUrl(h.photo) : e && estateUrl(e.src), link = listingUrl(h), box = link ? el('a.photo', { href: link, target: '_blank', rel: 'noopener noreferrer', 'aria-label': h.src === 'hero' ? `See homes for sale near ${h.name}` : `Open the listing for ${h.name}` }) : el('div.photo'), plain = () => { box.classList.remove('wait'); box.classList.add('drawn'); if (inside) box.remove(); else box.replaceChildren(building(h.type, placeName(h), blockNo(h))); };
  if (!src) plain();
  else box.classList.add('wait'), box.append(el('img', { src, alt: inside ? `Photo of ${h.name}` : e.place, loading: 'lazy', decoding: 'async', onload: ev => { ev.target.classList.add('in'); box.classList.remove('wait'); }, referrerpolicy: 'no-referrer', onerror: plain }), el('span.credit', null, !inside && el('span.where', null, `${e.place}. `), `Photo: ${inside ? 'PropertyGuru' : e.by}`));
  return box;
}

// ---------- reading pasted pages ----------
let copied = '';
const keepCopy = e => { copied = e.clipboardData?.getData('text/html') || ''; };
function readPaste(text) {
  const got = parsePaste(text, YEAR, BLOCKS);
  if (got.listings.length && copied) got.listings = attachLinks(got.listings, new DOMParser().parseFromString(copied, 'text/html'));
  copied = '';
  return got;
}
function addListings(text) {
  const { listings, problem } = readPaste(text);
  if (!listings.length) return { ok: false, text: problem };
  const had = new Set(st.listings.map(l => l.id)), fresh = listings.map(l => ({ ...l, src: 'mine', on: TODAY, id: `mine|${l.name}|${l.price}|${l.sqft}` })).filter(l => goodHome(l) && !had.has(l.id));
  if (!fresh.length) return { ok: true, text: 'You already added these homes.' };
  st.listings = [...fresh, ...st.listings].slice(0, 200); tab = 'all'; changed();
  const fits = matches(fresh, { ...st.wish, show: 'comfort' }).shown.length;
  return { ok: true, fits, text: `${plural(fresh.length, 'home')} added. ${fits ? `${fits} fit your budget and wishes.` : 'None fit your budget and wishes yet. Set "Show" to "Every price" to see them.'}` };
}
document.addEventListener('paste', e => {
  if (st.step !== 7 || $('sheet').open || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  keepCopy(e); const r = addListings(e.clipboardData?.getData('text/plain') || ''); draw(); toast(r.text);
});

// ---------- the questions ----------
const row4 = r => ({ price: r[8], at: `${addressOf(r)}, ${monthName(r[0])}` });
// What homes like theirs last sold for: their own block first, then similar flats nearby, then PropertyGuru asking prices.
function salesLikeMine() {
  const h = st.home;
  if (h.type === 'hdb') {
    const key = h.block && blockKey({ address: h.block }), block = key ? HDB_SALES.rows.filter(r => r[3] + '|' + r[4] === key && (!h.flat || r[2] === h.flat)).sort((a, b) => (a[0] < b[0] ? 1 : -1)) : [];
    if (block.length) { const x = row4(block[0]); return { mid: x.price, head: `Your block: last sold for ${$$(x.price)}`, text: `${x.at}, ${block[0][5].toLowerCase()} floor` }; }
    let rows = HDB_SALES.rows.filter(r => r[1] === h.town && r[2] === h.flat);
    const close = h.sqft ? rows.filter(r => Math.abs(r[6] * 10.7639 / h.sqft - 1) < 0.08 && (!h.lease || Math.abs(r[7] - h.lease) <= 6)) : [], similar = close.length >= 5;
    if (similar) rows = close;
    if (rows.length < 5) return null;
    const p = rows.map(r => r[8]).sort((a, b) => a - b), x = row4(lastSold(rows));
    return { mid: x.price, head: `${similar ? 'One like yours' : 'This flat type'} last sold for ${$$(x.price)}`, text: `${x.at}. Most of the ${rows.length} recent sales were ${short(p[Math.floor(p.length / 4)])} to ${short(p[Math.floor(p.length * 3 / 4)])}` };
  }
  if (!h.sqft || !h.district) return null;
  const sold = PRIVATE_AREAS.filter(r => r.type === h.type && r.district === h.district).sort((a, b) => Math.abs(a.sqft - h.sqft) - Math.abs(b.sqft - h.sqft))[0];
  if (sold && Math.abs(sold.sqft / h.sqft - 1) < 0.3) return { mid: sold.price, head: `One like yours last sold for ${$$(sold.price)}`, text: `${sold.sold}, ${sold.sqft.toLocaleString('en-SG')} sq ft` };
  const asks = [...st.listings, ...GURU].filter(l => l.type === h.type && l.district === h.district);
  const l = asks.sort((a, b) => Math.abs(a.sqft - h.sqft) - Math.abs(b.sqft - h.sqft))[0];
  return l && Math.abs(l.sqft / h.sqft - 1) < 0.25 ? { mid: l.price, head: `A similar home asks ${$$(l.price)}`, text: `${l.name}, ${l.sqft.toLocaleString('en-SG')} sq ft, on PropertyGuru. Buyers often pay less than the asking price` } : null;
}
function pasteHome() {
  const { listings, problem } = readPaste($('paste').value);
  if (!listings.length) { $('paste-msg').replaceChildren(el('p.err', null, problem)); return; }
  const l = listings[0], h = st.home;
  Object.assign(h, { type: l.type, name: l.name, block: l.type === 'hdb' ? String(l.address || l.name || '').split(',')[0].slice(0, 60) : '', asking: l.price, price: l.price, sqft: l.sqft, lease: l.lease, fee: l.fee, flat: FLATS[l.flat] ? l.flat : '', town: l.town || '', district: l.district || 0 });
  changed(); draw();
  const missing = [!l.lease && 'lease', l.type === 'hdb' ? !l.town && 'town' : !l.district && 'area'].filter(Boolean);
  $('paste-msg').replaceChildren(el('p.note.good', null, `Filled in from ${l.name}, asking ${$$(l.price)}. Buyers often pay less than asking, so lower the price if you think it is high.${missing.length ? ` Please add the ${missing.join(' and ')} yourself.` : ' Please check it below.'}${listings.length > 1 ? ' You pasted several homes, so we used the first.' : ''}`));
}
const isSenior = i => (st.people[i].age ?? 0) >= calc().S.cpfAge;
// The example's numbers never become theirs, and answers the other path cannot show are cleared.
function setPath(path) { if (st.example) st = blank(); st.path = path; st.money.otherHomes = st.money.otherLoans = 0; if (path === 'buy') { st.wish.dir = 'any'; st.plan.mode = 'sell'; st.now.live = 'rent'; } st.pick = null; changed(); go(1); }
const switchPath = (text, path, label) => el('p.switch', null, text, ' ', el('button.btn.slim', { type: 'button', id: 'switch-path', onclick: () => setPath(path) }, label));
const showSenior = i => () => { for (const k of ['frsGap', 'pension']) { const b = $(fid(`people.${i}.${k}`) + '-box'); if (b) b.hidden = !isSenior(i); } };

const ASK = {
  home: { title: 'What are you selling?', body: () => [
    switchPath('Not selling anything?', 'buy', 'Buying instead?'),
    chips('home.type', Object.entries(TYPES), { label: 'Type of home', pics: true }),
    el('details.paste', { open: !!st.home.asking }, el('summary', null, 'Fill it in from a similar PropertyGuru listing'), el('p.hint', { id: 'paste-h' }, 'Open a listing like your home. Select everything on that page and copy it, then paste below.'), el('label.sr', { for: 'paste' }, 'Paste a similar listing'), el('textarea', { id: 'paste', placeholder: 'Paste here', 'aria-describedby': 'paste-h', onpaste: keepCopy }), el('div.row', null, el('button.btn.main', { type: 'button', onclick: pasteHome }, 'Fill in my home'), outside(searchLinks({ type: st.home.type, flat: st.home.flat, town: st.home.town, district: st.home.district || null, price: 2e6 }).pg, 'Find one on PropertyGuru', 'link'))), el('div', { id: 'paste-msg', role: 'status' }),
    st.home.type === 'hdb' && el('div.group.field', { id: fid('home.flat') + '-box' }, el('span.lab', null, 'Flat type'), chips('home.flat', Object.entries(FLATS), { label: 'Flat type' })),
    el('div.fields', null,
      st.home.type === 'hdb' ? [selectField('home.town', 'Town', [...new Set(HDB_SALES.rows.map(r => r[1]))].sort().map(t => [t, title(t)]), { need: 1 }), textField('home.block', 'Block and street (optional)', { placeholder: '123 Tampines Street 11', hint: 'Finds the last sale in your own block' })] : selectField('home.district', 'Area', Array.from({ length: 28 }, (_, i) => [i + 1, `${districtName(i + 1)} (D${i + 1})`]), { need: 1 }),
      numField('home.sqft', 'Size', { post: 'sq ft', need: 1, hint: '1 sq m is about 10.8 sq ft' }), numField('home.lease', 'Lease left', { post: 'years', hint: st.home.type === 'hdb' ? 'Flats start at 99' : '999 for freehold' }),
      money('home.price', 'What it will likely sell for', { need: 1 })),
    live(() => { const s = salesLikeMine(); return s && el('div.sold', null, el('p', null, el('b', null, s.head), el('span', null, s.text)), el('button.btn.slim', { type: 'button', id: 'use-price', onclick: () => { write('home.price', s.mid); $(fid('home.price')).value = commas(s.mid); right($(fid('home.price'))); } }, `Use ${$$(s.mid)}`)); }),
  ] },
  owe: { title: 'What do you still owe on it?', body: () => [
    el('div.fields', null, money('home.loan', 'Home loan left', { need: 1, hint: 'Type 0 if fully paid' }), numField('home.years', 'Years left to pay', { post: 'years' }), numField('home.rate', 'Interest rate now', { post: '%', need: 1, hint: `The HDB rate is ${BASE.hdbRate}%` }), dateField('home.bought', 'When did you buy it?', { need: 1, hint: "Selling early can mean seller's stamp duty" }),
      people(st).map((p, i) => money(`people.${i}.cpfUsed`, st.couple ? (i ? "Partner's CPF used for this home" : 'My CPF used for this home') : 'CPF used for this home', { need: 1, hint: 'CPF app, Home ownership: amount used plus interest. Type 0 if none' }))),
    more('Lock-in, subsidies and other selling costs', el('div.fields', null, el('div.field', null, checkField('home.lockIn', 'My loan is still in its lock-in period')), money('home.clawback', 'Bank subsidies to pay back', { hint: 'Common if you refinanced within 3 years' }), money('home.otherSell', 'Other selling costs', { hint: 'Repairs, storage, upgrading bills' }), money('home.fee', 'Maintenance fee each month', { hint: 'Leave empty to use a typical amount' }))),
  ] },
  live: { title: 'Where do you live now?', body: () => [
    switchPath('Selling a home to pay for it?', 'sell', 'Selling my home'),
    chips('now.live', [['rent', 'Renting'], ['family', 'With family'], ['own', 'In a home I am keeping']], { label: 'Where you live now', pics: { rent: ['condo', 'key'], family: ['hdb', 'heart'], own: ['landed', 'overview'] }, after: v => { if (v !== 'own') { st.money.otherHomes = 0; st.money.otherLoans = 0; } else if (!st.money.otherHomes) st.money.otherHomes = 1; } }),
    st.now.live === 'rent' && el('div.fields', null, money('now.rent', 'Rent each month', { need: 1, hint: 'You stop paying this after you move' })),
    st.now.live === 'own' && [el('div.fields', null, selectField('now.own', 'What are you keeping?', [['hdb', 'HDB flat'], ['private', 'Private home']]), numField('money.otherHomes', 'How many homes are you keeping?', { zero: 1 }), numField('money.otherLoans', 'How many still have a loan?', { zero: 1 })), checkField('now.cpfKept', 'We used CPF to pay for a home we are keeping'), el('p.note.info', null, `Keeping a home means extra stamp duty (ABSD) on the next one: ${BASE.absd.SC[1]}% for citizens buying a second home. It also lowers the most a bank can lend.`)],
    checkField('now.soldPrivate', 'We sold a private home in the last 30 months'),
  ] },
  who: { get title() { return buyOnly(st) ? 'Who is buying?' : 'Who is moving?'; }, body: () => [
    chips('couple', [[true, 'Me and my partner'], [false, 'Just me']], { label: 'Who is buying', after: v => { if (!v && st.plan.firstTimer === 'one') st.plan.firstTimer = ''; } }),
    st.couple && checkField('married', 'We are married, or will be before we buy'),
    people(st).map((p, i) => el('fieldset.person', null, el('legend', null, i ? 'My partner' : 'Me'),
      el('div.fields', null, numField(`people.${i}.age`, 'Age', { post: 'years', need: 1, after: showSenior(i) }), money(`people.${i}.fixed`, 'Monthly pay before CPF', { need: 1, hint: 'Type 0 if not working' }), money(`people.${i}.oa`, 'CPF Ordinary Account now', { need: 1, hint: buyOnly(st) ? 'From the CPF app' : 'Today, without your home refund' }), selectField(`people.${i}.cit`, 'Citizenship', [['SC', 'Singapore Citizen'], ['SPR', 'Permanent Resident'], ['FR', 'Foreigner']]),
        numField(`people.${i}.retire`, 'Plan to stop working at', { post: 'years' }), !buyOnly(st) && money(`people.${i}.frsGap`, 'Retirement Account shortfall', { hidden: !isSenior(i), hint: 'From 55, CPF from your sale fills this first. In the CPF app: Full Retirement Sum minus what you have' }), money(`people.${i}.pension`, 'Monthly income after you stop work', { hidden: !isSenior(i), hint: 'CPF LIFE payouts, pension, rent received' })),
      more('Bonus, take-home pay, CPF Special Account', el('div.fields', null, money(`people.${i}.variable`, 'Bonus or commission, monthly average', { hint: 'Banks count only part of this' }), money(`people.${i}.takeHome`, 'Take-home pay each month', { hint: 'Leave empty and we work it out' }), money(`people.${i}.sa`, isSenior(i) ? 'CPF Retirement Account' : 'CPF Special Account', { hint: 'Only matters if you own two homes at once' }))))),
    buyOnly(st) && el('div.fields', null, firstTimer(1)),
  ] },
  money: { title: 'What are you OK to spend?', body: () => [
    el('div.fields', null, money('money.savings', 'Savings you can use', { need: 1, hint: 'Cash, and what you can quickly turn into cash' }), money('money.spending', 'What you spend each month', { need: 1, hint: buyOnly(st) ? 'Everything except rent and loans' : 'Everything except your home and loans' }), money('plan.reno', 'Renovation and furniture budget', { need: 1, hint: 'Your own figure. Type 0 if none' }), money('money.debts', 'Other loan payments each month', { zero: 1, hint: buyOnly(st) && st.now.live === 'own' ? 'Car, study, cards, and the loan on the home you keep' : 'Car, study, credit cards' }), numField('money.debtYears', 'Years left on those loans', { post: 'years', hint: 'Leave empty if you have none' }), money('money.keep', 'Savings to always keep aside', { placeholder: `${calc().S.keepMonths} months of spending`, hint: 'For emergencies' })),
    !buyOnly(st) && stayFields(),
    el('div.field.more', { id: 'f-money-extra-box' }, extraSlider(), live(() => { const { today } = calc(), left = spare(); return el('p', null, !buyOnly(st) && [`Your home takes about ${$$(today.pocket)} of your cash each month today, after CPF. You are OK with up to ${$$(today.pocket + st.money.extra)}. `], st.money.spending !== null && people(st).every(p => p.fixed !== null && p.age) && (left > 0 ? `After tax, CPF, ${buyOnly(st) && st.now.live === 'rent' ? 'rent, ' : ''}loans and spending, about ${$$(left)} of your pay is left each month.` : 'Your pay does not cover your costs today, so anything extra comes out of savings.')); })),
    !buyOnly(st) && more('Other homes you will keep', el('div.fields', null, numField('money.otherHomes', 'Other homes you will keep', { zero: 1 }), numField('money.otherLoans', 'How many of them have a loan', { zero: 1, hint: 'Add their payments to other loan payments' }))),
  ] },
  wish: { title: 'What would you love next?', body: () => [
    !buyOnly(st) && group('Compared with now', chips('wish.dir', [['any', 'Show me everything'], ['up', 'Upgrade'], ['same', 'Similar'], ['down', 'Downgrade']], { label: 'Direction' })),
    group('Type of home', chips('wish.types', Object.entries(TYPES), { label: 'Types wanted', pics: true })),
    group('Bedrooms', chips('wish.beds', BEDS, { label: 'Bedrooms' })), group('Smallest size', chips('wish.sqft', SIZES, { label: 'Smallest size' })),
    more('Choose areas', areaChips()), more('Moving costs and grants', costFields()),
    el('p.hint', null, 'Leave anything empty to keep it open.'),
  ] },
};
const BEDS = [[0, 'Any'], [2, '2 or more'], [3, '3 or more'], [4, '4 or more']], SIZES = [[0, 'Any'], [700, '700 sq ft'], [900, '900 sq ft'], [1100, '1,100 sq ft'], [1300, '1,300 sq ft']];
const areaChips = () => PLACES.map(([r, list], i) => el('div.region', null, el('span', null, r), chips('wish.places', list.map(p => [p[0], p[0]]), { label: 'Areas in ' + r, tag: i + '-' })));
const firstTimer = need => selectField('plan.firstTimer', 'Had an HDB grant or subsidised flat before?', st.couple ? [...(need ? [] : [['', 'Not sure, leave grants out']]), ['both', 'No, neither of us'], ['one', 'One of us has'], ['none', 'Yes, both of us']] : [...(need ? [] : [['', 'Not sure, leave grants out']]), ['both', 'No, never'], ['none', 'Yes']], { need, hint: 'First-timers can get CPF grants for a resale flat' });
// Between selling and moving in. Their choice: we never assume rent.
const stayFields = () => el('div.group.field', { id: fid('plan.stay') + '-box' }, el('span.lab', null, 'If your new home is not ready yet, where will you stay?'), chips('plan.stay', [['family', 'With family, no rent'], ['rent', 'Rent a place']], { label: 'Where you will stay' }), st.plan.stay === 'rent' && el('div.fields', null, money('plan.rent', 'Rent each month', { need: 1, hint: st.home.type === 'hdb' && calc().S.hdbRent[`${st.home.town}|${st.home.flat}`] ? `Flats like yours rent for about ${$$(calc().S.hdbRent[`${st.home.town}|${st.home.flat}`])} (HDB data)` : 'What you expect to pay' })));
const costFields = () => { const { S } = calc(), only = buyOnly(st); return el('div.fields', null, money('plan.move', 'Movers and storage', { hint: 'Counted as $0 until you add it' }),
  (!only || st.now.live === 'rent') && numField('plan.rentMonths', only ? 'Months of rent while you renovate' : 'Months renting between homes', { post: 'months', placeholder: 'From your dates', hint: only ? '' : 'Type 0 if you can stay with family' }), !only && money('plan.rent', 'Rent each month', { placeholder: commas(rentOf(st, S)), hint: 'Leave empty to use typical rent for a home like yours' }),
  selectField('plan.parents', 'Living near parents or children?', [['no', 'No, or not sure'], ['near', 'Within 4 km'], ['with', 'In the same flat']], { hint: 'May give a Proximity Housing Grant for an HDB flat' }), !only && firstTimer(0), money('plan.cov', 'Cash above HDB valuation', { zero: 1 })); };

// What we already know, shown while they answer, so every question pays off straight away.
function soFar() {
  const h = st.home, bits = [], { S, sl } = calc(), only = buyOnly(st);
  const sold = h.price && h.loan !== null && people(st).every(p => p.cpfUsed !== null);
  if (!only) bits.push(['Your home', h.price && $$(h.price)], ['Cash in hand after selling', sold && $$(sl.cash)], ['Back to CPF', sold && $$(sl.cpfBack)]);
  if (only && st.now.live === 'rent') bits.push(['Rent you will stop paying', st.now.rent && $$(st.now.rent)]);
  let lend = null;
  if (people(st).every(p => p.fixed !== null && p.age)) { const y = Math.max(1, Math.floor(Math.min(S.yearsStd, S.loanAge - loanAgeOf(st)))), pay = people(st).reduce((a, p) => a + n0(p.fixed) + n0(p.variable) * (1 - S.varHaircut / 100), 0); lend = $$(loanFor(Math.max(0, pay * S.tdsr / 100 - n0(st.money.debts)), S.stressBank, y)); }
  bits.push(['Most a bank could lend', lend], ['Comfortable budget', ready() && $$(calc().budgets[topKind()].comfort.price)]);
  const kind = only ? st.wish.types[0] || 'condo' : h.type;
  return el('aside.sofar', { 'aria-label': 'What we know so far' }, el('div.sofar-pic', null, only ? building(kind, 'x') : picture({ ...h, id: 'home', name: 'your home', src: 'home' })), el('dl', null, bits.map(([a, b]) => el('div' + (b ? '' : '.yet'), null, el('dt', null, named(a)), el('dd', null, b || el('span.sr', null, 'Not known yet'))))));
}

// ---------- shared pieces of the answers ----------
const WHY = { upfront: 'cash and CPF for the downpayment and fees', income: 'how much a lender gives on your income', monthly: 'the monthly amount you set', living: 'savings that must cover living costs for years ahead' };
const why = b => (b.blocked ? b.blocked : (b.why || []).length ? 'Held back by ' + [...new Set(b.why.filter(w => WHY[w]).map(w => WHY[w]))].join(' and ') : '');
const HOMES_UP = { hdb: 'HDB flats', condo: 'Condos', landed: 'Landed homes' }, A_HOME = { hdb: 'HDB flat', condo: 'condo', landed: 'landed home' };
const LEVEL = { comfort: ['good', 'Comfortable'], stretch: ['warn', 'A stretch'], max: ['warn', 'Uses emergency savings'], no: ['bad', 'Out of reach'] };
// Short plain explanations, shown on hover, focus or tap.
const TIPS = {
  'Each month': 'Loan payment, property tax, upkeep and insurance together.', 'From your pocket': 'What leaves your bank account each month after CPF pays its share of the loan.', 'Savings left': 'Your cash after the move is fully paid for, before you save any more.', 'Cost of moving': 'Selling and buying costs together: taxes, agents, lawyers, renovation, movers and rent.', 'Move in': 'Uses typical waiting times to sell, buy and renovate.', 'Lowest savings': 'The lowest point your cash reaches during the move, and when.',
  'Yours in 10 years': 'What you would own minus what you would owe: home value, CPF and savings, less the loan. It uses the price and pay growth on the Future page.', 'Between homes': 'Time after handing over the old home and before the new one is ready.', 'Owning both': 'Time when you pay for two homes.', 'Get the keys': 'When the purchase completes.',
  'Back to your CPF': 'The CPF you used for this home, plus the interest it would have earned. It goes back into your own account.', 'Costs and taxes': "Agent, lawyer, seller's stamp duty and other selling costs.", 'Cash in hand': 'What reaches your bank account after the sale.', 'Loan repaid': 'What you still owe on your home today.',
  'Your CPF': 'Money in your Ordinary Account. It can pay for the home, stamp duty and lawyer, not renovation or agents.', 'Your cash': 'Money from your bank account, including cash from your sale.', 'Housing grants': 'HDB pays grants into your CPF if it approves them.', 'Bank loan': 'What we suggest you borrow. The limit depends on your pay, age and the price.', 'HDB loan': 'A loan from HDB. It costs a little more than CPF pays.',
};
const LEVEL_TIPS = { comfort: 'Keeps your emergency savings, stays within the monthly amount you set, and covers your living costs for years ahead.', stretch: 'You could get the loan and keep your emergency savings, but it goes past a limit you set or leaves less room later.', max: 'Allowed by the rules, but it uses savings you wanted to keep.', no: 'The loan, cash and CPF together do not cover it.' };
const term = (name, text, cls = '') => el('button.term' + cls, { type: 'button', 'data-tip': text }, name);
const named = name => (TIPS[name] ? term(name, TIPS[name]) : name);
const tag = level => term(LEVEL[level][1], LEVEL_TIPS[level], '.tag.' + LEVEL[level][0]);
const figures = rows => el('dl.pay.big-pay', null, rows.map(([a, b, c]) => el('div', null, el('dt', null, named(a)), el('dd', null, b, el('small', null, c)))));
let tipFor = null;
function hideTip() { if (!tipFor) return; tipFor.removeAttribute('aria-describedby'); tipFor = null; $('tip').hidePopover?.(); }
function showTip(n) {
  const box = $('tip'); if (!box.showPopover) return; hideTip(); tipFor = n; box.textContent = n.dataset.tip; n.setAttribute('aria-describedby', 'tip'); box.showPopover();
  const a = n.getBoundingClientRect(), b = box.getBoundingClientRect(), up = a.top > b.height + 90; box.style.left = Math.max(12, Math.min(innerWidth - b.width - 12, a.left + a.width / 2 - b.width / 2)) + 'px'; box.style.top = (up ? a.top - b.height - 9 : a.bottom + 9) + 'px';
}
const tipAt = e => e.target.closest?.('[data-tip]');
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const n = tipAt(e); if (n && n !== tipFor) showTip(n); else if (!n) hideTip(); });
document.addEventListener('focusin', e => { const n = tipAt(e); if (n && n.matches(':focus-visible')) showTip(n); else hideTip(); });
document.addEventListener('click', e => { const n = tipAt(e); if (n) showTip(n); else hideTip(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && tipFor) { e.preventDefault(); hideTip(); } });
addEventListener('scroll', hideTip, { passive: true, capture: true });
const table = (caption, head, rows, o = {}) => el('div.scroll', { tabindex: 0, role: 'region', 'aria-label': caption }, el('table', null, el('caption' + (o.hide ? '.sr' : ''), null, caption), head && el('thead', null, el('tr', null, head.map((h, i) => el('th' + (i ? '.r' : ''), { scope: 'col' }, h)))), el('tbody', null, rows)));
const line = ([label, amount, how], total) => el('tr' + (total ? '.total' : ''), null, el('td', null, label, how && el('small', null, how)), el('td.r', null, $$(amount)));
const facts = h => [h.beds === 0 ? 'Studio' : h.beds && plural(h.beds, 'bed'), h.baths && plural(h.baths, 'bath'), h.sqft && `${h.sqft.toLocaleString('en-SG')} sq ft`].filter(Boolean).join(', ');
// Where the price comes from, in words.
const basis = h => (h.src === 'area' ? `Last sold: ${h.sold}` : 'Asking price on PropertyGuru');
const strip = ({ rows, ...h }) => h;
const isSaved = h => st.saved.some(s => s.id === h.id);
const heart = h => el('button.heart', { type: 'button', id: 'heart-' + h.id, 'aria-pressed': String(isSaved(h)), 'aria-label': `${isSaved(h) ? 'Remove from' : 'Add to'} shortlist: ${h.name}`, onclick: () => { const was = isSaved(h), before = st.saved; st.saved = was ? st.saved.filter(s => s.id !== h.id) : [...st.saved, strip(h)].slice(-20); changed(); draw(); toast(was ? 'Removed from your shortlist.' : 'Saved to your shortlist.', was && (() => { st.saved = before; changed(); draw(); })); } }, icon('heart'));
const modeNow = () => (buyOnly(st) ? 'sell' : st.plan.mode);
const planFor = (h, mode = modeNow()) => { const { S, sl } = calc(); return movePlan(forMaths(h), st, S, sl, { start: st.plan.start, mode }); };
const stayRows = () => { const c = calc(); return (c.stay ??= timeline({ kind: 'stay' }, st, c.S, c.sl).rows); };
const moveRows = (h, deal) => { const { S, sl } = calc(); return timeline({ kind: 'move', home: forMaths(h), deal }, st, S, sl); };
const stayName = () => (!buyOnly(st) ? 'Stay put' : { rent: 'Keep renting', family: 'Stay with family', own: 'Buy nothing' }[st.now.live]);
const strain = x => (x.level === 'no' ? `You would be ${$$(x.deal.short)} short. ${why(x.deal)}.` : x.level === 'max' ? `It uses savings you wanted to keep. You would have ${$$(x.deal.cashLeft)} left.` : x.deal.pocketTop > x.deal.limit + 1 ? `It takes ${$$(x.deal.pocketTop - x.deal.limit)} more cash a month than you set.` : 'It needs a longer loan, or your savings may not cover your living costs for long enough.');

// One bar split into parts, each part named with its amount underneath.
function splitBar(heading, total, parts, action) {
  const shown = parts.filter(p => p[1] >= 0.5), all = shown.reduce((t, p) => t + p[1], 0) || 1;
  return el('section.split', null, el('div.split-head', null, el('h2', null, heading), el('b', null, $$(total)), action), el('div.split-bar', { 'aria-hidden': 'true' }, shown.map(([name, v, c]) => el('i.' + c, { style: `flex-grow:${v / all}`, 'data-tip': `${name}: ${$$(v)}, ${Math.round(v / all * 100)}%` }))),
    el('ul', null, shown.map(([name, v, c]) => el('li', null, el('i.' + c, { 'aria-hidden': 'true' }), el('span', null, named(name)), el('b', null, $$(v))))));
}
const saleBar = action => { const { sl } = calc(); return splitBar('Selling your home', sl.price, [['Loan repaid', st.home.loan || 0, 'loan'], ['Back to your CPF', sl.cpfBack, 'cpf'], ['Costs and taxes', sl.fees, 'costs'], ['Cash in hand', Math.max(0, sl.cash), 'cash']], action); };
const buyBar = (h, e, action) => { const total = h.price + e.fees, rest = Math.max(0, total - e.L - e.cpfUsed - e.bridged - e.cash); return splitBar('Buying it, with fees and renovation', total, [[e.hdbLoan ? 'HDB loan' : 'Bank loan', e.L, 'loan'], ['Your CPF', e.cpfUsed, 'cpf'], ['Housing grants', rest, 'costs'], ['Your cash', e.cash + e.bridged, 'cash']], action); };

function card(x) {
  const { h, deal, level } = x, picked = st.pick?.id === h.id, low = level !== 'no' && !deal.blocked && planFor(h).low < 0;
  return el('article.home' + (picked ? '.picked' : ''), null, el('div.shot', null, picture(h), h.src === 'area' && el('span.stamp', null, 'Sold'), heart(h)),
    el('div.price', null, el('b', null, $$(h.price)), deal.blocked ? el('span.tag.bad', null, 'Not open to you') : tag(level)), el('h3', null, nameOf(h)), el('p.soft', null, `${facts(h)}, ${leaseText(h.lease)}`), h.src === 'area' && el('p.soft.small', null, basis(h)), h.on && old(h.on) && el('p.small.warn-text', null, `You added this on ${day(h.on)}. It may be sold by now.`),
    deal.blocked ? el('p.small.warn-text', null, deal.blocked + '.') : el('dl.pay', null, [['Each month', $$(deal.monthly)], [level === 'no' ? 'Short by' : 'Savings left', $$(level === 'no' ? deal.short : deal.cashLeft)]].map(([a, b]) => el('div', null, el('dt', null, named(a)), el('dd', null, b)))),
    low && el('p.small.warn-text', null, 'Short of cash for a while during the move. See the plan.'),
    el('button.btn', { type: 'button', 'aria-label': 'See the numbers for ' + h.name, onclick: () => details(h) }, 'See the numbers'),
    h.src === 'area' && !deal.blocked && el('p.today', null, outside(liveSearch({ type: h.type === 'ec' ? 'condo' : h.type, ec: h.type === 'ec' && 'only', towns: [h.town], districts: h.district ? [h.district] : [], price: h.price * 1.05, beds: h.beds }), "See today's listings like this", 'link')));
}

// ---------- overview: the street ----------
const blockNo = h => (h.type === 'hdb' && (h.sold || h.name || '').match(/(?:^|Blk )(\d{1,4}[A-Z]?)\b/)?.[1]) || '';
// The first thing they see: the number, what drives it, and what each kind of home comes to.
function budgetCard() {
  const tile = k => { const pic = building(k, k === 'hdb' ? (buyOnly(st) ? 'x' : st.home.town) : 'x'), text = live(() => { const b = calc().budgets[k], v = b.comfort.price, s = b.stretch.price; return [el('span', null, HOMES_UP[k]), b.comfort.blocked ? el('b.none', null, 'Not open to you') : b.comfort.real ? el('b', null, roll('b-' + k, v, short)) : el('b.none', null, b.stretch.real ? 'Only with a stretch' : 'Out of reach'), el('small', null, b.comfort.blocked ? 'Tap to see why' : !b.stretch.real && Number.isFinite(b.comfort.low) ? `Lowest found ${short(b.comfort.low)}` : s > v + 5000 ? `${short(s)} with a stretch` : 'your comfortable top')]; }, 'span');
    return el('button.tile.' + k, { type: 'button', id: 'tile-' + k, onclick: () => { st.wish.types = k === 'condo' ? ['condo', 'ec'] : [k]; changed(); go(7); } }, pic, text); };
  return el('section.wrap.hero', null, el('div.budget', null, live(() => { const { budgets } = calc(), k = topKind(), b = budgets[k].comfort, gain = b.price - st.home.price; return [
      el('h1', null, el('span', null, b.real ? `You can comfortably buy ${k === 'hdb' ? 'an' : 'a'} ${A_HOME[k]} up to` : 'Nothing fits comfortably yet'), b.real > 0 && el('b', null, roll('budget', b.price))),
      el('p', null, !b.real ? (b.price ? `Your comfortable top is ${$$(b.price)}, but the cheapest ${A_HOME[k]} we found is ${$$(b.low)}. ${why(b)}.` : `${why(b)}.${(b.why || []).includes('monthly') ? ' Move the slider to change your monthly amount.' : ''}`) : buyOnly(st) ? `${why(b)}.` : [el('mark', null, `${gain >= 0 ? '+' : '-'}${$$(Math.abs(gain))}`), ' against your home today. ', why(b) + '.'])]; }), el('div.more', null, extraSlider())),
    el('div.tiles', null, ['hdb', 'condo', 'landed'].map(tile)));
}
function overview() {
  return [budgetCard(),
    live(() => { const { S, sl } = calc(), list = warnings(st, S, TODAY); return el('div.wrap', null, list.map(n => el('div.note.' + n.level, null, n.text, n.start && el('button.link', { type: 'button', onclick: () => { st.plan.start = n.start; changed(); draw(); toast(`Plan now starts ${day(n.start)}.`); } }, 'Start my plan then'))), st.plan.lender === 'hdb' && hdbLoanAllowed(st, S) && el('p.note.warn', null, `We used a bank loan instead of an HDB loan. ${hdbLoanAllowed(st, S)}.`), sl.cash < 0 && el('p.note.bad', null, `Selling at ${$$(sl.price)} leaves you ${$$(-sl.cash)} short after the loan, CPF and fees.`), sl.ssd > 0 && sl.drop && el('p.note.warn', null, `Selling now costs ${$$(sl.ssd)} in seller's stamp duty. If your buyer commits on or after ${day(sl.drop.on)}, it falls to ${sl.drop.pct}%.`)); }),
    live(() => { const h = chosen(), { rate } = calc(); if (!h) return needHome(); if (shutOut(h)) return shutOut(h); const x = rate(h), e = x.deal, m = planFor(h), ten = moveRows(h, e).rows[10].worth, stay = stayRows()[10].worth, showAll = el('button.link', { type: 'button', onclick: working }, 'Every line');
      return [el('section.wrap.match', null, el('div.shot', null, picture(h), h.src === 'area' && el('span.stamp', null, 'Sold'), heart(h)), el('div', null, el('h2', null, matchName(x)), el('div.price', null, el('b', null, $$(h.price)), tag(x.level)), el('h3', null, nameOf(h)), el('p.soft', null, `${facts(h)}. ${basis(h)}`), x.level !== 'comfort' && el('p.small.warn-text', null, strain(x)),
          figures([['Each month', $$(e.monthly), `${$$(e.pocket)} of it in cash (${signed(e.pocketChange).toLowerCase()} against today)`], ['Savings left', $$(e.cashLeft), 'after moving in'], ['Move in', new Date(m.moveIn + 'T00:00:00').toLocaleDateString('en-SG', { month: 'short', year: 'numeric' }), 'if you start ' + (st.plan.start === TODAY ? 'today' : day(st.plan.start))], ['Yours in 10 years', short(ten), `${stayName()}: ${short(stay)}`]]),
          el('div.row', null, el('button.btn.main', { type: 'button', onclick: () => go(7) }, 'See homes that fit'), el('button.btn', { type: 'button', onclick: () => details(h) }, 'See the numbers')))),
        el('div.wrap.splits', null, !buyOnly(st) && saleBar(showAll), buyBar(h, e)), e.L > 0 && el('p.wrap.hint.keep', null, `To keep the loan small, we use your CPF first, then savings above ${$$(Math.min(e.reserve || 0, e.cashLeft))}. To hold back more cash, raise "Savings to always keep aside" in your answers.`)]; })];
}
function working() {
  const { sl } = calc();
  sheet('From selling price to cash', table('Selling your home', null, [...sl.lines.map(l => line(l)), line(['Cash in hand', sl.cash], true)], { hide: 1 }), el('p.hint', null, 'Your lawyer and bank will give the exact figures.'));
}

// ---------- homes ----------
let showCount = 9, tab = GURU.length || st.listings.length ? 'all' : 'areas';
const filterText = () => { const w = st.wish; return [w.types.length ? w.types.map(t => TYPES[t]).join(', ') : 'Any type', w.beds ? `${w.beds}+ bedrooms` : '', w.sqft ? `${w.sqft}+ sq ft` : '', w.places.length ? (w.places.length > 2 ? `${w.places.length} areas` : w.places.join(', ')) : 'all areas', { comfort: 'comfortable for you', stretch: 'with a stretch', all: 'every price' }[w.show]].filter(Boolean).join(', '); };
function homesPage() {
  return [el('section.wrap', null, el('div.find', null, el('div', null, el('h1', null, 'Find your home'), el('p.soft', null, 'Search PropertyGuru with your budget filled in. Those results are always up to date. Copy the page, paste it here, and we check every home. Use "Save Search" there to hear about new ones.')), live(() => el('div.row', null, searches().map(s => outside(s.url, `Search ${HOMES_UP[s.type].replace(/^[CL]/, c => c.toLowerCase())}${s.price ? ` up to ${short(Math.ceil(s.price / 1e4) * 1e4)}` : ''}`, 'btn.main')), el('button.btn', { type: 'button', id: 'paste-open', onclick: pasteSheet }, 'Paste what you found'))))),
    el('div.wrap', null, el('div.tools', null, el('div.tabs', { role: 'group', 'aria-label': 'Which homes' }, [['all', 'For sale'], ['areas', 'Last sold'], ['saved', 'Shortlist']].map(([k, t]) => el('button', { type: 'button', id: 'tab-' + k, 'aria-pressed': String(tab === k), onclick: () => { tab = k; showCount = 9; draw(); } }, k === 'saved' ? live(() => `Shortlist (${st.saved.length})`, 'span') : t))), el('details.filter', null, el('summary', null, icon('filter'), live(filterText, 'span')), el('div.bar', null, !buyOnly(st) && selectField('wish.dir', 'Compared with now', [['any', 'Everything'], ['up', 'Upgrade'], ['same', 'Similar'], ['down', 'Downgrade']]), selectField('wish.beds', 'Bedrooms', BEDS), selectField('wish.sqft', 'Smallest size', SIZES), selectField('wish.show', 'Show', [['comfort', 'Comfortable'], ['stretch', 'With a stretch'], ['all', 'Every price']]), selectField('wish.sort', 'Sort by', [['best', 'Best match'], ['cheap', 'Lowest monthly'], ['big', 'Biggest'], ['saved', 'Most savings left']])),
        group('Type of home', chips('wish.types', Object.entries(TYPES), { label: 'Types wanted' })), areaChips())),
      live(() => (tab === 'saved' ? shortlist() : tab === 'areas' ? lastSoldList() : forSale())))];
}
const empty = (head, text, ...kids) => el('div.empty', null, svg('0 0 40 40', LOGO), el('div', null, el('h3', null, head), el('p', null, text), kids));
function moreButton(left) { return left > 0 && el('div.center', null, el('button.btn', { type: 'button', id: 'more', onclick: () => { showCount += 9; refresh(); } }, `Show more (${left} left)`)); }
function nothing(all, closer) {
  const shut = all.length > 0 && all.every(x => x.deal.blocked) && all[0].deal.blocked; if (shut) return empty('Not open to you', shut + '.');
  const w = st.wish, near = all.filter(x => x.level !== 'comfort' && !x.deal.blocked).sort((a, b) => a.deal.short - b.deal.short || a.deal.monthly - b.deal.monthly)[0];
  return empty('Nothing here fits yet', near ? `The closest is ${near.h.name} at ${$$(near.h.price)}. ${strain(near)}` : closer, all.length > 0 && w.show !== 'all' && el('button.btn', { type: 'button', id: 'show-more-expensive', onclick: () => { write('wish.show', w.show === 'comfort' ? 'stretch' : 'all'); draw(); } }, 'Show homes that cost more'));
}
function forSale() {
  const mine = matches(st.listings), guru = matches(GURU);
  return [st.listings.length > 0 && [mine.shown.length ? el('div.cards', null, mine.shown.slice(0, showCount).map(card)) : nothing(mine.all, 'None of the homes you pasted fit your filters.'), moreButton(mine.shown.length - showCount), el('button.link', { type: 'button', id: 'clear-mine', onclick: () => { if (confirm('Remove all the homes you pasted? Your shortlist stays.')) { st.listings = []; changed(); draw(); } } }, `Clear my ${plural(st.listings.length, 'pasted home')}`)],
    GURU.length > 0 && [el('p.soft.listed', null, `PropertyGuru listings saved on ${day(GURU_LISTINGS.date)}. Some may be sold, so search above for today's.`), guru.shown.length ? el('div.cards', null, guru.shown.slice(0, showCount).map(card)) : nothing(guru.all, 'No saved listing is in these areas. Search PropertyGuru above.'), moreButton(guru.shown.length - showCount)],
    !GURU.length && !st.listings.length && empty('Your listings go here', 'Search PropertyGuru above, copy the results page and paste it. We work out the loan, fees and savings for every home on it.')];
}
function lastSoldList() {
  const { all, shown } = matches(AREAS), w = st.wish, wantsPrivate = !w.types.length || w.types.some(t => t !== 'hdb');
  return [el('p.soft.listed', null, `Real sales recorded by HDB${PRIVATE_AREAS.length ? ' and URA' : ''}, ${monthName(HDB_SALES.from)} to ${monthName(HDB_SALES.to)}. The latest one near the usual price is shown for each area.${wantsPrivate && !PRIVATE_AREAS.length ? ' For condos and landed homes, search PropertyGuru above.' : ''}`),
    shown.length ? el('div.cards', null, shown.slice(0, showCount).map(card)) : nothing(all, 'Try fewer bedrooms, a smaller size or more areas.'), moreButton(shown.length - showCount)];
}
function shortlist() {
  if (!st.saved.length) return empty('Your shortlist is empty', 'Tap the heart on homes you like and we line them up side by side.');
  const { rate } = calc(), xs = st.saved.map(h => { const x = rate(h); return { ...x, ten: x.deal.blocked ? null : moveRows(h, x.deal).rows[10].worth }; });
  const best = (f, big) => { const v = xs.filter(x => !x.deal.blocked).map(x => Math.round(f(x) ?? NaN)).filter(Number.isFinite), top = big ? Math.max(...v) : Math.min(...v); return v.every(n => n === top) ? null : top; };
  const rows = [['Price', x => x.h.price, 0], ['Each month', x => (x.deal.blocked ? null : x.deal.monthly), 0, v => (v === null ? 'Not open to you' : $$(v))], ['In cash, after CPF', x => (x.deal.blocked ? null : x.deal.pocket), 0, v => (v === null ? 'Not open to you' : $$(v))], ['Cost of moving', x => (x.deal.blocked ? null : moveCost(x.deal)), 0, v => (v === null ? 'Not open to you' : $$(v))], ['Savings left', x => (x.deal.blocked ? null : x.deal.cashLeft), 1, v => (v === null ? 'Not open to you' : $$(v))], ['Size', x => x.h.sqft, 1, v => v.toLocaleString('en-SG') + ' sq ft'], ['Price per sq ft', x => Math.round(x.h.price / x.h.sqft), 0], ['Lease left', x => x.h.lease ?? 0, 1, v => (v >= 900 ? 'Freehold' : v ? `${v} years` : 'Not stated')], ['Yours in 10 years', x => x.ten, 1, v => (v === null ? 'None' : short(v))]];
  return [xs.length > 1 && table('Your shortlist compared', ['', ...xs.map(x => x.h.name)], rows.map(([t, f, big, show = $$]) => { const b = best(f, big); return el('tr', null, el('td', null, t), xs.map(x => el('td.r', null, b !== null && Math.round(f(x) ?? NaN) === b ? el('mark', null, show(f(x)), el('span.sr', null, ' (best)')) : show(f(x))))); }), { hide: 1 }), el('div.cards', null, xs.map(card))];
}

// ---------- pop-up sheets ----------
function sheet(heading, ...kids) {
  const d = $('sheet');
  d.replaceChildren(el('div.dlg', null, el('div.dlg-top', null, el('h2', { id: 'sheet-title' }, heading), el('button.btn.slim', { type: 'button', onclick: () => d.close() }, 'Close')), kids));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
function blockKey(h) { const s = locate(h.address || '', BLOCKS); if (s?.units.length) for (const [k, v] of BLOCKS.blocks) if (v.units === s.units) return k; return ''; }
const salesTable = rows => table('Recent HDB sales', ['Where', 'Floor', 'Size', 'Lease left', 'Sold for'], rows.map(r => el('tr', null, el('td', null, addressOf(r), el('small', null, monthName(r[0]))), el('td.r', null, r[5].toLowerCase()), el('td.r', null, `${Math.round(r[6] * 10.7639).toLocaleString('en-SG')} sq ft`), el('td.r', null, `${r[7]} years`), el('td.r', null, $$(r[8])))), { hide: 1 });
function choose(h) { const before = st.pick; st.pick = strip(h); changed(); $('sheet').close(); go(9); toast(`Planning with ${h.name}.`, () => { st.pick = before; changed(); draw(); }); }
function details(h) {
  const { rate, S, sl, budgets } = calc(), x = rate(h), { deal: e, level } = x, k = searchLinks({ ...h, price: Math.max(h.price, budgets[h.type === 'ec' ? 'condo' : h.type].comfort.price) });
  if (e.blocked) return sheet(h.name, picture(h), el('p.note.bad', null, e.blocked + '.'), safeUrl(h.url) && outside(h.url, 'Open listing'));
  const only = buyOnly(st), t = only ? null : timing(forMaths(h), st, S, sl), recent = h.rows && [...h.rows].sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : Math.abs(a[8] - h.price) - Math.abs(b[8] - h.price))).slice(0, 8), key = !h.rows && h.type === 'hdb' && blockKey(h), same = key ? HDB_SALES.rows.filter(r => r[3] + '|' + r[4] === key).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 5) : [];
  const mv = moveRows(h, e), at = [1, 5, 10, 25], stay = stayRows(), g = e.grants;
  sheet(h.name, el('div.shot.cover' + (photoUrl(h.photo) ? '.two' : ''), null, picture(h), photoUrl(h.photo) && picture(h, true)),
    el('div.price', null, el('b', null, $$(h.price)), tag(level)), el('p.soft', null, `${facts(h)}, ${leaseText(h.lease)}. ${basis(h)}`), level !== 'comfort' && el('p.note' + (level === 'no' ? '.bad' : '.warn'), null, strain(x)),
    same.length > 0 && el('p.note.info', null, `Last sold in this block: ${$$(same[0][8])} for ${FLATS[same[0][2]] ? 'a ' + FLATS[same[0][2]] : 'a flat'} of ${Math.round(same[0][6] * 10.7639).toLocaleString('en-SG')} sq ft, ${monthName(same[0][0])}.`),
    el('div.row', null, el('button.btn.main', { type: 'button', onclick: () => choose(h) }, 'Plan with this home'), safeUrl(h.url) ? outside(h.url, h.url.includes('99.co') ? 'Open on 99.co' : 'Open on PropertyGuru') : [outside(k.pg, 'Find one on PropertyGuru'), outside(k.co, 'Find one on 99.co', 'link')], h.src === 'mine' && el('button.link', { type: 'button', onclick: () => { const { listings, pick } = st; st.listings = listings.filter(l => l.id !== h.id); if (pick?.id === h.id) st.pick = null; changed(); $('sheet').close(); draw(); toast('Listing removed.', () => { st.listings = listings; st.pick = pick; changed(); draw(); }); } }, 'Remove')),
    figures([['Each month', $$(e.monthly), `${$$(e.pocket)} of it in cash (${signed(e.pocketChange).toLowerCase()} against today)`], ['From your pocket', $$(e.pocket), 'after monthly CPF'], ['Cost of moving', $$(moveCost(e)), 'taxes, fees, renovation, rent'], ['Savings left', $$(e.cashLeft), 'after moving in']]),
    buyBar(h, e),
    more('Every cost', table('What you need upfront', null, [line(['Price', h.price]), ...e.upfront.filter(u => u[0] !== 'Paid above valuation').map(u => line(u)), line(['Total', h.price + e.fees], true)], { hide: 1 })),
    more('Loan, CPF, grants and cash', table('Where the money comes from', null, [line([e.hdbLoan ? 'HDB loan' : 'Bank loan', e.L, e.L ? `${e.years} years at ${e.rate.toFixed(2)}%${e.pack ? ` with ${e.pack.bank}` : ''}. The most you could borrow is ${$$(e.cap)}, set by ${{ ltv: `the ${Math.round(e.ltv)}% loan limit`, tdsr: 'the limit on all your loan payments', msr: 'the HDB payment limit', sale: 'the rule to use your own money first' }[e.capBy]}` : 'You can buy this without a loan']), line(['CPF', e.cpfUsed, e.share < 1 ? `Limited to ${Math.round(e.share * 100)}% of the price, because the lease does not last the youngest buyer to 95` : `Leaves ${$$(e.oaLeft)} in your Ordinary Account`]), g.first > 0 && line(['First-timer grants', g.first, 'If HDB approves them. Paid into your CPF']), g.near > 0 && line(['Proximity Housing Grant', g.near, 'If HDB approves it']), line(['Cash', e.cash, `Leaves ${$$(e.cashLeft)}`])].filter(Boolean), { hide: 1 })),
    more('Each month', table('Each month', null, [line(['Loan payment', e.pay, `${$$(e.fromCpf)} of this can come from your monthly CPF${e.payTop > e.pay + 1 ? `. Rises to as much as ${$$(e.payTop)} later` : ''}`]), line([h.type === 'hdb' ? 'Conservancy charges' : h.type === 'landed' ? 'Upkeep' : 'Maintenance fee', e.run.fee]), line(['Property tax', e.run.tax, h.type === 'hdb' ? '' : 'Estimate: the taxman sets the yearly value']), line(['Home and mortgage insurance', e.run.insurance]), line(['Total', e.monthly, `Today you pay ${$$(e.now)}`], true)], { hide: 1 })),
    more('Over 25 years', table('What you own minus what you owe', ['', ...at.map(y => (y === 1 ? '1 year' : `${y} years`))], [el('tr', null, el('td', null, 'Move here'), at.map(y => el('td.r', null, short(mv.rows[y].worth)))), el('tr', null, el('td', null, stayName()), at.map(y => el('td.r', null, short(stay[y].worth))))]), mv.broke && el('p.note.warn', null, `In this plan your savings run out around ${YEAR + mv.broke}.`)),
    t && more('Sell first or buy first', table('Sell first or buy first', ['', 'Sell first', 'Buy first'], [['Extra stamp duty (ABSD) to pay', $$(t.sell.absd), $$(t.buy.absd)], ['Of which you can get back', $$(t.sell.absdRefund), $$(t.buy.absdRefund)], ['Largest loan', $$(t.sell.cap), $$(t.buy.cap)], ['Monthly while owning both', 'None', $$(t.buy.monthly + t.sell.now)], ['Can you do it?', t.sell.ok ? 'Yes' : `Short ${$$(t.sell.short)}`, t.buy.ok ? 'Yes' : `Short ${$$(t.buy.short)}`]].map(r => el('tr', null, r.map((c, i) => el(i ? 'td.r' : 'td', null, c)))), { hide: 1 }), t.buy.oaHeld > 0 && el('p.hint', null, `If you buy first, ${$$(t.buy.oaHeld)} of your CPF stays locked until the old home is sold (the Basic Retirement Sum rule).`)),
    recent && more('More homes that sold here', salesTable(recent)), same.length > 1 && more('Other sales in this block', salesTable(same)));
}
function pasteSheet() {
  sheet('Paste what you found', el('p.soft', null, 'Copy a whole PropertyGuru or 99.co page, one listing or a full page of results.'), el('label', { for: 'add' }, 'Paste the page here'), el('textarea', { id: 'add', placeholder: 'Paste here', onpaste: keepCopy }), el('div', { id: 'add-msg', role: 'status' }),
    el('button.btn.main', { type: 'button', onclick: () => { const r = addListings($('add').value); if (r.ok) { $('add').value = ''; tab = 'all'; draw(); } $('add-msg').replaceChildren(el(r.ok ? 'p.note.good' : 'p.err', null, r.text)); } }, 'Check these homes'));
}
const needHome = () => el('div.wrap', null, empty('No home to work with yet', kindsWanted().map(k => calc().budgets[k].comfort.blocked).filter(Boolean).map(t => t + '. ').join('') || 'Nothing on our list matches your choices. Try more areas or types.', el('button.btn', { type: 'button', onclick: () => go(7) }, 'Change what you want')));
const matchName = x => (st.pick ? 'Your chosen home' : x.level !== 'comfort' ? 'Closest match, over your limit' : smaller(x.h) ? 'Closest match, smaller than you asked for' : 'Your best match');
// They picked a home, then changed an answer that rules it out.
const shutOut = h => { const no = calc().rate(h).deal.blocked; return no && el('div.wrap', null, empty(`${h.name} is not open to you`, no + '.', el('button.btn.main', { type: 'button', onclick: () => { st.pick = null; changed(); draw(); } }, 'Use my best match instead'))); };
const chosenBar = h => el('div.pick', null, picture(h), el('div', null, el('b', null, `${h.name}, ${$$(h.price)}`), el('span.soft', null, `${matchName(calc().rate(h))}. ${basis(h)}`)), el('button.link', { type: 'button', onclick: () => details(h) }, 'Numbers'), el('button.link', { type: 'button', onclick: () => go(7) }, 'Change'));

// ---------- loans: every choice here changes the whole plan ----------
let allPacks = false;
const typedRate = () => st.plan.rate !== null && st.plan.rate !== '';
function pickLoan(o) { Object.assign(st.plan, { pack: '', rate: null, lender: 'bank' }, o); changed(); draw(); }
function loansPage() {
  return [el('section.wrap.page-head', null, el('h1', null, 'Choose your loan'), el('p', null, 'Your pick updates your budget, plan and future.')), live(() => {
    const h = chosen(); if (!h) return needHome(); if (shutOut(h)) return shutOut(h);
    const { S, rate } = calc(), e = rate(h).deal, src = MARKET.sources.lenders;
    if (!e.L) return el('div.wrap', null, chosenBar(h), e.short < 1 ? el('p.note.good', null, 'You can buy this home without a loan.') : el('p.note.bad', null, `A bank is unlikely to lend on your pay and age, and you would be ${$$(e.short)} short without a loan. Look for a lower price.`));
    const list = lenderCosts(e.L, e.years, forMaths(h), st, S, MARKET.lenders), isHdbPick = e.hdbLoan && !typedRate(), top = Math.max(...list.map(l => l.interest5)), on = l => (typedRate() ? false : l.bank === 'HDB' ? isHdbPick : !isHdbPick && e.pack && st.plan.pack === l.key), usual = S.sora['3M'] + S.floatSpread, auto = !typedRate() && !isHdbPick && !e.pack;
    const open = list.filter(l => !l.blocked && !l.special), shown = allPacks ? list : list.filter((l, i) => on(l) || l.bank === 'HDB' || open.indexOf(l) > -1 && open.indexOf(l) < 5);
    const option = (id, checked, pick, name, small, big, under, bar, off) => el('label.pack' + (off ? '.off' : ''), null, el('input', { type: 'radio', name: 'pack', id, checked, disabled: off, onchange: pick }), el('span.pack-name', null, el('b', null, name), el('small', null, small)), el('span.pack-bar', null, bar && [el('i', { style: `width:${bar / top * 100}%`, 'aria-hidden': 'true' }), el('small', null, `${$$(bar)} interest in 5 years`)]), el('span.pack-pay', null, el('b', null, big), el('small', null, under)));
    const rise = Math.max(...[1, 2, 3].map(r => pmt(e.L, e.rate + r, e.years)));
    return el('div.wrap', null, chosenBar(h),
      el('div.owe', null, el('p', null, 'Borrow ', roll('loan', e.L), ` over ${e.years} years`), el('p', null, el('b', null, $$(e.pay)), ` a month at ${e.rate.toFixed(2)}%${e.payTop > e.pay + 1 ? `, later up to ${$$(e.payTop)}` : ''}`), selectField('plan.years', 'Loan length', [['', 'Automatic'], ...[10, 15, 20, 25, 30, 35].map(y => [y, `${y} years`])], { number: 1 })),
      e.long && el('p.note.warn', null, `A loan this long, or one that runs past age ${S.loanAge}, cuts the most a bank can lend to ${Math.round(e.ltv)}% of the price. A shorter loan can raise your budget.`),
      st.plan.years > e.years && el('p.note.info', null, `The longest loan you can get for this home is ${e.years} years, so we use that.`),
      st.plan.pack && !typedRate() && !e.hdbLoan && !e.pack && el('p.note.warn', null, 'The bank package you picked does not accept a loan of this size or is no longer offered, so we plan with the usual rate below.'),
      el('fieldset.packs', null, el('legend', null, 'Loan choices, cheapest over 5 years first'),
        option('pk-auto', auto, () => pickLoan({}), 'Not decided yet', `We plan with the usual rate after promotions: ${usual.toFixed(2)}%`, $$(pmt(e.L, usual, e.years)), 'a month'),
        shown.map(l => option('pk-' + l.key, on(l), () => pickLoan(l.bank === 'HDB' ? { lender: 'hdb' } : { pack: l.key }), `${l.bank}: ${l.pack}`, l.blocked ? l.blocked : [Math.abs(l.rate1 - l.rateLater) < 0.005 ? `${l.rate1.toFixed(2)}% throughout` : `${l.rate1.toFixed(2)}% at first, then ${l.rateLater.toFixed(2)}%${l.known ? '' : ' (our estimate)'}`, l.special && 'needs a wealth account', l.from && 'may be higher', /year/i.test(l.lock) && `locked in for ${l.lock.toLowerCase()}`].filter(Boolean).join(', '), $$(l.pay1), l.payTop - l.pay1 > 1 ? `a month, later up to ${$$(l.payTop)}` : 'a month', l.interest5, l.blocked)),
        el('div.pack', null, el('input', { type: 'radio', name: 'pack', id: 'pk-own', 'aria-label': 'Use my own quote', checked: typedRate(), onchange: () => { pickLoan({ rate: Math.round(e.rate * 100) / 100 }); $('f-plan-rate')?.focus(); } }), el('label.pack-name', { for: 'f-plan-rate' }, el('b', null, 'My own quote'), el('small', null, 'Type the yearly rate your bank offered')), el('span.pack-bar'), el('span.affix.has-post', null, el('input', { id: 'f-plan-rate', inputmode: 'decimal', autocomplete: 'off', value: st.plan.rate ?? '', onchange: ev => { const v = Number(ev.target.value.replace(/[^\d.]/g, '')); if (v > 0 && v < 20) pickLoan({ rate: v }); else pickLoan({}); } }), el('span.post', null, '%')))),
      !allPacks && list.length > shown.length && el('button.btn', { type: 'button', id: 'all-packs', onclick: () => { allPacks = true; refresh(); } }, `Show all ${list.length} packages`),
      el('section.rise', null, el('h2', null, 'If interest rates rise'), el('ul', null, [0, 1, 2, 3].map(r => { const p = r ? pmt(e.L, e.rate + r, e.years) : e.pay; return el('li', null, el('span', null, r ? `Up ${r}%` : 'Now'), el('i', { style: `width:${p / rise * 60}%`, 'aria-hidden': 'true' }), el('b', null, `${$$(p)} a month`)); }))),
      el('p.hint', null, `Floating rates use today's SORA from MAS: ${S.sora['3M']}% for 3 months (${day(MARKET.soraAsAt)}). Bank packages were collected from PropertyKanguru on ${day(src.date)}; ask for a written quote.`));
  })];
}

// Picture of who does what, when. The steps under it have every date.
function lanes(m) {
  const from = Date.parse(m.spans.map(s => s[1]).sort()[0]), to = Date.parse(m.spans.map(s => s[2]).sort().at(-1)), at = iso => (Date.parse(iso) - from) / (to - from) * 100, ticks = [];
  for (let d = addMonths(new Date(from).toISOString().slice(0, 8) + '01', 1); Date.parse(d) < to; d = addMonths(d, 1)) ticks.push(d);
  const every = Math.ceil(ticks.length / (innerWidth < 700 ? 3 : 6));
  return el('div.lanes', { role: 'img', 'aria-label': m.spans.map(s => `${s[0]}: ${day(s[1])} to ${day(s[2])}`).join('. ') },
    el('div.lane.axis', null, el('span'), el('div', null, ticks.filter((d, i) => i % every === 0 && at(d) < 92).map(d => el('i', { style: `left:${at(d)}%` }, new Date(d + 'T00:00:00').toLocaleDateString('en-SG', { month: 'short', year: '2-digit' }))))),
    m.spans.map(([name, a, b, kind], i) => el('div.lane', null, el('span', null, name), el('div', null, el('b.' + kind, { style: `left:${at(a)}%;width:${at(b) - at(a)}%;--i:${i}`, 'data-tip': `${name}: ${day(a)} to ${day(b)}` }, `${Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 6048e5))} wk`)))));
}
const POCKET = { cash: 'Cash', cpf: 'CPF', loan: 'Loan', bridge: 'Bridging loan', grant: 'Grants', repaid: 'Old loan repaid' };
const paysOf = s => el('span.pays', null, s.pays.map(([k, v]) => el('span.' + k, null, el('i', { 'aria-hidden': 'true' }), POCKET[k] + ' ', el('b' + (v > 0 ? '.plus' : ''), null, k === 'repaid' || !['cash', 'cpf'].includes(k) ? $$(Math.abs(v)) : signed(v)))));
const POCKET_NOTE = { cash: 'from your bank account', cpf: 'from your Ordinary Account', loan: 'paid straight to the seller', bridge: 'until your sale completes', grant: 'if HDB approves them' };
function planPage() {
  const only = buyOnly(st);
  return [el('section.wrap.page-head', null, el('h1', null, only ? 'Your purchase, day by day' : 'Your move, day by day')),
    el('div.wrap', null, el('div.panel', null, el('div.bar', null, dateField('plan.start', 'When do you want to start?', { future: 1 }), money('plan.reno', 'Renovation budget'), !only && group('Which comes first?', chips('plan.mode', [['sell', 'Sell first'], ['buy', 'Buy first']], { label: 'Which comes first' })), !only && stayFields()))),
    live(() => {
      const h = chosen(); if (!h) return needHome(); if (shutOut(h)) return shutOut(h);
      const m = planFor(h), sellFirst = modeNow() === 'sell', other = only ? null : planFor(h, sellFirst ? 'buy' : 'sell'), who = { sell: 'Selling', buy: 'Buying', both: 'You' };
      return el('div.wrap', null, chosenBar(h), el('div.panel.key', null, figures([['Move in', day(m.moveIn), m.deal.reno > 0 ? 'after renovation' : 'after you get the keys'], ['Lowest savings', $$(m.low), `on ${day(m.lowDate)}`], only ? ['Get the keys', day(m.spans.find(s => s[0] === 'Buy')[2]), m.deal.rent ? `${$$(m.deal.rent)} rent while renovating` : 'then renovate and move'] : [sellFirst ? 'Between homes' : 'Owning both', plural(sellFirst ? m.gapMonths : Math.ceil(m.overlapDays / 30), 'month'), sellFirst ? (m.deal.rent ? `${$$(m.deal.rent)} of rent included` : 'with family, no rent') : 'two sets of payments']])),
        m.low < 0 && el('p.note.bad', null, `On ${day(m.lowDate)} you would be ${$$(-m.low)} short of cash.${only ? ' The deposit and stamp duty come before your CPF is released. Ask your lawyer about paying stamp duty from CPF.' : sellFirst ? ' Deposit and stamp duty are due before your sale money arrives. Ask your lawyer about paying stamp duty from CPF, or agree a later date with your seller.' : ' Buying first needs a lot of cash before your old home is sold.'}${other && other.low >= 0 ? ` ${sellFirst ? 'Buying' : 'Selling'} first avoids this.` : ''}`),
        m.late && el('p.note.bad', null, `At this pace your old home sells after ${day(m.deadline)}, so you would lose the ABSD refund of ${$$(m.deal.absdRefund)}.`),
        lanes(m),
        el('div.pockets', null, el('h2', null, 'What pays for it'), el('dl', null, ['cash', 'cpf', 'loan', 'bridge', 'grant'].map(k => [k, -m.steps.flatMap(s => s.pays).filter(p => p[0] === k && p[1] < 0).reduce((t, p) => t + p[1], 0)]).filter(x => x[1] > 0.5).map(([k, v]) => el('div.' + k, null, el('dt', null, el('i', { 'aria-hidden': 'true' }), POCKET[k]), el('dd', null, $$(v), el('small', null, POCKET_NOTE[k])))))),
        el('ol.steps', null, m.steps.map(s => el('li.' + s.side, null, el('details', null, el('summary', null, el('span.when', null, day(s.date)), el('b', null, s.title), s.pays.length > 0 && paysOf(s)), el('p', null, `${s.detail} Cash savings after this: ${$$(s.balance)}.`))))),
        el('p.hint', null, 'Tap a step for details. Dates use typical waiting times; your option papers set the real deadlines. Savings from your pay along the way are left out.'));
    })];
}

// ---------- the future ----------
const LINES = { sell: [['stay', 'Stay', '#4f86c6'], ['up', 'Upgrade', '#e0532b'], ['same', 'Similar', '#2f8f6f'], ['down', 'Downgrade', '#d79b2b'], ['rent', 'Sell and rent', '#8d6bb8']], buy: [['stay', '', '#4f86c6'], ['hdb', 'Buy HDB', '#e0532b'], ['condo', 'Buy condo', '#2f8f6f'], ['landed', 'Buy landed', '#d79b2b']] };
function futures() {
  const { S, sl, rate } = calc(), o = { years: 25, events: st.events, stress: st.stress }, out = [], pick = st.pick && rate(st.pick), only = buyOnly(st), kindOf = h => (h.type === 'ec' ? 'condo' : h.type);
  for (const [k, name, color] of LINES[st.path]) {
    let plan, h = null, over = false;
    if (k === 'stay') plan = { kind: 'stay' };
    else if (k === 'rent') plan = { kind: 'rent', rent: st.plan.homeRent ?? rentOf(st, S) };
    else {
      if (only && !kindsWanted().includes(k)) continue;
      const x = pick && !pick.deal.blocked && (only ? kindOf(pick.h) : pick.dir) === k ? pick : homeFor(only ? { ...st.wish, types: k === 'condo' ? ['condo', 'ec'] : [k] } : { ...st.wish, dir: k }); if (!x || x.level === 'no') continue; h = x.h; over = x.level !== 'comfort'; plan = { kind: 'move', home: forMaths(h), deal: x.deal };
    }
    out.push({ k, label: name || { rent: 'Keep renting', family: 'Stay', own: 'Buy nothing' }[st.now.live], color, h, over, ...timeline(plan, st, S, sl, o) });
  }
  return out;
}
function chart(list) {
  const tight = innerWidth < 700, W = tight ? 480 : 1000, H = 340, L = tight ? 50 : 64, R = tight ? 98 : 126, T = 14, B = 30, n = 25, all = list.flatMap(s => s.rows.map(r => r.worth)), rawTop = Math.max(...all), low = Math.min(0, ...all);
  const mag = 10 ** Math.floor(Math.log10((rawTop - low || 1) / 4)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => (rawTop - low) / s <= 5) || mag * 10, top = Math.ceil(rawTop / step) * step || step, bottom = Math.floor(low / step) * step;
  const X = y => L + (W - L - R) * y / n, Y = v => T + (H - T - B) * (1 - (v - bottom) / (top - bottom)), g = [];
  for (let v = bottom; v <= top + 1; v += step) g.push(`<path d="M${L} ${Y(v)}H${W - R}" stroke="${Math.abs(v) < 1 ? '#8c9296' : '#e6e6ea'}"/><text x="${L - 10}" y="${Y(v) + 5}" text-anchor="end">${short(v)}</text>`);
  for (let y = 0; y <= n; y += tight ? 10 : 5) g.push(`<text x="${X(y)}" y="${H - 6}" text-anchor="middle">${YEAR + y}</text>`);
  const ends = list.map(s => ({ s, y: Y(s.rows[n].worth) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 18) e.y = ends[i - 1].y + 18; }); const over = ends.at(-1).y - (H - B); if (over > 0) ends.forEach(e => { e.y -= over; });
  for (const s of list) g.push(`<path class="ln" pathLength="1" d="M${s.rows.map(r => `${X(r.year).toFixed(1)} ${Y(r.worth).toFixed(1)}`).join('L')}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round"/>`);
  for (const e of ends) g.push(`<circle cx="${W - R}" cy="${Y(e.s.rows[n].worth)}" r="5" fill="${e.s.color}" stroke="#fff" stroke-width="2"/><text x="${W - R + 12}" y="${e.y + 5}" fill="#20263d" font-weight="500">${e.s.label}</text>`);
  ends.forEach(e => { const y0 = Y(e.s.rows[n].worth); if (Math.abs(e.y - y0) > 6) g.push(`<path d="M${W - R + 5} ${y0}L${W - R + 10} ${e.y}" stroke="${e.s.color}" fill="none"/>`); });
  g.push('<path class="hair" stroke="#141414" visibility="hidden"/>');
  const pic = svg(`0 0 ${W} ${H}`, `<g font-size="14" fill="#5f6068">${g.join('')}</g>`, 'Line chart of what you would own minus what you owe, over 25 years. The table below has the numbers.');
  pic.setAttribute('tabindex', '0');
  const tip = el('div.tip', { hidden: true }), box = el('div.chart', null, pic, tip); let at = 0;
  const show = y => { at = Math.max(0, Math.min(n, y)); const hair = pic.querySelector('.hair'); hair.setAttribute('d', `M${X(at)} ${T}V${H - B}`); hair.setAttribute('visibility', 'visible'); tip.hidden = false; tip.replaceChildren(el('b', null, String(YEAR + at)), ...list.map(s => el('div', null, el('span', null, el('i', { style: `background:${s.color}` }), s.label), el('b', null, short(s.rows[at].worth))))); const px = X(at) / W * box.clientWidth; tip.style.left = (at > n / 2 ? Math.max(0, px - tip.offsetWidth - 14) : px + 14) + 'px'; };
  const hide = () => { tip.hidden = true; pic.querySelector('.hair').setAttribute('visibility', 'hidden'); };
  pic.addEventListener('pointermove', e => { const r = pic.getBoundingClientRect(); show(Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * n)); });
  pic.addEventListener('pointerleave', hide); pic.addEventListener('blur', hide); pic.addEventListener('focus', () => show(at));
  pic.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } });
  return box;
}
const PRESETS = [['Have a child', { year: 2, once: -10000, monthly: -1200, years: 18 }], ['Buy a car', { year: 1, once: -40000, monthly: -1500, years: 7 }], ['One of us stops work', { year: 3, once: 0, monthly: -4000, years: 2 }], ['Get a windfall', { year: 5, once: 50000, monthly: 0, years: 1 }]];
// The lines in one sentence, for people who do not read charts.
function verdict(list) {
  const at = x => x.rows[25].worth, top = [...list].sort((a, b) => at(b) - at(a))[0], home = list.find(x => x.k === 'stay'), pick = chosen(), x = list.find(y => y.h && y.h.id === pick?.id) || list.find(y => y.h);
  const doing = { stay: !buyOnly(st) ? 'Staying put' : { rent: 'Renting on', family: 'Staying with family', own: 'Buying nothing' }[st.now.live], up: 'Upgrading', same: 'A similar home', down: 'Downgrading', rent: 'Selling to rent', hdb: 'Buying an HDB flat', condo: 'Buying a condo', landed: 'Buying a landed home' };
  const gap = x && home ? at(x) - at(home) : 0, ahead = gap > 0 && home.rows.findIndex((r, y) => y > 0 && x.rows[y].worth > r.worth);
  return el('div.panel.verdict', null, svg('0 0 40 40', LOGO), el('div', null, el('h2', null, `${doing[top.k]} leaves you with the most: ${short(at(top))} by ${YEAR + 25}.`),
    x && home && el('p', null, `Moving to ${x.h.name} would put you about ${short(Math.abs(gap))} ${gap > 0 ? `ahead of ${doing.stay.toLowerCase()}, starting from ${YEAR + ahead}` : `behind ${doing.stay.toLowerCase()}`}. This only holds if prices and pay grow as assumed below.`)));
}
function ranking(list) {
  const at = x => x.rows[25].worth, top = Math.max(1, ...list.map(at));
  return el('ol.ranks', null, [...list].sort((a, b) => at(b) - at(a)).map(x => el('li', null, x.h ? el('button.rank', { type: 'button', onclick: () => details(x.h) }, ...rankText(x)) : el('div.rank', null, ...rankText(x)), el('i', { 'aria-hidden': 'true', style: `width:${Math.max(2, at(x) / top * 100)}%;background:${x.color}` }), el('b', null, short(at(x))))));
}
const rankText = x => [el('b', null, x.label), el('small', null, x.h ? `${x.h.name}, ${short(x.h.price)}${x.over ? ' (over your limit)' : smaller(x.h) ? ' (smaller than you asked for)' : ''}` : x.k === 'rent' ? 'Sell and keep the money' : 'No move at all')];
function futurePage() {
  const eventField = (i, key, label) => { const id = `ev-${i}-${key}`, count = key === 'year' || key === 'years'; return el('div.field', null, el('label', { for: id }, label), el('input', { id, type: 'number', step: count ? 1 : 100, min: count ? 1 : null, value: st.events[i][key], oninput: e => { st.events[i][key] = Number(e.target.value) || 0; changed(); } })); };
  const flip = (t, on, f, i) => el('button.chip', { type: 'button', id: 'stress-' + i, 'aria-pressed': String(on), onclick: () => { f(); changed(); draw(); } }, t), s = st.stress;
  return [el('section.wrap.page-head', null, el('h1', null, 'The next 25 years'), el('p', null, `What you would own, minus what you would owe.${buyOnly(st) && st.now.live === 'own' ? ' The home you are keeping is not counted.' : ''}`)),
    el('div.wrap', null, live(() => { const list = futures(); return [verdict(list), chart(list), ranking(list), list.filter(x => x.broke).map(x => el('p.note.bad', null, `${x.label}: your savings run out around ${YEAR + x.broke}. You would need to spend less, earn more or work longer.`))]; }),
      el('div.panel', null, el('h2', null, 'What if…'), el('div.chips', { role: 'group', 'aria-label': 'What if' }, [['Interest up 1%', s.rate === 1, () => { s.rate = s.rate === 1 ? 0 : 1; }], ['Interest up 2%', s.rate === 2, () => { s.rate = s.rate === 2 ? 0 : 2; }], ['Prices fall 10%', s.price === 10, () => { s.price = s.price === 10 ? 0 : 10; }], ['Prices fall 20%', s.price === 20, () => { s.price = s.price === 20 ? 0 : 20; }], ['Main income lost for a year', s.jobLoss, () => { s.jobLoss = !s.jobLoss; }]].map((a, i) => flip(...a, i)), PRESETS.map(([t, e], i) => el('button.chip.add', { type: 'button', id: 'preset-' + i, onclick: () => { st.events.push({ name: t, ...e }); changed(); draw(); } }, 'Add: ' + t.toLowerCase())))),
      st.events.map((e, i) => el('fieldset.person', null, el('legend', null, String(e.name || 'Event')), el('div.fields', null, eventField(i, 'year', 'Years from now'), eventField(i, 'once', 'One-off amount ($)'), eventField(i, 'monthly', 'Each month ($)'), eventField(i, 'years', 'For how many years')), el('button.link', { type: 'button', onclick: () => { st.events.splice(i, 1); changed(); draw(); $('preset-0').focus(); } }, 'Remove'))), st.events.length > 0 && el('p.hint', null, 'Minus means money going out. The amounts are examples, so change them to yours.'),
      more('Year by year', live(() => { const list = futures(), at = [1, 5, 10, 15, 20, 25]; return table('Year by year', ['', ...at.map(y => String(YEAR + y))], list.flatMap(x => [el('tr', null, el('td', null, el('b', null, x.label), el('small', null, 'Own minus owe')), at.map(y => el('td.r', null, short(x.rows[y].worth)))), el('tr', null, el('td.soft', null, 'Savings'), at.map(y => el('td.r', null, short(x.rows[y].savings)))), x.h && el('tr', null, el('td.soft', null, 'Loan left'), at.map(y => el('td.r', null, short(x.rows[y].loan))))]).filter(Boolean), { hide: 1 }); }), !buyOnly(st) && el('div.fields', null, money('plan.homeRent', 'Rent, if you sell and rent', { placeholder: commas(rentOf(st, calc().S)) }))),
      live(() => { const S = calc().S; return el('p.hint', null, `Assumes home prices change ${S.homeGrowth}% a year, pay rises ${S.payRise}%, costs rise ${S.inflation}% and savings earn ${S.saveRate}%. Nobody knows the real numbers, so `, el('button.link', { type: 'button', onclick: () => go(11) }, 'change these guesses'), '. Older leases can lose value faster. Investments are left out.'); }))];
}

function ratesPage() {
  const HOW = { official: ['.good', 'Official page'], guide: ['', 'Published guide'], estimate: ['.warn', 'Estimate'] }, unit = (it, v) => (it.unit === '$' ? (v < 10 ? '$' + v : $$(v)) : it.unit === '%' ? v + '%' : `${v} ${it.unit}`);
  const shown = it => (Array.isArray(it.v) ? it.v.map(v => (v === 200 && it.unit === 'years old' ? 'older' : unit(it, v))).join(', ') : typeof it.v === 'object' ? Object.entries(it.v).map(([n, v]) => el('div', null, el('span.small.soft', null, (FLATS[n] || title(n)) + ' '), unit(it, v))) : unit(it, it.v));
  const guess = (k, it) => el('div.inputs', null, el('input', { id: 'r-' + k, type: 'number', step: 'any', min: 0, 'aria-label': it.label, value: st.rates[k] ?? it.v, onchange: e => { const v = Number(e.target.value); if (e.target.value === '' || !Number.isFinite(v) || v < 0) { e.target.value = st.rates[k] ?? it.v; return; } st.rates[k] = v; changed(); draw(); } }), el('span.small.soft', null, it.unit));
  const rows = g => Object.entries(g.items).map(([k, it]) => el('tr', null, el('td', null, it.label), el('td.r', null, GUESSES.has(k) ? guess(k, it) : shown({ ...it, v: MARKET.rules?.[k] ?? it.v })), el('td.r', null, el('span.tag' + HOW[it.how][0], null, HOW[it.how][1]), it.how === 'official' && el('small.soft', null, MARKET.rules?.[k] !== undefined ? 'Read every day' : `Checked ${day(RULES_CHECKED)}`), it.url && el('small', null, el('a', { href: it.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open source')))));
  return [el('section.wrap.page-head', null, el('h1', null, 'Rates and sources'), el('p', null, `Today's 3-month SORA is ${MARKET.sora['3M']}%, published by MAS on ${day(MARKET.soraAsAt)}.`)),
    el('div.wrap', null, table('Read every day', ['Source', 'Last checked'], Object.values(MARKET.sources).map(s => el('tr', null, el('td', null, el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.name)), el('td.r', null, day(s.date), old(s.date) && el('span.tag.warn', null, 'May be out of date'))))),
      el('h2', null, 'Your guesses'), el('p.soft', null, 'Changes here affect only your plan, in this browser.'), [SETTINGS.future, SETTINGS.moving].map(g => table(g.title, ['Figure', 'Value', 'Where it comes from'], rows(g))),
      Object.keys(st.rates).length > 0 && el('button.btn', { type: 'button', id: 'put-back', onclick: () => { st.rates = {}; changed(); draw(); } }, 'Undo my changes'),
      more('Estate photos', el('p.soft', null, 'All from Wikimedia Commons, cropped to fit and slightly brightened. Unless named, they show the area, not the exact block.'), el('ul.credits', null, [...Object.values(ESTATES.towns).flat(), ...ESTATES.landed, ...ESTATES.heroes].filter((p, i, all) => all.findIndex(q => q.file === p.file) === i).map(p => el('li', null, el('a', { href: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.file), target: '_blank', rel: 'noopener noreferrer' }, p.file.replace(/\.jpe?g$/i, '')), ` by ${p.by}, ${p.licence}`)))),
      el('h2', null, 'Rules and typical costs'), el('p.soft', null, 'Official rules are fixed. Typical costs, such as agent and lawyer fees, are yours to change once you have a quote.'), Object.values(SETTINGS).filter(g => g !== SETTINGS.future && g !== SETTINGS.moving).map(g => more(g.title, table(g.title, ['Figure', 'Value', 'Where it comes from'], rows(g), { hide: 1 }))))];
}

// The first screen is a toy: walk the little house along the street and see the real home each monthly payment gets you.
let strolled = false;
function stroll() {
  const S = calc().S, rate = S.sora['3M'] + S.floatSpread, years = S.yearsStdHdb;
  const stops = ESTATES.heroes.map((e, i) => {
    const rows = HDB_SALES.rows.filter(r => r[1] === e.town && r[2] === e.flat && r[4].startsWith(e.street) && new RegExp(e.block).test(r[3])); if (!rows.length) return null;
    const last = lastSold(rows), price = last[8], loan = price * S.ltv[0] / 100;
    const h = { id: 'hero' + i, src: 'hero', type: 'hdb', flat: e.flat, town: e.town, name: e.name, estate: e, price, sold: `${addressOf(last)}, ${monthName(last[0])}`, sqft: Math.round(last[6] * 10.7639), beds: FLAT_BEDS[e.flat], url: liveSearch({ type: 'hdb', towns: [e.town], price: price * 1.05 }) };
    return { h, i, pay: pmt(loan, rate, years), down: price - loan + bsd(price, S) };
  }).filter(Boolean).sort((x, y) => x.pay - y.pay);
  return { stops, rate, lo: Math.floor(stops[0].pay / 50) * 50, hi: Math.ceil(stops.at(-1).pay / 50) * 50, best: stops.find(s => s.h.name === 'Tampines North') || stops.at(-1) };
}
function welcome() {
  const started = st.reached > 0, { stops, rate, lo, hi, best } = stroll();
  const begin = path => { if (started && (st.path !== path || st.example)) setPath(path); else { st.path = path; memo = null; go(1); } };
  const example = () => { if (started && !st.example && !confirm('This replaces your answers with an example. Save a copy first if you want to keep them. Continue?')) return; st = EXAMPLE(); changed(); go(6); };
  const arrow = () => { const s = svg('0 0 24 24', '<path d="m9 5 7 7-7 7"/>'); s.classList.add('icon'); return s; }, pickCard = (id, head, path, first) => el('button' + (first ? '.first' : ''), { type: 'button', id, onclick: () => begin(path) }, head, arrow());
  const amount = at => Math.min(hi, Math.max(lo, Math.round(lo * (hi / lo) ** at / 50) * 50)), spot = pay => Math.log(pay / lo) / Math.log(hi / lo);
  const big = el('b'), frame = el('div.pane'), about = el('div.about', { 'aria-live': 'polite' }), walker = svg('0 0 40 40', LOGO), page = el('section.toy');
  walker.classList.add('walker'); let now = null, last = 0, rest;
  const show = at => {
    const pay = amount(at), x = stops.filter(s => s.pay <= pay + 25).at(-1) || stops[0], h = x.h;
    big.textContent = $$(pay); slider.style.setProperty('--at', at); page.style.setProperty('--at', at); slider.setAttribute('aria-valuetext', `${$$(pay)} a month: ${h.name}, ${$$(h.price)}`);
    walker.classList.toggle('back', at < last - .0005 || (at <= last && walker.classList.contains('back'))); last = at; walker.classList.add('walk'); clearTimeout(rest); rest = setTimeout(() => walker.classList.remove('walk'), 160);
    if (x === now) return; now = x; document.body.dataset.kind = ['hdb', 'condo', 'ec', 'landed'][x.i % 4];
    const pic = picture(h); frame.append(pic); while (frame.children.length > 2) frame.firstChild.remove(); setTimeout(() => { while (frame.children.length > 1) frame.firstChild.remove(); }, 500);
    about.replaceChildren(el('p', null, el('b', null, nameOf(h)), ' ', el('span', null, `${facts(h)}, sold for ${$$(h.price)} in ${h.sold.split(', ').at(-1)}`)), el('p', null, `Plus about ${short(x.down)} up front in cash and CPF.`));
  };
  const slider = el('input', { type: 'range', id: 'stroll', min: 0, max: 1000, value: 0, 'aria-label': 'Monthly payment', onkeydown: e => { const d = { ArrowRight: 25, ArrowUp: 25, ArrowLeft: -25, ArrowDown: -25 }[e.key]; if (d) { e.preventDefault(); e.target.value = Number(e.target.value) + d; e.target.dispatchEvent(new Event('input')); } }, oninput: e => { strolled = true; page.classList.add('played'); show(e.target.value / 1000); } });
  page.append(
    el('div.wrap.toy-top', null,
      el('div.say', null, el('h1', null, big, el('span', null, 'a month gets you this.')), about),
      el('div.house', null, frame, svg('0 0 100 100', GARDEN))),
    el('div.wrap.dock', null, el('div.path', null, [1500, 2000, 3000, 4000, 5000, 8000].filter(n => n > lo && n < hi).map(n => el('i', { style: `left:${spot(n) * 100}%`, 'aria-hidden': 'true' }, `$${n / 1000}k`)), walker, slider, el('span.drag', { 'aria-hidden': 'true' }, 'Drag me')),
      el('div.toy-go', null, el('div', null, el('h2', null, 'Now try it with your own numbers'), el('p', null, 'Your real budget, the loan to take, every fee and every date. Free, and nothing you type leaves this browser.'),
          el('div.row', null, el('button.link', { type: 'button', id: 'example', onclick: example }, 'See an example'), el('span.small', null, term(`Rates of ${day(MARKET.soraAsAt)}`, `${BASE.ltv[0]}% loan at ${rate.toFixed(2)}% (today's 3-month SORA plus ${BASE.floatSpread}%), over ${BASE.yearsStdHdb} years. First home, Singapore citizens.`)))),
        el('div.picks', null, started && el('button.first', { type: 'button', id: 'carry-on', onclick: () => go(ready() ? 6 : problems()[0].step) }, 'Carry on', arrow()), pickCard('start-sell', "I'm selling", 'sell', !started), pickCard('start-buy', "I'm just buying", 'buy')))));
  // It takes a short walk by itself the first time, so people see that it moves.
  for (const s of stops) new Image().src = estateUrl(s.h.estate.src);
  const goal = Math.min(1, spot(best.pay) + .004), put = at => { slider.value = Math.round(at * 1000); show(at); };
  if (CALM || strolled) put(goal); else { put(0); const t0 = performance.now(), step = t => { if (strolled || !slider.isConnected && t - t0 > 500) return; const p = Math.min(1, (t - t0) / 3200); put(goal * (1 - (1 - p) ** 2)); if (p < 1) requestAnimationFrame(step); else strolled = true; }; requestAnimationFrame(step); }
  return page;
}

// ---------- moving between pages ----------
const RESULTS = { 6: ['Overview', 'overview', overview], 7: ['Homes', 'homes', homesPage], 8: ['Loans', 'loans', loansPage], 9: ['Plan', 'plan', planPage], 10: ['Future', 'future', futurePage] };
function go(step) {
  if (step > 5 && step < 11 && !ready()) { step = problems()[0].step; toast('A few answers are missing. Let us finish those first.'); }
  st.step = step; if (step < 11) st.reached = Math.max(st.reached, step); showCount = 9; save();
  draw(true); scrollTo(0, 0); $('main').focus({ preventScroll: true });
}
function next() {
  const bad = problems().filter(p => p.step === st.step);
  document.querySelectorAll('.need-msg').forEach(n => n.remove());
  for (const p of bad) { const id = p.path === 'money.extra' ? 'f-extra' : fid(p.path), f = $(fid(p.path) + '-box') || $(id)?.closest('.field'), i = $(id); if (!f) continue; f.classList.add('wrong'); f.append(el('span.err.need-msg', { id: fid(p.path) + '-e', role: 'alert' }, p.text)); i?.setAttribute('aria-invalid', 'true'); i?.setAttribute('aria-describedby', fid(p.path) + '-e'); }
  if (bad.length) { const f = $(bad[0].path === 'money.extra' ? 'f-extra' : fid(bad[0].path)) || $(fid(bad[0].path) + '-box')?.querySelector('button'); f?.focus(); return; }
  if (st.step < STEPS[st.path].length) return go(st.step + 1);
  go(6); if (st.step === 6) toast('Your plan is ready.');
}
function draw(fresh) {
  hideTip();
  lives = [];
  const at = document.activeElement?.id, s = st.step, main = $('main'), open = [...main.querySelectorAll('details')].map(d => d.open), same = main.dataset.step === String(s) && !fresh, count = STEPS[st.path].length;
  const q = s >= 1 && s <= count && ASK[STEPS[st.path][s - 1]];
  if (q) {
    const way = el('div.way', { role: 'group', 'aria-label': `Question ${s} of ${count}` }, STEPS[st.path].map((k, i) => el('button' + (i < s ? '.on' : ''), { type: 'button', id: 'way-' + k, disabled: i + 1 > st.reached, 'aria-current': i + 1 === s ? 'step' : null, onclick: () => go(i + 1) }, STEP_NAMES[k])));
    main.replaceChildren(el('div.wrap.ask', null, el('div', null, way, el('h1', null, q.title), q.body(), el('div.go', null, el('button.btn', { type: 'button', onclick: () => go(s - 1) }, 'Back'), el('button.btn.main', { type: 'button', id: 'next', onclick: next }, s === count ? 'See what I can afford' : 'Next'))), live(soFar)));
  } else main.replaceChildren(...[s === 0 ? welcome() : el('div.page', null, s === 11 ? ratesPage() : RESULTS[s][2]())].flat(9).filter(Boolean));
  main.dataset.step = s; document.body.dataset.page = s === 0 ? 'start' : q ? 'ask' : '';
  if (same) main.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
  const showNav = s >= 6 && ready();
  $('top').replaceChildren(el('div.wrap', null, el('button.logo', { type: 'button', id: 'home-link', 'aria-label': 'Next Home, back to the start', onclick: () => go(0) }, svg('0 0 40 40', LOGO), el('span', null, 'Next Home')), el('div.row', null, showNav && el('button.link', { type: 'button', id: 'edit', onclick: () => go(1) }, 'Edit answers'), s > 0 && el('button.link', { type: 'button', id: 'save-top', onclick: saveCopy }, 'Save a copy'))));
  $('nav').hidden = !showNav; $('nav').replaceChildren(...(showNav ? [el('div.wrap', null, Object.entries(RESULTS).map(([k, [t, i]]) => el('button', { type: 'button', id: 'nav-' + k, 'aria-current': Number(k) === s ? 'page' : null, onclick: () => go(Number(k)) }, icon(i), t)))] : []));
  $('steps').replaceChildren(...(s === 11 && !ready() ? [el('div.wrap', null, el('button.btn', { type: 'button', onclick: () => go(st.reached ? problems()[0].step : 0) }, 'Back'))] : []));
  $('banner').replaceChildren(...(st.example && s ? [el('div.wrap', null, el('div.example', null, 'An example, not your own numbers.', el('button.link', { type: 'button', onclick: () => { st = blank(); changed(); go(0); } }, 'Use my own')))] : []), ...(s > 5 && (old(MARKET.sources.lenders.date) || old(MARKET.soraAsAt)) ? [el('div.wrap', null, el('p.note.warn', null, `Loan rates were last updated on ${day(MARKET.soraAsAt)}. Ask your bank for today's rates.`))] : []), ...(saveFailed ? [el('div.wrap', null, el('p.note.bad', null, 'This browser is not keeping your answers. Use "Save a copy" before you close the page.'))] : []));
  $('foot').replaceChildren(el('div.wrap', null, el('div.foot-links', null, el('button', { type: 'button', onclick: () => go(11) }, 'Rates and sources'), el('button', { type: 'button', onclick: () => $('file').click() }, 'Open a saved copy'), s > 0 && el('button', { type: 'button', onclick: () => print() }, 'Print'), el('button', { type: 'button', onclick: startOver }, 'Start over')), el('p', null, 'Estimates, not financial advice. Your answers stay in this browser.')));
  if (same && at && $(at)) $(at).focus({ preventScroll: true });
}
function startOver() { if (confirm('Clear all your answers in this browser? This cannot be undone.')) { st = blank(); memo = null; save(); go(0); } }
function saveCopy() { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' })), download: `next-home-${TODAY}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Saved to your downloads.'); }
$('file').addEventListener('change', async e => {
  const f = e.target.files[0], before = st; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j?.v !== 1 || !j.home) throw 0; st = merge(blank(), j); memo = null; if (ready()) { calc(); st.step = 6; } else st.step = 1; draw(true); save(); toast('Your saved copy is open.'); } catch { st = before; memo = null; draw(true); save(); alert('That file is not a saved Next Home plan. Choose the file you got from "Save a copy". Your current answers were not changed.'); }
});
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
if (st.step > 5 && st.step < 11 && !ready()) st.step = problems()[0].step;
try { draw(true); } catch (e) { console.error(e); st.step = 0; try { draw(true); } catch { st = blank(); draw(true); } }
