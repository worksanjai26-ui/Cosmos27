import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// The published page says which addresses it may load code from and send data to, so a script slipped into the page does not
// run and cannot send anything out. The page's own inline scripts are allowed by their fingerprint, worked out here on every
// build. Using another outside service? Add its address below. (public/vercel.json has the rules that only a header can set.)
const contentPolicy = (): Plugin => ({
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => {
      const own = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
        .map((m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`);
      let db = 'https://*.supabase.co';
      try { db = new URL(process.env.VITE_SUPABASE_URL ?? '').origin; } catch { /* not set: any Supabase project */ }
      const policy = [
        "default-src 'self'", `script-src 'self' ${own.join(' ')}`, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com", "img-src 'self' data: blob: https:", "media-src 'self' blob:", "worker-src 'self' blob:",
        `connect-src 'self' data: blob: ${db} ${db.replace('https:', 'wss:')} https://abacus.jasoncameron.dev`,
        "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"
      ].join('; ');
      return html.replace(/<meta charset=[^>]*>/i, (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    }
  }
});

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
  plugins: [react(), contentPolicy(), ...(process.env.DEV_HTTPS && command === 'serve' ? [basicSsl()] : [])],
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
