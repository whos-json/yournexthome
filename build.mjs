// Copies only what the public site needs into dist/. Run: node build.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const here = f => new URL(f, import.meta.url), files = ['settings.js', 'data.js', 'areas.js', 'calc.js', 'parse.js', 'estates.js', 'art.js', 'app.js', 'style.css'];
mkdirSync(here('dist/'), { recursive: true });
for (const f of files) copyFileSync(here(f), here('dist/' + f));
// Condo and landed sales exist only once a URA key is set.
if (existsSync(here('private.js'))) copyFileSync(here('private.js'), here('dist/private.js')); else writeFileSync(here('dist/private.js'), 'var PRIVATE_SALES = {"rows":[]};\n');
// The saved PropertyGuru listings and photos belong to PropertyGuru and its agents, so the public site starts without them.
writeFileSync(here('dist/listings.js'), 'var GURU_LISTINGS = {"date":"2000-01-01","rows":[]};\n');
// Stamp each file with its content, so browsers never mix old and new ones.
const stamp = f => createHash('sha256').update(readFileSync(here('dist/' + f))).digest('hex').slice(0, 10);
writeFileSync(here('dist/index.html'), readFileSync(here('index.html'), 'utf8').replace(/(src|href)="([\w-]+\.(?:js|css))(?:\?v=\w+)?"/g, (_, a, f) => `${a}="${f}?v=${stamp(f)}"`));
console.log('Public site is in dist/');
