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

## How it is built

- Vite + React + TypeScript, plain CSS with shared design tokens (`src/styles/tokens.css`).
- Globe: d3-geo orthographic projection drawn as SVG from Natural Earth 1:110m data (public domain), loaded after the first paint.
- Prayer texts: `src/data/prayers.ts`. Country → language mapping: `src/data/nations.ts`.
- No accounts and no server. Your prayer count stays on your device.
