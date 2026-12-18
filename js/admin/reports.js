// Admin: reports and export. Filtered KPIs, Chart.js charts (with data tables), report tables and CSV/Excel/print export.
// All figures come from synthetic demonstration records.
import { h, icon } from '../dom.js';
import { svc, pageHead, personCell, statusBadge, scoreEl, fmtDay, fmtIST } from './common.js';
import { selectEl, field, attempt, tabSet, barList, noticeEl, emptyState, toast } from '../ui.js';
import { toCsv, toExcelXml, downloadText } from '../security.js';

const SELECTED = ['selected', 'offer-pending', 'hired'];
const PALETTE = ['#d4af37', '#60a5fa', '#34d399', '#f472b6', '#a78bfa', '#fb923c', '#22d3ee', '#e2c766', '#94a3b8', '#f87171', '#4ade80', '#9c7c1c'];
const KIND_LABEL = { video: 'Video', image: 'Image', audio: 'Audio', pdf: 'Document (PDF)', link: 'External link', document: 'Document' };
const IST = 5.5 * 36e5;
const istDay = (iso) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 10);

const filters = { from: '', to: '', roleId: '', status: '' };
let charts = [];
let kpiEl; let chartsEl; let tablesEl; let countEl; let currentTab = 'summary';

export async function init({ view }) {
  kpiEl = h('div', { class: 'kpi-grid rp-kpis' });
  chartsEl = h('div', { class: 'panel-grid rp-charts' });
  tablesEl = h('section', { class: 'card panel rp-tables', 'aria-labelledby': 'rp-tables-h' });
  countEl = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });

  view.append(
    pageHead('Reports & export', 'Recruitment figures for the selected filters. All records are synthetic demonstration data.', [
      h('button', { class: 'btn btn-ghost no-print', type: 'button', onclick: () => doExport('print') }, icon('printer'), 'Print'),
    ]),
    filterBar(),
    countEl,
    kpiEl,
    chartsEl,
    tablesEl,
    exportPanel(),
  );
  renderAll();

  // Re-create charts with the new text/grid colours when the theme changes.
  new MutationObserver(() => renderCharts(current())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

const current = () => svc.filterCandidates(filters);

function renderAll() {
  const list = current();
  countEl.textContent = `${list.length} candidate${list.length === 1 ? '' : 's'} match the filters.`;
  renderKpis(list);
  renderCharts(list);
  renderTables(list);
}

// ---------------------------------------------------------------- filters
function filterBar() {
  const from = h('input', { class: 'input', type: 'date', value: filters.from });
  const to = h('input', { class: 'input', type: 'date', value: filters.to });
  const role = selectEl([['', 'All roles'], ...svc.roles({ includeArchived: true }).map((r) => [r.id, r.name])], filters.roleId);
  const status = selectEl([['', 'All statuses'], ...svc.settings().statuses.map((s) => [s.id, s.label])], filters.status);
  const apply = () => {
    if (from.value && to.value && from.value > to.value) { to.setAttribute('aria-invalid', 'true'); toast('The “to” date must be on or after the “from” date.', 'warning'); return; }
    to.removeAttribute('aria-invalid');
    Object.assign(filters, { from: from.value, to: to.value, roleId: role.value, status: status.value });
    renderAll();
  };
  [from, to, role, status].forEach((el) => el.addEventListener('change', apply));
  const reset = h('button', { class: 'btn btn-sm btn-ghost', type: 'button' }, icon('refresh'), 'Clear filters');
  reset.addEventListener('click', () => { from.value = ''; to.value = ''; role.value = ''; status.value = ''; apply(); });
  return h('section', { class: 'card filter-panel rp-filters no-print', 'aria-label': 'Report filters' },
    field('Applied from', from), field('Applied to', to), field('Role', role), field('Status', status), h('div', { class: 'rp-filter-actions' }, reset));
}

// ---------------------------------------------------------------- KPIs
function renderKpis(list) {
  const ids = new Set(list.map((c) => c.id));
  const interviews = svc.interviews().filter((iv) => ids.has(iv.candidateId) && iv.status !== 'Cancelled').length;
  const scores = list.map((c) => svc.score(c)).filter((s) => s !== null);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : null;
  const kpi = (label, value, iconName, sub) => h('div', { class: 'kpi' }, h('div', { class: 'kpi-top' }, h('span', { text: label }), icon(iconName)), h('div', { class: 'kpi-value', text: String(value) }), sub ? h('div', { class: 'kpi-sub', text: sub }) : null);
  kpiEl.replaceChildren(
    kpi('Total', list.length, 'users', 'Applications'),
    kpi('Shortlisted', list.filter((c) => c.shortlisted).length, 'bookmark'),
    kpi('Interviews', interviews, 'calendar', 'Not cancelled'),
    kpi('Selected', list.filter((c) => SELECTED.includes(c.status)).length, 'award', 'Incl. offer pending and hired'),
    kpi('Hired', list.filter((c) => c.status === 'hired').length, 'user-check'),
    kpi('Rejected', list.filter((c) => c.status === 'rejected').length, 'x-circle'),
    kpi('Average rating', avg === null ? 'Not rated' : `${avg} / 5`, 'star', `${scores.length} of ${list.length} rated`),
  );
}

// ---------------------------------------------------------------- datasets
function countBy(list, keyFn) {
  const m = new Map();
  for (const c of list) for (const k of [].concat(keyFn(c))) if (k !== undefined && k !== null) m.set(k, (m.get(k) || 0) + 1);
  return m;
}
const reached = (c, set) => set.includes(c.status) || (c.statusHistory || []).some((x) => set.includes(x.to));
const locationOf = (c) => c.location?.district || c.location?.city || 'Unknown';

function datasets(list) {
  // Applications per IST day, with empty days filled in.
  const daily = countBy(list, (c) => istDay(c.appliedAt));
  const days = [...daily.keys()].sort();
  const series = [];
  if (days.length) for (let d = new Date(`${days[0]}T00:00:00Z`); d.toISOString().slice(0, 10) <= days[days.length - 1]; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10); series.push({ label: fmtDay(k), value: daily.get(k) || 0 });
  }
  const top = (m, n, labelFn = (k) => k) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ label: labelFn(k), value: v }));
  const status = svc.settings().statuses.map((s) => ({ label: s.label, value: list.filter((c) => c.status === s.id).length })).filter((r) => r.value);
  const experience = svc.settings().experienceLevels.map((l) => ({ label: l.label, value: list.filter((c) => c.experienceLevel === l.id).length }));
  const kinds = countBy(list, (c) => svc.portfolioKinds(c));
  const shortSet = svc.settings().shortlistStatuses;
  return [
    { id: 'daily', title: 'Applications over time', sub: 'By day (IST)', type: 'line', rows: series, w: 'w12' },
    { id: 'roles', title: 'Applications by role', sub: 'Primary role, top 12', type: 'hbar', rows: top(countBy(list, (c) => c.primaryRoleId), 12, svc.roleName), w: 'w6', tall: true },
    { id: 'status', title: 'By status', type: 'doughnut', rows: status, w: 'w6', tall: true },
    { id: 'experience', title: 'Experience levels', type: 'bar', rows: experience, w: 'w6' },
    { id: 'locations', title: 'Top locations', sub: 'District or city, top 10', type: 'bar', rows: top(countBy(list, locationOf), 10), w: 'w6' },
    { id: 'portfolio', title: 'Portfolio types', sub: 'Candidates with at least one item of each type', type: 'bar', rows: Object.keys(KIND_LABEL).filter((k) => k !== 'document' || kinds.has(k)).map((k) => ({ label: KIND_LABEL[k], value: kinds.get(k) || 0 })), w: 'w6' },
    { id: 'sources', title: 'Sources', type: 'doughnut', rows: top(countBy(list, (c) => c.source || 'Unknown'), 12), w: 'w6' },
    { id: 'funnel', title: 'Recruitment funnel', sub: 'Candidates who reached each stage (current status or history)', type: 'bar', w: 'w12', rows: [
      { label: 'Applied', value: list.length },
      { label: 'Reviewed', value: list.filter((c) => c.status !== 'new' || (c.statusHistory || []).some((x) => x.to && x.to !== 'new')).length },
      { label: 'Shortlisted', value: list.filter((c) => c.shortlisted || reached(c, shortSet)).length },
      { label: 'Interviewed', value: list.filter((c) => reached(c, ['interview-completed', ...SELECTED])).length },
      { label: 'Selected', value: list.filter((c) => reached(c, SELECTED)).length },
      { label: 'Hired', value: list.filter((c) => reached(c, ['hired'])).length },
    ] },
  ];
}

