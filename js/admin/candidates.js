// Candidate management: searchable, filterable table / card view with sorting, pagination and bulk actions.
// Filters are mirrored in the URL so a filtered view can be bookmarked or shared within the demo.
import { h, icon, debounce } from '../dom.js';
import { svc, adminUrl, detailsUrl, personCell, statusBadge, scoreEl, statusSelect, shortlistButton, compareIds, toggleCompare, setCompare, addToListDialog, pageHead, readOnlyNote, fmtDay } from './common.js';
import { selectEl, emptyState, attempt, confirmDialog, promptDialog, toast, avatar, badge } from '../ui.js';
import { toCsv, downloadText } from '../security.js';
import { url } from '../config.js';

const PAGE_SIZE = 25;
const FILTER_KEYS = ['q', 'roleId', 'categoryId', 'status', 'experience', 'location', 'availability', 'minScore', 'portfolioKind', 'hasCv', 'shortlisted', 'from', 'to', 'source', 'tag', 'reviewerId', 'archived'];
let state;
let root;

export async function init({ view }) {
  root = view;
  const p = new URLSearchParams(location.search);
  state = { filters: Object.fromEntries(FILTER_KEYS.map((k) => [k, p.get(k) || ''])), sort: p.get('sort') || 'newest', page: 1, view: localStorage.getItem('cid-cand-view') || (matchMedia('(max-width: 720px)').matches ? 'cards' : 'table'), selected: new Set(), showFilters: FILTER_KEYS.filter((k) => !['q', 'roleId', 'status'].includes(k)).some((k) => p.get(k)) };
  renderShell();
}

function currentList() {
  const f = { ...state.filters, shortlisted: state.filters.shortlisted === 'yes', archivedOnly: state.filters.archived === 'yes' };
  return svc.filterCandidates(f).sort(svc.SORTS[state.sort] || svc.SORTS.newest);
}

function syncUrl() {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(state.filters)) if (v) p.set(k, v);
  if (state.sort !== 'newest') p.set('sort', state.sort);
  history.replaceState(null, '', `${location.pathname}${p.toString() ? `?${p}` : ''}`);
}

// ------------------------------------------------------------------ layout
let resultsEl; let countEl; let bulkEl; let filterPanel;

function renderShell() {
  const S = svc.settings();
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Search name, email, phone, reference, skill…', value: state.filters.q, 'aria-label': 'Search candidates' });
  q.addEventListener('input', debounce(() => setFilter('q', q.value.trim()), 200));
  const roleSel = selectEl([['', 'All roles'], ...svc.roles({ includeArchived: true }).map((r) => [r.id, r.name])], state.filters.roleId, { 'aria-label': 'Role' });
  roleSel.addEventListener('change', () => setFilter('roleId', roleSel.value));
  const statusSel = selectEl([['', 'All statuses'], ...S.statuses.filter((s) => s.id !== 'archived').map((s) => [s.id, s.label])], state.filters.status, { 'aria-label': 'Status' });
  statusSel.addEventListener('change', () => setFilter('status', statusSel.value));
  const sortSel = selectEl([['newest', 'Newest first'], ['oldest', 'Oldest first'], ['name', 'Name A–Z'], ['score', 'Highest rated'], ['experience', 'Most experienced'], ['updated', 'Recently updated']], state.sort, { 'aria-label': 'Sort by' });
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; state.page = 1; syncUrl(); renderResults(); });
  const filterBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', 'aria-expanded': String(state.showFilters), 'aria-controls': 'cand-filters' }, icon('sliders'), 'More filters');
  filterBtn.addEventListener('click', () => { state.showFilters = !state.showFilters; filterPanel.hidden = !state.showFilters; filterBtn.setAttribute('aria-expanded', String(state.showFilters)); });
  const viewToggle = h('div', { class: 'segmented', role: 'group', 'aria-label': 'View' },
    ...[['table', 'list', 'Table'], ['cards', 'grid', 'Cards']].map(([v, ic, l]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(state.view === v) }, icon(ic), h('span', { class: 'hide-sm', text: l }));
      b.setAttribute('aria-label', `${l} view`);
      b.addEventListener('click', () => { state.view = v; localStorage.setItem('cid-cand-view', v); viewToggle.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderResults(); });
      return b;
    }));

  filterPanel = h('div', { class: 'card filter-panel', id: 'cand-filters', hidden: !state.showFilters }, extraFilters(S));
  countEl = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });
  resultsEl = h('div', { class: 'cand-results' });
  bulkEl = h('div', { class: 'bulk-bar', hidden: true, role: 'region', 'aria-label': 'Bulk actions' });

  root.replaceChildren(
    pageHead('Candidates', 'Every application in the current campaign (synthetic demonstration records).', [
      h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: exportCsv }, icon('download'), 'Export CSV'),
      h('a', { class: 'btn btn-sm btn-primary', href: adminUrl('candidate-form.html') }, icon('user-plus'), 'Add candidate')]),
    readOnlyNote(),
    h('div', { class: 'toolbar' }, h('span', { class: 'input-icon' }, icon('search'), q), roleSel, statusSel, sortSel, filterBtn, viewToggle),
    filterPanel, activeChips(), countEl, resultsEl, bulkEl);
  renderResults();
}

