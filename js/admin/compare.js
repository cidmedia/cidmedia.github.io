// Compare candidates (admin/compare.html, ids from the comparison tray or ?ids=a,b,c).
// Up to four synthetic candidates side by side. The page never ranks or picks a "winner": the highest
// value in a numeric row gets a subtle text marker only, and ratings that are missing read "Not rated".
import { h, icon, params } from '../dom.js';
import { url } from '../config.js';
import { svc, adminUrl, detailsUrl, statusBadge, personCell, scoreEl, statusSelect, shortlistButton, compareIds, setCompare, pickCandidates, pageHead, fmtDay } from './common.js';
import { toast, attempt, emptyState, noticeEl, stars, avatar } from '../ui.js';
import { toCsv, downloadText } from '../security.js';

const MAX = 4;
const NARROW = matchMedia('(max-width: 719.98px)');
const KIND_LABEL = { video: 'Video', image: 'Image', audio: 'Audio', pdf: 'PDF', link: 'Link' };
const st = { ids: [], view: null, body: null };

const asset = (p) => (typeof p === 'string' && p && !/^[a-z][a-z0-9+.-]*:/i.test(p) && !p.startsWith('//') ? url(p) : '');
const tagsEl = (list) => (list?.length ? h('div', { class: 'tags' }, list.map((t) => h('span', { class: 'tag', text: t }))) : h('span', { class: 'subtle', text: '—' }));
const join = (v) => (Array.isArray(v) && v.length ? v.join(', ') : '—');

/** Latest interview rating (numeric) for a candidate, or null. */
function interviewRating(c) {
  const rated = svc.interviewsFor(c.id).filter((iv) => typeof iv.rating === 'number');
  return rated.length ? rated[rated.length - 1].rating : null;
}
function featuredWork(c) {
  const works = c.portfolio || [];
  return works.find((w) => w.featured && w.kind === 'image') || works.find((w) => w.kind === 'image') || works.find((w) => w.featured) || works[0] || null;
}

/**
 * Row definitions: label, cell(c) → Node|string, text(c) → CSV string, num(c) → number|null for the
 * "highest" marker (numeric rows only).
 */
function rows() {
  const crit = svc.settings().ratingCriteria;
  const critRows = crit.map((k) => {
    const val = (c) => (typeof c.rating?.criteria?.[k.id] === 'number' ? c.rating.criteria[k.id] : null);
    return { label: `${k.label} (weight ${k.weight})`, cell: (c) => stars(val(c), { label: k.label }), text: (c) => val(c) ?? 'Not rated', num: val };
  });
  return [
    { label: 'Primary role', cell: (c) => h('span', {}, svc.roleName(c.primaryRoleId), (c.additionalRoleIds || []).length ? h('span', { class: 'xs subtle cmp-block', text: `Also: ${c.additionalRoleIds.map(svc.roleName).join(', ')}` }) : null), text: (c) => [svc.roleName(c.primaryRoleId), ...(c.additionalRoleIds || []).map(svc.roleName)].join('; ') },
    { label: 'Status', cell: (c) => statusBadge(c.status), text: (c) => svc.statusLabel(c.status) },
    { label: 'Experience', cell: (c) => `${svc.experienceLabel(c.experienceLevel)} · ${c.years || 0} year(s)`, text: (c) => `${svc.experienceLabel(c.experienceLevel)} (${c.years || 0} years)`, num: (c) => c.years || 0 },
    { label: 'Location', cell: (c) => [c.location?.city, c.location?.district, c.location?.state].filter(Boolean).join(', ') || '—', text: (c) => [c.location?.city, c.location?.district, c.location?.state].filter(Boolean).join(', ') },
    { label: 'Availability', cell: (c) => c.availability || '—', text: (c) => c.availability || '' },
    { label: 'Languages', cell: (c) => join(c.languages), text: (c) => c.languages || [] },
    { label: 'Weighted rating', cell: (c) => h('span', { class: 'cmp-score' }, scoreEl(c), h('span', { class: 'xs subtle cmp-block', text: `${svc.ratedCount(c)} of ${crit.length} criteria rated` })), text: (c) => svc.score(c) ?? 'Not rated', num: (c) => svc.score(c) },
    ...critRows,
    { label: 'Skills', cell: (c) => tagsEl(c.skills), text: (c) => c.skills || [] },
    { label: 'Software', cell: (c) => tagsEl(c.software), text: (c) => c.software || [] },
    { label: 'Portfolio', cell: (c) => h('span', {}, `${(c.portfolio || []).length} item(s)`, h('span', { class: 'xs subtle cmp-block', text: svc.portfolioKinds(c).map((k) => KIND_LABEL[k] || k).join(', ') || 'None' })), text: (c) => `${(c.portfolio || []).length} (${svc.portfolioKinds(c).join(', ')})`, num: (c) => (c.portfolio || []).length },
    { label: 'Featured work', cell: featuredCell, text: (c) => featuredWork(c)?.title || 'None' },
    { label: 'CV', cell: (c) => (c.cv ? h('span', {}, 'Yes', h('span', { class: 'xs subtle cmp-block', text: c.cv.reviewStatus || 'Not reviewed' })) : 'No'), text: (c) => (c.cv ? `Yes (${c.cv.reviewStatus || 'Not reviewed'})` : 'No') },
    { label: 'Interview rating', cell: (c) => stars(interviewRating(c), { label: 'Interview rating' }), text: (c) => interviewRating(c) ?? 'Not rated', num: interviewRating },
    { label: 'Tags', cell: (c) => tagsEl(c.tags), text: (c) => c.tags || [] },
    { label: 'Source', cell: (c) => c.source || '—', text: (c) => c.source || '' },
    { label: 'Applied', cell: (c) => fmtDay(c.appliedAt), text: (c) => fmtDay(c.appliedAt) },
  ];
}