// ---------------------------------------------------------------- charts
function themeColours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name, fb) => css.getPropertyValue(name).trim() || fb;
  return { text: v('--text', '#e5e5e5'), muted: v('--text-muted', '#a1a1aa'), border: v('--border', 'rgba(255,255,255,0.12)'), surface: v('--surface', '#111') };
}

function renderCharts(list) {
  charts.forEach((ch) => ch.destroy());
  charts = [];
  const Chart = window.Chart;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const col = themeColours();
  chartsEl.replaceChildren(...datasets(list).map((d) => {
    const total = d.rows.reduce((s, r) => s + r.value, 0);
    const head = h('div', { class: 'panel-head' }, h('div', {}, h('h2', { id: `rp-${d.id}-h`, text: d.title }), d.sub ? h('p', { class: 'xs subtle', text: d.sub }) : null));
    const table = h('details', { class: 'rp-data' }, h('summary', { text: 'Show data' }), dataTable(d));
    const panel = h('section', { class: `card panel ${d.w}`, 'aria-labelledby': `rp-${d.id}-h` }, head);
    if (!d.rows.length || !total) { panel.append(h('p', { class: 'small muted', text: 'No data for the current filters.' })); return panel; }
    if (!Chart) { panel.append(barList(d.rows), table); return panel; }
    const canvas = h('canvas', { role: 'img', 'aria-label': `${d.title}: ${d.rows.slice(0, 6).map((r) => `${r.label} ${r.value}`).join(', ')}${d.rows.length > 6 ? ', and more. Open “Show data” for the full table.' : ''}` });
    panel.append(h('div', { class: `chart-box${d.tall ? ' tall' : ''}` }, canvas), table);
    charts.push(new Chart(canvas, chartConfig(d, col, reduce)));
    return panel;
  }));
}

