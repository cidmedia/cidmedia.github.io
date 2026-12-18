// Selected team: hiring progress against role targets and the final team with joining details.
import { h, icon, plural } from '../dom.js';
import { svc, personCell, statusSelect, contactDialog, pageHead, readOnlyNote, fmtDay } from './common.js';
import { attempt, confirmDialog, modal, field, selectEl, emptyState, badge, noticeEl, progress } from '../ui.js';
import { toCsv, downloadText } from '../security.js';

const TEAM_STATUSES = ['selected', 'offer-pending', 'hired'];

export async function init({ view }) {
  const progressPanel = h('section', { class: 'panel card sel-progress', 'aria-labelledby': 'sel-progress-h' });
  const totals = h('div', { class: 'kpi-grid sel-totals', 'aria-live': 'polite' });
  const teamPanel = h('section', { class: 'panel card sel-team', 'aria-labelledby': 'sel-team-h' });

  const team = () => svc.candidates().filter((c) => TEAM_STATUSES.includes(c.status))
    .sort((a, b) => svc.roleName(a.primaryRoleId).localeCompare(svc.roleName(b.primaryRoleId)) || a.name.localeCompare(b.name));

  const exportBtn = h('button', { type: 'button', class: 'btn btn-outline btn-sm', onclick: exportCsv }, icon('download'), 'Export CSV');
  const printBtn = h('button', { type: 'button', class: 'btn btn-outline btn-sm', onclick: () => window.print() }, icon('printer'), 'Print');
  const roNote = (() => { const n = readOnlyNote(); return n instanceof Element ? n : (svc.can('status') ? null : noticeEl('Your demo role can view the selected team but cannot change status or joining details.', '', 'eye')); })();

  view.replaceChildren(
    pageHead('Selected team', 'Hiring progress and the final team. Synthetic demonstration data.', [exportBtn, printBtn]),
    roNote,
    h('div', { class: 'sel-notices' },
      noticeEl('Selection decisions are made by people. Ratings and scores support the discussion; they never select or hire anyone automatically.', 'gold', 'users'),
      noticeEl('Selected names must not be published on the public website.', 'warning', 'eye-off'),
      noticeEl('Offers and compensation must be approved by CID before they are communicated to a candidate.', 'warning', 'shield')),
    totals, progressPanel, teamPanel);

  // ---- hiring progress
  function renderProgress() {
    const rows = svc.hiringProgress();
    const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
    const kpi = (label, value, ic, sub) => h('div', { class: 'kpi' }, h('div', { class: 'kpi-top' }, h('span', { text: label }), icon(ic)), h('div', { class: 'kpi-value', text: String(value) }), sub ? h('div', { class: 'kpi-sub', text: sub }) : null);
    totals.replaceChildren(
      kpi('Hiring target', sum('target'), 'target', 'Across roles with a target'),
      kpi('Selected', sum('selected'), 'user-check', 'Selected, offer pending or hired'),
      kpi('Hired', sum('hired'), 'award'),
      kpi('Remaining', sum('remaining'), 'trending-up', 'Positions still open'));

    const cell = (label, ...kids) => h('td', { dataset: { label } }, ...kids);
    progressPanel.replaceChildren(
      h('div', { class: 'panel-head' }, h('h2', { id: 'sel-progress-h', text: 'Hiring progress by role' })),
      rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table sel-table sel-progress-table' },
        h('caption', { class: 'sr-only', text: 'Hiring progress by role' }),
        h('thead', {}, h('tr', {}, ['Role', 'Target', 'Selected', 'Hired', 'Remaining', 'Progress'].map((t, i) => h('th', { scope: 'col', class: i && i < 5 ? 'num' : null, text: t })))),
        h('tbody', {}, rows.map((r) => h('tr', {},
          h('th', { scope: 'row', dataset: { label: 'Role' }, text: r.role.name }),
          cell('Target', r.target ? String(r.target) : 'No target'),
          cell('Selected', String(r.selected)),
          cell('Hired', String(r.hired)),
          cell('Remaining', String(r.remaining)),
          cell('Progress', r.target
            ? h('div', { class: 'sel-bar' }, progress(Math.min(r.selected, r.target), r.target, `${r.role.name}: ${r.selected} of ${r.target} selected`), h('span', { class: 'xs tnum', text: `${r.selected} of ${r.target}` }))
            : h('span', { class: 'xs subtle', text: 'No hiring target set' })))))))
        : emptyState({ iconName: 'target', title: 'No hiring targets yet', text: 'Set hiring targets on the Roles page to track progress here.' }));
    progressPanel.querySelectorAll('.sel-progress-table td').forEach((td) => { if (['Target', 'Selected', 'Hired', 'Remaining'].includes(td.dataset.label)) td.classList.add('num'); });
  }

  // ---- final team
  function contactFor(c) {
    const templateId = c.status === 'selected' ? 'selected' : 'offer-discussion';
    const cls = 'btn btn-xs btn-ghost';
    return h('div', { class: 'cluster contact-actions' },
      h('button', { type: 'button', class: cls, 'aria-label': `Call ${c.name}`, onclick: () => contactDialog(c, 'Phone', { templateId, onLogged: render }) }, icon('smartphone'), 'Call'),
      h('button', { type: 'button', class: cls, 'aria-label': `WhatsApp ${c.name}`, onclick: () => contactDialog(c, 'WhatsApp', { templateId, onLogged: render }) }, icon('whatsapp'), 'WhatsApp'),
      h('button', { type: 'button', class: cls, 'aria-label': `Email ${c.name}`, onclick: () => contactDialog(c, 'Email', { templateId, onLogged: render }) }, icon('mail'), 'Email'));
  }

  async function quickStatus(c, to) {
    const label = svc.statusLabel(to);
    const text = to === 'offer-pending'
      ? `Mark ${c.name} as ${label}? Offers and compensation must be approved by CID before they are communicated.`
      : `Mark ${c.name} as ${label}? Only do this once the candidate has accepted and CID has approved the offer.`;
    if (!(await confirmDialog({ title: `Mark as ${label}?`, text, confirmLabel: `Mark ${label.toLowerCase()}` }))) return;
    if (await attempt(() => svc.setStatus(c.id, to, to === 'hired' ? 'Marked hired' : 'Offer pending CID approval'), `${c.name}: ${label}`)) render();
  }

  function joiningDialog(c) {
    const j = c.joining || {};
    const opts = svc.settings().availability;
    const avail = selectEl([['', 'Not known yet'], ...(j.availability && !opts.includes(j.availability) ? [j.availability] : []), ...opts], j.availability || '');
    const date = h('input', { class: 'input', type: 'date', value: j.date || '' });
    const remarks = h('textarea', { class: 'textarea', rows: 3, maxlength: 500 });
    remarks.value = j.remarks || '';
    const confirmed = h('input', { type: 'checkbox', id: `sel-conf-${c.id}`, checked: !!j.confirmed });
    const save = h('button', { type: 'button', class: 'btn btn-primary', text: 'Save joining details', disabled: !svc.can('status') });
    const m = modal({
      title: `Joining details: ${c.name}`, label: 'Synthetic demonstration data',
      body: h('div', { class: 'stack' },
        h('div', { class: 'form-grid' }, field('Joining availability', avail), field('Joining date', date, { hint: 'Leave empty if not agreed yet.' })),
        field('Remarks (internal)', remarks),
        h('label', { class: 'sel-check', for: confirmed.id }, confirmed, ' Joining confirmed by the candidate (recorded manually)')),
      footer: [save],
    });
    save.addEventListener('click', async () => {
      const data = { availability: avail.value, date: /^\d{4}-\d{2}-\d{2}$/.test(date.value) ? date.value : '', remarks: remarks.value.trim().slice(0, 500), confirmed: confirmed.checked };
      if (await attempt(() => svc.setJoining(c.id, data), 'Joining details saved.')) { m.close(); render(); }
    });
  }

  function renderTeam() {
    const list = team();
    const canStatus = svc.can('status');
    const cell = (label, ...kids) => h('td', { dataset: { label } }, ...kids);
    const confirmedBadge = (j) => (j?.confirmed ? badge('Confirmed', 'success', 'check') : badge('Not confirmed', 'neutral'));
    teamPanel.replaceChildren(
      h('div', { class: 'panel-head' }, h('h2', { id: 'sel-team-h', text: 'Final team' }), h('span', { class: 'small muted', 'aria-live': 'polite', text: plural(list.length, 'candidate') })),
      list.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table sel-table sel-team-table' },
        h('caption', { class: 'sr-only', text: 'Selected, offer pending and hired candidates' }),
        h('thead', {}, h('tr', {}, ['Candidate', 'Status', 'Availability', 'Joining date', 'Remarks', 'Confirmed', 'Actions'].map((t) => h('th', { scope: 'col', class: t === 'Actions' ? 'no-print' : null, text: t })))),
        h('tbody', {}, list.map((c) => h('tr', {},
          cell('Candidate', personCell(c)),
          cell('Status', statusSelect(c, render), h('span', { class: 'sel-print-only', text: svc.statusLabel(c.status) })),
          cell('Availability', c.joining?.availability || c.availability || 'Not known'),
          cell('Joining date', c.joining?.date ? fmtDay(c.joining.date) : 'Not set'),
          cell('Remarks', c.joining?.remarks ? h('span', { class: 'small', text: c.joining.remarks }) : h('span', { class: 'subtle small', text: '—' })),
          cell('Confirmed', confirmedBadge(c.joining)),
          h('td', { class: 'no-print', dataset: { label: 'Actions' } }, h('div', { class: 'sel-actions' },
            h('button', { type: 'button', class: 'btn btn-xs btn-outline', disabled: !canStatus, 'aria-label': `Edit joining details for ${c.name}`, onclick: () => joiningDialog(c) }, icon('edit'), 'Joining details'),
            c.status === 'selected' ? h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canStatus, 'aria-label': `Mark ${c.name} offer pending`, onclick: () => quickStatus(c, 'offer-pending') }, icon('handshake'), 'Mark offer pending') : null,
            c.status !== 'hired' ? h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canStatus, 'aria-label': `Mark ${c.name} hired`, onclick: () => quickStatus(c, 'hired') }, icon('award'), 'Mark hired') : null,
            contactFor(c))))))))
        : emptyState({ iconName: 'award', title: 'Nobody has been selected yet', text: 'Candidates appear here when a person on the team marks them Selected, Offer Pending or Hired.' }));
    exportBtn.disabled = !list.length || !svc.can('reports');
    exportBtn.title = svc.can('reports') ? '' : 'Your demo role cannot export';
  }

  async function exportCsv() {
    const list = team();
    await attempt(async () => {
      const rows = svc.exportRows(list, ['ref', 'name', 'role', 'status', 'email', 'mobile', 'location', 'availability', 'synthetic']);
      rows[0].push('Joining availability', 'Joining date', 'Joining confirmed', 'Joining remarks');
      list.forEach((c, i) => rows[i + 1].push(c.joining?.availability || '', c.joining?.date || '', c.joining?.confirmed ? 'Yes' : 'No', c.joining?.remarks || ''));
      downloadText(toCsv(rows), 'cid-final-team-synthetic.csv', 'text/csv;charset=utf-8');
      await svc.logExport('Final team', list.length);
    }, `Exported ${plural(list.length, 'candidate')} (synthetic data).`);
  }

  function render() { renderProgress(); renderTeam(); }
  render();
}
