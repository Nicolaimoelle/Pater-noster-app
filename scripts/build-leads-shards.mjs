// Builds privacy-safe, purified, deduplicated edge-sharded JSON files in `public/data/leads/`
// from the worldwide no-website church leads dataset (`LEADS_DIR`, `../paternoster/data/open-church-world-leads`,
// or `/tmp/world-leads/data/open-church-world-leads`).
//
// Hard privacy, data-purity & safety rules:
// 1. Excludes Tier-1 persecution-risk countries (`KP`, `SO`, `YE`, `LY`, `ER`, `AF`, `IR`, `SA`, `MV`, `MR`, `TM`).
// 2. Strips secular Overture POI leaks (auto shops, vacation homes, apartments, bodegas, thrift shops,
//    cemeteries, non-Christian venues, bare street names, and parcel IDs) and deduplicates `(name, town)` per country.
// 3. Strips all phone numbers, social URLs, and GPS coordinates — each entry is a compact
//    `[name, town, street]` tuple with empty trailing strings stripped.
// 4. Writes `public/data/leads/index.json`, `public/data/leads/<A2>.json`, and for countries
//    with > 5,000 churches, `public/data/leads/<A2>-top.json` (80 diverse churches across towns).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/data/leads');
const indexPath = resolve(outDir, 'index.json');
const siblingLeadsDir = resolve(root, '../paternoster/data/open-church-world-leads');
const tmpLeadsDir = '/tmp/world-leads/data/open-church-world-leads';

export const EXCLUDED_COUNTRIES = new Set(['KP', 'SO', 'YE', 'LY', 'ER', 'AF', 'IR', 'SA', 'MV', 'MR', 'TM']);
export const TOP_SHARD_THRESHOLD = 5000;
export const TOP_SHARD_SIZE = 80;

// Primary Overture Christian worship categories.
export const DIRECT_WORSHIP_CATEGORIES = new Set([
  'christian_place_of_worship',
  'religious_organization',
  'roman_catholic_place_of_worship',
  'baptist_place_of_worship',
  'protestant_place_of_worship',
  'pentecostal_place_of_worship',
  'anglican_or_episcopal_place_of_worship',
  'church',
  'place_of_worship',
  'methodist_place_of_worship',
  'lutheran_place_of_worship',
  'historic_mission',
  'eastern_orthodox_place_of_worship',
  'monastery',
  'armenian_apostolic_place_of_worship',
  'greek_orthodox_place_of_worship',
]);

// Secondary civic/historic categories where real African/European parishes appear,
// accepted ONLY when the entity name explicitly identifies a Christian church/parish/fellowship.
export const COMMUNITY_CHURCH_CATEGORIES = new Set([
  'social_or_community_service',
  'historic_site',
  'community_and_government',
  'community_center',
  'charity_organization',
  'youth_organization',
]);

// Rejects cemeteries (including Danish/German compound names like Egekirkegårdens Kapel), thrift shops, secular commercial leaks, parcel IDs, and bare street names.
export const NON_CHURCH_NAME_RE =
  /\b(\w*kirkeg(?:[åa]|aa)rd\w*|cemetery|cemeteries|graveyard|\w*friedhof\w*|cimetière|cimetiere|cementerio|cemitério|cemiterio|cimitir\w*|genbrug\w*|second[\s-]*hand|thrift\s+store|thrift\s+shop|vacation\s+home|holiday\s+rental|feriehus\w*|sommerhus\w*|apartments?|resort|bodega|jiu[\s-]*jitsu|selvforsvar|bolig\w*|ejerforening\w*|landbruger|transit\s+stop|bus\s+stop|hunde[\s-]*skov\w*|toyota|auto\s+repair|autoværksted|skytteforening|shooting\s+club|lager\s*hotel|self\s*storage|krudt|fireworks|plejehjem|nursing\s+home|børnehave|vuggestue|parkering|parking\s+lot|mosque|masjid|moschee|mezquita|mosquée|synagogue|synagoge|gurdwara|kingdom\s+hall\s+of\s+jehovah)\b|^\d{3,}\s*-\s*[a-z]|^(?:vester\s+|øster\s+|nørre\s+|sønder\s+)?(kirkevej|kirkegade|kirkeplads(?:en)?|kirkestræde|church\s+(road|rd|street|st|avenue|ave|lane|ln|way|drive|dr))$/i;