function chartConfig(d, col, reduce) {
  const labels = d.rows.map((r) => r.label);
  const data = d.rows.map((r) => r.value);
  const round = d.type === 'doughnut';
  const base = {
    responsive: true, maintainAspectRatio: false, animation: reduce ? false : { duration: 500 },
    plugins: { legend: { display: round, position: 'bottom', labels: { color: col.text, boxWidth: 12, padding: 10 } }, tooltip: { enabled: true } },
  };
  if (round) {
    return { type: 'doughnut', data: { labels, datasets: [{ data, backgroundColor: labels.map((_, i) => PALETTE[i % PALETTE.length]), borderColor: col.surface, borderWidth: 2 }] }, options: { ...base, cutout: '58%' } };
  }
  const axis = { ticks: { color: col.muted, precision: 0 }, grid: { color: col.border }, border: { color: col.border } };
  const catAxis = { ticks: { color: col.muted, autoSkip: true, maxRotation: 45 }, grid: { display: false }, border: { color: col.border } };
  if (d.type === 'line') {
    return { type: 'line', data: { labels, datasets: [{ label: 'Applications', data, borderColor: PALETTE[0], backgroundColor: 'rgba(212, 175, 55, 0.18)', fill: true, tension: 0.3, pointRadius: 3, pointBackgroundColor: PALETTE[0] }] },
      options: { ...base, scales: { x: catAxis, y: { ...axis, beginAtZero: true } } } };
  }
  const horizontal = d.type === 'hbar';
  return { type: 'bar', data: { labels, datasets: [{ label: 'Candidates', data, backgroundColor: d.id === 'funnel' ? labels.map((_, i) => PALETTE[i % PALETTE.length]) : PALETTE[0], borderRadius: 4, maxBarThickness: 38 }] },
    options: { ...base, indexAxis: horizontal ? 'y' : 'x', scales: horizontal ? { x: { ...axis, beginAtZero: true }, y: { ...catAxis, ticks: { color: col.muted, autoSkip: false } } } : { x: catAxis, y: { ...axis, beginAtZero: true } } } };
}

