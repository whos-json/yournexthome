// Turns text copied from PropertyGuru or 99.co into listings, and builds links to their filtered search pages.

const PG_DISTRICT = ['', 'boat-quay-raffles-place-marina', 'chinatown-tanjong-pagar', 'alexandra-commonwealth', 'harbourfront-telok-blangah',
  'buona-vista-west-coast-clementi-new-town', 'city-hall-clarke-quay', 'beach-road-bugis-rochor', 'farrer-park-serangoon-rd', 'orchard-river-valley',
  'tanglin-holland', 'newton-novena', 'balestier-toa-payoh', 'macpherson-potong-pasir', 'eunos-geylang-paya-lebar', 'east-coast-marine-parade',
  'bedok-upper-east-coast', 'changi-airport-changi-village', 'pasir-ris-tampines', 'hougang-punggol-sengkang', 'ang-mo-kio-bishan-thomson',
  'clementi-park-upper-bukit-timah', 'boon-lay-jurong-tuas', 'dairy-farm-bukit-panjang-choa-chu-kang', 'choa-chu-kang-tengah', 'admiralty-woodlands',
  'mandai-upper-thomson', 'sembawang-yishun', 'seletar-yio-chu-kang'];

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const words = s => slug(s).split('-').sort().join('-');
const DISTRICT_BY_NAME = Object.fromEntries(PG_DISTRICT.map((s, i) => [words(s), i]));

// Street names in the government sales records are shortened: "TAMPINES ST 71".
const SHORT = { STREET: 'ST', AVENUE: 'AVE', ROAD: 'RD', DRIVE: 'DR', CRESCENT: 'CRES', NORTH: 'NTH', SOUTH: 'STH', CENTRAL: 'CTRL', CLOSE: 'CL', PLACE: 'PL',
  LORONG: 'LOR', JALAN: 'JLN', BUKIT: 'BT', UPPER: 'UPP', GARDENS: 'GDNS', TERRACE: 'TER', PARK: 'PK', HEIGHTS: 'HTS', SAINT: 'ST.', TANJONG: 'TG', KAMPONG: 'KG', COMMONWEALTH: "C'WEALTH", MARKET: 'MKT' };
