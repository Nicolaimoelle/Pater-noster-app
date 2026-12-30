import { defineConfig } from "cf/config";

// Paternoster is a static site: Vite builds it into ./dist and Cloudflare
// serves those files from its network as an assets-only Worker (free tier).
// Deploy with `bun run deploy` (needs `cf auth login` or CLOUDFLARE_API_TOKEN).
// Cache and CORS headers live in public/_headers, which Vite copies to dist.
export default defineConfig({
  accountId: "23d8972c99577a5bf5475cbb5fdf1563",
  worker: {
    name: "paternoster",
    compatibilityDate: "2026-12-30",
    assets: {
      htmlHandling: "auto-trailing-slash",
      // Hash routing means no SPA fallback is needed; unknown paths are a plain 404.
      notFoundHandling: "none",
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1, invocationLogs: true },
      traces: { enabled: true, headSamplingRate: 1 },
    },
  },
});