function extraFilters(S) {
  const f = state.filters;
  const sel = (key, label, opts) => { const s = selectEl([['', `Any ${label.toLowerCase()}`], ...opts], f[key]); s.addEventListener('change', () => setFilter(key, s.value)); return wrapField(label, s); };
  const inp = (key, label, type, attrs = {}) => { const i = h('input', { class: 'input', type, value: f[key], ...attrs }); i.addEventListener(type === 'text' ? 'input' : 'change', debounce(() => setFilter(key, i.value.trim()), 250)); return wrapField(label, i); };
  return [
    sel('categoryId', 'Category', svc.categories().map((c) => [c.id, c.name])),
    sel('experience', 'Experience', S.experienceLevels.map((l) => [l.id, l.label])),
    inp('location', 'Location', 'text', { placeholder: 'City, district or state' }),
    sel('availability', 'Availability', S.availability.map((a) => [a, a])),
    sel('minScore', 'Minimum rating', [['3', '3+ stars'], ['3.5', '3.5+ stars'], ['4', '4+ stars'], ['4.5', '4.5+ stars']]),
    sel('portfolioKind', 'Portfolio type', [['video', 'Video'], ['image', 'Images'], ['audio', 'Audio'], ['pdf', 'Scripts / PDF'], ['link', 'Links']]),
    sel('hasCv', 'CV', [['yes', 'Has CV'], ['no', 'No CV']]),
    sel('shortlisted', 'Shortlist', [['yes', 'Shortlisted only']]),
    sel('source', 'Source', S.sources.map((s) => [s, s])),
    sel('tag', 'Tag', S.tagSuggestions.map((t) => [t, t])),
    sel('reviewerId', 'Reviewer', S.reviewers.map((r) => [r.id, r.name])),
    inp('from', 'Applied from', 'date'),
    inp('to', 'Applied to', 'date'),
    sel('archived', 'Archive', [['yes', 'Archived only']]),
    h('div', { class: 'field cand-clear' }, h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: clearFilters }, icon('x'), 'Clear all filters')),
  ];
}
let fid = 0;
function wrapField(label, control) { control.id = `cf-${++fid}`; return h('div', { class: 'field' }, h('label', { for: control.id, text: label }), control); }

