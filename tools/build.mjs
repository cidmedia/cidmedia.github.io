// One-step build: data → pages → service worker/manifest/favicon.
// Usage: node tools/build.mjs            (default site URL https://USERNAME.github.io/cid/)
//        CID_SITE_URL=https://example.com/ node tools/build.mjs
await import('./generate-data.mjs');
await import('./build-css.mjs');
await import('./build-pages.mjs');
await import('./build-sw.mjs');
