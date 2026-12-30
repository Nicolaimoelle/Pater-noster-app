// Builds privacy-safe, edge-sharded JSON files in `public/data/leads/` from the
// worldwide no-website church leads dataset (`LEADS_DIR` or `/tmp/world-leads/data/open-church-world-leads`).
//
// Hard privacy & safety rules:
// 1. Excludes Tier-1 persecution-risk countries (`KP`, `SO`, `YE`, `LY`, `ER`, `AF`, `IR`, `SA`, `MV`, `MR`, `TM`).
// 2. Strips all phone numbers, social URLs, and GPS coordinates — each entry is a compact
//    `[name, town, street]` tuple with empty trailing strings stripped.
// 3. Writes `public/data/leads/index.json`, `public/data/leads/<A2>.json`, and for countries
//    with > 5,000 churches, `public/data/leads/<A2>-top.json` (80 diverse churches across towns).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/data/leads');
const indexPath = resolve(outDir, 'index.json');
const defaultLeadsDir = '/tmp/world-leads/data/open-church-world-leads';

export const EXCLUDED_COUNTRIES = new Set(['KP', 'SO', 'YE', 'LY', 'ER', 'AF', 'IR', 'SA', 'MV', 'MR', 'TM']);
export const TOP_SHARD_THRESHOLD = 5000;
export const TOP_SHARD_SIZE = 80;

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
  // Prefer rows that have a town name so the instant preview spans diverse cities across the country.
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
  // List entries with a known town/city before blank-town entries.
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

function main() {
  const leadsDir = process.env.LEADS_DIR?.trim() || defaultLeadsDir;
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

  /** @type {Map<string, Array<[string] | [string, string] | [string, string, string]>>} */
  const byCountry = new Map();
  let excludedCount = 0;
  let skippedInvalid = 0;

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
        skippedInvalid++;
        continue;
      }
      const tuple = compactRow(raw);
      if (!tuple) {
        skippedInvalid++;
        continue;
      }
      let bucket = byCountry.get(a2);
      if (!bucket) {
        bucket = [];
        byCountry.set(a2, bucket);
      }
      bucket.push(tuple);
    }
  }

  mkdirSync(outDir, { recursive: true });

  const sortedCountries = [...byCountry.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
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
    `Wrote ${filesWritten} lead shard files in ${outDir}: ${totalChurches.toLocaleString('en-US')} churches across ${sortedCountries.length} countries (${topFilesWritten} *-top.json fast previews; excluded ${excludedCount} persecution-risk rows, skipped ${skippedInvalid} invalid; largest shard ${largestFile.name} = ${largestMib} MiB).`,
  );
}

if (import.meta.main) {
  main();
}
