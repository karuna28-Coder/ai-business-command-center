import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
      crypto: path.resolve(__dirname, 'src/utils/cryptoShim.ts'),
      'node:crypto': path.resolve(__dirname, 'src/utils/cryptoShim.ts'),
    },
  },
  optimizeDeps: {
    exclude: ['better-sqlite3', 'pg', 'express', 'cors', 'dotenv'],
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: false,
  },
});
