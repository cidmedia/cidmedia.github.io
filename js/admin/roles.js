// Admin: roles. Grouped by category with applicant counts, filters, create/edit, archive/restore and reorder.
// Changes are stored in this browser and apply to the public homepage and application form here.
import { h, icon, debounce } from '../dom.js';
import { svc, pageHead } from './common.js';
import { modal, field, selectEl, attempt, confirmDialog, badge, emptyState, noticeEl } from '../ui.js';

// Curated subset of names that exist in js/icons.js.
const ICON_CHOICES = ['camera', 'video', 'film', 'clapperboard', 'pen-tool', 'pen', 'mic', 'music', 'headphones', 'palette', 'image', 'layers',
  'sparkles', 'megaphone', 'scissors', 'brush', 'monitor', 'drone', 'lightbulb', 'wand', 'target', 'trending-up', 'bar-chart', 'smartphone',
  'users', 'user', 'briefcase', 'globe', 'shirt', 'award', 'zap', 'box', 'layout', 'share', 'instagram', 'file-text', 'handshake', 'edit'];
const PORTFOLIO_TYPES = ['Showreels', 'Videos', 'Photographs', 'Scripts', 'Graphic designs', 'Animations', 'Audio recordings', 'Social media content', 'Presentations', 'Other'];
const SELECTED = ['selected', 'offer-pending', 'hired'];
const STATES = [['active', 'Active'], ['inactive', 'Inactive'], ['archived', 'Archived'], ['all', 'All roles']];

const filters = { q: '', categoryId: '', state: 'active' };
let listEl; let countEl;

export async function init({ view }) {
  const canEdit = svc.can('roles');
  const addBtn = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, onclick: () => roleDialog(null) }, icon('plus'), 'New role');

  const q = h('input', { class: 'input', type: 'search', placeholder: 'Search roles', 'aria-label': 'Search roles', value: filters.q });
  q.addEventListener('input', debounce(() => { filters.q = q.value; renderList(); }, 150));
  const cat = selectEl([['', 'All categories'], ...svc.categories().map((c) => [c.id, c.name])], filters.categoryId, { 'aria-label': 'Category' });
  cat.addEventListener('change', () => { filters.categoryId = cat.value; renderList(); });
  const state = selectEl(STATES, filters.state, { 'aria-label': 'Role state' });
  state.addEventListener('change', () => { filters.state = state.value; renderList(); });

  listEl = h('div', { class: 'rl-groups' });
  countEl = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });

  view.append(
    pageHead('Roles', 'Roles offered on the public application form, grouped by category.', [addBtn]),
    noticeEl('Changes apply to the public homepage and application form in this browser only (demonstration data). Archived roles disappear from the public form; roles with applicants cannot be deleted, only archived.', 'info'),
    canEdit ? null : noticeEl('Your demo role cannot change roles. Switch to Owner or Super Admin in the top bar to try editing.', 'warning', 'eye'),
    h('div', { class: 'card toolbar rl-toolbar' }, h('span', { class: 'input-icon' }, icon('search'), q), cat, state),
    countEl,
    listEl,
  );
  renderList();
}

// ---------------------------------------------------------------- helpers
const applicantsFor = (id) => svc.candidates().filter((c) => c.primaryRoleId === id || (c.additionalRoleIds || []).includes(id)).length;
const selectedFor = (id) => svc.candidates().filter((c) => c.primaryRoleId === id && SELECTED.includes(c.status)).length;

function matches(r) {
  const q = filters.q.trim().toLowerCase();
  if (q && ![r.name, r.description, ...(r.requiredSkills || [])].join(' ').toLowerCase().includes(q)) return false;
  if (filters.categoryId && r.categoryId !== filters.categoryId) return false;
  if (filters.state === 'active') return !r.archived && r.active;
  if (filters.state === 'inactive') return !r.archived && !r.active;
  if (filters.state === 'archived') return r.archived;
  return true;
}

function renderList() {
  const all = svc.roles({ includeArchived: true });
  const visible = all.filter(matches);
  countEl.textContent = `Showing ${visible.length} of ${all.length} roles · ${svc.openRoles().length} open on the public form`;
  if (!visible.length) {
    listEl.replaceChildren(emptyState({ iconName: 'briefcase', title: 'No roles match these filters', text: 'Change the search, category or state filter.' }));
    return;
  }
  const groups = svc.categories().map((cat) => ({ cat, items: visible.filter((r) => r.categoryId === cat.id) })).filter((g) => g.items.length);
  const orphans = visible.filter((r) => !svc.categories().some((c) => c.id === r.categoryId));
  if (orphans.length) groups.push({ cat: { id: '', name: 'Uncategorised', icon: 'box' }, items: orphans });
  listEl.replaceChildren(...groups.map(({ cat, items }) => h('section', { class: 'card panel rl-group', 'aria-labelledby': `rl-cat-${cat.id || 'none'}` },
    h('div', { class: 'panel-head' }, h('h2', { id: `rl-cat-${cat.id || 'none'}`, class: 'rl-cat-title' }, icon(cat.icon || 'box'), cat.name), h('span', { class: 'small muted', text: `${items.length} role${items.length === 1 ? '' : 's'}` })),
    h('ul', { class: 'rl-list' }, items.map((r, i) => roleRow(r, items, i))))));
}

