import { defineConfig, type Plugin } from 'vitest/config';
import { profile } from './src/content/profile.ts';
import { HOME } from './src/content/site.ts';
import { renderHead } from './src/presentation/page/head.ts';
import { renderNotFound } from './src/presentation/page/not-found.ts';
import { renderPage } from './src/presentation/page/render.ts';

const pageInHtml = (): Plugin => ({
  name: 'page-in-html',
  transformIndexHtml: {
    order: 'pre',
    handler: (document) =>
      document
        .replace('<!--head-->', () => renderHead(profile, HOME))
        .replace('<!--page-->', () => renderPage(profile))
        .replace('<!--not-found-->', () => renderNotFound(HOME)),
  },
});

export default defineConfig({
  plugins: [pageInHtml()],
  build: {
    target: 'es2023',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 600,
    rolldownOptions: { input: ['index.html', '404.html'] },
  },
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
});