function activeChips() {
  const el = h('div', { class: 'cand-chips', 'aria-label': 'Active filters' });
  el.dataset.chips = '1';
  return el;
}
function renderChips() {
  const el = root.querySelector('[data-chips]');
  if (!el) return;
  const labels = { roleId: (v) => svc.roleName(v), categoryId: (v) => svc.categoryName(v), status: (v) => svc.statusLabel(v), experience: (v) => svc.experienceLabel(v), reviewerId: (v) => svc.reviewer(v)?.name, minScore: (v) => `${v}+ stars`, hasCv: (v) => (v === 'yes' ? 'Has CV' : 'No CV'), shortlisted: () => 'Shortlisted', archived: () => 'Archived', from: (v) => `From ${fmtDay(v)}`, to: (v) => `To ${fmtDay(v)}`, q: (v) => `“${v}”` };
  const active = Object.entries(state.filters).filter(([, v]) => v);
  el.replaceChildren(...active.map(([k, v]) => h('button', { class: 'chip is-active', type: 'button', 'aria-label': `Remove filter ${(labels[k]?.(v) || v)}`, onclick: () => setFilter(k, '', true) }, labels[k]?.(v) || v, icon('x'))));
}

function setFilter(key, value, rerenderShell = false) {
  state.filters[key] = value;
  state.page = 1;
  state.selected.clear();
  syncUrl();
  if (rerenderShell) renderShell(); else renderResults();
}
function clearFilters() { for (const k of FILTER_KEYS) state.filters[k] = ''; state.page = 1; syncUrl(); renderShell(); }

// ------------------------------------------------------------------ results
function renderResults() {
  renderChips();
  const list = currentList();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);
  const slice = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
  countEl.textContent = `${list.length} candidate${list.length === 1 ? '' : 's'}${list.length > PAGE_SIZE ? ` · showing ${(state.page - 1) * PAGE_SIZE + 1}–${(state.page - 1) * PAGE_SIZE + slice.length}` : ''}`;
  if (!list.length) {
    resultsEl.replaceChildren(emptyState({ iconName: 'search', title: 'No candidates match', text: 'Try removing a filter or searching for something else.', action: h('button', { class: 'btn btn-sm btn-outline', type: 'button', onclick: clearFilters }, 'Clear filters') }));
  } else {
    resultsEl.replaceChildren(state.view === 'cards' ? cards(slice) : table(slice, list), pager(pages));
  }
  renderBulk();
}

function selectBox(c) {
  const cb = h('input', { type: 'checkbox', checked: state.selected.has(c.id), 'aria-label': `Select ${c.name}` });
  cb.addEventListener('change', () => { if (cb.checked) state.selected.add(c.id); else state.selected.delete(c.id); cb.closest('tr')?.classList.toggle('is-selected', cb.checked); renderBulk(); syncSelectAll(); });
  return cb;
}
let selectAllEl;
function syncSelectAll() {
  if (!selectAllEl) return;
  const ids = [...resultsEl.querySelectorAll('[data-row]')].map((r) => r.dataset.row);
  const n = ids.filter((id) => state.selected.has(id)).length;
  selectAllEl.checked = n > 0 && n === ids.length;
  selectAllEl.indeterminate = n > 0 && n < ids.length;
}

function sortHeader(label, key) {
  const active = state.sort === key;
  const b = h('button', { class: 'sort', type: 'button' }, label, active ? icon('chevron-down') : null);
  b.addEventListener('click', () => { state.sort = key; syncUrl(); renderShell(); });
  return h('th', { scope: 'col', 'aria-sort': active ? (key === 'oldest' || key === 'name' ? 'ascending' : 'descending') : null }, b);
}

