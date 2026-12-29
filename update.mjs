// Pulls today's tax rates, lender packages and sale prices into data.js and areas.js.
// Run: node update.mjs   (or double-click "Open Next Home.cmd", which also opens the app)
// Private home prices need URA's free access key, in the URA_KEY setting or in ura-key.txt. Never put the key in any other file.
// A source that fails keeps its last good values, and the app shows how old they are.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const here = f => fileURLToPath(new URL(f, import.meta.url));
const num = s => Number(String(s).replace(/[^\d.]/g, ''));
const check = (ok, msg) => { if (!ok) throw new Error(msg); };

export function toText(html) {
  return html
    .replace(/<(script|style|nav|header|footer|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<\/(tr|p|li|h\d|div)>|<br[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/&#x27;|&#39;|&rsquo;/gi, "'").replace(/&amp;/g, '&')
    .replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n');
}

export function parseStampDuty(t) {
  const start = t.indexOf('BSD rates are as follows');
  check(start > -1, 'BSD table not found');
  const sec = t.slice(start, t.indexOf('Remaining amount', start) + 40);
  const bsd = [...sec.matchAll(/(?:First|Next) \$([\d,]+) \| ([\d.]+)%/g)].map(m => [num(m[1]), num(m[2])]);
  bsd.push([null, num(/Remaining amount \| ([\d.]+)%/.exec(sec)[1])]);

  const absdRate = who => {
    const m = new RegExp(who + ' residential property\\d?\\s*\\|([^|]*)\\|([^|]*)\\|').exec(t);
    check(m, 'ABSD row not found: ' + who);
    return /Not applicable/i.test(m[2]) ? 0 : num(m[2]);
  };
  const absd = {
    SC: [absdRate('\\(SC\\) buying first'), absdRate('SC buying second'), absdRate('SC buying third and subsequent')],
    SPR: [absdRate('\\(SPR\\) buying first'), absdRate('SPR buying second'), absdRate('SPR buying third and subsequent')],
    FR: Array(3).fill(absdRate('\\(FR\\) buying any')),
  };

  const iso = d => {
    const m = /(\d+) (\w{3})\w* (\d{4})/.exec(d);
    return `${m[3]}-${String('JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[2]) / 3 + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  };
  const ssd = [];
  for (const m of t.matchAll(/(?:Between (\d+ \w+ \d{4}) and (\d+ \w+ \d{4}) \(all inclusive\)|On and after (\d+ \w+ \d{4})) \| ([\s\S]*?)No SSD payable/g)) {
    const bands = [...m[4].matchAll(/up to (\d) years?|Up to (\d) year/g)].map(b => num(b[1] || b[2]));
    const pcts = [...m[4].matchAll(/\| ([\d.]+)% \|/g)].map(p => num(p[1]));
    if (pcts.length && pcts.length === bands.length) {
      ssd.push({ from: iso(m[1] || m[3]), to: m[2] ? iso(m[2]) : null, bands: bands.map((y, i) => [y, pcts[i]]) });
    }
  }
  const mort = /([\d.]+)% of the loan amount granted on the mortgage\s*\(subject to a maximum duty of \$([\d,]+)/.exec(t);
  check(mort, 'mortgage duty not found');
  const lease = /Lease period of 4 years or less \| ([\d.]+)%/.exec(t);
  check(lease, 'lease duty not found');

  check(bsd.length >= 4 && bsd.every((b, i) => !i || b[1] > bsd[i - 1][1]), 'BSD bands look wrong');
  check(absd.SC[0] <= absd.SC[1] && absd.SC[1] <= absd.SC[2] && absd.FR[0] >= absd.SC[2], 'ABSD rates look wrong');
  check(ssd.length && ssd.at(-1).to === null, 'current SSD schedule not found');
  return { bsd, absd, ssd, mortgageDuty: { pct: num(mort[1]), cap: num(mort[2]) }, leaseDutyPct: num(lease[1]) };
}

// second: the higher bands for a home the owner does not live in.
export function parsePropertyTax(t, second) {
  // IRAS keeps expired tables on the same page: read only what comes before the "Historical" heading.
  const start = second ? t.search(/Non-Owner-Occupier Residential Tax Rates\s*\n\s*Annual Value/i) : t.search(/(?<!Non-)Owner-Occupier Tax Rates \(Effective/i);
  check(start > -1, 'property tax table not found');
  const old = t.slice(start).search(/Historical/i);
  if (old > -1) t = t.slice(0, start + old);
  const first = t.slice(start).search(/First \$?\d/) + start;
  const end = t.indexOf('%', t.indexOf('Above $', first)) + 1;
  const sec = t.slice(first, end);
  const widths = [num(/First \$?([\d,]+)/.exec(sec)[1]), ...[...sec.matchAll(/Next \$([\d,]+)/g)].map(m => num(m[1])), null];
  const pcts = [...sec.matchAll(/([\d.]+)%/g)].map(m => num(m[1]));
  check(widths.length === pcts.length && pcts.length >= (second ? 4 : 5), 'property tax bands look wrong');
  return widths.map((w, i) => [w, pcts[i]]);
}

// Each row reads "First $30,000 / Next $10,000 | - / 3.50 | 200 / 350": the second line is the band.
export function parseIncomeTax(t) {
  const from = t.indexOf('First $20,000'), sec = t.slice(from, t.indexOf('In excess of', from) + 80);
  const top = /In excess of \$[\d,]+[\s|-]*([\d.]+)/.exec(sec);
  check(from > -1 && top, 'income tax table not found');
  const out = [[20000, 0], ...[...sec.matchAll(/Next \$([\d,]+)\s*\|\s*(?:-|0)\s+([\d.]+)/g)].map(m => [num(m[1]), num(m[2])]), [null, num(top[1])]];
  check(out.length >= 8 && out.every((b, i) => !i || b[1] > out[i - 1][1]) && out.at(-1)[1] < 50, 'income tax bands look wrong');
  return out;
}

// "2.05% p.a. in year 1, 3M SORA + 0.40% in years 2 and 3, 3M SORA + 0.75% thereafter"
//   -> [{to:1,base:null,pct:2.05},{to:3,base:'3M',pct:0.4},{to:null,base:'3M',pct:0.75}]
export function parseRate(text, pack = '') {
  const t = text.replace(/\([^)]*\)/g, ' ').replace(/Compounded /gi, '');
  const hits = [...t.matchAll(/(?:(\d)M SORA\s*)?(\+)?\s*(\d+(?:\.\d+)?)%/g)];
  let base = null;
  const out = hits.map((m, i) => {
    const after = t.slice(m.index + m[0].length, hits[i + 1]?.index ?? t.length);
    if (m[1]) base = m[1] + 'M'; else if (!m[2]) base = null;
    const upto = /years? \d+ (?:to|and) (\d+)/.exec(after) || /first (\d+) years?/.exec(after) || /in years? (\d+)/.exec(after);
    return { to: /thereafter|from year/.test(after) ? null : upto ? num(upto[1]) : null, base, pct: num(m[3]) };
  });
  // A bare "2.50%" on a "2-year fixed" package only covers those years.
  if (out.length === 1 && !out[0].base && out[0].to === null) out[0].to = num(/(\d)-year/.exec(pack)?.[1] || 0) || 2;
  return out;
}

export function parseLenders(html) {
  const cell = s => toText(s).trim();
  const lenders = [];
  for (const t of html.matchAll(/<table>\s*<caption>([\s\S]*?)<\/caption>([\s\S]*?)<\/table>/g)) {
    const bank = cell(t[1].replace(/<a[\s\S]*?<\/a>/g, ''));
    for (const r of t[2].matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const td = Object.fromEntries([...r[1].matchAll(/<td data-l="([^"]+)"[^>]*>([\s\S]*?)<\/td>/g)].map(m => [m[1], m[2]]));
      if (!td.Rate || !/\d%/.test(td.Rate)) continue;
      const note = cell(/<span class="bt-n">([\s\S]*?)<\/span>/.exec(td.Package)?.[1] || '');
      const pack = cell(td.Package.replace(/<span[\s\S]*?<\/span>/g, ''));
      const rate = cell(td.Rate);
      const min = /S?\$?(?:SGD)?\s?([\d,]{5,})/.exec(td['Min loan'] || '');
      // Resale buyers can't use packages for buildings still under construction.
      if (/under construction/i.test(pack + note)) continue;
      lenders.push({
        bank, pack, note, rate, lock: cell(td['Lock-in'] || ''), min: min ? num(min[1]) : 0,
        hdbOnly: /\(HDB flats\)/i.test(pack), special: /premier|wealth/i.test(pack), from: /as low as|^from /i.test(rate),
        steps: parseRate(rate, pack),
      });
    }
  }
  check(lenders.length >= 5 && lenders.every(l => l.steps.length && l.steps.every(s => s.pct < 15)), 'lender table looks wrong');
  return lenders;
}

// MAS table row: value day | publication day, month, year | SORA | index | 1-month | 3-month | 6-month | ...
export function parseSora(html) {
  const days = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => toText(m[1]).replace(/[\s|]+/g, ' '))
    .map(t => /(\d{2}) (\w{3}) (\d{4}) ([\d.]+) (1\.\d{6,}) ([\d.]+) ([\d.]+) ([\d.]+) /.exec(t)).filter(Boolean);
  check(days.length, 'SORA table not found');
  const [, d, m, y, , , one, three, six] = days.at(-1), sora = { '1M': num(one), '3M': num(three), '6M': num(six) };
  check(Object.values(sora).every(v => v >= 0 && v < 10), 'SORA looks wrong');
  return { sora, soraAsAt: `${y}-${String('JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m) / 3 + 1).padStart(2, '0')}-${d}` };
}

// MAS shows the table only after its own form is sent back, so ask for last month and this month the way the page does.
async function masSora(url) {
  const first = await get(url), html = await first.text(), form = new URLSearchParams(), box = 'ctl00$ContentPlaceHolder1$', now = new Date(), before = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"[^>]*value="([^"]*)"/g)) form.set(m[1], m[2]);
  for (const [name, d] of [['Start', before], ['End', now]]) { form.set(`${box}${name}YearDropDownList`, d.getUTCFullYear()); form.set(`${box}${name}MonthDropDownList`, d.getUTCMonth() + 1); }
  const columns = [...html.matchAll(/name="(ctl00\$ContentPlaceHolder1\$ColumnsCheckBoxList\$\d+)"[^>]*>\s*<label[^>]*>([^<]*SORA[^<]*)</g)];
  check(columns.length >= 5, 'the MAS form has changed');
  for (const c of columns) form.set(c[1], 'on');
  form.set(box + 'Button1', 'Display');
  return parseSora(await (await get(url, 4, { method: 'POST', body: form, headers: { cookie: first.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') } })).text());
}

// URA records the size of each private home sold, not its bedrooms, so condo bedrooms are judged from the size.
const KIND = { Apartment: 'condo', Condominium: 'condo', 'Executive Condominium': 'ec', Terrace: 'landed', 'Semi-detached': 'landed', Detached: 'landed' };
const bedsFor = (kind, sqft) => (kind === 'landed' ? (sqft < 1800 ? 3 : sqft < 3000 ? 4 : 5) : sqft < 600 ? 1 : sqft < 850 ? 2 : sqft < 1250 ? 3 : 4);
// A real sale to show for the group: from its latest month, the one nearest the middle price, so one odd sale does not mislead.
const lastSold = (list, month, price, mid) => { const latest = list.map(month).sort().at(-1); return list.filter(x => month(x) === latest).reduce((a, b) => (Math.abs(price(b) - mid) < Math.abs(price(a) - mid) ? b : a)); };
export function districtPrices(projects, today, months = 12) {
  const [ty, tm] = today.split('-').map(Number), groups = {};
  let from = '9999-99', to = '';
  for (const p of projects) for (const t of p.transaction || []) {
    const kind = KIND[t.propertyType], month = `20${t.contractDate.slice(2)}-${t.contractDate.slice(0, 2)}`, [y, m] = month.split('-').map(Number), sqft = Math.round(num(t.area) * 10.7639), price = num(t.price);
    if (!kind || t.typeOfSale !== '3' || t.noOfUnits !== '1' || (ty - y) * 12 + tm - m > months || !(sqft > 200) || !(price > 1e5)) continue; // finished homes sold by their owners, one at a time
    const l = /(\d+) yrs? lease commencing from (\d{4})/i.exec(t.tenure || ''), lease = l ? num(l[1]) - (ty - num(l[2])) : 999, beds = bedsFor(kind, sqft);
    if (month < from) from = month; if (month > to) to = month;
    (groups[[num(t.district), kind, beds]] ||= []).push({ price, sqft, lease, month, name: p.project });
  }
  const at = (list, f, share) => list.map(f).sort((x, y2) => x - y2)[Math.floor((list.length - 1) * share)];
  const rows = Object.entries(groups).filter(([, g]) => g.length >= 5).map(([k, g]) => { const [d, type, beds] = k.split(','); const mid = at(g, x => x.price, .5), last = lastSold(g, x => x.month, x => x.price, mid);
    return { d: num(d), type, beds: num(beds), ...last, lo: at(g, x => x.price, .25), hi: at(g, x => x.price, .75), psf: Math.round(at(g, x => x.price / x.sqft, .5)), n: g.length }; });
  return { from, to, rows };
}
async function uraSales(key, today) {
  const base = 'https://eservice.ura.gov.sg/uraDataService/', ask = async (path, headers) => { const j = await (await get(base + path, 4, { headers })).json(); check(j.Status === 'Success' && j.Result, `URA said: ${j.Message || j.Status}`); return j.Result; };
  const Token = await ask('insertNewToken/v1', { AccessKey: key }), all = [];
  for (const batch of [1, 2, 3, 4]) all.push(...await ask(`invokeUraDS/v1?service=PMI_Resi_Transaction&batch=${batch}`, { AccessKey: key, Token }));
  const out = districtPrices(all, today);
  check(out.rows.length >= 40, `only ${out.rows.length} groups of private sales`);
  return out;
}

async function get(url, tries = 4, options = {}) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(60000) });
  if (res.status === 429 && tries) {
    await new Promise(r => setTimeout(r, 12000));
    return get(url, tries - 1, options);
  }
  check(res.ok, `answered ${res.status}`);
  return res;
}

async function hdbSales(months = 6, page = 5000) {
  const base = 'https://data.gov.sg/api/action/datastore_search?resource_id=d_8b84c4ee58e3cfc0ece0d773c8ca6abc&sort=month%20desc,_id%20desc';
  const rows = [];
  for (let offset = 0; ; offset += page) {
    const got = (await (await get(`${base}&limit=${page}&offset=${offset}`)).json()).result.records;
    rows.push(...got);
    if (got.length < page || new Set(rows.map(r => r.month)).size > months) break;
  }
  const keep = [...new Set(rows.map(r => r.month))].sort().slice(-months);
  const sales = rows.filter(r => keep.includes(r.month)).map(r => [
    r.month, r.town, r.flat_type, r.block, r.street_name, r.storey_range,
    Number(r.floor_area_sqm), parseInt(r.remaining_lease, 10), Number(r.resale_price)]);
  check(sales.length > 1000 && sales.every(s => s[6] > 0 && s[7] > 0 && s[8] > 0), `unexpected sales data (${sales.length} rows)`);
  return { from: keep[0], to: keep.at(-1), rows: sales };
}

async function annualValues() {
  const url = 'https://data.gov.sg/api/action/datastore_search?resource_id=d_48143be392f1ed22f0700835212e5a60&limit=1000';
  const rows = (await (await get(url)).json()).result.records;
  const year = Math.max(...rows.map(r => Number(r.financial_year)));
  const av = Object.fromEntries(rows.filter(r => Number(r.financial_year) === year).map(r => [r.type_of_hdb, Number(r.median_annual_value)]));
  check(av['4 Room'] > 1000 && av['5 Room'] >= av['4 Room'], 'annual values look wrong');
  return { year, av };
}

// Typical rent by town and flat type, for the months between two homes and for "sell and rent".
async function hdbRents(months = 6, page = 5000) {
  const base = 'https://data.gov.sg/api/action/datastore_search?resource_id=d_c9f57187485a850908655db0e8cfe651&sort=rent_approval_date%20desc,_id%20desc', rows = [];
  for (let offset = 0; ; offset += page) {
    const got = (await (await get(`${base}&limit=${page}&offset=${offset}`)).json()).result.records;
    rows.push(...got);
    if (got.length < page || new Set(rows.map(r => r.rent_approval_date)).size > months) break;
  }
  const keep = [...new Set(rows.map(r => r.rent_approval_date))].sort().slice(-months), groups = {};
  for (const r of rows) if (keep.includes(r.rent_approval_date)) {
    const type = r.flat_type.replace('-', ' ');
    for (const k of [type, `${r.town}|${type}`]) (groups[k] ||= []).push(Number(r.monthly_rent));
  }
  const mid = a => a.sort((x, y) => x - y)[a.length >> 1];
  const by = Object.fromEntries(Object.entries(groups).filter(([k, v]) => v.length >= 5 || !k.includes('|')).map(([k, v]) => [k, mid(v)]));
  check(by['4 ROOM'] > 1000 && by['4 ROOM'] < 10000, 'rents look wrong');
  return { from: keep[0], to: keep.at(-1), by };
}

// The rules below were typed into settings.js by hand. These read the same rules on official pages every day, so a change is picked up.
// A page that no longer says what we expect throws, so the last good figure stays and its date shows its age.
const grab = (t, re, what) => { const m = re.exec(t); check(m, what + ' not found'); return m.slice(1).map(num); };
export function parseLoanRules(t) {
  const row = (n, cash) => grab(t, new RegExp('\\n' + n + '\\s*\\| (\\d+)% or (\\d+)%\\s*\\| ' + cash), 'loan limit row ' + n), a = row('None', '(\\d+)% \\(for LTV of \\d+%\\), (\\d+)%'), b = row('1', '(\\d+)%'), c = row('2 or more', '(\\d+)%');
  const [msr] = grab(t, /must not exceed (\d+)% of your gross monthly income/, 'MSR'), [tdsr] = grab(t, /TDSR threshold of (\d+)%/, 'TDSR'), [ltvHdb] = grab(t, /With an HDB loan, you may borrow up to (\d+)%/, 'HDB loan limit');
  const [yearsStd, yearsStdHdb, loanAge] = grab(t, /exceeds? (\d+) years \(or (\d+) years for HDB flats\)[\s\S]{0,80}?age of (\d+)/, 'loan length limits'), [hdbMargin] = grab(t, /Pegged at ([\d.]+)% above/, 'HDB loan margin');
  const out = { msr, tdsr, ltv: [a[0], b[0], c[0]], ltvLong: [a[1], b[1], c[1]], minCash: [a[2], b[2], c[2]], minCashLong: [a[3], b[2], c[2]], ltvHdb, yearsStd, yearsStdHdb, loanAge, hdbMargin };
  check(msr < tdsr && tdsr < 100 && a[0] > b[0] && b[0] > c[0] && a[0] > a[1] && hdbMargin < 1 && loanAge > 50, 'loan rules look wrong');
  return out;
}
export const parseCpfRate = t => { const [cpfRate] = grab(t, /Ordinary Account interest rate\s+Interest rate from [^:]+: ([\d.]+)%/, 'Ordinary Account rate'); check(cpfRate >= 1 && cpfRate < 10, 'Ordinary Account rate looks wrong'); return { cpfRate }; };
// Next year's sum is used from October, as a move takes months.
export const parseBrs = (t, today) => { const year = new Date(Date.parse(today) + 90 * 864e5).getUTCFullYear(), [brs] = grab(t.slice(t.lastIndexOf('Your BRS is')), new RegExp('\\n' + year + '[^|\\n]*\\s*\\| \\$([\\d,]+)'), 'Basic Retirement Sum for ' + year); check(brs > 100000 && brs < 400000, 'Basic Retirement Sum looks wrong'); return { brs }; };
// CPF gives the split into accounts only in a PDF, so a new table is flagged here and typed in by hand.
export function checkCpfShare(t, { ownPct }) {
  const sec = t.slice(t.lastIndexOf('Contribution rates from 1')), [year] = grab(sec, /^Contribution rates from 1 \w+ (\d{4})/, 'CPF contribution year');
  if (year < num(/\d{4}/.exec(ownPct.label)[0])) return {};
  const now = ['55 and below', 'Above 55 to 60', 'Above 60 to 65', 'Above 65 to 70', 'Above 70'].map(g => grab(sec, new RegExp(g + '\\s*\\| [\\d.]+\\s*\\| ([\\d.]+)'), 'CPF share ' + g)[0]);
  check(String(now) === String(ownPct.v.slice(3)), `CPF rates changed in ${year}: update ownPct and oaPct in settings.js`); return {};
}
export function parseGrants(t, { ehg, ehgTo }) {
  const [top] = grab(t, /\nEligible for up to \$([\d,]+) in EHG/, 'Enhanced Housing Grant'), [ceiling] = grab(t, /\nMonthly household income ceiling: \$([\d,]+)/, 'grant income ceiling'), [grantWith, grantNear] = grab(t, /\nMarried couples\/ families\s*\|\s*\$([\d,]+)\s*\|\s*\$([\d,]+)/, 'Proximity Housing Grant');
  check(top === ehg.v[0] && ceiling === ehgTo.v.at(-1), 'the Enhanced Housing Grant changed: update ehg and ehgTo in settings.js');
  check(grantWith >= grantNear && grantNear > 0 && grantWith < 200000, 'Proximity Housing Grant looks wrong');
  return { grantWith, grantNear };
}
export const parseGst = t => { const [gst] = grab(t, /current GST rate in Singapore is ([\d.]+)%/, 'GST'); check(gst >= 5 && gst < 25, 'GST looks wrong'); return { gst }; };
export const parseRelief = t => { const relief = grab(t, /Below 55\s*\| \$([\d,]+)\s*\|\s*55 to 59\s*\| \$([\d,]+)\s*\|\s*60 and above\s*\| \$([\d,]+)/, 'earned income relief'); check(relief[0] <= relief[1] && relief[1] <= relief[2], 'earned income relief looks wrong'); return { relief }; };
export const parseAbsdMonths = t => { const [absdMonths] = grab(t, /is sold within (\d+) months after/, 'time to sell for ABSD back'); check(absdMonths >= 1 && absdMonths <= 36, 'time to sell for ABSD back looks wrong'); return { absdMonths }; };

// Write to a temporary file first, so an interrupted run never leaves half a file.
function save(file, text) { writeFileSync(here(file + '.tmp'), text); renameSync(here(file + '.tmp'), here(file)); }

async function main() {
  const old = existsSync(here('data.js')) ? vm.runInNewContext(readFileSync(here('data.js'), 'utf8') + ';MARKET', {}) : { sources: {} };
  const data = { ...old, sources: { ...old.sources } };
  const today = new Date().toISOString().slice(0, 10), uraKey = (process.env.URA_KEY || (existsSync(here('ura-key.txt')) ? readFileSync(here('ura-key.txt'), 'utf8') : '')).trim();
  const { SETTINGS, RULES_CHECKED } = createRequire(import.meta.url)('./settings.js'), typed = Object.assign({}, ...Object.values(SETTINGS).map(g => g.items));
  // Run last on GitHub: stops with an error, which emails the owner, when something needs a person.
  if (process.argv.includes('--check')) {
    const age = d => (Date.parse(today) - Date.parse(d)) / 864e5, late = Object.values(old.sources).filter(s => age(s.date) > 7).map(s => `${s.name}: not updated since ${s.date}`);
    if (age(RULES_CHECKED) > 365) late.push(`Rules no page lets us read were last checked by hand on ${RULES_CHECKED}: check settings.js, then change RULES_CHECKED`);
    for (const l of late) console.log('::error::' + l);
    process.exitCode = late.length ? 1 : 0; return;
  }
  data.rules = { ...old.rules };
  const cpf = 'https://www.cpf.gov.sg/', rule = (name, url, parse) => [name, url, async u => Object.assign(data.rules, parse(toText(await (await get(u)).text())))];
  const jobs = {
    loanRules: rule('Loan limits: LTV, TDSR, MSR (MoneySense, by MAS)', 'https://www.moneysense.gov.sg/buying-a-property-how-much-can-you-afford/', parseLoanRules),
    cpfRate: rule('CPF Ordinary Account interest', cpf + 'member/growing-your-savings/earning-higher-returns/earning-attractive-interest', parseCpfRate),
    brs: rule('CPF Basic Retirement Sum', cpf + 'member/infohub/educational-resources/what-is-the-cpf-retirement-sum', t => parseBrs(t, today)),
    cpfShare: rule('CPF contribution rates', cpf + 'employer/employer-obligations/how-much-cpf-contributions-to-pay', t => checkCpfShare(t, typed)),
    grants: rule('Enhanced and Proximity Housing Grants (CPF)', cpf + 'member/infohub/educational-resources/a-guide-to-enhanced-cpf-housing-and-proximity-grant', t => parseGrants(t, typed)),
    gst: rule('GST (IRAS)', 'https://www.iras.gov.sg/taxes/goods-services-tax-(gst)/basics-of-gst/current-gst-rates', parseGst),
    relief: rule('Earned income relief (IRAS)', typed.relief.url, parseRelief),
    absdMonths: rule('ABSD refund for married couples (IRAS)', typed.absdMonths.url, parseAbsdMonths),
    stampDuty: ['IRAS stamp duty rates', 'https://www.iras.gov.sg/quick-links/tax-rates/stamp-duty', async u => Object.assign(data, parseStampDuty(toText(await (await get(u)).text())))],
    propertyTax: ['IRAS property tax rates', 'https://www.iras.gov.sg/taxes/property-tax/property-owners/property-tax-rates', async u => { const t = toText(await (await get(u)).text()); data.propertyTax = parsePropertyTax(t); data.propertyTaxOther = parsePropertyTax(t, true); }],
    incomeTax: ['IRAS income tax rates', 'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-residency-and-tax-rates/individual-income-tax-rates', async u => { data.incomeTax = parseIncomeTax(toText(await (await get(u)).text())); }],
    annualValue: ['HDB typical annual values (IRAS, data.gov.sg)', 'https://data.gov.sg/datasets/d_48143be392f1ed22f0700835212e5a60/view', async () => { data.hdbAv = await annualValues(); }],
    rents: ['HDB rents by town (data.gov.sg)', 'https://data.gov.sg/datasets/d_c9f57187485a850908655db0e8cfe651/view', async () => { data.hdbRent = await hdbRents(); }],
    sora: ['SORA, the rate floating loans follow (MAS)', 'https://eservices.mas.gov.sg/statistics/dir/domesticinterestrates.aspx', async u => Object.assign(data, await masSora(u))],
    lenders: ['Bank home loan packages (PropertyKanguru; no government list exists)', 'https://propertykanguru.com/tools/home-loan-rates/', async u => { data.lenders = parseLenders(await (await get(u)).text()); }],
    ...(uraKey && { ura: ['Condo, EC and landed sales by district (URA)', 'https://eservice.ura.gov.sg/maps/api/', async () => save('private.js', `// Generated by update.mjs from URA. Do not edit.\nvar PRIVATE_SALES = ${JSON.stringify({ by: 'URA', date: today, ...await uraSales(uraKey, today) })};\n`)] }),
    hdb: ['HDB resale transactions (data.gov.sg)', 'https://data.gov.sg/datasets/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/view', async () => {
      const s = await hdbSales();
      save('areas.js', `// Generated by update.mjs from data.gov.sg. Do not edit.\nvar HDB_SALES = {"from":"${s.from}","to":"${s.to}","rows":[\n${s.rows.map(r => JSON.stringify(r)).join(',\n')}\n]};\n`);
    }],
  };
  for (const k of Object.keys(data.sources)) if (!(k in jobs) && k !== 'ura') delete data.sources[k];
  if (!uraKey) console.log('SKIPPED Condo, EC and landed sales: add your free URA access key to ura-key.txt. Get one at https://eservice.ura.gov.sg/maps/api/');
  let failed = 0;
  const one = async ([key, [name, url, run]]) => {
    try {
      await run(url);
      data.sources[key] = { name, url, date: today };
      console.log(`OK      ${name}`);
    } catch (e) {
      failed++;
      console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}FAILED  ${name}: ${e.message}. ${old.sources[key] ? `Keeping figures from ${old.sources[key].date}.` : 'No earlier figures to fall back on.'}`);
    }
  };
  // Different sites at the same time, but one request at a time to each site.
  const sites = Object.groupBy(Object.entries(jobs), ([, [, url]]) => new URL(url).host);
  await Promise.all(Object.values(sites).map(async list => { for (const job of list) await one(job); }));
  save('data.js', `// Generated by update.mjs. Do not edit: change settings.js or run the update again.\nvar MARKET = ${JSON.stringify(data, null, 1)};\n`);
  console.log(failed ? `\n${failed} source(s) could not be updated.` : '\nAll up to date. Reload the planner page to see it.');
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
