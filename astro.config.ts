import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import project from './newfound.config.json' with { type: 'json' };

export default defineConfig({
  site: project.siteUrl,
  srcDir: './src/site',
  outDir: './site-dist',
  publicDir: './src/site/public',
  // Keep the source's whitespace, so a line break next to an inline link stays a space.
  compressHTML: false,
  integrations: [react()],
  // The content security policy (src/site/headers.ts) allows no inline scripts or styles, so everything is a file.
  build: { assets: 'assets', inlineStylesheets: 'never' },
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});