function table(slice) {
  selectAllEl = h('input', { type: 'checkbox', 'aria-label': 'Select all on this page' });
  selectAllEl.addEventListener('change', () => { slice.forEach((c) => (selectAllEl.checked ? state.selected.add(c.id) : state.selected.delete(c.id))); renderResults(); });
  const cmp = compareIds();
  const t = h('table', { class: 'table cand-table' },
    h('caption', { class: 'sr-only', text: 'Candidates' }),
    h('thead', {}, h('tr', {},
      h('th', { scope: 'col', class: 'cell-check' }, selectAllEl),
      sortHeader('Candidate', 'name'), h('th', { scope: 'col', text: 'Experience' }), h('th', { scope: 'col', text: 'Location' }),
      h('th', { scope: 'col', text: 'Status' }), sortHeader('Rating', 'score'), h('th', { scope: 'col', text: 'Works' }), sortHeader('Applied', 'newest'), h('th', { scope: 'col' }, h('span', { class: 'sr-only', text: 'Actions' })))),
    h('tbody', {}, slice.map((c) => h('tr', { dataset: { row: c.id }, class: state.selected.has(c.id) ? 'is-selected' : '' },
      h('td', { class: 'cell-check' }, selectBox(c)),
      h('td', {}, personCell(c), c.archived ? badge('Archived', 'neutral') : null, c.simulatedSubmission ? h('span', { class: 'badge badge-demo', text: 'Simulated' }) : null),
      h('td', {}, h('span', { class: 'small', text: svc.experienceLabel(c.experienceLevel) })),
      h('td', {}, h('span', { class: 'small', text: [c.location?.city, c.location?.state].filter(Boolean).join(', ') })),
      h('td', {}, statusSelect(c, renderResults)),
      h('td', {}, scoreEl(c)),
      h('td', { class: 'num' }, h('span', { class: 'small', text: String((c.portfolio || []).length) }), c.cv ? h('span', { class: 'xs subtle', title: 'CV attached', text: ' · CV' }) : null),
      h('td', {}, h('span', { class: 'small nowrap', text: fmtDay(c.appliedAt) })),
      h('td', {}, h('div', { class: 'actions' },
        shortlistIcon(c),
        h('button', { class: `icon-btn ${cmp.includes(c.id) ? 'is-active' : ''}`, type: 'button', 'aria-pressed': String(cmp.includes(c.id)), 'aria-label': `Compare ${c.name}`, title: 'Compare', onclick: () => { if (toggleCompare(c.id)) renderResults(); } }, icon('git-compare')),
        h('a', { class: 'icon-btn', href: detailsUrl(c.id), 'aria-label': `Open ${c.name}`, title: 'Open profile' }, icon('arrow-right'))))))));
  queueMicrotask(syncSelectAll);
  return h('div', { class: 'table-wrap' }, t);
}

function shortlistIcon(c) {
  const b = h('button', { class: `icon-btn ${c.shortlisted ? 'is-active' : ''}`, type: 'button', 'aria-pressed': String(c.shortlisted), 'aria-label': `${c.shortlisted ? 'Remove from' : 'Add to'} shortlist: ${c.name}`, title: c.shortlisted ? 'Shortlisted' : 'Shortlist', disabled: !svc.can('status') }, icon('bookmark'));
  b.addEventListener('click', async () => { if (await attempt(() => svc.setShortlisted(c.id, !c.shortlisted), c.shortlisted ? 'Removed from shortlist.' : 'Added to shortlist.')) renderResults(); });
  return b;
}

function cards(slice) {
  selectAllEl = null;
  return h('ul', { class: 'cand-cards' }, slice.map((c) => {
    const featured = (c.portfolio || []).find((w) => w.featured && w.kind === 'image') || (c.portfolio || []).find((w) => w.kind === 'image');
    return h('li', { class: 'card cand-card', dataset: { row: c.id } },
      h('div', { class: 'cand-card-media' }, featured ? h('img', { src: url(featured.thumb || featured.src), alt: '', loading: 'lazy', width: 360, height: 240 }) : h('div', { class: 'cand-card-ph' }, avatar(c.name, 'avatar-lg')),
        h('label', { class: 'cand-card-check' }, selectBox(c), h('span', { class: 'sr-only', text: 'Select' }))),
      h('div', { class: 'cand-card-body' },
        personCell(c),
        h('div', { class: 'cluster' }, statusBadge(c.status), scoreEl(c)),
        h('p', { class: 'xs subtle', text: `${svc.experienceLabel(c.experienceLevel)} · ${c.location?.city || ''} · ${(c.portfolio || []).length} works${c.cv ? ' · CV' : ''}` }),
        h('div', { class: 'tags' }, (c.skills || []).slice(0, 3).map((s) => h('span', { class: 'tag', text: s }))),
        h('div', { class: 'cluster cand-card-actions' }, shortlistButton(c, renderResults), h('a', { class: 'btn btn-sm btn-outline', href: detailsUrl(c.id) }, 'Open profile'))));
  }));
}

