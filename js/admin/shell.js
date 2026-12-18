// Admin shell: demo sign-in check, sidebar (mobile off-canvas), global candidate search,
// notifications/reminders, demo role switcher and sign-out. Runs before each admin page module.
import { h, icon, $, $$, debounce } from '../dom.js';
import { url } from '../config.js';
import * as svc from '../service.js';
import { toast, confirmDialog } from '../ui.js';
import { campaignStatus, STATUS_LABEL } from '../campaign.js';
import { detailsUrl, adminUrl } from './common.js';

export async function initShell(page) {
  if (!svc.session()) {
    location.replace(adminUrl('login.html', { next: location.pathname.split('/').pop() + location.search }));
    return null;
  }
  await svc.init();
  initSidebar();
  initRoleSwitch();
  initSearch();
  initNotifications();
  initCampaignPill();
  $('[data-signout]')?.addEventListener('click', () => { svc.signOut(); location.href = adminUrl('login.html'); });
  $('[data-reset-demo]')?.addEventListener('click', resetDemoData);
  document.addEventListener('cid:data-external', debounce(() => toast('Demo data changed in another tab. Refresh to see the latest.', 'info'), 400));
  const view = $('#view');
  // Page modules may pass optional (null/false) sections; never render them as text.
  const keep = (kids) => kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== '');
  view.replaceChildren = (...kids) => Element.prototype.replaceChildren.apply(view, keep(kids));
  view.append = (...kids) => Element.prototype.append.apply(view, keep(kids));
  view.replaceChildren();
  return { view, page, svc, session: svc.session() };
}

export async function resetDemoData() {
  if (!svc.can('reset')) { toast('Only the Owner or Super Admin demo role can reset demo data.', 'warning'); return; }
  if (!(await confirmDialog({ title: 'Reset demo data?', text: 'This clears every change made in this browser (status changes, notes, ratings, lists, interviews, simulated applications, campaign and role edits) and restores the bundled synthetic data.', confirmLabel: 'Reset demo data', danger: true }))) return;
  await svc.resetDemo();
  toast('Demo data restored.');
  setTimeout(() => location.reload(), 500);
}

function initSidebar() {
  const side = $('#admin-side');
  const toggle = $('[data-side-toggle]');
  if (!side || !toggle) return;
  const scrim = h('div', { class: 'admin-scrim', hidden: true });
  document.body.append(scrim);
  const set = (open) => {
    side.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    scrim.hidden = !open;
    if (open) side.querySelector('a, button')?.focus();
  };
  toggle.addEventListener('click', () => set(!side.classList.contains('is-open')));
  scrim.addEventListener('click', () => set(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && side.classList.contains('is-open')) { set(false); toggle.focus(); } });
}

function initRoleSwitch() {
  const sel = $('[data-role-switch]');
  const s = svc.session();
  const who = $('[data-admin-name]');
  if (who) who.textContent = s.roleLabel;
  if (!sel) return;
  sel.replaceChildren(...svc.settings().permissionRoles.map((r) => h('option', { value: r.id, text: r.label, selected: r.id === s.role })));
  sel.addEventListener('change', () => { svc.signIn(sel.value); toast(`Demo role: ${sel.selectedOptions[0].textContent}`, 'info'); setTimeout(() => location.reload(), 350); });
}

function initCampaignPill() {
  const el = $('[data-campaign-pill]');
  if (!el) return;
  const st = campaignStatus(svc.campaign());
  el.textContent = STATUS_LABEL[st];
  el.className = `status-pill status-${st}`;
}

