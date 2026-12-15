// Loads the public JSON dataset and merges in local demonstration changes.
import { url } from './config.js';
import { store } from './demo-store.js';

const cache = new Map();

export function load(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(url(`data/${name}.json`), { credentials: 'same-origin' }).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${name} (${r.status})`);
      return r.json();
    }));
  }
  return cache.get(name);
}

export async function loadAll(...names) {
  const values = await Promise.all(names.map(load));
  return Object.fromEntries(names.map((n, i) => [n, values[i]]));
}

// ---------- merged views (base data + this device's demo changes) ----------
export async function talentList({ includeInactive = false } = {}) {
  const base = await load('talent');
  const s = store.get();
  const profile = s.profile;
  const list = [...base, ...s.talentAdded].map((t) => {
    let merged = { ...t, ...(s.talentOverrides[t.id] || {}) };
    if (profile && profile.id === t.id) merged = { ...merged, ...profile };
    return merged;
  });
  return includeInactive ? list : list.filter((t) => t.active !== false);
}

export async function talentById(id) {
  return (await talentList({ includeInactive: true })).find((t) => t.id === id);
}

export async function portfolioList({ all = false } = {}) {
  const base = await load('portfolios');
  const s = store.get();
  const list = [...base, ...s.portfolioAdded].map((w) => ({ ...w, ...(s.portfolioOverrides[w.id] || {}) })).filter((w) => !w.deleted);
  return all ? list : list.filter((w) => w.status === 'approved');
}

export async function jobList({ all = false } = {}) {
  const base = await load('jobs');
  const s = store.get();
  const list = [...s.jobsAdded, ...base].map((j) => ({ ...j, ...(s.jobOverrides[j.id] || {}) }));
  return all ? list : list.filter((j) => j.status === 'open');
}

export async function applicationList() {
  const base = await load('applications');
  const s = store.get();
  return [...base, ...s.applicationsAdded].map((a) => ({ ...a, ...(s.applicationOverrides[a.id] || {}) }));
}

export async function categoryList({ all = false } = {}) {
  const base = await load('categories');
  const s = store.get();
  const list = base.map((c) => ({ ...c, ...(s.categoryOverrides[c.id] || {}) }));
  return all ? list : list.filter((c) => c.active);
}

export async function lookups() {
  const [categories, employers, settings] = await Promise.all([load('categories'), load('employers'), load('settings')]);
  const cat = Object.fromEntries(categories.map((c) => [c.id, c]));
  const emp = Object.fromEntries(employers.map((e) => [e.id, e]));
  return { cat, emp, settings, catName: (id) => cat[id]?.name || id, empName: (id) => emp[id]?.displayName || 'Demo employer' };
}
