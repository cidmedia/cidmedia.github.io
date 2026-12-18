// Demonstration data store. Each collection is seeded from data/<name>.json the first time it is
// needed, then kept in IndexedDB (falling back to memory) so admin changes survive a reload in this browser.
// Only synthetic records are ever written here: the public form replaces personal identifiers before saving
// (see service.js → submitApplication). "Reset Demo Data" clears everything back to the bundled seed.
import { APP, url } from './config.js';

export const COLLECTIONS = {
  company: 'company', founders: 'founders', roles: 'roles', questions: 'role-questions', settings: 'settings',
  templates: 'communication-templates', campaigns: 'campaigns', candidates: 'candidates', lists: 'candidate-lists',
  interviews: 'interviews', communications: 'communications', activity: 'activity', notifications: null,
};

const cache = new Map();
const pending = new Map();
let dbPromise;
let memoryOnly = false;
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('cid-demo-store') : null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (!('indexedDB' in self)) { memoryOnly = true; resolve(null); return; }
    let req;
    try { req = indexedDB.open(APP.dbName, 1); } catch { memoryOnly = true; resolve(null); return; }
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = async () => {
      const db = req.result;
      // Re-seed when the bundled data version changes.
      const meta = await tx(db, 'readonly', (s) => s.get('__meta'));
      if (!meta || meta.dataVersion !== APP.dataVersion) {
        await tx(db, 'readwrite', (s) => { s.clear(); return s.put({ dataVersion: APP.dataVersion, seededAt: new Date().toISOString() }, '__meta'); });
      }
      resolve(db);
    };
    req.onerror = () => { memoryOnly = true; resolve(null); };
    req.onblocked = () => { memoryOnly = true; resolve(null); };
  });
  return dbPromise;
}

function tx(db, mode, fn) {
  return new Promise((resolve) => {
    try {
      const t = db.transaction('kv', mode);
      const r = fn(t.objectStore('kv'));
      t.oncomplete = () => resolve(r?.result);
      t.onerror = () => resolve(undefined);
      t.onabort = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}

/** Fetches the bundled seed file for a collection (never the stored copy). */
export async function seed(name) {
  const file = COLLECTIONS[name];
  if (file === null) return [];
  const res = await fetch(url(`data/${file || name}.json`), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${name}`);
  return res.json();
}

async function loadOne(name) {
  if (cache.has(name)) return cache.get(name);
  if (pending.has(name)) return pending.get(name);
  const p = (async () => {
    const db = await openDb();
    let value = db ? await tx(db, 'readonly', (s) => s.get(name)) : undefined;
    if (value === undefined) {
      value = await seed(name);
      if (db) await tx(db, 'readwrite', (s) => s.put(value, name));
    }
    cache.set(name, value);
    pending.delete(name);
    return value;
  })();
  pending.set(name, p);
  return p;
}

/** Loads collections, e.g. `const { roles, campaigns } = await load('roles', 'campaigns')`. */
export async function load(...names) {
  const values = await Promise.all(names.map(loadOne));
  return Object.fromEntries(names.map((n, i) => [n, values[i]]));
}

/** Synchronous read of a collection already loaded with load(). */
export function peek(name) {
  if (!cache.has(name)) throw new Error(`Collection "${name}" has not been loaded`);
  return cache.get(name);
}

/** Replaces a collection and persists it. */
export async function put(name, value) {
  cache.set(name, value);
  const db = await openDb();
  if (db) await tx(db, 'readwrite', (s) => s.put(value, name));
  channel?.postMessage({ type: 'changed', name });
  document.dispatchEvent(new CustomEvent('cid:data', { detail: { name } }));
}

/** Clears every stored collection; the next load() re-seeds from data/*.json. */
export async function resetDemo() {
  cache.clear();
  const db = await openDb();
  if (db) await tx(db, 'readwrite', (s) => { s.clear(); return s.put({ dataVersion: APP.dataVersion, seededAt: new Date().toISOString() }, '__meta'); });
  channel?.postMessage({ type: 'reset' });
}

export const isMemoryOnly = () => memoryOnly;

// Another tab changed the data: drop our cached copy so the next read is fresh, and tell the page.
channel?.addEventListener('message', (e) => {
  // Re-read the changed collection so synchronous peek() keeps working in this tab.
  if (e.data?.type === 'reset') { const names = [...cache.keys()]; cache.clear(); names.forEach((n) => loadOne(n)); }
  else if (e.data?.name && cache.has(e.data.name)) { cache.delete(e.data.name); loadOne(e.data.name); }
  document.dispatchEvent(new CustomEvent('cid:data-external', { detail: e.data }));
});