// ---- global search (combobox pattern)
function initSearch() {
  const input = $('#global-search');
  const box = $('#global-search-results');
  const form = input?.closest('form');
  if (!input || !box) return;
  let items = []; let active = -1;
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; input.removeAttribute('aria-activedescendant'); };
  const render = () => {
    const q = input.value.trim();
    if (q.length < 2) { close(); return; }
    items = svc.filterCandidates({ q, includeArchived: true }).slice(0, 8);
    box.replaceChildren(...(items.length ? items.map((c, i) => h('li', { role: 'option', id: `gs-${i}`, 'aria-selected': 'false' },
      h('a', { href: detailsUrl(c.id), tabindex: -1 }, h('strong', { text: c.name }), h('span', { class: 'xs subtle', text: `${svc.roleName(c.primaryRoleId)} · ${c.ref} · ${svc.statusLabel(c.status)}${c.archived ? ' · archived' : ''}` }))))
      : [h('li', { class: 'gs-empty', role: 'option', 'aria-disabled': 'true', text: 'No matching candidates' })]),
    h('li', { class: 'gs-all', role: 'option', 'aria-selected': 'false', id: 'gs-all' }, h('a', { href: adminUrl('candidates.html', { q }), tabindex: -1, text: `See all results for “${q}”` })));
    box.hidden = false; input.setAttribute('aria-expanded', 'true');
  };
  const move = (d) => {
    const opts = $$('[role="option"]:not([aria-disabled])', box);
    if (!opts.length) return;
    active = (active + d + opts.length) % opts.length;
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({ block: 'nearest' });
  };
  input.addEventListener('input', debounce(render, 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (box.hidden) render(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); $$('[role="option"]:not([aria-disabled])', box)[active]?.querySelector('a')?.click(); }
  });
  form?.addEventListener('submit', (e) => { e.preventDefault(); if (input.value.trim()) location.href = adminUrl('candidates.html', { q: input.value.trim() }); });
  document.addEventListener('click', (e) => { if (!form.contains(e.target)) close(); });
  // "/" focuses search from anywhere (except while typing).
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) { e.preventDefault(); input.focus(); } });
}

// ---- notifications
function initNotifications() {
  const btn = $('[data-notifications]');
  if (!btn) return;
  const count = btn.querySelector('.count');
  const panel = h('div', { class: 'notif-panel card', id: 'notif-panel', role: 'region', 'aria-label': 'Notifications', hidden: true });
  btn.after(panel);
  btn.setAttribute('aria-controls', 'notif-panel');
  const refresh = () => {
    const unread = svc.notifications().filter((n) => !n.read).length + svc.reminders().length;
    count.textContent = String(unread); count.hidden = unread === 0;
    btn.setAttribute('aria-label', `Notifications${unread ? ` (${unread})` : ''}`);
  };
  const render = () => {
    const rem = svc.reminders();
    const notes = svc.notifications().slice(0, 8);
    panel.replaceChildren(
      h('h2', { class: 'h4', text: 'Reminders' }),
      rem.length ? h('ul', { class: 'notif-list' }, rem.map((r) => h('li', {}, icon(r.kind === 'interview' ? 'calendar' : r.kind === 'follow-up' ? 'bell' : r.kind === 'rating' ? 'star' : 'clock'), r.candidateId ? h('a', { href: detailsUrl(r.candidateId), text: r.text }) : h('span', { text: r.text })))) : h('p', { class: 'small muted', text: 'Nothing due right now.' }),
      h('h2', { class: 'h4', text: 'Recent activity' }),
      notes.length ? h('ul', { class: 'notif-list' }, notes.map((n) => h('li', { class: n.read ? '' : 'unread' }, icon('inbox'), n.candidateId ? h('a', { href: detailsUrl(n.candidateId), text: n.text }) : h('span', { text: n.text })))) : h('p', { class: 'small muted', text: 'No new notifications. Simulated applications from the public form appear here.' }),
      h('a', { class: 'btn btn-sm btn-ghost', href: adminUrl('activity.html') }, 'View activity log', icon('arrow-right')));
  };
  const set = async (open) => {
    panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) { render(); await svc.markNotificationsRead(); refresh(); }
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(panel.hidden); });
  document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); } });
  document.addEventListener('cid:data', refresh);
  refresh();
}

export { url };
