import { defineConfig } from 'vite';

// Social previews need an absolute og:image. Netlify sets URL during the build; SITE_URL overrides;
// otherwise the live Vercel address is used.
const site = (process.env.SITE_URL || process.env.URL || 'https://meltdown-ecru.vercel.app').replace(/\/$/, '');

export default defineConfig({
  plugins: [{
    name: 'absolute-og-image',
    transformIndexHtml: (html) => (site ? html.replaceAll('content="/og.png"', `content="${site}/og.png"`) : html),
  }],
});