// Multilingual Christian congregation/church markers required for `COMMUNITY_CHURCH_CATEGORIES`.
export const EXPLICIT_CHURCH_NAME_RE =
  /\b(church|churches|chapel|cathedral|parish|abbey|minster|tabernacle|fellowship|ministry|ministries|gospel|mission|missionshus|menighed\w*|frikirke\w*|folkekirke\w*|domkirke\w*|valgmenighed\w*|forsamlingshus|kirke|kirken|kirkens|kyrka|kyrkan|kirkko|kirkja|kirche|kapelle|pfarrei|dom|münster|église|eglise|paroisse|cathédrale|cathedrale|chapelle|iglesia|parroquia|catedral|capilla|ministerio\w*|igreja|paróquia|paroquia|capela|ministério\w*|chiesa|parrocchia|cattedrale|cappella|biseric\w*|parohia|mănăstire\w*|kanisa|gereja|simbahan|parokya|kapilya|kościół|kosciol|parafia|kostel|templom|baptist\w*|methodist\w*|lutheran\w*|pentecost\w*|catholic\w*|katolsk\w*|orthodox\w*|adventist\w*|anglican\w*|episcopal\w*|presbyterian\w*|evangelical\w*|evangelisk\w*|apostolic\w*|redeemed|assemblies\s+of\s+god|foursquare|salvation\s+army|frelsens\s+hær)\b|(kirke|kirken|kyrka|kyrkan|kirche)$/i;

const CYRILLIC_OR_GREEK_CHURCH_RE = /(церк|храм|собор|парафі|приход|монастир|монастыр|εκκλησ|ναός|ναος|μονή|ቤተ\s*ክርስቲያን|ቤተክርስትያን)/i;

export function isVerifiedChurchRecord(raw) {
  const name = String(raw?.name ?? '').trim();
  if (!name || name.length < 3) return false;
  if (NON_CHURCH_NAME_RE.test(name)) return false;

  const category = String(raw?.category ?? '').trim().toLowerCase();
  if (DIRECT_WORSHIP_CATEGORIES.has(category)) {
    return true;
  }
  if (COMMUNITY_CHURCH_CATEGORIES.has(category)) {
    return EXPLICIT_CHURCH_NAME_RE.test(name) || CYRILLIC_OR_GREEK_CHURCH_RE.test(name);
  }
  return false;
}

export function buildDedupKey(name, town) {
  return `${name}|${town}`
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\p{L}|]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Fix the 2 Overture `UNK` records whose town unambiguously identifies their ISO country.
const UNK_TOWN_TO_COUNTRY = new Map([
  ['lefkoşa', 'CY'],
  ['teykovo', 'RU'],
]);

export function compactRow(raw) {
  const name = String(raw?.name ?? '').trim();
  if (!name) return null;
  const town = String(raw?.town || raw?.region || '').trim();
  const street = String(raw?.street ?? '').trim();
  if (street) return [name, town, street];
  if (town) return [name, town];
  return [name];
}

export function pickDiverseTop(sortedRows, count = TOP_SHARD_SIZE) {
  if (sortedRows.length <= count) return [...sortedRows];
  const withTown = sortedRows.filter((r) => Boolean(r[1]));
  const pool = withTown.length >= count ? withTown : sortedRows;
  const picked = [];
  const usedIdx = new Set();
  for (let i = 0; i < count; i++) {
    const idx = Math.min(pool.length - 1, Math.floor((i * pool.length) / count));
    if (!usedIdx.has(idx)) {
      usedIdx.add(idx);
      picked.push(pool[idx]);
    }
  }
  return picked;
}

function compareTuples(a, b) {
  const townA = a[1] ?? '';
  const townB = b[1] ?? '';
  if (Boolean(townA) !== Boolean(townB)) return townA ? -1 : 1;
  if (townA !== townB) return townA.localeCompare(townB, 'en');
  if (a[0] !== b[0]) return a[0].localeCompare(b[0], 'en');
  return (a[2] ?? '').localeCompare(b[2] ?? '', 'en');
}