function roleRow(r, siblings, i) {
  const canEdit = svc.can('roles');
  const applicants = applicantsFor(r.id);
  const flags = [
    r.archived ? badge('Archived', 'neutral', 'box') : r.active ? badge('Active', 'success', 'check') : badge('Inactive', 'neutral', 'minus'),
    !r.archived && r.applicationsOpen ? badge('Applications open', 'gold', 'inbox') : badge('Applications closed', 'neutral', 'lock'),
    r.cvRequired ? badge('CV required', 'info', 'file-text') : badge('CV optional', 'neutral', 'file-text'),
  ];
  const moveBtn = (dir) => h('button', {
    class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canEdit || (dir < 0 ? i === 0 : i === siblings.length - 1),
    'aria-label': `Move ${r.name} ${dir < 0 ? 'up' : 'down'}`, onclick: () => move(r, siblings[i + dir], dir),
  }, icon(dir < 0 ? 'arrow-up' : 'arrow-down'));
  return h('li', { class: `rl-row${r.archived ? ' is-archived' : ''}` },
    h('span', { class: 'rl-icon' }, icon(r.icon || 'sparkles')),
    h('div', { class: 'rl-main' },
      h('h3', { class: 'rl-name', text: r.name }),
      h('p', { class: 'small muted rl-desc', text: r.description || 'No description yet.' }),
      h('div', { class: 'rl-flags' }, flags)),
    h('dl', { class: 'rl-stats' },
      h('div', {}, h('dt', { text: 'Applicants' }), h('dd', { class: 'tnum', text: String(applicants) })),
      h('div', {}, h('dt', { text: 'Target' }), h('dd', { class: 'tnum', text: r.hiringTarget ? String(r.hiringTarget) : '—' })),
      h('div', {}, h('dt', { text: 'Selected' }), h('dd', { class: 'tnum', text: String(selectedFor(r.id)) }))),
    h('div', { class: 'rl-actions' },
      h('button', { class: 'btn btn-xs btn-outline', type: 'button', disabled: !canEdit, onclick: () => roleDialog(r), 'aria-label': `Edit ${r.name}` }, icon('edit'), 'Edit'),
      r.archived
        ? h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canEdit, onclick: () => archive(r, false), 'aria-label': `Restore ${r.name}` }, icon('refresh'), 'Restore')
        : h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canEdit, onclick: () => archive(r, true), 'aria-label': `Archive ${r.name}` }, icon('box'), 'Archive'),
      moveBtn(-1), moveBtn(1)));
}

/** Moves `r` past its visible neighbour. moveRole swaps with the adjacent role in the global order, so repeat as needed. */
async function move(r, neighbour, dir) {
  if (!neighbour) return;
  const order = svc.roles({ includeArchived: true }).map((x) => x.id);
  const steps = Math.abs(order.indexOf(neighbour.id) - order.indexOf(r.id));
  const ok = await attempt(async () => { for (let s = 0; s < steps; s++) await svc.moveRole(r.id, dir); });
  if (ok) { renderList(); listEl.querySelector(`[aria-label="Move ${CSS.escape(r.name)} ${dir < 0 ? 'up' : 'down'}"]:not([disabled])`)?.focus(); }
}

async function archive(r, archived) {
  const n = applicantsFor(r.id);
  const text = archived
    ? `“${r.name}” will be hidden from the public homepage and application form, and marked inactive. ${n ? `Its ${n} applicant${n === 1 ? '' : 's'} keep their records.` : ''} You can restore it later.`
    : `“${r.name}” will be restored but stays inactive until you mark it active in Edit.`;
  if (!(await confirmDialog({ title: archived ? `Archive ${r.name}?` : `Restore ${r.name}?`, text, confirmLabel: archived ? 'Archive role' : 'Restore role', danger: archived }))) return;
  if (await attempt(() => svc.setRoleArchived(r.id, archived), archived ? 'Role archived.' : 'Role restored (inactive).')) renderList();
}

