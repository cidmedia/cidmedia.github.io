// Recruitment pipeline: kanban board by status column, with drag and drop and an
// equivalent keyboard-accessible "Move to" control on every card.
import { h, icon, debounce, plural } from '../dom.js';
import { svc, detailsUrl, scoreEl, pageHead, readOnlyNote } from './common.js';
import { attempt, promptDialog, selectEl, badge, noticeEl } from '../ui.js';

const REASON_STATUSES = ['rejected', 'on-hold'];
const PTONE = { High: 'danger', Normal: 'neutral', Low: 'info' };

export async function init({ view }) {
  const state = { q: '', roleId: '', categoryId: '', reviewerId: '', showRejected: false, pick: '' };
  const narrow = matchMedia('(max-width: 599px)');
  const cols = new Map(); // column id → { col, section, countEl, listEl }
  let columnKey = '';
  let dragId = null;

  const canMove = () => svc.can('status');
  const columns = () => svc.settings().pipelineColumns.filter((c) => state.showRejected || c.status !== 'rejected');

  // ---- live announcements
  const announcer = h('p', { class: 'sr-only', 'aria-live': 'polite', role: 'status' });
  const announce = (msg) => { announcer.textContent = ''; setTimeout(() => { announcer.textContent = msg; }, 30); };

  // ---- filters
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search name, skill, reference…', 'aria-label': 'Search candidates in the pipeline' });
  search.addEventListener('input', debounce(() => { state.q = search.value; render(); }));
  const roleSel = selectEl([['', 'All roles'], ...svc.roles().map((r) => [r.id, r.name])], '', { 'aria-label': 'Filter by role' });
  const catSel = selectEl([['', 'All categories'], ...svc.categories().map((c) => [c.id, c.name])], '', { 'aria-label': 'Filter by category' });
  const revSel = selectEl([['', 'Any reviewer'], ...svc.settings().reviewers.map((r) => [r.id, r.name])], '', { 'aria-label': 'Filter by reviewer' });
  for (const [sel, key] of [[roleSel, 'roleId'], [catSel, 'categoryId'], [revSel, 'reviewerId']]) sel.addEventListener('change', () => { state[key] = sel.value; render(); });
  const rejToggle = h('input', { type: 'checkbox', id: 'kb-show-rejected' });
  rejToggle.addEventListener('change', () => { state.showRejected = rejToggle.checked; render(); });

  const picker = h('select', { class: 'select', 'aria-label': 'Stage to show' });
  picker.addEventListener('change', () => { state.pick = picker.value; applyPicker(); });
  const pickerWrap = h('div', { class: 'kb-picker' }, h('label', { for: 'kb-picker-sel', class: 'small', text: 'Show stage' }), picker);
  picker.id = 'kb-picker-sel';

  const hiddenNote = h('p', { class: 'small muted kb-hidden-note', 'aria-live': 'polite' });
  const board = h('div', { class: 'kb-board', role: 'region', 'aria-label': 'Recruitment pipeline board', tabindex: 0 });

  const roNote = (() => { const n = readOnlyNote(); return n instanceof Element ? n : (canMove() ? null : noticeEl('Your demo role can view the pipeline but cannot move candidates between stages.', '', 'eye')); })();

  view.replaceChildren(
    pageHead('Recruitment pipeline', 'Drag cards between stages, or use “Move to” on each card. Synthetic demonstration data.'),
    roNote,
    h('div', { class: 'toolbar kb-toolbar' },
      h('div', { class: 'input-icon' }, icon('search'), search), roleSel, catSel, revSel,
      h('label', { class: 'kb-check', for: 'kb-show-rejected' }, rejToggle, ' Show rejected column')),
    pickerWrap, hiddenNote, board, announcer);

  // ---- columns (built once per column set so counts keep their live regions)
  function buildColumns() {
    const list = columns();
    const key = list.map((c) => c.id).join('|');
    if (key === columnKey) return;
    columnKey = key;
    cols.clear();
    board.replaceChildren(...list.map((col) => {
      const headId = `kb-h-${col.id}`;
      const countEl = h('span', { class: 'kb-count tnum', 'aria-live': 'polite' });
      const listEl = h('ul', { class: 'kb-list', 'aria-labelledby': headId, dataset: { col: col.id } });
      const section = h('section', { class: `kb-col kb-col-${col.id}`, 'aria-labelledby': headId, dataset: { col: col.id } },
        h('h2', { class: 'kb-col-head', id: headId }, h('span', { text: col.label }), countEl), listEl);
      wireDrop(section, col);
      cols.set(col.id, { col, section, countEl, listEl });
      return section;
    }));
    picker.replaceChildren(...list.map((c) => h('option', { value: c.id, text: c.label })));
    if (!list.some((c) => c.id === state.pick)) state.pick = list[0]?.id || '';
    picker.value = state.pick;
  }

  // One column at a time on small screens (via the picker); all columns otherwise.
  function applyPicker() {
    for (const [id, x] of cols) x.section.hidden = narrow.matches && id !== state.pick;
    board.classList.toggle('kb-single', narrow.matches);
  }
  narrow.addEventListener('change', applyPicker);

  // ---- drag and drop
  function wireDrop(section, col) {
    section.addEventListener('dragover', (e) => {
      if (!dragId || !canMove()) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      section.classList.add('kb-over');
    });
    section.addEventListener('dragleave', (e) => { if (!section.contains(e.relatedTarget)) section.classList.remove('kb-over'); });
    section.addEventListener('drop', (e) => {
      e.preventDefault();
      section.classList.remove('kb-over');
      const id = e.dataTransfer.getData('text/plain') || dragId;
      const c = svc.candidate(id);
      if (c) move(c, col, { focus: false });
    });
  }

  async function move(c, col, { focus = true } = {}) {
    if (svc.status(c.status).column === col.id) { render(); return; }
    let reason = '';
    if (REASON_STATUSES.includes(col.status)) {
      reason = await promptDialog({ title: `Move ${c.name} to ${col.label}`, label: 'Reason (internal only)', confirmLabel: 'Move candidate' });
      if (reason === null) { render(); announce(`Move cancelled. ${c.name} stays in ${columnLabel(c)}.`); return; }
    }
    const ok = await attempt(() => svc.setStatus(c.id, col.status, reason), `${c.name} moved to ${col.label}.`);
    render();
    if (ok) announce(`${c.name} moved to ${col.label}. ${col.label} now has ${plural(cols.get(col.id)?.listEl.children.length ?? 0, 'candidate')}.`);
    if (focus) {
      // Keep keyboard focus with the moved card (or the board if it is now filtered out).
      if (narrow.matches && ok) { state.pick = col.id; picker.value = col.id; applyPicker(); }
      const target = board.querySelector(`.kb-card[data-id="${CSS.escape(c.id)}"] .kb-move`);
      (target || board).focus();
    }
  }
  const columnLabel = (c) => svc.settings().pipelineColumns.find((x) => x.id === svc.status(c.status).column)?.label || svc.statusLabel(c.status);

  // ---- cards
  function daysInStage(c) {
    const last = (c.statusHistory || []).at(-1)?.at || c.appliedAt;
    const d = Math.max(0, Math.floor((Date.now() - Date.parse(last)) / 864e5));
    return d === 0 ? 'In stage since today' : `${plural(d, 'day')} in stage`;
  }
  function card(c, col) {
    const can = canMove();
    const moveSel = selectEl([['', 'Move to…'], ...columns().filter((x) => x.id !== col.id).map((x) => [x.id, x.label])], '', { class: 'select select-sm kb-move', 'aria-label': `Move ${c.name} to another stage`, disabled: !can });
    moveSel.addEventListener('change', () => { const target = columns().find((x) => x.id === moveSel.value); if (target) move(c, target); });
    const li = h('li', { class: 'kb-card', draggable: can ? 'true' : 'false', dataset: { id: c.id } },
      h('div', { class: 'kb-card-top' },
        can ? h('span', { class: 'kb-grip', 'aria-hidden': 'true' }, icon('grip')) : null,
        h('a', { class: 'kb-name', href: detailsUrl(c.id), text: c.name }),
        c.shortlisted && c.priority ? badge(`${c.priority} priority`, PTONE[c.priority] || 'neutral') : null),
      h('p', { class: 'xs subtle kb-role', text: `${svc.roleName(c.primaryRoleId)}${col.id === 'interview' || col.id === 'selected' ? ` · ${svc.statusLabel(c.status)}` : ''}` }),
      h('div', { class: 'kb-card-meta' }, scoreEl(c), h('span', { class: 'xs subtle', text: daysInStage(c) })),
      (c.tags || []).length ? h('div', { class: 'tags kb-tags' }, c.tags.slice(0, 2).map((t) => h('span', { class: 'tag', text: t }))) : null,
      moveSel);
    if (can) {
      li.addEventListener('dragstart', (e) => {
        dragId = c.id;
        e.dataTransfer.setData('text/plain', c.id);
        e.dataTransfer.effectAllowed = 'move';
        li.classList.add('kb-dragging');
        board.classList.add('kb-is-dragging');
      });
      li.addEventListener('dragend', () => {
        dragId = null;
        li.classList.remove('kb-dragging');
        board.classList.remove('kb-is-dragging');
        board.querySelectorAll('.kb-over').forEach((x) => x.classList.remove('kb-over'));
      });
    }
    return li;
  }

  // ---- render
  function render() {
    buildColumns();
    const list = svc.filterCandidates({ q: state.q, roleId: state.roleId, categoryId: state.categoryId, reviewerId: state.reviewerId }).sort(svc.SORTS.updated);
    const groups = new Map([...cols.keys()].map((k) => [k, []]));
    let withdrawn = 0; let rejectedHidden = 0;
    for (const c of list) {
      const colId = svc.status(c.status).column;
      if (!colId) { withdrawn += 1; continue; }
      if (!groups.has(colId)) { if (colId === 'rejected') rejectedHidden += 1; continue; }
      groups.get(colId).push(c);
    }
    for (const [id, x] of cols) {
      const items = groups.get(id);
      x.countEl.replaceChildren(String(items.length), h('span', { class: 'sr-only', text: items.length === 1 ? ' candidate' : ' candidates' }));
      x.listEl.replaceChildren(...(items.length ? items.map((c) => card(c, x.col)) : [h('li', { class: 'kb-empty small subtle', text: 'No candidates' })]));
    }
    const notes = [];
    if (withdrawn) notes.push(`${plural(withdrawn, 'withdrawn candidate')} not shown on the board.`);
    if (rejectedHidden) notes.push(`${plural(rejectedHidden, 'rejected candidate')} hidden (turn on “Show rejected column”).`);
    hiddenNote.textContent = `${plural(list.length - withdrawn - rejectedHidden, 'candidate')} on the board.${notes.length ? ` ${notes.join(' ')}` : ''}`;
    applyPicker();
  }

  render();
}
