import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const buildOutputDirectory = process.env.VERCEL === '1' ? 'dist' : '../static/frontend';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: buildOutputDirectory,
    emptyOutDir: true,
  },
});
