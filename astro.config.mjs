// @ts-check
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { createInquiryMiddleware, credentialsDigest } from './scripts/inquiries.mjs';
import { serveInquiryInbox } from './scripts/inquiry-inbox.mjs';
import { reviewComments } from './scripts/review-comments.mjs';

// Canonicals, Sitemap und robots.txt verwenden dieselbe öffentliche Domain.
const SITE_URL = process.env.SITE_URL || 'https://sozialstationmobil.berlin';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'always',
  integrations: [
    sitemap({
      // Rechtstexte (noindex) + interne Vorschau aus der Sitemap ausschließen
      filter: (page) => {
        const path = new URL(page).pathname;
        return path !== '/datenschutz/' && path !== '/404/' && path !== '/404.html' && !path.startsWith('/samples/');
      },
    }),
  ],
  vite: {
    plugins: [
      tailwindcss(),
      reviewComments(),
      {
        name: 'local-inquiries',
        apply: 'serve',
        configureServer: {
          order: 'post',
          handler(server) {
            const filePath = join(server.config.root, '.data', 'inquiries.sqlite');
            const envPath = join(server.config.root, '.env.local');
            const localEnv = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};
            const adminCredentials = credentialsDigest(
              process.env.SITE_ADMIN_USERNAME ?? localEnv.SITE_ADMIN_USERNAME,
              process.env.SITE_ADMIN_PASSWORD ?? localEnv.SITE_ADMIN_PASSWORD,
            );
            const handle = createInquiryMiddleware(filePath, {
              localOnly: true,
              serveInbox: (request, response, databasePath) => serveInquiryInbox(request, response, databasePath, {
                legacyReviewPath: join(server.config.root, '.data', 'review-comments.json'),
                showLogout: true,
              }),
              adminCredentials,
            });
            return () => {
              // Handle the local API before Astro enforces its trailing-slash rule.
              server.middlewares.stack.unshift({ route: '', handle });
            };
          },
        },
      },
    ],
    // `astro dev`/`astro preview` werden lokal in einer Preview-Pane bzw. auf Railway
    // hinter einem Proxy ausgeliefert. Vite blockiert sonst fremde Host-Header
    // ("Blocked request"). Die lokalen Funktionen prüfen ihren Host separat.
    server: {
      allowedHosts: true,
      fs: {
        // Vite-Standardregeln beibehalten und die lokalen Daten abschirmen.
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**'],
      },
      watch: { ignored: ['**/.data/**'] },
    },
    preview: { allowedHosts: true },
  },
  build: {
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
});
