// Header, mobile navigation, theme, demo-mode ribbon, compare tray and dashboard side menu.
import { APP, url } from './config.js';
import { h, icon, $, $$ } from './dom.js';
import { store } from './demo-store.js';
import { talentList } from './data.js';
import { selectEl, confirmDialog, toast, avatar, modal } from './ui.js';

export const ROLES = [
  ['guest', 'Guest'], ['professional', 'Media Professional'], ['employer', 'Employer'], ['recruiter', 'CID Recruiter'], ['admin', 'CID Administrator'],
];
export const roleLabel = (id) => (ROLES.find(([r]) => r === id) || ROLES[0])[1];

// Theme switch, "More" menu and mobile menu live in js/core-ui.js (a plain script that also
// works when ES modules cannot run). These stay as hooks for main.js.
export function initTheme() {}

export function initNav() {
  const counts = () => {
    const s = store.get();
    $$('[data-count]').forEach((el) => {
      const n = (s[el.dataset.count] || []).length;
      el.textContent = String(n);
      el.hidden = n === 0;
    });
  };
  document.addEventListener('cid:store', counts);
  counts();
}

/** Discreet Demo Mode indicator with role switcher and reset (demo pages and dashboards). */
export function initDemoRibbon() {
  if (!document.body.hasAttribute('data-demo')) return;
  const header = $('.site-header');
  const select = selectEl(ROLES, store.role(), { 'aria-label': 'Demo role' });
  select.addEventListener('change', () => { store.setRole(select.value); toast(`Viewing as ${roleLabel(select.value)} (demo).`, 'info'); });
  const reset = h('button', { class: 'btn btn-xs btn-ghost', type: 'button' }, icon('refresh'), 'Reset demo data');
  reset.addEventListener('click', async () => {
    if (await confirmDialog({ title: 'Reset demo data?', text: 'This clears every demonstration change saved in this browser (saved profiles, applications, pipeline moves, edits). The public dataset is not affected.', confirmLabel: 'Reset', danger: true })) {
      store.reset(); toast('Demo data reset.'); setTimeout(() => location.reload(), 500);
    }
  });
  const ribbon = h('div', { class: 'demo-ribbon', role: 'region', 'aria-label': 'Demo mode' },
    h('div', { class: 'container-wide' },
      h('strong', {}, 'Demo mode'),
      h('span', { class: 'muted' }, 'Synthetic data · changes stay in this browser only · nothing is sent to CID'),
      h('span', { class: 'spacer' }),
      h('label', { class: 'cluster small' }, 'Role', select),
      reset,
      h('a', { class: 'btn btn-xs btn-ghost', href: url('demo.html') }, 'Demo centre')));
  header?.after(ribbon);
  document.addEventListener('cid:store', () => { if (select.value !== store.role()) select.value = store.role(); });
}

/** Floating tray listing professionals selected for comparison. */
export async function initCompareTray() {
  if (!document.body.hasAttribute('data-compare-tray')) return;
  const tray = h('div', { class: 'compare-tray', role: 'region', 'aria-label': 'Candidate comparison', hidden: true });
  document.body.append(tray);
  const all = await talentList({ includeInactive: true });
  const render = () => {
    const ids = store.get().compare;
    tray.hidden = ids.length === 0;
    if (!ids.length) return;
    const people = ids.map((id) => all.find((t) => t.id === id)).filter(Boolean);
    tray.replaceChildren(
      h('strong', { class: 'small', text: `Compare (${people.length}/4)` }),
      h('div', { class: 'people' }, people.map((p) => h('span', { class: 'chip' }, avatar(p, 'avatar-sm'), p.name.split(' ')[0],
        h('button', { class: 'btn btn-xs btn-ghost', type: 'button', 'aria-label': `Remove ${p.name} from comparison`, onclick: () => store.toggle('compare', p.id) }, icon('x'))))),
      h('a', { class: 'btn btn-sm btn-primary', href: url('compare-talent.html') }, 'Compare now'),
      h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => store.update((s) => { s.compare = []; }) }, 'Clear'));
  };
  document.addEventListener('cid:store', render);
  render();
}

export function initDashSide() {
  const btn = $('[data-dash-toggle]');
  const side = $('.dash-side');
  if (!btn || !side) return;
  btn.addEventListener('click', () => {
    const clone = side.cloneNode(true);
    clone.classList.remove('dash-side');
    modal({ title: 'Dashboard menu', body: clone, drawer: true, size: 'drawer-left' });
  });
}
