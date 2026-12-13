import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Must match the redirect URIs / web origins of the Keycloak client.
    host: 'localhost',
    port: 4000,
    strictPort: true,
  },
  preview: {
    host: 'localhost',
    port: 4000,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