function dataTable(d) {
  const total = d.rows.reduce((s, r) => s + r.value, 0);
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('caption', { class: 'sr-only', text: d.title }),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Label' }), h('th', { scope: 'col', class: 'num', text: 'Count' }), d.id === 'funnel' ? null : h('th', { scope: 'col', class: 'num', text: 'Share' }))),
    h('tbody', {}, d.rows.map((r) => h('tr', {}, h('th', { scope: 'row', text: r.label }), h('td', { class: 'num', text: String(r.value) }), d.id === 'funnel' ? null : h('td', { class: 'num', text: total ? `${Math.round((r.value / total) * 100)}%` : '—' }))))));
}

// ---------------------------------------------------------------- report tables
function table(caption, headers, rows, empty = 'No records for the current filters.') {
  if (!rows.length) return emptyState({ iconName: 'list', title: caption, text: empty });
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table rp-table' },
    h('caption', { class: 'sr-only', text: caption }),
    h('thead', {}, h('tr', {}, headers.map((x) => (typeof x === 'string' ? h('th', { scope: 'col', text: x }) : h('th', { scope: 'col', class: x.cls, text: x.t }))))),
    h('tbody', {}, rows.map((cells) => h('tr', {}, cells.map((v) => (v && v.num !== undefined ? h('td', { class: 'num', text: String(v.num) }) : h('td', {}, v ?? '—'))))))));
}
const N = (v) => ({ num: v });
const avgScore = (list) => { const s = list.map(svc.score).filter((x) => x !== null); return s.length ? `${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1)} (${s.length} rated)` : 'Not rated'; };
const lastReason = (c, to) => [...(c.statusHistory || [])].reverse().find((x) => x.to === to)?.reason || '—';

