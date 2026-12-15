// Site root resolved from this module's own URL, so the site works at a domain root
// and in a GitHub Pages project subdirectory (https://USERNAME.github.io/cid/) alike.
export const BASE = new URL('../', import.meta.url);
export const url = (path = '') => new URL(path, BASE).href;

export const APP = {
  name: 'CID – Media Talent Network',
  version: '1.0.0',
  storageKey: 'cid-demo-state',
  themeKey: 'cid-theme',
  consentKey: 'cid-embed-consent',
  // Only these origins may ever be framed (consent-gated Instagram post embeds).
  embedOrigins: ['https://www.instagram.com'],
};
