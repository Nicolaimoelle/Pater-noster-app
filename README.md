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
- Headers: `public/_headers` (year-long cache for fingerprinted `/assets/*`; `/data/our-father.json` is readable by any site through `Access-Control-Allow-Origin: *`).
- Church links: `/?church=grace-nakuru#KE` opens a nation directly with a gentle `"Praying with Grace Nakuru"` greeting.

## Voice recordings

Pressing **Listen** plays a prepared MP3 with synced gold line-by-line highlighting when listed in `src/data/recordings.generated.json` (downloaded only when Listen is pressed), and falls back to the device's own speech voice when no recording exists.

```bash
bun scripts/make-recordings.mjs --dry-run                      # preview character count & cost (no key needed)
ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --only=da  # record one language
ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs            # record all 71 supported languages (skips existing)
ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --force    # regenerate existing files
```

Eleven prepared texts (`la` Latin, `ht` Haitian Creole, `ig` Igbo, `tpi` Tok Pisin, `xh` Xhosa, `st` Sesotho, `rn` Kirundi, `sq` Albanian, `sm` Samoan, `to` Tongan, `fj` Fijian) are skipped automatically because ElevenLabs Eleven v4 does not yet support them; they continue to use browser speech when available. Every generated recording starts as `review: "needs-review"` and shows a gentle note while playing until checked by a native speaker.

## How it is built

- Vite + React + TypeScript, plain CSS with shared design tokens (`src/styles/tokens.css`).
- Globe: d3-geo orthographic projection drawn on a 2D canvas from Natural Earth 1:110m data (public domain), loaded after the first paint.
- Prayer texts: `src/data/prayers.ts`. Country → language mapping: `src/data/nations.ts`.
- No accounts and no server. Your prayer count stays on your device.
