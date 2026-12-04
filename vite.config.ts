import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // Only API_PORT is read here (never the Gemini key): the frontend never sees server secrets.
  const env = { ...loadEnv(mode, process.cwd(), 'API_'), ...process.env };
  const apiPort = Number(env.API_PORT ?? 8787);
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: { '/api': { target: `http://localhost:${apiPort}`, changeOrigin: false } },
    },
    build: { outDir: 'dist', sourcemap: false },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