const street = s => s.toUpperCase().replace(/[^A-Z0-9' .]/g, ' ').trim().split(/\s+/).map(w => SHORT[w] || w).join(' ');

// Looks a block up in the sales records to learn its town, flat types and lease.
function blockIndex(sales) {
  const blocks = new Map(), streets = new Map();
  for (const [, town, type, blk, st, , sqm, lease] of sales) {
    streets.set(st, town);
    const k = blk + '|' + st;
    if (!blocks.has(k)) blocks.set(k, { town, lease, units: [] });
    blocks.get(k).units.push([type, sqm]);
  }
  return { blocks, streets };
}
function locate(text, index) {
  const m = /\b(\d{1,4}[A-Z]?)\s+(.+)/i.exec(text.split(',')[0]);
  if (!m || !index) return null;
  const st = street(m[2]), hit = index.blocks.get(m[1].toUpperCase() + '|' + st);
  const town = hit ? hit.town : index.streets.get(st);
  return town ? { town, lease: hit ? hit.lease : null, units: hit ? hit.units : [] } : null;
}

const number = s => Number(String(s).replace(/[^\d.]/g, ''));
// "S$ 1,700,000 Negotiable", "From SGD 1.7M", but not "S$ 657 psf" or "S$ 2,535 / mo".
const PRICE = /^(?:(?:starting )?from |asking )?(?:S\$|SGD|\$)\s?(\d[\d,]*(?:\.\d+)?)\s?(k|m|mil|million)?(?![\w.,])(?!.*(?:psf|\/|month|per ))/i;
const priceOf = l => { const m = PRICE.exec(l); return m ? Math.round(number(m[1]) * (/^m/i.test(m[2] || '') ? 1e6 : /^k/i.test(m[2] || '') ? 1e3 : 1)) : 0; };
// First two digits of the postal code give the district.
const SECTORS = ['', '01-06', '07-08', '14-16', '09-10', '11-13', '17', '18-19', '20-21', '22-23', '24-27', '28-30', '31-33', '34-37', '38-41', '42-45', '46-48', '49-50,81', '51-52', '53-55,82', '56-57', '58-59', '60-64', '65-68', '69-71', '72-73', '77-78', '75-76', '79-80'];
const districtOfPostal = code => { const n = Number(code.slice(0, 2)), i = SECTORS.findIndex(s => s && s.split(',').some(r => { const [a, b = a] = r.split('-').map(Number); return n >= a && n <= b; })); return i > 0 ? i : null; };

function flatFromSize(sqft) {
  return sqft < 560 ? '2 ROOM' : sqft < 830 ? '3 ROOM' : sqft < 1160 ? '4 ROOM' : sqft < 1400 ? '5 ROOM' : 'EXECUTIVE';
}

// seg: lines from the price onwards. name: used when the title sits above the price.
function readListing(seg, year, index, name) {
  const flat = seg.join('\n');
  const get = (re, from = flat) => re.exec(from)?.[1];
  const price = priceOf(seg[0]);
  // Agents write anything in descriptions, so type and tenure come only from the short fact lines.
  const isLine = re => seg.some(l => re.test(l));
  const at = seg.findIndex(l => /sqft|sq ft/i.test(l));
  let sqft = number(get(/([\d,]{3,})\s*(?:sqft|sq ft)/i) || 0);
  if (!sqft) sqft = Math.round(number(get(/([\d,.]+)\s*(?:sqm|sq m|m²)/i) || 0) * 10.7639);
  const psf = number(get(/([\d,.]+)\s*psf/i) || 0);
  if (!sqft && psf) sqft = Math.round(price / psf);
  const rest = seg.slice(1).filter(l => !/psf|^(nego|negotiable|starting from|must see|new|sold)$/i.test(l));
  const title = name || rest[0] || '';
  const address = [rest[name ? 0 : 1], title].find(l => l && /,| \/ |\d/.test(l) && !/^[\d,. ]+$/.test(l)) || '';
  const bare = seg.slice(1, at < 0 ? 12 : at).filter(l => /^\d$|^studio$/i.test(l));
  const beds = /\bstudio\b/i.test(seg.slice(1, 9).join(' ')) ? 0 : number(get(/(\d)(?:\+1)?\s*(?:Beds?\b|Bedrooms?\b)/i) || bare[0] || 0) || null;
  const baths = number(get(/(\d)\s*(?:Baths?\b|Bathrooms?\b)/i) || bare[1] || 0) || null;
  const isHdb = isLine(/^(?:[\w-]+ ){0,3}HDB(?: flat| apartment| maisonette)?s?(?: for sale)?$/i) || isLine(/^[2-5][- ]room(?: flat)?$/i), landed = isLine(/^(?:(?:inter|corner|end|intermediate) )?(?:terraced?(?: house)?|semi-?detached(?: house)?|detached(?: house)?|(?:good class )?bungalow(?: house)?|cluster house|town ?house|shophouse|conservation house|landed(?: house| property)?)(?: for sale)?$/i);
  const type = isHdb ? 'hdb' : landed ? 'landed' : isLine(/^(?:executive condo(?:minium)?|EC)(?: for sale)?$/i) ? 'ec' : 'condo';
  const built = number(get(/(?:Built:?|TOP(?: in)?:?|Completed(?: in)?:?)\s*(?:[A-Z][a-z]+ )?((?:19|20)\d\d)/) || 0) || null;
  const tenure = seg.find(l => /^(?:tenure:? ?)?(?:freehold|\d{2,3}[- ]?(?:years?|yrs?)(?:[- ]?lease(?:hold)?)?)$/i.test(l)) || '';
  const years = /freehold/i.test(tenure) ? 999 : number(tenure) || null;
  const spot = isHdb ? locate(address, index) || locate(title, index) : null;
  const district = DISTRICT_BY_NAME[words((address.split(',').pop() || ''))] ?? (number(get(/\bD(\d{1,2})\b/) || 0) || (/\b\d{6}$/.test(address) ? districtOfPostal(address.slice(-6)) : null));
  const lease = spot?.lease ?? (years === null ? null : years > 900 ? 999 : built ? Math.max(1, years - (year - built)) : years);
  let kind = null;
  if (isHdb) {
    const said = get(/\b([2-5])[- ]?(?:room|rm|I|A|NG|S|STD)\b(?:[^\n]*HDB)?/i, seg.filter(l => /HDB|room/i.test(l)).join('\n'));
    const near = spot?.units.map(([t, sqm]) => [t, Math.abs(sqm * 10.7639 - sqft)]).sort((a, b) => a[1] - b[1])[0];
    kind = near && near[1] < 40 ? near[0] : /executive|maisonette/i.test(flat) ? 'EXECUTIVE' : said ? said + ' ROOM' : sqft ? flatFromSize(sqft) : null;
  }
  // Agents' headlines are not names: use the area instead.
  const area = address.split(',').pop().trim();
  const label = /[^\x20-\x7e]|[|!]/.test(title) || title.length > 45 ? `${{ hdb: 'HDB flat', ec: 'Executive condo', condo: 'Condo', landed: 'Landed home' }[type]}${area ? ' in ' + area : ''}` : title;
  return { type, flat: kind, name: label.slice(0, 90), address: address.slice(0, 120), price, sqft: sqft || null, beds, baths, lease, built,
    town: spot?.town || null, district: district || null, mrt: (get(/\bfrom ([A-Z]{2}\s?\d+ [^\n]+? (?:MRT|LRT))/) || get(/^([A-Z][A-Za-z' -]+ (?:MRT|LRT))\b/m) || '').slice(0, 60),
    fee: number(get(/(?:Maintenance fee|Maint\.? fee)[^\d\n]*\n?\s*S?\$?\s*([\d,]+)/i) || 0) || null };
}

// Returns {listings, problem}. Works on one listing page or a whole page of search results.
function parsePaste(text, year, index) {
  const t = String(text || '').slice(0, 400000).replace(/\r/g, '').replace(/[\u00a0\t]+/g, ' ');
  if (!t.trim()) return { listings: [], problem: 'Nothing was pasted yet.' };
  if (/^\s*https?:\/\/\S+\s*$/.test(t)) return { listings: [], problem: 'That is only the link. Open it, press Ctrl+A to select everything, Ctrl+C to copy, then paste here.' };
  const lines = t.split('\n').map(l => l.trim()).filter(Boolean);
  const single = lines.findIndex(l => /^(About this property|Property details|About this home|Description)$/i.test(l));
  const prices = lines.map((l, i) => [i, priceOf(l)]).filter(([, p]) => p >= 100000).map(([i]) => i);
  if (!prices.length) return { listings: [], problem: 'We could not find a price in that text. Copy the whole listing page with Ctrl+A, then paste again.' };

  if (single > -1 && prices[0] < single) {
    // One listing: ignore the "similar homes" further down the page.
    const start = prices[0];
    let end = lines.findIndex((l, i) => i > single && /^(More listings|Recommendations|Similar|You may also like|Explore similar)/i.test(l));
    const story = lines.findIndex((l, i) => i > single && /^(About this property|About this home|Description)$/i.test(l));
    if (story > 0 && (end < 0 || story < end)) end = story;
    if (end < 0) end = lines.length;
    const above = lines.slice(Math.max(0, start - 4), start).filter(l => !/^(Overview|Location|Amenities|Mortgage|Price History|Gallery|Show all media)$/i.test(l));
    const address = above.findLast(l => /,/.test(l)), title = above.find(l => l !== address) || address || '';
    const seg = [lines[start], ...(address ? [address] : []), ...lines.slice(start + 1, end)];
    const one = readListing(seg, year, index, title);
    return one.sqft ? { listings: [one], problem: '' } : { listings: [], problem: 'We found the price but not the size. Copy the whole page with Ctrl+A, then paste again.' };
  }
  const listings = prices.map((p, i) => lines.slice(p, Math.min(prices[i + 1] ?? lines.length, p + 24)))
    .filter(seg => /sqft|sq ft|psf/i.test(seg.slice(0, 16).join(' ')))
    .map(seg => { const cut = seg.findIndex(l => /^(Listed on|Listed \d|Contact$|WhatsApp$)/i.test(l)); return readListing(cut > 0 ? seg.slice(0, cut) : seg, year, index); })
    .filter(l => l.sqft && l.price / l.sqft > 150 && l.price / l.sqft < 15000);
  const seen = new Set();
  const unique = listings.filter(l => { const k = [l.name, l.price, l.sqft].join('|'); return !seen.has(k) && seen.add(k); });
  return { listings: unique, problem: unique.length ? '' : 'We found prices but no home sizes. Copy the whole page with Ctrl+A, then paste again.' };
}

// Only links and photos from the two listing sites are ever shown, whatever a pasted page or saved file says.
const safeUrl = u => (/^https:\/\/(www\.propertyguru\.com\.sg|www\.99\.co)\//.test(u || '') ? u : null);
const estateUrl = p => (/^[0-9a-f]\/[0-9a-f]{2}\/[^\/?#"']+\.jpe?g$/i.test(p || '') ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${p}/960px-${p.split('/').pop()}` : null);
const photoUrl = p => (/^\d+\/UPHO\.\d+$/.test(p || '') ? `https://sg1-cdn.pgimgs.com/listing/${p}.V800/a.jpg` : null);

// Copying a page also copies its links and photo addresses. doc = that copy, parsed but never shown.
function attachLinks(listings, doc) {
  const photoIn = node => { for (const i of node.querySelectorAll('img')) { const m = /pgimgs\.com\/listing\/(\d+)\/(UPHO\.\d+)\./.exec(i.getAttribute('src') || ''); if (m) return `${m[1]}/${m[2]}`; } return null; };
  const all = [...doc.querySelectorAll('a[href]')], links = all.filter(a => safeUrl(a.getAttribute('href')) && /\/listing\/|\/sale\/property\//.test(a.getAttribute('href')));
  if (listings.length === 1 && !links.length) return [{ ...listings[0], photo: photoIn(doc) }];
  return listings.map(l => {
    const price = l.price.toLocaleString('en-US');
    for (const a of links) {
      let card = a;
      // Climb to the card around the link, and stop before a box that holds a second home.
      while (card && !card.textContent.includes(price)) card = card.parentElement;
      if (card && (card.textContent.match(/S\$\s?[\d,]{7,}/g) || []).length === 1 && card.textContent.includes(l.sqft.toLocaleString('en-US'))) return { ...l, url: a.getAttribute('href').split(/[?#]/)[0], photo: photoIn(card) };
    }
    return listings.length === 1 ? { ...l, photo: photoIn(doc) } : l;
  });
}

// Both sites only accept certain price steps (900k, 1m, 2m...), so round up to the next one.
function priceStep(price) {
  if (price <= 100000) return [100, 'k'];
  return price <= 900000 ? [Math.ceil(price / 1e5) * 100, 'k'] : [Math.ceil(price / 1e6), 'm'];
}
function searchLinks({ type, flat, town, district, price }) {
  const [n, unit] = priceStep(price), room = /^[345] ROOM$/.test(flat || '') ? flat[0] : null, dd = String(district || '').padStart(2, '0');
  const pgPath = type === 'hdb' ? (room ? `hdb-${room}-room-flat-for-sale` : 'hdb-for-sale') : { condo: 'condo-for-sale', ec: 'executive-condo-for-sale', landed: 'landed-house-for-sale' }[type];
  const place = type === 'hdb' ? town && slug(town) : district && `${PG_DISTRICT[district]}-d${dd}`;
  const pg = `https://www.propertyguru.com.sg/${pgPath}${place ? '/in-' + place : ''}/priced-under-${n}${unit}-sgd`;
  const cap = `price-under-${n}${unit === 'm' ? 'mil' : 'k'}`;
  const co = type === 'hdb' ? (town && !/[/]|CENTRAL AREA/.test(town) ? `https://www.99.co/singapore/sale/hdb/${room ? room + '-room/' : ''}${slug(town)}/${cap}` : 'https://www.99.co/singapore/sale/hdb')
    : type === 'landed' ? 'https://www.99.co/singapore/sale' : `https://www.99.co/singapore/sale/condos-apartments${district ? `/d${district}/${cap}` : ''}`;
  return { pg, co };
}

// PropertyGuru's own numbers for HDB towns.
const PG_TOWN = { 'ANG MO KIO': 1, 'BEDOK': 2, 'BISHAN': 3, 'BUKIT BATOK': 4, 'BUKIT MERAH': 5, 'BUKIT PANJANG': 6, 'BUKIT TIMAH': 7, 'CENTRAL AREA': 8, 'CHOA CHU KANG': 9, 'CLEMENTI': 10, 'GEYLANG': 11, 'HOUGANG': 12, 'JURONG EAST': 13, 'JURONG WEST': 14,
  'KALLANG/WHAMPOA': 15, 'MARINE PARADE': 16, 'PASIR RIS': 17, 'PUNGGOL': 18, 'QUEENSTOWN': 20, 'SEMBAWANG': 21, 'SENGKANG': 22, 'SERANGOON': 23, 'TAMPINES': 24, 'TOA PAYOH': 25, 'WOODLANDS': 26, 'YISHUN': 27 };
// One live search with every filter they chose. Only filters go in the address; the price is rounded up to $10,000.
function liveSearch({ type, ec, towns = [], districts = [], price, beds, sqft }) {
  const q = [['listingType', 'sale'], ['propertyTypeGroup', { hdb: 'H', condo: 'N', landed: 'L' }[type]]];
  if (type === 'condo') { if (ec !== 'only') q.push(['propertyTypeCode', 'CONDO'], ['propertyTypeCode', 'APT']); if (ec) q.push(['propertyTypeCode', 'EXCON']); }
  if (price > 0) q.push(['maxPrice', Math.ceil(price / 1e4) * 1e4]);
  for (let b = beds; beds && b <= 5; b++) q.push(['bedrooms', b]);
  if (sqft) q.push(['minSize', sqft]);
  if (type === 'hdb') for (const t of towns) { if (PG_TOWN[t]) q.push(['hdbEstate', PG_TOWN[t]]); } else for (const d of new Set(districts)) q.push(['districtCode', 'D' + String(d).padStart(2, '0')]);
  return 'https://www.propertyguru.com.sg/property-for-sale?' + q.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

if (typeof module !== 'undefined') module.exports = { parsePaste, liveSearch, attachLinks, safeUrl, photoUrl, estateUrl, searchLinks, blockIndex, locate, flatFromSize, PG_DISTRICT };
