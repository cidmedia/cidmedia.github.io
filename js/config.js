// Site root resolved from this module's own URL, so the site works at a domain root
// and in a GitHub Pages project subdirectory alike.
export const BASE = new URL('../', import.meta.url);
export const url = (path = '') => new URL(path, BASE).href;

export const APP = {
  name: 'CID Recruitment',
  fullName: 'CID – Media Recruitment & Candidate Management System',
  version: '2.0.0',
  // Bump dataVersion when the shape of the seeded demo data changes; stored demo data is then re-seeded.
  dataVersion: '2.0.0',
  dbName: 'cid-recruitment-demo',
  storageKey: 'cid-recruitment-demo-state',
  themeKey: 'cid-theme',
  adminKey: 'cid-admin-demo-session',
  timezone: 'Asia/Kolkata',
};
