// Shortlist: shortlisted candidates with filters, table / grouped-card views and bulk actions.
import { h, icon, debounce, plural } from '../dom.js';
import { svc, adminUrl, detailsUrl, personCell, scoreEl, statusSelect, contactButtons, addToListDialog, compareIds, toggleCompare, setCompare, pageHead, readOnlyNote } from './common.js';
import { attempt, confirmDialog, promptDialog, selectEl, emptyState, badge, noticeEl } from '../ui.js';

const PRIORITIES = ['High', 'Normal', 'Low'];
const PRANK = { High: 0, Normal: 1, Low: 2 };
const priorityOf = (c) => c.priority || 'Normal';
const PTONE = { High: 'danger', Normal: 'neutral', Low: 'info' };

const SORT_FNS = {
  priority: (a, b) => (PRANK[priorityOf(a)] - PRANK[priorityOf(b)]) || svc.SORTS.score(a, b),
  score: svc.SORTS.score,
  newest: svc.SORTS.newest,
  name: svc.SORTS.name,
};

export async function init({ view }) {
  const state = { q: '', roleId: '', priority: '', status: '', reviewerId: '', sort: 'priority', view: matchMedia('(max-width: 720px)').matches ? 'cards' : 'table' };
  const selected = new Set();
  let visible = [];

  // ---- header & compare link
  const compareLink = h('a', { class: 'btn btn-outline btn-sm', href: adminUrl('compare.html') });
  const syncCompareLink = () => compareLink.replaceChildren(icon('git-compare'), `Compare (${compareIds().length})`);
  syncCompareLink();
  document.addEventListener('cid:compare', () => { syncCompareLink(); refreshCompareButtons(); });

  const summary = h('section', { class: 'sl-summary', 'aria-label': 'Shortlisted against hiring targets' });
  const count = h('p', { class: 'small muted sl-count', 'aria-live': 'polite' });
  const results = h('div', { class: 'sl-results' });
  const bulk = h('div', { class: 'bulk-bar sl-bulk', role: 'region', 'aria-label': 'Bulk actions for selected candidates' });
  bulk.hidden = true;

  // ---- filters
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search name, skill, reference…', 'aria-label': 'Search shortlisted candidates' });
  search.addEventListener('input', debounce(() => { state.q = search.value; render(); }));
  const roleSel = selectEl([['', 'All roles'], ...svc.roles().map((r) => [r.id, r.name])], '', { 'aria-label': 'Filter by role' });
  const prioSel = selectEl([['', 'Any priority'], ...PRIORITIES.map((p) => [p, `${p} priority`])], '', { 'aria-label': 'Filter by priority' });
  const statusSel = selectEl([['', 'Any status'], ...svc.settings().statuses.filter((s) => s.id !== 'archived').map((s) => [s.id, s.label])], '', { 'aria-label': 'Filter by status' });
  const revSel = selectEl([['', 'Any reviewer'], ['__none', 'Unassigned'], ...svc.settings().reviewers.map((r) => [r.id, r.name])], '', { 'aria-label': 'Filter by reviewer' });
  const sortSel = selectEl([['priority', 'Sort: priority'], ['score', 'Sort: rating'], ['newest', 'Sort: newest'], ['name', 'Sort: name']], 'priority', { 'aria-label': 'Sort shortlisted candidates' });
  for (const [sel, key] of [[roleSel, 'roleId'], [prioSel, 'priority'], [statusSel, 'status'], [revSel, 'reviewerId'], [sortSel, 'sort']]) sel.addEventListener('change', () => { state[key] = sel.value; render(); });

  const viewBtns = [['table', 'Table', 'list'], ['cards', 'By role', 'grid']].map(([id, label, ic]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(state.view === id), dataset: { view: id } }, icon(ic), label);
    b.addEventListener('click', () => { state.view = id; viewBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.view === id))); render(); });
    return b;
  });

  const toolbar = h('div', { class: 'toolbar sl-toolbar' },
    h('div', { class: 'input-icon' }, icon('search'), search), roleSel, prioSel, statusSel, revSel, sortSel,
    h('div', { class: 'segmented', role: 'group', 'aria-label': 'Layout' }, viewBtns));

  const roNote = roleNote(svc.can('status') ? null : noticeEl('Your demo role can view the shortlist but cannot change status, priority or shortlist membership.', '', 'eye'));
  view.replaceChildren(
    pageHead('Shortlist', 'Candidates shortlisted for further review. All records are synthetic demonstration data.', [compareLink]),
    roNote, summary, toolbar, count, results, bulk);

  // ---- data
  const allShortlisted = () => svc.candidates().filter((c) => c.shortlisted);
  function filtered() {
    const list = svc.filterCandidates({ q: state.q, roleId: state.roleId, status: state.status, shortlisted: true, reviewerId: state.reviewerId === '__none' ? '' : state.reviewerId })
      .filter((c) => (!state.priority || priorityOf(c) === state.priority) && (state.reviewerId !== '__none' || !c.reviewerId));
    return list.sort(SORT_FNS[state.sort] || SORT_FNS.priority);
  }

  function renderSummary() {
    const all = allShortlisted();
    const targets = svc.roles().filter((r) => r.hiringTarget > 0);
    if (!targets.length) { summary.replaceChildren(); return; }
    summary.replaceChildren(
      h('h2', { class: 'sl-summary-title', text: 'Shortlisted per role' }),
      h('ul', { class: 'sl-summary-list' }, targets.map((r) => {
        const n = all.filter((c) => c.primaryRoleId === r.id).length;
        return h('li', { class: `sl-sum ${n < r.hiringTarget ? 'is-short' : ''}` },
          h('span', { class: 'sl-sum-role', text: r.name }),
          h('span', { class: 'sl-sum-num tnum' }, h('strong', { text: String(n) }), ` shortlisted · target ${r.hiringTarget}`),
          n < r.hiringTarget ? h('span', { class: 'xs subtle', text: `${r.hiringTarget - n} below target` }) : h('span', { class: 'xs subtle', text: 'Target covered' }));
      })));
  }

  // ---- per-candidate controls
  function selectBox(c) {
    const cb = h('input', { type: 'checkbox', class: 'sl-check', checked: selected.has(c.id), 'aria-label': `Select ${c.name}`, dataset: { id: c.id } });
    cb.addEventListener('change', () => { if (cb.checked) selected.add(c.id); else selected.delete(c.id); syncSelection(); });
    return cb;
  }
  function prioritySelect(c) {
    const sel = selectEl(PRIORITIES.map((p) => [p, p]), priorityOf(c), { class: 'select select-sm', 'aria-label': `Priority for ${c.name}` });
    sel.disabled = !svc.can('status');
    sel.addEventListener('change', async () => { await attempt(() => svc.setPriority(c.id, sel.value), `${c.name}: ${sel.value} priority`); render(); });
    return sel;
  }
  function compareButton(c) {
    const b = h('button', { type: 'button', class: 'btn btn-xs btn-ghost sl-cmp', dataset: { id: c.id } });
    const sync = () => { const on = compareIds().includes(c.id); b.setAttribute('aria-pressed', String(on)); b.replaceChildren(icon(on ? 'check' : 'git-compare'), on ? 'Comparing' : 'Compare'); };
    b.addEventListener('click', () => { toggleCompare(c.id); sync(); });
    b._sync = sync; sync();
    return b;
  }
  function refreshCompareButtons() { results.querySelectorAll('.sl-cmp').forEach((b) => b._sync?.()); }
  function actions(c) {
    return h('div', { class: 'sl-actions' },
      h('a', { class: 'btn btn-xs btn-ghost', href: detailsUrl(c.id), 'aria-label': `Details for ${c.name}` }, icon('eye'), 'Details'),
      h('a', { class: 'btn btn-xs btn-ghost', href: adminUrl('interviews.html', { candidate: c.id }), 'aria-label': `Schedule interview with ${c.name}` }, icon('calendar'), 'Interview'),
      h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !svc.can('lists'), 'aria-label': `Add ${c.name} to a list`, onclick: () => addToListDialog([c.id], render) }, icon('layers'), 'List'),
      compareButton(c),
      h('button', { type: 'button', class: 'btn btn-xs btn-ghost sl-remove', disabled: !svc.can('status'), 'aria-label': `Remove ${c.name} from shortlist`, onclick: () => removeOne(c) }, icon('x'), 'Remove'),
      contactButtons(c, { onLogged: render }));
  }
  async function removeOne(c) {
    if (!(await confirmDialog({ title: 'Remove from shortlist?', text: `${c.name} will be removed from the shortlist. Their status, notes and ratings are kept.`, confirmLabel: 'Remove', danger: true }))) return;
    if (await attempt(() => svc.setShortlisted(c.id, false), `${c.name} removed from shortlist.`)) { selected.delete(c.id); render(); }
  }
  const reviewerName = (c) => svc.reviewer(c.reviewerId)?.name || 'Unassigned';
  const priorityTag = (c) => badge(`${priorityOf(c)} priority`, PTONE[priorityOf(c)]);

  // ---- views
  function tableView(list) {
    const all = h('input', { type: 'checkbox', 'aria-label': 'Select all shown candidates', class: 'sl-all' });
    all.addEventListener('change', () => { list.forEach((c) => (all.checked ? selected.add(c.id) : selected.delete(c.id))); results.querySelectorAll('.sl-check').forEach((cb) => { cb.checked = all.checked; }); syncSelection(); });
    const cell = (label, ...kids) => h('td', { dataset: { label } }, ...kids);
    return h('div', { class: 'table-wrap sl-table-wrap' }, h('table', { class: 'table sl-table' },
      h('caption', { class: 'sr-only', text: 'Shortlisted candidates' }),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'sl-col-check' }, all), ...['Candidate', 'Status', 'Rating', 'Priority', 'Reviewer', 'Actions'].map((t) => h('th', { scope: 'col', text: t })))),
      h('tbody', {}, list.map((c) => h('tr', { class: `sl-row ${selected.has(c.id) ? 'is-selected' : ''}`, dataset: { id: c.id } },
        h('td', { class: 'sl-col-check' }, selectBox(c)),
        cell('Candidate', personCell(c)),
        cell('Status', statusSelect(c, render)),
        cell('Rating', scoreEl(c)),
        cell('Priority', prioritySelect(c)),
        cell('Reviewer', reviewerName(c)),
        cell('Actions', actions(c)))))));
  }
  function cardsView(list) {
    const groups = new Map();
    for (const c of list) { if (!groups.has(c.primaryRoleId)) groups.set(c.primaryRoleId, []); groups.get(c.primaryRoleId).push(c); }
    const order = [...groups.keys()].sort((a, b) => svc.roleName(a).localeCompare(svc.roleName(b)));
    return h('div', { class: 'sl-groups' }, order.map((rid) => {
      const items = groups.get(rid);
      const target = svc.role(rid)?.hiringTarget || 0;
      return h('section', { class: 'sl-group', 'aria-label': svc.roleName(rid) },
        h('h2', { class: 'sl-group-title' }, svc.roleName(rid), h('span', { class: 'small muted', text: ` ${plural(items.length, 'candidate')}${target ? ` · hiring target ${target}` : ''}` })),
        h('ul', { class: 'sl-cards' }, items.map((c) => h('li', { class: `card sl-card sl-row ${selected.has(c.id) ? 'is-selected' : ''}`, dataset: { id: c.id } },
          h('div', { class: 'sl-card-head' }, selectBox(c), personCell(c), priorityTag(c)),
          h('div', { class: 'sl-card-meta' },
            h('div', {}, h('span', { class: 'xs subtle', text: 'Rating' }), scoreEl(c)),
            h('div', {}, h('span', { class: 'xs subtle', text: 'Reviewer' }), h('span', { class: 'small', text: reviewerName(c) }))),
          h('div', { class: 'sl-card-controls' },
            h('label', { class: 'sl-mini' }, h('span', { class: 'xs subtle', text: 'Status' }), statusSelect(c, render)),
            h('label', { class: 'sl-mini' }, h('span', { class: 'xs subtle', text: 'Priority' }), prioritySelect(c))),
          actions(c)))));
    }));
  }

  // ---- bulk bar
  function syncSelection() {
    visible.forEach((c) => {
      const row = results.querySelector(`.sl-row[data-id="${CSS.escape(c.id)}"]`);
      row?.classList.toggle('is-selected', selected.has(c.id));
    });
    const all = results.querySelector('.sl-all');
    if (all) {
      const n = visible.filter((c) => selected.has(c.id)).length;
      all.checked = n > 0 && n === visible.length;
      all.indeterminate = n > 0 && n < visible.length;
    }
    renderBulk();
  }
  function renderBulk() {
    const ids = [...selected];
    bulk.hidden = !ids.length;
    if (!ids.length) { bulk.replaceChildren(); return; }
    const canStatus = svc.can('status');
    const to = selectEl([['', 'Change status…'], ...svc.settings().statuses.filter((s) => s.id !== 'archived').map((s) => [s.id, s.label])], '', { class: 'select select-sm', 'aria-label': 'New status for selected candidates', disabled: !canStatus });
    const apply = h('button', { type: 'button', class: 'btn btn-sm btn-outline', disabled: !canStatus, text: 'Apply' });
    apply.addEventListener('click', async () => {
      if (!to.value) { to.focus(); return; }
      let reason = '';
      if (['rejected', 'on-hold', 'withdrawn'].includes(to.value)) {
        reason = await promptDialog({ title: `Mark ${plural(ids.length, 'candidate')} as ${svc.statusLabel(to.value)}`, label: 'Reason (optional, internal only)', confirmLabel: 'Save status' });
        if (reason === null) return;
      }
      if (await attempt(() => svc.bulkStatus(ids, to.value, reason), `${plural(ids.length, 'candidate')} set to ${svc.statusLabel(to.value)}.`)) render();
    });
    bulk.replaceChildren(
      h('strong', { 'aria-live': 'polite', text: `${ids.length} selected` }),
      to, apply,
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !svc.can('lists'), onclick: () => addToListDialog(ids, render) }, icon('layers'), 'Add to list'),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => compareSelected(ids) }, icon('git-compare'), 'Compare'),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !canStatus, onclick: () => removeMany(ids) }, icon('x'), 'Remove from shortlist'),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => { selected.clear(); render(); } }, 'Clear selection'));
  }
  function compareSelected(ids) {
    // The comparison view holds up to four candidates; extra selections are left out.
    setCompare(ids.slice(0, 4));
    location.href = adminUrl('compare.html');
  }
  async function removeMany(ids) {
    if (!(await confirmDialog({ title: `Remove ${plural(ids.length, 'candidate')} from the shortlist?`, text: 'Their status, notes and ratings are kept.', confirmLabel: 'Remove', danger: true }))) return;
    const ok = await attempt(async () => { for (const id of ids) await svc.setShortlisted(id, false); }, `${plural(ids.length, 'candidate')} removed from shortlist.`);
    if (ok) { selected.clear(); render(); }
  }

  // ---- main render
  function render() {
    renderSummary();
    const shortlisted = allShortlisted();
    // Drop selections for candidates no longer on the shortlist.
    for (const id of [...selected]) if (!shortlisted.some((c) => c.id === id)) selected.delete(id);
    visible = filtered();
    count.textContent = `Showing ${visible.length} of ${plural(shortlisted.length, 'shortlisted candidate')}.`;
    if (!shortlisted.length) {
      results.replaceChildren(emptyState({ iconName: 'bookmark', title: 'Nobody is shortlisted yet', text: 'Shortlist candidates from the candidate list or a candidate’s details page.', action: h('a', { class: 'btn btn-primary', href: adminUrl('candidates.html') }, icon('users'), 'Browse candidates') }));
    } else if (!visible.length) {
      const reset = h('button', { type: 'button', class: 'btn btn-outline', text: 'Clear filters' });
      reset.addEventListener('click', () => {
        Object.assign(state, { q: '', roleId: '', priority: '', status: '', reviewerId: '' });
        search.value = ''; roleSel.value = ''; prioSel.value = ''; statusSel.value = ''; revSel.value = '';
        render();
      });
      results.replaceChildren(emptyState({ title: 'No shortlisted candidates match these filters', action: reset }));
    } else {
      results.replaceChildren(state.view === 'cards' ? cardsView(visible) : tableView(visible));
    }
    syncSelection();
  }

  render();
}

/** The shared read-only notice when it applies (it may be an empty placeholder node), else `fallback`. */
function roleNote(fallback) { const n = readOnlyNote(); return n instanceof Element ? n : fallback; }
