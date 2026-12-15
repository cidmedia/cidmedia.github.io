// Shared dashboard building blocks.
import { h, icon } from './dom.js';
import { store } from './demo-store.js';
import { roleLabel } from './navigation.js';

export const head = (title, sub, ...actions) => h('div', { class: 'dash-head' },
  h('div', {}, h('div', { class: 'cluster' }, h('span', { class: 'badge badge-demo', text: `Demo · ${roleLabel(store.role())}` })), h('h1', { text: title }), sub ? h('p', { text: sub }) : null),
  actions.length ? h('div', { class: 'cluster' }, ...actions) : null);

export const stat = (label, value, iconName, delta) => h('div', { class: 'stat' },
  h('div', { class: 'label' }, iconName ? icon(iconName) : null, label), h('div', { class: 'value', text: String(value) }), delta ? h('div', { class: 'delta', text: delta }) : null);

export const panel = (title, content, cls = '', action = null) => h('section', { class: `panel ${cls}` },
  h('div', { class: 'panel-head' }, h('h2', { text: title }), action), content);

/**
 * Demo role gate. Returns true when the current demo role may view the page;
 * otherwise renders a prompt to switch roles. This is a UX convenience, NOT security.
 */
export function gate(app, allowed, render) {
  // Opening a dashboard shows it straight away in the first demo role it is meant for (named in
  // the "Demo · role" badge), so every dashboard is populated when browsed directly. The prompt
  // below only appears if the visitor then switches to a role this page is not shown to.
  if (allowed.length && !allowed.includes(store.role())) store.setRole(allowed[0]);
  const run = () => {
    if (allowed.includes(store.role())) { render(); return; }
    app.replaceChildren(h('div', { class: 'gate card' },
      icon('lock', 'icon icon-lg'),
      h('h1', { text: 'Choose a demo role to continue' }),
      h('p', { class: 'muted', text: `This dashboard is shown to the ${allowed.map(roleLabel).join(' or ')} role. You are currently viewing as ${roleLabel(store.role())}. Switching roles is a demonstration feature, not sign-in.` }),
      h('div', { class: 'cluster' }, allowed.map((r) => h('button', { class: 'btn btn-primary', type: 'button', onclick: () => store.setRole(r) }, `View as ${roleLabel(r)}`)))));
  };
  let last = store.role();
  store.subscribe(() => { if (store.role() !== last) { last = store.role(); run(); } });
  run();
}

export const tableEl = (headers, rows, caption) => h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
  caption ? h('caption', { class: 'sr-only', text: caption }) : null,
  h('thead', {}, h('tr', {}, headers.map((x) => h('th', { scope: 'col', text: x })))),
  h('tbody', {}, rows)));
