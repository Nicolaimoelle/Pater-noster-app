# Pater Noster — Our Father for every nation

A simple, beautiful app for listening to and praying the Our Father (the Lord's Prayer).

Turn the globe, tap a nation, and pray the Our Father the way that country prays it — in its own language, line by line, with a short plain-English meaning for each line.

The long-term hope: one billion Our Father prayers, prayed or listened to, across every nation.

## Run it

```bash
bun install
bun run dev      # local preview
bun run test     # data and logic tests
bun run build    # production build into dist/
```

## Live site

https://paternoster.nicolaimoelgaard.workers.dev — Cloudflare Workers static assets (free tier), Worker name `paternoster`.

- Redeploy: `bun run deploy` (builds, then `cf deploy ./dist`). It needs Cloudflare sign-in once: `npx cf auth login` on your own computer, or a `CLOUDFLARE_API_TOKEN` with "Workers Scripts: Edit" in CI.
- Settings: `cloudflare.config.ts` (name, compatibility date, logs and traces on).
- Headers: `public/_headers` (year-long cache for fingerprinted `/assets/*`; `/data/our-father.json` and `/data/leads/*` are readable by any site through `Access-Control-Allow-Origin: *`).
- Church links: `/?church=grace-nakuru#KE` opens a nation directly with a gentle `"Praying with Grace Nakuru"` greeting.
- Free church websites directory: `bun run leads` builds 221 privacy-safe per-country church shards (`485,987` churches without websites, zero raw phone numbers, persecution-risk countries excluded) into `public/data/leads/`.

## Voice recordings (human voices first)

- **Real human recordings (`Listen`):** Bundled human recordings in `public/audio/<id>.mp3` + `<id>.json` (`kind: "human"`, starting with Public Domain spoken Latin *Pater Noster* `la` and the German parish congregation *Vaterunser* `de`) play with synced gold line-by-line highlighting — downloaded only when **Listen** is pressed (`0` bytes on page load).
- **Record your own human voice (`Add human voice`):** Any native speaker, pastor, or choir can tap **Add human voice** on their phone, tap through each line as they pray to capture exact line timings, save privately on their device (IndexedDB `pn.human-audio.v1`), and download `.webm + timings` in one tap to share.
- **Honest device fallback (`Device voice`):** Languages without a recording yet show **Device voice** rather than pretending the phone's built-in TTS is a studio recording.

```bash
bun scripts/make-recordings.mjs --dry-run                      # preview character count & cost (no key needed)
bun scripts/make-recordings.mjs --sample --dry-run             # preview 3-language audition pack (da, en, sw)
ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --sample   # record 3 contemplative 0.88x samples (~970 credits)
ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs            # record remaining supported languages (never overwrites kind="human")
bun scripts/make-recordings.mjs --sync-manifest                # rebuild src/data/recordings.generated.json
```

## How it is built

- Vite + React + TypeScript, plain CSS with shared design tokens (`src/styles/tokens.css`).
- Globe: d3-geo orthographic projection drawn on a 2D canvas from Natural Earth 1:110m data (public domain), loaded after the first paint.
- Prayer texts: `src/data/prayers.ts`. Country → language mapping: `src/data/nations.ts`.
- No accounts and no server. Your prayer count stays on your device.
