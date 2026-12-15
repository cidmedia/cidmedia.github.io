// Versioned demonstration state, kept in localStorage on this device only.
// Holds NON-SENSITIVE demo choices (saved IDs, statuses, synthetic edits). Nothing here
// is sent anywhere, and no real personal data, CVs or credentials may be stored.
import { APP } from './config.js';

export const DEMO_VERSION = 4;

const blank = () => ({
  v: DEMO_VERSION,
  role: 'guest',
  savedTalent: [],
  savedJobs: [],
  shortlist: [],
  compare: [],
  applicationOverrides: {},
  applicationsAdded: [],
  talentOverrides: {},
  talentAdded: [],
  portfolioOverrides: {},
  portfolioAdded: [],
  jobsAdded: [],
  assignmentsAdded: [],
  jobOverrides: {},
  categoryOverrides: {},
  serviceOverrides: {},
  profile: null,
  cv: null,
  team: null,
  notesByTalent: {},
  notificationsRead: [],
  verificationRequests: {},
  activity: [],
  settings: { emailAlerts: true, jobAlerts: true, profileVisibility: 'registered-employers', cvVisibility: 'cid-recruiters' },
});

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(APP.storageKey) || 'null');
    if (raw && raw.v === DEMO_VERSION) return { ...blank(), ...raw };
  } catch { /* corrupted or unavailable: start fresh */ }
  return blank();
}

function persist() {
  try { localStorage.setItem(APP.storageKey, JSON.stringify(state)); } catch { /* storage full/blocked: keep in memory */ }
  listeners.forEach((fn) => fn(state));
  document.dispatchEvent(new CustomEvent('cid:store', { detail: state }));
}

export const store = {
  get: () => state,
  update(mutator) { mutator(state); persist(); return state; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  reset() { state = blank(); persist(); },
  has: (key, id) => state[key].includes(id),
  toggle(key, id, limit = Infinity) {
    let added = false;
    store.update((s) => {
      const i = s[key].indexOf(id);
      if (i >= 0) s[key].splice(i, 1);
      else if (s[key].length < limit) { s[key].push(id); added = true; }
    });
    return added;
  },
  log(text) {
    store.update((s) => { s.activity.unshift({ at: new Date().toISOString(), text }); s.activity = s.activity.slice(0, 60); });
  },
  role: () => state.role,
  setRole(role) { store.update((s) => { s.role = role; }); },
};

// Keep tabs in sync.
window.addEventListener('storage', (event) => {
  if (event.key === APP.storageKey) { state = load(); listeners.forEach((fn) => fn(state)); document.dispatchEvent(new CustomEvent('cid:store', { detail: state })); }
});
