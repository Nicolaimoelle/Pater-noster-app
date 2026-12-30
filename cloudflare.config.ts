import { bindings, defineConfig } from "cf/config";

// Paternoster serves its Vite-built static site from Cloudflare's edge network
// and routes `/api/*` requests (such as `POST /api/verify-recitation`) to
// `src/worker.ts` for privacy-first ElevenLabs Scribe v3 prayer verification.
// Deploy with `bun run deploy` (needs `cf auth login` or CLOUDFLARE_API_TOKEN).
// Cache and CORS headers live in public/_headers, which Vite copies to dist.
export default defineConfig(({ mode }) => ({
  accountId: "23d8972c99577a5bf5475cbb5fdf1563",
  worker: {
    name: "paternoster",
    compatibilityDate: "2026-12-30",
    entrypoint: "./src/worker.ts",
    assets: {
      htmlHandling: "auto-trailing-slash",
      // Hash routing means no SPA fallback is needed; unknown paths are a plain 404.
      notFoundHandling: "none",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      ELEVENLABS_API_KEY: mode === "require-secrets" ? bindings.secret() : undefined,
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1, invocationLogs: true },
      traces: { enabled: true, headSamplingRate: 1 },
    },
  },
}));