function featuredCell(c) {
  const w = featuredWork(c);
  if (!w) return h('span', { class: 'subtle', text: 'None' });
  const src = w.kind === 'image' ? asset(w.thumb || w.src) : '';
  return h('a', { class: 'cmp-feat', href: detailsUrl(c.id, 'portfolio') },
    src ? h('img', { src, alt: '', loading: 'lazy', decoding: 'async' }) : null,
    h('span', { class: 'xs' }, w.title || 'Untitled', h('span', { class: 'subtle', text: ` · ${KIND_LABEL[w.kind] || w.kind}` })),
    h('span', { class: 'sr-only', text: ` (open ${c.name}'s portfolio)` }));
}

/** Indices of candidates holding the highest value in a numeric row (none when fewer than two values or all equal). */
function highest(row, list) {
  if (!row.num) return new Set();
  const vals = list.map((c) => row.num(c));
  const nums = vals.filter((v) => typeof v === 'number');
  if (nums.length < 2) return new Set();
  const max = Math.max(...nums);
  if (nums.every((v) => v === max)) return new Set();
  return new Set(vals.map((v, i) => (v === max ? i : -1)).filter((i) => i >= 0));
}
const marker = () => h('span', { class: 'cmp-high' }, icon('arrow-up'), 'Highest');

// ------------------------------------------------------------------ page
export async function init({ view }) {
  st.view = view;
  const fromUrl = (params().get('ids') || '').split(',').map((s) => s.trim()).filter(Boolean);
  st.ids = (fromUrl.length ? fromUrl : compareIds()).filter((id, i, a) => a.indexOf(id) === i && svc.candidate(id)).slice(0, MAX);
  setCompare(st.ids);
  st.body = h('div', { class: 'cmp-body' });
  view.replaceChildren(
    pageHead('Compare candidates', 'Up to four synthetic candidates side by side.', []),
    st.body);
  NARROW.addEventListener('change', render);
  document.addEventListener('cid:compare', () => {
    const next = compareIds();
    if (next.join() !== st.ids.join()) { st.ids = next.filter((id) => svc.candidate(id)); render(); }
  });
  render();
}

function setIds(ids) {
  st.ids = ids.slice(0, MAX);
  setCompare(st.ids); // dispatches cid:compare; the listener sees no difference and skips
  render();
}

function syncUrl() {
  try { history.replaceState(null, '', adminUrl('compare.html', st.ids.length ? { ids: st.ids.join(',') } : undefined)); } catch { /* ignore */ }
}

async function addCandidates() {
  const room = MAX - st.ids.length;
  if (room <= 0) { toast('You can compare up to four candidates. Remove one first.', 'warning'); return; }
  const picked = await pickCandidates({ title: `Add up to ${room} candidate${room === 1 ? '' : 's'} to compare`, exclude: st.ids, max: room });
  if (picked.length) { setIds([...st.ids, ...picked]); toast(`${picked.length} candidate${picked.length === 1 ? '' : 's'} added to the comparison.`, 'info'); }
}

