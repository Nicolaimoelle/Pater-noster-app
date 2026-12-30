// Generates the map and country list used by the app.
// Run with: bun run data   (or: node scripts/build-countries.mjs)
//
// Input:  world-atlas countries-110m (Natural Earth 1:110m, public domain)
// Output: public/data/world-110m.json        – TopoJSON, each country tagged with ISO alpha-2 `a2`
//         src/data/countries.generated.json  – every ISO country: alpha-2, English name, onMap
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const countries = require('i18n-iso-countries');
countries.registerLocale(require('i18n-iso-countries/langs/en.json'));

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-110m.json'), 'utf8'));

// Natural Earth shapes without an ISO numeric id. Map the ones with a
// recognised alpha-2 code; leave disputed areas untagged (not clickable).
const NAME_FALLBACK = { Kosovo: 'XK' };

const onMap = new Set();
for (const g of topo.objects.countries.geometries) {
  const name = g.properties?.name;
  const a2 = (g.id && countries.numericToAlpha2(g.id)) || NAME_FALLBACK[name] || null;
  g.properties = a2 ? { a2 } : {};
  if (a2) onMap.add(a2);
  delete g.id;
}
// Land outline is not needed; drop it to keep the file small.
delete topo.objects.land;

mkdirSync(resolve(root, 'public/data'), { recursive: true });
writeFileSync(resolve(root, 'public/data/world-110m.json'), JSON.stringify(topo));

const list = Object.keys(countries.getAlpha2Codes())
  .concat(['XK'])
  .map((a2) => ({
    a2,
    name: a2 === 'XK' ? 'Kosovo' : countries.getName(a2, 'en'),
    onMap: onMap.has(a2),
  }))
  .filter((c) => c.name)
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

writeFileSync(resolve(root, 'src/data/countries.generated.json'), JSON.stringify(list, null, 0) + '\n');
console.log(`map countries: ${onMap.size}, list countries: ${list.length}`);
