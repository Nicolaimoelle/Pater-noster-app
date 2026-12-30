import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const isVitest = Boolean(process.env.VITEST);

export default defineConfig({
  plugins: [react(), ...(!isVitest ? cloudflare() : [])],
  server: { host: true, port: 5173 },
  test: { environment: 'node' },
});