function pager(pages) {
  if (pages <= 1) return h('span');
  const go = (p) => { state.page = p; renderResults(); root.scrollIntoView({ block: 'start' }); };
  return h('nav', { class: 'pager', 'aria-label': 'Pagination' },
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: state.page === 1, onclick: () => go(state.page - 1) }, icon('chevron-left'), 'Previous'),
    h('span', { class: 'small', 'aria-current': 'page', text: `Page ${state.page} of ${pages}` }),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: state.page === pages, onclick: () => go(state.page + 1) }, 'Next', icon('chevron-right')));
}

// ------------------------------------------------------------------ bulk actions
function renderBulk() {
  const ids = [...state.selected];
  bulkEl.hidden = !ids.length;
  if (!ids.length) { bulkEl.replaceChildren(); return; }
  const statusSel = selectEl([['', 'Change status…'], ...svc.settings().statuses.filter((s) => s.id !== 'archived').map((s) => [s.id, s.label])], '', { 'aria-label': 'Change status of selected', class: 'select select-sm', disabled: !svc.can('status') });
  statusSel.addEventListener('change', async () => {
    const to = statusSel.value; if (!to) return;
    let reason = '';
    if (['rejected', 'on-hold'].includes(to)) { reason = await promptDialog({ title: `Mark ${ids.length} as ${svc.statusLabel(to)}`, label: 'Reason (optional, internal only)' }); if (reason === null) { statusSel.value = ''; return; } }
    else if (!(await confirmDialog({ title: 'Change status?', text: `Set ${ids.length} candidate(s) to “${svc.statusLabel(to)}”.`, confirmLabel: 'Change status' }))) { statusSel.value = ''; return; }
    if (await attempt(() => svc.bulkStatus(ids, to, reason), `${ids.length} candidate(s) updated.`)) { state.selected.clear(); renderResults(); }
  });
  bulkEl.replaceChildren(
    h('strong', { text: `${ids.length} selected` }),
    statusSel,
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !svc.can('status'), onclick: async () => { if (await attempt(async () => { for (const id of ids) await svc.setShortlisted(id, true); }, 'Added to shortlist.')) { state.selected.clear(); renderResults(); } } }, icon('bookmark'), 'Shortlist'),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !svc.can('lists'), onclick: () => addToListDialog(ids, () => { state.selected.clear(); renderResults(); }) }, icon('layers'), 'Add to list'),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => { if (ids.length > 4) toast('Comparing the first four selected candidates.', 'info'); setCompare(ids); location.href = adminUrl('compare.html'); } }, icon('git-compare'), 'Compare'),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => exportCsv(ids) }, icon('download'), 'Export'),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !svc.can('candidates'), onclick: async () => {
      const archiving = state.filters.archived !== 'yes';
      if (!(await confirmDialog({ title: archiving ? 'Archive candidates?' : 'Restore candidates?', text: `${ids.length} candidate(s) will be ${archiving ? 'hidden from active lists (they can be restored later)' : 'restored to active lists'}.`, confirmLabel: archiving ? 'Archive' : 'Restore' }))) return;
      if (await attempt(async () => { for (const id of ids) await svc.archiveCandidate(id, archiving); }, archiving ? 'Archived.' : 'Restored.')) { state.selected.clear(); renderResults(); }
    } }, icon('box'), state.filters.archived === 'yes' ? 'Restore' : 'Archive'),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => { state.selected.clear(); renderResults(); } }, icon('x'), 'Clear'));
}

async function exportCsv(ids) {
  if (!svc.can('reports')) { toast('Your demo role cannot export data.', 'warning'); return; }
  const list = Array.isArray(ids) ? ids.map(svc.candidate).filter(Boolean) : currentList();
  downloadText(toCsv(svc.exportRows(list)), `cid-candidates-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
  await svc.logExport('Candidates CSV', list.length);
  toast(`Exported ${list.length} synthetic record(s).`);
}
