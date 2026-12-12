import { defineConfig } from 'vite';

// Social previews need an absolute og:image. Netlify sets URL during the build; elsewhere set SITE_URL.
const site = (process.env.URL || process.env.SITE_URL || '').replace(/\/$/, '');

export default defineConfig({
  plugins: [{
    name: 'absolute-og-image',
    transformIndexHtml: (html) => (site ? html.replaceAll('content="/og.png"', `content="${site}/og.png"`) : html),
  }],
});