function resolveCountryCode(rawCountry, rawTown) {
  const code = String(rawCountry ?? '').trim().toUpperCase();
  if (code === 'UNK') {
    const mapped = UNK_TOWN_TO_COUNTRY.get(String(rawTown ?? '').trim().toLowerCase());
    return mapped ?? null;
  }
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

function resolveDefaultLeadsDir() {
  if (process.env.LEADS_DIR?.trim()) return process.env.LEADS_DIR.trim();
  if (existsSync(siblingLeadsDir)) return siblingLeadsDir;
  return tmpLeadsDir;
}

function main() {
  const leadsDir = resolveDefaultLeadsDir();
  if (!existsSync(leadsDir)) {
    if (existsSync(indexPath)) {
      console.log(`Leads source dir ${leadsDir} not present; keeping existing ${indexPath}.`);
      return;
    }
    throw new Error(`Leads source directory not found: ${leadsDir}`);
  }

  const gzFiles = readdirSync(leadsDir)
    .filter((f) => f.endsWith('.jsonl.gz'))
    .sort();

  if (gzFiles.length === 0) {
    throw new Error(`No *.jsonl.gz files found in ${leadsDir}`);
  }

  /** @type {Map<string, Map<string, [string] | [string, string] | [string, string, string]>>} */
  const byCountry = new Map();
  let excludedCount = 0;
  let skippedNonChurch = 0;
  let deduplicatedCount = 0;

  for (const file of gzFiles) {
    const fullPath = resolve(leadsDir, file);
    const text = gunzipSync(readFileSync(fullPath)).toString('utf8');
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const raw = JSON.parse(line);
      const rawCode = String(raw.country ?? '').trim().toUpperCase();
      if (EXCLUDED_COUNTRIES.has(rawCode)) {
        excludedCount++;
        continue;
      }
      const a2 = resolveCountryCode(rawCode, raw.town);
      if (!a2 || EXCLUDED_COUNTRIES.has(a2)) {
        skippedNonChurch++;
        continue;
      }
      if (!isVerifiedChurchRecord(raw)) {
        skippedNonChurch++;
        continue;
      }
      const tuple = compactRow(raw);
      if (!tuple) {
        skippedNonChurch++;
        continue;
      }
      let bucket = byCountry.get(a2);
      if (!bucket) {
        bucket = new Map();
        byCountry.set(a2, bucket);
      }
      const key = buildDedupKey(tuple[0], tuple[1] ?? '');
      const existing = bucket.get(key);
      if (existing) {
        deduplicatedCount++;
        if (!existing[2] && tuple[2]) {
          bucket.set(key, tuple);
        }
        continue;
      }
      bucket.set(key, tuple);
    }
  }

  mkdirSync(outDir, { recursive: true });

  const sortedCountries = [...byCountry.entries()]
    .map(([a2, map]) => [a2, [...map.values()]])
    .filter(([, rows]) => rows.length > 0)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));

  const countriesIndex = {};
  let totalChurches = 0;
  let filesWritten = 0;
  let topFilesWritten = 0;
  let largestFile = { name: '', bytes: 0 };

  for (const [a2, rows] of sortedCountries) {
    rows.sort(compareTuples);
    countriesIndex[a2] = rows.length;
    totalChurches += rows.length;

    const shardPath = resolve(outDir, `${a2}.json`);
    const json = JSON.stringify(rows);
    writeFileSync(shardPath, json);
    filesWritten++;

    const bytes = Buffer.byteLength(json);
    if (bytes > largestFile.bytes) {
      largestFile = { name: `${a2}.json`, bytes };
    }

    if (rows.length > TOP_SHARD_THRESHOLD) {
      const topRows = pickDiverseTop(rows, TOP_SHARD_SIZE);
      writeFileSync(resolve(outDir, `${a2}-top.json`), JSON.stringify(topRows));
      filesWritten++;
      topFilesWritten++;
    }
  }

  const indexPayload = {
    total: totalChurches,
    topThreshold: TOP_SHARD_THRESHOLD,
    countries: countriesIndex,
  };
  writeFileSync(indexPath, JSON.stringify(indexPayload, null, 2) + '\n');
  filesWritten++;

  const largestMib = (largestFile.bytes / (1024 * 1024)).toFixed(2);
  console.log(
    `Wrote ${filesWritten} purified church shard files in ${outDir}: ${totalChurches.toLocaleString('en-US')} verified churches across ${sortedCountries.length} countries (${topFilesWritten} *-top.json fast previews; excluded ${excludedCount} persecution-risk rows, removed ${skippedNonChurch.toLocaleString('en-US')} secular/cemetery POIs, merged ${deduplicatedCount.toLocaleString('en-US')} duplicates; largest shard ${largestFile.name} = ${largestMib} MiB).`,
  );
}

if (import.meta.main) {
  main();
}
