import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@sim': path.resolve(__dirname, 'sim'),
      '@trade': path.resolve(__dirname, 'trade'),
      '@data': path.resolve(__dirname, 'data'),
      '@render': path.resolve(__dirname, 'render'),
      '@audio': path.resolve(__dirname, 'audio'),
      '@narrative': path.resolve(__dirname, 'narrative'),
      '@ui': path.resolve(__dirname, 'ui'),
      '@scenarios': path.resolve(__dirname, 'scenarios'),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
