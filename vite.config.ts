import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Pin root to this config's directory so the dev server works
// regardless of the cwd it is launched from.
export default defineConfig(({ command }) => ({
  root: import.meta.dirname,
  // GitHub Pages serves the repo at https://<user>.github.io/cosmos27/, so production
  // builds need that sub-path. The dev server keeps serving from '/'.
  // Vercel (it sets VERCEL=1 while building) serves the site at its domain root, so it builds for '/'.
  // On GitHub the path is the repo's own name, so renaming the repo keeps the page working.
  base: command === 'build' && !process.env.VERCEL ? `/${process.env.GITHUB_REPOSITORY?.split('/')[1] || 'cosmos27'}/` : '/',
  // DEV_HTTPS=1 serves the dev site over https with a throwaway certificate, so a phone on the same Wi-Fi
  // is allowed to use its camera (browsers only allow cameras on https). Development only.
  plugins: [react(), ...(process.env.DEV_HTTPS && command === 'serve' ? [basicSsl()] : [])],
  build: {
    // React rarely changes, so it ships as its own cached file and downloads in parallel with the site code.
    rollupOptions: {
      output: {
        manualChunks: (id: string) =>
          /node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react'
          : undefined
      }
    }
  },
  server: {
    port: 5178,
    strictPort: false,
    host: true
  }
}));
