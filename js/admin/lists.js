// Candidate lists: overview of saved lists, and a single-list view (?id=<listId>).
import { h, icon, params, plural } from '../dom.js';
import { svc, adminUrl, detailsUrl, personCell, scoreEl, statusBadge, addToListDialog, pickCandidates, setCompare, pageHead, readOnlyNote, fmtDay } from './common.js';
import { attempt, confirmDialog, modal, field, emptyState, badge, noticeEl, toast } from '../ui.js';
import { toCsv, downloadText } from '../security.js';

// Preset list colours (always shown with a text name so colour is never the only cue).
const COLOURS = [
  ['#d4af37', 'Gold'], ['#7dd3fc', 'Sky blue'], ['#f472b6', 'Pink'], ['#a78bfa', 'Violet'],
  ['#4ade80', 'Green'], ['#fbbf24', 'Amber'], ['#fb923c', 'Orange'], ['#94a3b8', 'Slate'],
];
const EXTRA_NAMES = { '#e879f9': 'Magenta', '#22c55e': 'Emerald' };
const colourName = (hex) => COLOURS.find(([v]) => v === String(hex).toLowerCase())?.[1] || EXTRA_NAMES[String(hex).toLowerCase()] || 'Custom colour';
const safeColour = (hex) => (/^#[0-9a-f]{3,8}$/i.test(String(hex)) ? hex : '#d4af37');
const swatch = (hex) => h('span', { class: 'ls-swatch', 'aria-hidden': 'true', style: { background: safeColour(hex) } });
const listUrl = (id) => adminUrl('candidate-lists.html', id ? { id } : undefined);

export async function init({ view }) {
  let showArchived = false;
  const baseTitle = document.title;

  // Moves between the overview and a list without a full page load.
  function go(id) { history.pushState({ listId: id || null }, '', listUrl(id)); route(); window.scrollTo(0, 0); }
  window.addEventListener('popstate', route);
  const navLink = (id, attrs, ...kids) => h('a', { ...attrs, href: listUrl(id), onclick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(id); } }, ...kids);

  function route() {
    const id = params().get('id');
    if (id) renderList(id); else renderOverview();
  }

  // ------------------------------------------------------------------ overview
  function renderOverview() {
    document.title = baseTitle;
    const canLists = svc.can('lists');
    const lists = svc.lists({ includeArchived: showArchived }).slice().sort((a, b) => (a.archived - b.archived) || a.name.localeCompare(b.name));
    const newBtn = h('button', { type: 'button', class: 'btn btn-primary btn-sm', disabled: !canLists, onclick: () => editDialog(null) }, icon('plus'), 'New list');
    const toggle = h('input', { type: 'checkbox', id: 'ls-show-archived', checked: showArchived });
    toggle.addEventListener('change', () => { showArchived = toggle.checked; renderOverview(); document.getElementById('ls-show-archived')?.focus(); });
    const archivedCount = svc.lists({ includeArchived: true }).filter((l) => l.archived).length;

    view.replaceChildren(
      pageHead('Candidate lists', 'Group candidates into named lists for review, comparison and export. Synthetic demonstration data.', [newBtn]),
      canLists ? null : roleNote(noticeEl('Your demo role can view lists but cannot create or change them.', '', 'eye')),
      h('div', { class: 'toolbar ls-toolbar' },
        h('label', { class: 'ls-check', for: 'ls-show-archived' }, toggle, ` Show archived lists (${archivedCount})`),
        h('p', { class: 'small muted ls-count', 'aria-live': 'polite', text: `${plural(lists.length, 'list')} shown` })),
      lists.length
        ? h('ul', { class: 'ls-grid' }, lists.map(listCard))
        : emptyState({ iconName: 'layers', title: 'No candidate lists yet', text: 'Create a list, then add candidates from the shortlist or candidate pages.', action: canLists ? h('button', { type: 'button', class: 'btn btn-primary', onclick: () => editDialog(null) }, icon('plus'), 'Create a list') : null }));
  }

  function listCard(l) {
    const canLists = svc.can('lists');
    return h('li', { class: `card ls-card ${l.archived ? 'is-archived' : ''}` },
      h('div', { class: 'ls-card-head' },
        h('span', { class: 'ls-colour' }, swatch(l.color), h('span', { class: 'xs subtle', text: colourName(l.color) })),
        l.archived ? badge('Archived', 'neutral') : null),
      h('h2', { class: 'ls-card-title' }, navLink(l.id, {}, l.name)),
      l.description ? h('p', { class: 'small muted ls-desc', text: l.description }) : null,
      h('p', { class: 'ls-meta small' }, h('strong', { class: 'tnum', text: plural(l.candidateIds.length, 'member') })),
      h('p', { class: 'xs subtle', text: `Created by ${l.createdBy || 'unknown'} on ${fmtDay(l.createdAt)}` }),
      h('div', { class: 'ls-card-actions' },
        navLink(l.id, { class: 'btn btn-xs btn-outline', 'aria-label': `Open ${l.name}` }, icon('eye'), 'Open'),
        h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canLists, 'aria-label': `Edit ${l.name}`, onclick: () => editDialog(l) }, icon('edit'), 'Edit'),
        h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canLists, 'aria-label': `${l.archived ? 'Restore' : 'Archive'} ${l.name}`, onclick: () => archive(l) }, icon(l.archived ? 'refresh' : 'box'), l.archived ? 'Restore' : 'Archive'),
        h('button', { type: 'button', class: 'btn btn-xs btn-ghost ls-danger', disabled: !canLists, 'aria-label': `Delete ${l.name}`, onclick: () => remove(l) }, icon('trash'), 'Delete')));
  }

  async function archive(l) {
    if (await attempt(() => svc.archiveList(l.id, !l.archived), l.archived ? `${l.name} restored.` : `${l.name} archived.`)) route();
  }
  async function remove(l) {
    const ok = await confirmDialog({ title: `Delete “${l.name}”?`, text: 'The list is deleted permanently. Candidates in it are not deleted.', confirmLabel: 'Delete list', danger: true });
    if (!ok) return;
    if (await attempt(() => svc.deleteList(l.id), `${l.name} deleted.`)) { if (params().get('id')) go(null); else route(); }
  }

  // Create / edit modal: name (required, max 80), description, colour radio group.
  function editDialog(l) {
    const name = h('input', { class: 'input', type: 'text', maxlength: 80, required: true, value: l?.name || '' });
    const err = h('p', { class: 'xs ls-error', role: 'alert' });
    const desc = h('textarea', { class: 'textarea', rows: 3, maxlength: 300 });
    desc.value = l?.description || '';
    const current = String(l?.color || COLOURS[0][0]).toLowerCase();
    const group = `ls-col-${Math.random().toString(36).slice(2, 7)}`;
    const choices = COLOURS.some(([v]) => v === current) ? COLOURS : [...COLOURS, [current, colourName(current)]];
    const fieldset = h('fieldset', { class: 'ls-colours' }, h('legend', { text: 'Colour' }),
      choices.map(([v, label]) => {
        const id = `${group}-${v.slice(1)}`;
        const input = h('input', { type: 'radio', name: group, id, value: v, checked: v === current });
        return h('span', { class: 'ls-colour-opt' }, input, h('label', { for: id }, swatch(v), label));
      }));
    const save = h('button', { type: 'submit', class: 'btn btn-primary', text: l ? 'Save list' : 'Create list', disabled: !svc.can('lists') });
    const cancel = h('button', { type: 'button', class: 'btn btn-ghost', text: 'Cancel' });
    const form = h('form', { class: 'stack', id: `${group}-form`, novalidate: true },
      field('List name', name, { required: true, hint: 'Up to 80 characters.' }), err, field('Description (optional)', desc), fieldset);
    save.setAttribute('form', form.id);
    const m = modal({ title: l ? `Edit “${l.name}”` : 'New candidate list', body: form, footer: [cancel, save] });
    cancel.addEventListener('click', () => m.close());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) { err.textContent = 'Enter a list name.'; name.setAttribute('aria-invalid', 'true'); name.focus(); return; }
      name.removeAttribute('aria-invalid'); err.textContent = '';
      const color = form.querySelector(`input[name="${group}"]:checked`)?.value || COLOURS[0][0];
      const data = { name: n.slice(0, 80), description: desc.value.trim().slice(0, 300), color };
      if (l) data.id = l.id;
      const saved = await attempt(() => svc.saveList(data), l ? 'List saved.' : 'List created.');
      if (saved) { m.close(); route(); }
    });
    name.focus();
  }

  // ------------------------------------------------------------------ single list
  function renderList(id) {
    const l = svc.list(id);
    const back = navLink(null, { class: 'ls-back small' }, icon('chevron-left'), 'All lists');
    if (!l) {
      view.replaceChildren(back, emptyState({ iconName: 'layers', title: 'List not found', text: 'It may have been deleted. Choose another list.' }));
      return;
    }
    const canLists = svc.can('lists');
    const members = l.candidateIds.map(svc.candidate).filter(Boolean);
    const ids = members.map((c) => c.id);
    const actions = [
      h('button', { type: 'button', class: 'btn btn-sm btn-primary', disabled: !canLists, onclick: addMembers }, icon('user-plus'), 'Add candidates'),
      h('button', { type: 'button', class: 'btn btn-sm btn-outline', disabled: !canLists || !ids.length, onclick: () => addToListDialog(ids, () => renderList(id)) }, icon('copy'), 'Copy to another list'),
      h('button', { type: 'button', class: 'btn btn-sm btn-outline', disabled: !ids.length || !svc.can('reports'), title: svc.can('reports') ? '' : 'Your demo role cannot export', onclick: exportCsv }, icon('download'), 'Export CSV'),
      h('button', { type: 'button', class: 'btn btn-sm btn-outline', disabled: ids.length < 2, onclick: compare }, icon('git-compare'), 'Compare'),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !canLists, onclick: () => editDialog(l) }, icon('edit'), 'Edit list'),
    ];

    async function addMembers() {
      const chosen = await pickCandidates({ title: `Add candidates to “${l.name}”`, exclude: ids });
      if (chosen.length && await attempt(() => svc.addToList(l.id, chosen), `${plural(chosen.length, 'candidate')} added.`)) renderList(id);
    }
    async function exportCsv() {
      const ok = await attempt(async () => {
        const safeName = l.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'list';
        downloadText(toCsv(svc.exportRows(members)), `cid-list-${safeName}-synthetic.csv`, 'text/csv;charset=utf-8');
        await svc.logExport(`Candidate list: ${l.name}`, members.length);
      }, `Exported ${plural(members.length, 'member')} (synthetic data).`);
      return ok;
    }
    function compare() {
      if (ids.length > 4) toast('Comparing the first four members of this list.', 'info');
      setCompare(ids.slice(0, 4));
      location.href = adminUrl('compare.html');
    }
    async function removeMember(c) {
      const ok = await confirmDialog({ title: `Remove ${c.name} from “${l.name}”?`, text: 'The candidate stays in the system; only list membership changes.', confirmLabel: 'Remove', danger: true });
      if (ok && await attempt(() => svc.removeFromList(l.id, [c.id]), `${c.name} removed from the list.`)) renderList(id);
    }

    const cell = (label, ...kids) => h('td', { dataset: { label } }, ...kids);
    const table = members.length
      ? h('div', { class: 'table-wrap ls-table-wrap' }, h('table', { class: 'table ls-table' },
        h('caption', { class: 'sr-only', text: `Members of ${l.name}` }),
        h('thead', {}, h('tr', {}, ['Candidate', 'Status', 'Rating', 'Role', 'Actions'].map((t) => h('th', { scope: 'col', text: t })))),
        h('tbody', {}, members.map((c) => h('tr', {},
          cell('Candidate', personCell(c)),
          cell('Status', statusBadge(c.status), c.archived ? h('span', { class: 'xs subtle', text: ' (archived)' }) : null),
          cell('Rating', scoreEl(c)),
          cell('Role', svc.roleName(c.primaryRoleId)),
          cell('Actions', h('div', { class: 'ls-row-actions' },
            h('a', { class: 'btn btn-xs btn-ghost', href: detailsUrl(c.id), 'aria-label': `Details for ${c.name}` }, icon('eye'), 'Details'),
            h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canLists, 'aria-label': `Remove ${c.name} from this list`, onclick: () => removeMember(c) }, icon('x'), 'Remove'))))))))
      : emptyState({ iconName: 'users', title: 'This list is empty', text: 'Add candidates to start comparing or exporting them.' });

    view.replaceChildren(
      back,
      pageHead(l.name, l.description || 'Candidate list', actions),
      h('div', { class: 'ls-list-meta cluster small' },
        h('span', { class: 'ls-colour' }, swatch(l.color), colourName(l.color)),
        l.archived ? badge('Archived', 'neutral') : null,
        h('span', { 'aria-live': 'polite', text: plural(members.length, 'member') }),
        h('span', { class: 'subtle', text: `Created by ${l.createdBy || 'unknown'} on ${fmtDay(l.createdAt)}` })),
      canLists ? null : roleNote(noticeEl('Your demo role can view this list but cannot change it.', '', 'eye')),
      table);
    document.title = `${l.name} · ${baseTitle}`;
  }

  route();
}

/** The shared read-only notice when it applies (it may be an empty placeholder node), else `fallback`. */
function roleNote(fallback) { const n = readOnlyNote(); return n instanceof Element ? n : fallback; }
