// Admin: activity log. Filterable, paginated view of the local demonstration audit trail with CSV export.
import { h, icon, debounce } from '../dom.js';
import { svc, pageHead, detailsUrl, fmtIST } from './common.js';
import { selectEl, field, attempt, emptyState, noticeEl, toast } from '../ui.js';
import { toCsv, downloadText } from '../security.js';

const PER_PAGE = 50;
const IST = 5.5 * 36e5;
const istDay = (iso) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 10);
const f = { q: '', action: '', admin: '', from: '', to: '' };
let page = 1;
let tableEl; let countEl; let pagerEl;

export async function init({ view }) {
  const all = svc.activity();
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Search record or description', value: f.q });
  const action = selectEl([['', 'All actions'], ...[...new Set(all.map((a) => a.action))].sort()], f.action);
  const admin = selectEl([['', 'All admins'], ...[...new Set(all.map((a) => a.admin).filter(Boolean))].sort()], f.admin);
  const from = h('input', { class: 'input', type: 'date', value: f.from });
  const to = h('input', { class: 'input', type: 'date', value: f.to });
  const update = () => { Object.assign(f, { q: q.value, action: action.value, admin: admin.value, from: from.value, to: to.value }); page = 1; render(); };
  q.addEventListener('input', debounce(update, 150));
  [action, admin, from, to].forEach((el) => el.addEventListener('change', update));

  const canExport = svc.can('reports');
  const exportBtn = h('button', { class: 'btn btn-outline', type: 'button', disabled: !canExport, onclick: exportCsv }, icon('download'), 'Export CSV');
  tableEl = h('div');
  countEl = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });
  pagerEl = h('nav', { class: 'pager al-pager', 'aria-label': 'Activity pages' });

  view.append(
    pageHead('Activity log', 'Changes made in this browser, newest first.', [exportBtn]),
    noticeEl('This log is stored in this browser for demonstration only and can be cleared or edited by anyone using it. A production system needs a tamper-resistant audit log on the server.', 'warning', 'shield'),
    h('section', { class: 'card filter-panel al-filters', 'aria-label': 'Filter activity' },
      field('Search', q), field('Action', action), field('Admin', admin), field('From (IST)', from), field('To (IST)', to)),
    countEl, tableEl, pagerEl,
  );
  render();
}

function filtered() {
  const q = f.q.trim().toLowerCase();
  return svc.activity().filter((a) => {
    if (f.action && a.action !== f.action) return false;
    if (f.admin && a.admin !== f.admin) return false;
    const d = istDay(a.at);
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (q && ![a.action, a.record, a.description, a.admin].join(' ').toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => b.at.localeCompare(a.at));
}

function render() {
  const rows = filtered();
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  page = Math.min(Math.max(1, page), pages);
  const slice = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  countEl.textContent = rows.length ? `${rows.length} entries · showing ${(page - 1) * PER_PAGE + 1}–${(page - 1) * PER_PAGE + slice.length}` : 'No entries match the filters.';

  tableEl.replaceChildren(rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table al-table' },
    h('caption', { class: 'sr-only', text: 'Activity log' }),
    h('thead', {}, h('tr', {}, ['Time (IST)', 'Action', 'Record', 'Description', 'Admin'].map((x) => h('th', { scope: 'col', text: x })))),
    h('tbody', {}, slice.map((a) => h('tr', {},
      h('td', { class: 'al-time', text: fmtIST(a.at) }),
      h('td', {}, h('strong', { text: a.action })),
      h('td', {}, a.candidateId && svc.candidate(a.candidateId) ? h('a', { href: detailsUrl(a.candidateId), text: a.record || 'View candidate' }) : (a.record || '—')),
      h('td', { class: 'al-desc', text: a.description || '—' }),
      h('td', { text: a.admin || '—' }))))))
    : emptyState({ iconName: 'list', title: 'No activity found', text: 'Change or clear the filters.' }));

  const go = (n) => { page = n; render(); tableEl.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  pagerEl.hidden = pages <= 1;
  pagerEl.replaceChildren(
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: page <= 1, onclick: () => go(page - 1) }, icon('chevron-left'), 'Previous'),
    h('span', { class: 'small', 'aria-live': 'polite', text: `Page ${page} of ${pages}` }),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: page >= pages, onclick: () => go(page + 1) }, 'Next', icon('chevron-right')));
}

async function exportCsv() {
  await attempt(async () => {
    if (!svc.can('reports')) throw new svc.PermissionError('Your demo role cannot export. Switch role in the top bar to try it.');
    const rows = filtered();
    if (!rows.length) throw new Error('No entries to export.');
    const data = [['Time (IST)', 'Action', 'Record', 'Description', 'Admin', 'Candidate ID'], ...rows.map((a) => [fmtIST(a.at), a.action, a.record, a.description, a.admin, a.candidateId || ''])];
    downloadText(toCsv(data), `cid-demo-activity-${istDay(new Date().toISOString())}.csv`, 'text/csv;charset=utf-8');
    await svc.logExport('Activity log (CSV)', rows.length);
    toast(`Exported ${rows.length} entries.`);
    render(); // the export itself is now in the log
  });
}