function renderTables(list) {
  const ivs = svc.interviews();
  const ids = new Set(list.map((c) => c.id));
  const shortlisted = list.filter((c) => c.shortlisted);
  const final = list.filter((c) => SELECTED.includes(c.status));
  const tabs = [
    { id: 'summary', label: 'Candidate summary', render: () => table('Candidate summary', ['Candidate', 'Location', 'Experience', 'Status', 'Rating', 'Applied'],
      list.map((c) => [personCell(c), [c.location?.city, c.location?.state].filter(Boolean).join(', '), svc.experienceLabel(c.experienceLevel), statusBadge(c.status), scoreEl(c), fmtDay(c.appliedAt)])) },
    { id: 'roles', label: 'Role-wise', render: () => table('Role-wise report', ['Role', 'Category', { t: 'Applicants', cls: 'num' }, { t: 'Shortlisted', cls: 'num' }, { t: 'Interviews', cls: 'num' }, { t: 'Selected', cls: 'num' }, { t: 'Hired', cls: 'num' }, { t: 'Rejected', cls: 'num' }, { t: 'Target', cls: 'num' }],
      svc.roles({ includeArchived: true }).map((r) => { const g = list.filter((c) => c.primaryRoleId === r.id); return { r, g }; }).filter(({ r, g }) => g.length || r.hiringTarget).map(({ r, g }) => [
        r.name, svc.categoryName(r.categoryId), N(g.length), N(g.filter((c) => c.shortlisted).length), N(ivs.filter((iv) => g.some((c) => c.id === iv.candidateId) && iv.status !== 'Cancelled').length),
        N(g.filter((c) => SELECTED.includes(c.status)).length), N(g.filter((c) => c.status === 'hired').length), N(g.filter((c) => c.status === 'rejected').length), N(r.hiringTarget || '—')])) },
    { id: 'status', label: 'Status-wise', render: () => table('Status-wise report', ['Status', { t: 'Candidates', cls: 'num' }, { t: 'Share', cls: 'num' }],
      svc.settings().statuses.map((s) => { const n = list.filter((c) => c.status === s.id).length; return [statusBadge(s.id), N(n), N(list.length ? `${Math.round((n / list.length) * 100)}%` : '—')]; })) },
    { id: 'shortlisted', label: 'Shortlisted', render: () => table('Shortlisted candidates', ['Candidate', 'Status', 'Priority', 'Rating', 'Reviewer'],
      shortlisted.map((c) => [personCell(c), statusBadge(c.status), c.priority || '—', scoreEl(c), svc.reviewer(c.reviewerId)?.name || 'Unassigned'])) },
    { id: 'interviews', label: 'Interviews', render: () => table('Interviews', ['Candidate', 'When (IST)', 'Mode', 'Interviewer', 'Status', 'Interview rating'],
      ivs.filter((iv) => ids.has(iv.candidateId)).map((iv) => { const c = svc.candidate(iv.candidateId); return [c ? personCell(c) : 'Unknown candidate', fmtIST(iv.at), iv.mode, iv.interviewer || '—', iv.status, typeof iv.rating === 'number' ? `${iv.rating} / 5` : 'Not rated']; })) },
    { id: 'final', label: 'Final team', render: () => h('div', { class: 'stack' },
      h('p', { class: 'small muted', text: 'Selected, offer pending and hired candidates. Selection decisions are made by people, never automatically from ratings.' }),
      table('Final team', ['Candidate', 'Status', 'Joining date', 'Joining confirmed', 'Rating'],
        final.map((c) => [personCell(c), statusBadge(c.status), c.joining?.date ? fmtDay(c.joining.date) : 'Not set', c.joining ? (c.joining.confirmed ? 'Yes' : 'No') : '—', scoreEl(c)]))) },
    { id: 'rejected', label: 'Rejected', render: () => table('Rejected candidates', ['Candidate', 'Applied', 'Reason (internal)'],
      list.filter((c) => c.status === 'rejected').map((c) => [personCell(c), fmtDay(c.appliedAt), lastReason(c, 'rejected')])) },
    { id: 'location', label: 'Location-wise', render: () => { const m = new Map(); for (const c of list) { const k = `${locationOf(c)}${c.location?.state ? `, ${c.location.state}` : ''}`; (m.get(k) || m.set(k, []).get(k)).push(c); }
      return table('Location-wise report', ['Location', { t: 'Candidates', cls: 'num' }, { t: 'Shortlisted', cls: 'num' }, { t: 'Selected', cls: 'num' }],
        [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, g]) => [k, N(g.length), N(g.filter((c) => c.shortlisted).length), N(g.filter((c) => SELECTED.includes(c.status)).length)])); } },
    { id: 'experience', label: 'Experience-wise', render: () => table('Experience-wise report', ['Experience', { t: 'Candidates', cls: 'num' }, { t: 'Shortlisted', cls: 'num' }, 'Average rating'],
      svc.settings().experienceLevels.map((l) => { const g = list.filter((c) => c.experienceLevel === l.id); return [l.label, N(g.length), N(g.filter((c) => c.shortlisted).length), avgScore(g)]; })) },
    { id: 'review', label: 'CV & portfolio review', render: () => table('CV and portfolio review', ['Candidate', 'CV', 'CV review', { t: 'Portfolio items', cls: 'num' }, { t: 'Items rated', cls: 'num' }, { t: 'Marked impressive', cls: 'num' }, { t: 'Flagged', cls: 'num' }],
      list.map((c) => { const p = c.portfolio || []; return [personCell(c), c.cv ? c.cv.name : 'No CV', c.cv ? c.cv.reviewStatus || 'Not reviewed' : '—', N(p.length), N(p.filter((w) => typeof w.rating === 'number').length), N(p.filter((w) => w.impressive).length), N(p.filter((w) => w.flagged).length)]; })) },
  ];
  const ts = tabSet(tabs, { label: 'Report tables', initial: currentTab });
  // Remember the selected tab so it survives filter changes.
  const remember = () => { const sel = ts.el.querySelector('[role="tab"][aria-selected="true"]'); if (sel) currentTab = sel.dataset.tab; };
  ts.el.addEventListener('click', remember); ts.el.addEventListener('keyup', remember);
  tablesEl.replaceChildren(h('div', { class: 'panel-head' }, h('h2', { id: 'rp-tables-h', text: 'Report tables' })), ts.el);
}