function exportCsv(list) {
  const defs = rows();
  const out = [
    ['Field', ...list.map((c) => `${c.name} (${c.ref})`)],
    ...defs.map((r) => [r.label, ...list.map((c) => r.text(c))]),
    ['Synthetic record', ...list.map(() => 'Yes')],
    [],
    ['Note', 'Synthetic demonstration data. Comparison supports human judgement and does not rank or select candidates. Missing ratings are "Not rated", not zero.'],
  ];
  downloadText(toCsv(out), `cid-candidate-comparison-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
  attempt(() => svc.logExport('Candidate comparison (CSV)', list.length));
  toast('Comparison exported as CSV.');
}

function render() {
  const list = st.ids.map((id) => svc.candidate(id)).filter(Boolean);
  if (list.length !== st.ids.length) { st.ids = list.map((c) => c.id); setCompare(st.ids); }
  syncUrl();
  const canExport = svc.can('reports');

  const addBtn = h('button', { class: 'btn btn-sm btn-primary', type: 'button', disabled: list.length >= MAX, title: list.length >= MAX ? 'Comparison is full (four candidates)' : '' }, icon('user-plus'), 'Add candidate');
  addBtn.addEventListener('click', addCandidates);
  const clearBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !list.length }, icon('x'), 'Clear all');
  clearBtn.addEventListener('click', () => { setIds([]); toast('Comparison cleared.', 'info'); });
  const csvBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !list.length || !canExport, title: canExport ? '' : 'Your demo role cannot export data' }, icon('download'), 'Export CSV');
  csvBtn.addEventListener('click', () => exportCsv(list));
  const printBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !list.length, onclick: () => window.print() }, icon('printer'), 'Print');

  const toolbar = h('div', { class: 'toolbar cmp-toolbar no-print', role: 'group', 'aria-label': 'Comparison actions' },
    h('p', { class: 'small cmp-count', 'aria-live': 'polite', text: `${list.length} of ${MAX} candidates selected` }), addBtn, clearBtn, csvBtn, printBtn);

  if (!list.length) {
    st.body.replaceChildren(toolbar, emptyState({
      iconName: 'git-compare', title: 'No candidates to compare yet',
      text: 'On the All candidates page, choose “Compare” for up to four candidates, or add them here. The comparison is kept for this browser tab.',
      action: h('div', { class: 'cluster cmp-empty-actions' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: addCandidates }, icon('user-plus'), 'Add candidates'),
        h('a', { class: 'btn btn-ghost', href: adminUrl('candidates.html') }, icon('users'), 'Go to all candidates')),
    }));
    return;
  }

  st.body.replaceChildren(
    toolbar,
    noticeEl('This comparison supports human judgement. It does not rank or select candidates. “Highest” marks the top value in a numeric row only; missing ratings are shown as “Not rated”, never as zero. All records are synthetic.', 'info', 'scale'),
    NARROW.matches ? cards(list) : table(list));
}

function actions(c) {
  const remove = h('button', { class: 'btn btn-xs btn-ghost', type: 'button', 'aria-label': `Remove ${c.name} from comparison` }, icon('x'), 'Remove');
  remove.addEventListener('click', () => { setIds(st.ids.filter((x) => x !== c.id)); toast(`${c.name} removed from the comparison.`, 'info'); });
  return h('div', { class: 'cmp-actions' },
    h('a', { class: 'btn btn-xs btn-outline', href: detailsUrl(c.id) }, icon('eye'), 'Open details', h('span', { class: 'sr-only', text: ` for ${c.name}` })),
    shortlistButton(c, render),
    statusSelect(c, render),
    remove);
}

function table(list) {
  const defs = rows();
  return h('div', { class: 'table-wrap cmp-wrap' },
    h('table', { class: 'table cmp-table' },
      h('caption', { class: 'sr-only', text: `Comparison of ${list.length} candidates` }),
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col', class: 'cmp-label' }, 'Candidate'),
        list.map((c) => h('th', { scope: 'col', class: 'cmp-col' }, personCell(c, { sub: c.ref }))))),
      h('tbody', {},
        defs.map((r) => {
          const hi = highest(r, list);
          return h('tr', {}, h('th', { scope: 'row', class: 'cmp-label' }, r.label),
            list.map((c, i) => h('td', {}, r.cell(c), hi.has(i) ? marker() : null)));
        }),
        h('tr', { class: 'no-print' }, h('th', { scope: 'row', class: 'cmp-label' }, 'Actions'), list.map((c) => h('td', {}, actions(c)))))));
}

function cards(list) {
  const defs = rows();
  const his = defs.map((r) => highest(r, list));
  return h('ul', { class: 'cmp-cards', 'aria-label': 'Compared candidates' }, list.map((c, i) => h('li', { class: 'card cmp-card' },
    h('div', { class: 'cmp-card-head' }, avatar(c.name, 'avatar-sm'),
      h('div', { class: 'person-text' }, h('h2', { class: 'cmp-card-name' }, h('a', { href: detailsUrl(c.id), text: c.name })), h('span', { class: 'xs subtle', text: c.ref }))),
    h('dl', { class: 'cmp-dl' }, defs.map((r, ri) => h('div', {}, h('dt', { text: r.label }), h('dd', {}, r.cell(c), his[ri].has(i) ? marker() : null)))),
    h('div', { class: 'no-print' }, actions(c)))));
}