// ---------------------------------------------------------------- create / edit
function roleDialog(r) {
  const editing = Boolean(r);
  const data = r || { categoryId: svc.categories()[0]?.id, icon: 'sparkles', requiredSkills: [], portfolioTypes: [], questionSet: 'general', hiringTarget: 0, active: true, applicationsOpen: true, cvRequired: true, description: '' };
  const sets = svc.questionSets();

  const name = h('input', { class: 'input', type: 'text', maxlength: 80, required: true, value: data.name || '' });
  const cat = selectEl(svc.categories().map((c) => [c.id, c.name]), data.categoryId);
  const desc = h('textarea', { class: 'textarea', rows: 3, maxlength: 300 });
  desc.value = data.description || '';
  const descCount = h('span', { class: 'xs subtle', 'aria-live': 'polite' });
  const updateCount = () => { descCount.textContent = `${desc.value.length} / 300 characters`; };
  desc.addEventListener('input', updateCount); updateCount();

  const iconSel = selectEl(ICON_CHOICES.includes(data.icon) ? ICON_CHOICES : [data.icon, ...ICON_CHOICES], data.icon);
  const preview = h('span', { class: 'rl-icon rl-icon-lg', 'aria-hidden': 'true' }, icon(data.icon));
  iconSel.addEventListener('change', () => preview.replaceChildren(icon(iconSel.value)));

  const skills = h('input', { class: 'input', type: 'text', maxlength: 400, value: (data.requiredSkills || []).join(', ') });
  const types = h('fieldset', { class: 'rl-checks' }, h('legend', { text: 'Portfolio types' }),
    PORTFOLIO_TYPES.map((t) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'ptype', value: t, checked: (data.portfolioTypes || []).includes(t) }), t)));
  const qset = selectEl(Object.keys(sets).map((k) => [k, sets[k]?.title ? `${sets[k].title} (${k})` : k]), data.questionSet);
  const target = h('input', { class: 'input', type: 'number', min: 0, max: 50, step: 1, inputmode: 'numeric', value: data.hiringTarget ?? 0 });
  const toggle = (label, on) => { const cb = h('input', { type: 'checkbox', checked: Boolean(on) }); return [cb, h('label', { class: 'check' }, cb, label)]; };
  const [active, activeL] = toggle('Active (shown on the public site)', data.active);
  const [open, openL] = toggle('Applications open', data.applicationsOpen);
  const [cv, cvL] = toggle('CV required', data.cvRequired);
  const errors = h('div', { class: 'rl-errors', role: 'alert' });

  const form = h('form', { class: 'stack', novalidate: true },
    errors,
    h('div', { class: 'form-grid' }, field('Role name', name, { required: true }), field('Category', cat)),
    field('Description', desc, { hint: 'Up to 300 characters. Shown on the public form.' }), descCount,
    h('div', { class: 'rl-icon-field' }, field('Icon', iconSel), preview),
    field('Required skills', skills, { hint: 'Separate skills with commas.' }),
    types,
    h('div', { class: 'form-grid' }, field('Role question set', qset), field('Hiring target', target, { hint: '0 to 50 people. 0 means no fixed target.' })),
    h('div', { class: 'rl-toggles' }, activeL, openL, cvL));

  const save = h('button', { class: 'btn btn-primary', type: 'submit', text: editing ? 'Save role' : 'Create role' });
  const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancel' });
  form.id = `rl-form-${Math.random().toString(36).slice(2, 7)}`;
  save.setAttribute('form', form.id);
  const m = modal({ title: editing ? `Edit ${r.name}` : 'New role', label: 'Role', body: form, footer: [cancel, save], size: 'modal-lg' });
  cancel.addEventListener('click', () => m.close());
  name.focus();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problems = [];
    const n = Number(target.value);
    if (!name.value.trim()) problems.push([name, 'Enter a role name.']);
    if (desc.value.length > 300) problems.push([desc, 'Keep the description to 300 characters or fewer.']);
    if (!Number.isInteger(n) || n < 0 || n > 50) problems.push([target, 'Hiring target must be a whole number from 0 to 50.']);
    [name, desc, target].forEach((el) => el.removeAttribute('aria-invalid'));
    if (problems.length) {
      problems.forEach(([el]) => el.setAttribute('aria-invalid', 'true'));
      errors.replaceChildren(h('div', { class: 'notice warning' }, icon('alert'), h('ul', { class: 'rl-error-list' }, problems.map(([, msg]) => h('li', { text: msg })))));
      problems[0][0].focus();
      return;
    }
    errors.replaceChildren();
    const payload = {
      ...(editing ? { id: r.id } : {}),
      name: name.value.trim(), categoryId: cat.value, description: desc.value.trim(), icon: iconSel.value,
      requiredSkills: skills.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30),
      portfolioTypes: [...types.querySelectorAll('input:checked')].map((x) => x.value),
      questionSet: qset.value, hiringTarget: n, active: active.checked, applicationsOpen: open.checked, cvRequired: cv.checked,
    };
    if (await attempt(() => svc.saveRole(payload), editing ? 'Role saved.' : 'Role created.')) { m.close(); renderList(); }
  });
}