// ---------------------------------------------------------------- export
let exportCols; let exportScope;
function exportPanel() {
  const canExport = svc.can('reports');
  exportCols = h('fieldset', { class: 'rp-cols' }, h('legend', { text: 'Columns' }),
    svc.EXPORT_COLUMNS.map(([id, label]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', value: id, checked: true }), label)));
  const all = h('button', { class: 'btn btn-xs btn-ghost', type: 'button', text: 'Select all', onclick: () => exportCols.querySelectorAll('input').forEach((x) => { x.checked = true; }) });
  const none = h('button', { class: 'btn btn-xs btn-ghost', type: 'button', text: 'Clear', onclick: () => exportCols.querySelectorAll('input').forEach((x) => { x.checked = false; }) });
  exportScope = selectEl([['filtered', 'Filtered candidates'], ['shortlisted', 'Shortlisted (within filters)'], ['final', 'Final team (within filters)']], 'filtered');
  const btn = (kind, label, iconName) => h('button', { class: `btn ${kind === 'csv' ? 'btn-primary' : 'btn-outline'}`, type: 'button', disabled: !canExport, onclick: () => doExport(kind) }, icon(iconName), label);
  return h('section', { class: 'card panel rp-export no-print', 'aria-labelledby': 'rp-export-h' },
    h('div', { class: 'panel-head' }, h('h2', { id: 'rp-export-h', text: 'Export' })),
    noticeEl('Exports contain synthetic demonstration data only. Cells that start with =, +, -, @ or a tab are prefixed so spreadsheet apps treat them as text (formula-injection protection). Every export is recorded in the activity log.', 'info', 'shield'),
    canExport ? null : noticeEl('Your demo role cannot export. Switch to Recruiter, Owner or Super Admin in the top bar.', 'warning', 'lock'),
    h('div', { class: 'rp-export-grid' },
      h('div', { class: 'stack' }, exportCols, h('div', { class: 'cluster' }, all, none)),
      h('div', { class: 'stack' }, field('Scope', exportScope), h('div', { class: 'cluster' }, btn('csv', 'Download CSV', 'download'), btn('xls', 'Download Excel', 'download'), btn('print', 'Print', 'printer')))));
}

function exportList() {
  const list = current();
  const scope = exportScope?.value || 'filtered';
  if (scope === 'shortlisted') return { list: list.filter((c) => c.shortlisted), label: 'Shortlisted candidates' };
  if (scope === 'final') return { list: list.filter((c) => SELECTED.includes(c.status)), label: 'Final team' };
  return { list, label: 'Filtered candidates' };
}

async function doExport(kind) {
  await attempt(async () => {
    if (!svc.can('reports')) throw new svc.PermissionError(`Your demo role (${svc.session()?.roleLabel || 'signed out'}) cannot export reports. Switch role in the top bar to try it.`);
    if (kind === 'print') { await svc.logExport('Report printed', current().length); window.print(); return; }
    const cols = [...exportCols.querySelectorAll('input:checked')].map((x) => x.value);
    if (!cols.length) throw new Error('Choose at least one column to export.');
    const { list, label } = exportList();
    if (!list.length) throw new Error('No candidates in this scope to export.');
    const rows = svc.exportRows(list, cols);
    const stamp = new Date(Date.now() + IST).toISOString().slice(0, 10);
    if (kind === 'csv') downloadText(toCsv(rows), `cid-demo-${stamp}.csv`, 'text/csv;charset=utf-8');
    else downloadText(toExcelXml(rows, label), `cid-demo-${stamp}.xls`, 'application/vnd.ms-excel');
    await svc.logExport(`${label} (${kind === 'csv' ? 'CSV' : 'Excel'})`, list.length);
    toast(`Exported ${list.length} synthetic record${list.length === 1 ? '' : 's'}.`);
  });
}
