// Talent directory: search, filters, sorting, grid/list, load more, saved & shortlisted views.
import { h, icon, $, append, debounce, params, plural } from './dom.js';
import { talentList, portfolioList, lookups } from './data.js';
import { store } from './demo-store.js';
import { talentCard, emptyState, modal, selectEl, noticeEl } from './ui.js';
import { hireEnquiry } from './forms.js';

const PAGE = 9;
const AVAIL_ORDER = { available: 0, soon: 1, busy: 2 };

/** Transparent relevance: name 5, category 4, headline 3, each skill/software 2, location 1. */
export function relevance(t, q, catName) {
  if (!q) return 0;
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  let score = 0;
  for (const term of terms) {
    if (t.name.toLowerCase().includes(term)) score += 5;
    if (catName(t.category).toLowerCase().includes(term) || t.extraCategories.some((c) => catName(c).toLowerCase().includes(term))) score += 4;
    if (t.headline.toLowerCase().includes(term)) score += 3;
    score += [...t.skills, ...t.software, ...t.equipment].filter((s) => s.toLowerCase().includes(term)).length * 2;
    if (t.location.toLowerCase().includes(term)) score += 1;
  }
  return score;
}

export async function init() {
  const app = $('#talent-app');
  const [talent, works, lk] = await Promise.all([talentList(), portfolioList(), lookups()]);
  const workByTalent = Object.fromEntries(works.filter((w) => w.featured).map((w) => [w.talentId, w]));
  const p = params();
  const state = {
    q: p.get('q') || '', location: p.get('location') || '', categories: new Set(p.get('category') ? [p.get('category')] : []),
    skills: new Set(), avail: new Set(), employment: new Set(), modes: new Set(), languages: new Set(),
    minExp: '', maxExp: '', portfolio: false, cv: false, sort: p.get('q') ? 'relevance' : 'featured',
    view: localStorage.getItem('cid-talent-view') || 'grid', shown: PAGE, scope: p.get('view') === 'saved' ? 'saved' : 'all',
  };

  const usedCats = [...new Set(talent.flatMap((t) => [t.category, ...t.extraCategories]))].sort((a, b) => lk.catName(a).localeCompare(lk.catName(b)));
  const skills = [...new Set(talent.flatMap((t) => t.skills))].sort();
  const cities = [...new Set(talent.map((t) => t.city))].sort();
  const langs = [...new Set(talent.flatMap((t) => t.languages))].sort();

  // ---------- filter panel ----------
  const checks = (legend, items, set, labelFn = (x) => x) => h('fieldset', {}, h('legend', { text: legend }),
    items.map((v) => { const cb = h('input', { type: 'checkbox', value: v }); cb.checked = set.has(v); cb.addEventListener('change', () => { cb.checked ? set.add(v) : set.delete(v); state.shown = PAGE; render(); }); return h('label', { class: 'check' }, cb, labelFn(v)); }));
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Name, job title or skill', value: state.q, maxlength: 80, 'aria-label': 'Search professionals' });
  search.addEventListener('input', debounce(() => { state.q = search.value.trim(); if (state.q) state.sort = 'relevance'; sortSel.value = state.sort; state.shown = PAGE; render(); }));
  const locSel = selectEl([['', 'Any location'], ...cities.map((c) => [c, c])], cities.find((c) => c.toLowerCase() === state.location.toLowerCase()) || '', { 'aria-label': 'Location' });
  if (state.location && !locSel.value) state.q = `${state.q} ${state.location}`.trim();
  locSel.addEventListener('change', () => { state.location = locSel.value; state.shown = PAGE; render(); });
  const minE = h('input', { class: 'input', type: 'number', min: 0, max: 40, placeholder: 'Min', 'aria-label': 'Minimum years of experience' });
  const maxE = h('input', { class: 'input', type: 'number', min: 0, max: 40, placeholder: 'Max', 'aria-label': 'Maximum years of experience' });
  [minE, maxE].forEach((el) => el.addEventListener('input', debounce(() => { state.minExp = minE.value; state.maxExp = maxE.value; state.shown = PAGE; render(); })));
  const flag = (label, key) => { const cb = h('input', { type: 'checkbox' }); cb.addEventListener('change', () => { state[key] = cb.checked; state.shown = PAGE; render(); }); return h('label', { class: 'check' }, cb, label); };

  const filters = h('form', { class: 'filters', 'aria-label': 'Filter professionals', onsubmit: (e) => e.preventDefault() },
    h('h2', {}, 'Filters'),
    h('div', { class: 'input-icon' }, icon('search'), search),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Location' }), locSel),
    checks('Professional category', usedCats, state.categories, lk.catName),
    checks('Availability', ['available', 'soon', 'busy'], state.avail, (v) => ({ available: 'Available now', soon: 'Available soon', busy: 'On assignment' }[v])),
    checks('Employment preference', ['freelance', 'full-time', 'part-time', 'project'], state.employment, (v) => lk.settings.employmentTypes[v]),
    checks('Work mode', ['onsite', 'remote', 'hybrid'], state.modes, (v) => lk.settings.workModes[v]),
    h('fieldset', {}, h('legend', { text: 'Experience (years)' }), h('div', { class: 'range-row' }, minE, h('span', { text: '–' }), maxE)),
    checks('Skills', skills, state.skills),
    checks('Languages', langs, state.languages),
    h('fieldset', {}, h('legend', { text: 'Profile includes' }), flag('Portfolio', 'portfolio'), flag('CV', 'cv')),
    h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => clearAll() }, icon('x'), 'Clear all filters'));

  // ---------- results area ----------
  const sortSel = selectEl([['featured', 'Featured'], ['relevance', 'Relevance to search'], ['name', 'Name (A–Z)'], ['experience', 'Experience (high–low)'], ['recent', 'Recently added'], ['availability', 'Availability']], state.sort, { 'aria-label': 'Sort professionals' });
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; render(); });
  const viewBtns = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Layout' },
    ['grid', 'list'].map((v) => h('button', { type: 'button', 'aria-pressed': String(state.view === v), dataset: { view: v }, onclick: () => { state.view = v; localStorage.setItem('cid-talent-view', v); render(); } }, icon(v === 'grid' ? 'grid' : 'list'), v === 'grid' ? 'Grid' : 'List')));
  const scopeBtns = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Show' },
    [['all', 'All'], ['saved', 'Saved'], ['shortlist', 'Shortlisted']].map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(state.scope === v), dataset: { scope: v }, onclick: () => { state.scope = v; state.shown = PAGE; render(); } }, l)));
  const count = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });
  const active = h('div', { class: 'active-filters', 'aria-label': 'Active filters' });
  const grid = h('div', { class: 'results-grid' });
  const more = h('div', { class: 'pager' });
  const filterBtn = h('button', { class: 'btn btn-sm filters-toggle', type: 'button' }, icon('sliders'), 'Filters');
  const layout = h('div', { class: 'directory section-tight' });
  // One filter panel: inline on desktop, moved into a drawer on small screens and back on close.
  filterBtn.addEventListener('click', () => {
    const m = modal({ title: 'Filter professionals', body: filters, drawer: true,
      footer: [h('button', { class: 'btn btn-primary', type: 'button', onclick: () => m.close() }, 'Show results')],
      onClose: () => layout.prepend(filters) });
  });

  app.replaceChildren(
    noticeEl('All profiles below are synthetic demonstration profiles. Contact requests are routed through CID — private contact details are never shown.', '', 'info'),
    append(layout, [filters,
      h('div', {},
        h('div', { class: 'results-bar' }, h('div', { class: 'cluster' }, filterBtn, scopeBtns, count), h('div', { class: 'cluster' }, h('label', { class: 'cluster small' }, 'Sort', sortSel), viewBtns)),
        active, grid, more)]));

  function clearAll() {
    Object.assign(state, { q: '', location: '', minExp: '', maxExp: '', portfolio: false, cv: false, shown: PAGE });
    ['categories', 'skills', 'avail', 'employment', 'modes', 'languages'].forEach((k) => state[k].clear());
    search.value = ''; locSel.value = ''; minE.value = ''; maxE.value = '';
    app.querySelectorAll('.filters input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
    render();
  }

  function filtered() {
    const s = store.get();
    let list = talent;
    if (state.scope === 'saved') list = list.filter((t) => s.savedTalent.includes(t.id));
    if (state.scope === 'shortlist') list = list.filter((t) => s.shortlist.includes(t.id));
    list = list.map((t) => ({ t, score: relevance(t, state.q, lk.catName) }));
    if (state.q) list = list.filter((x) => x.score > 0);
    list = list.filter(({ t }) =>
      (!state.location || t.city === state.location)
      && (!state.categories.size || [t.category, ...t.extraCategories].some((c) => state.categories.has(c)))
      && (!state.skills.size || [...state.skills].every((sk) => t.skills.includes(sk)))
      && (!state.avail.size || state.avail.has(t.availability.status))
      && (!state.employment.size || t.employment.some((e) => state.employment.has(e)))
      && (!state.modes.size || t.workModes.some((m) => state.modes.has(m)))
      && (!state.languages.size || [...state.languages].every((l) => t.languages.includes(l)))
      && (state.minExp === '' || t.experienceYears >= Number(state.minExp))
      && (state.maxExp === '' || t.experienceYears <= Number(state.maxExp))
      && (!state.portfolio || t.hasPortfolio) && (!state.cv || t.hasCV));
    const sorters = {
      featured: (a, b) => Number(b.t.featured) - Number(a.t.featured) || a.t.name.localeCompare(b.t.name),
      relevance: (a, b) => b.score - a.score || a.t.name.localeCompare(b.t.name),
      name: (a, b) => a.t.name.localeCompare(b.t.name),
      experience: (a, b) => b.t.experienceYears - a.t.experienceYears,
      recent: (a, b) => b.t.createdAt.localeCompare(a.t.createdAt),
      availability: (a, b) => AVAIL_ORDER[a.t.availability.status] - AVAIL_ORDER[b.t.availability.status],
    };
    return list.sort(sorters[state.sort]).map((x) => x.t);
  }

  function chip(label, onRemove) {
    return h('button', { class: 'chip is-active', type: 'button', 'aria-label': `Remove filter ${label}`, onclick: onRemove }, label, icon('x', 'icon x'));
  }

  function render() {
    const list = filtered();
    count.textContent = `${plural(list.length, 'professional')} found`;
    grid.classList.toggle('list-view', state.view === 'list');
    viewBtns.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
    scopeBtns.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === state.scope)));

    const chips = [];
    if (state.q) chips.push(chip(`“${state.q}”`, () => { state.q = ''; search.value = ''; render(); }));
    if (state.location) chips.push(chip(state.location, () => { state.location = ''; locSel.value = ''; render(); }));
    const setChips = (key, labelFn) => state[key].forEach((v) => chips.push(chip(labelFn(v), () => { state[key].delete(v); const cb = app.querySelector(`.filters input[value="${CSS.escape(v)}"]`); if (cb) cb.checked = false; render(); })));
    setChips('categories', lk.catName); setChips('skills', (v) => v); setChips('avail', (v) => v); setChips('employment', (v) => lk.settings.employmentTypes[v]); setChips('modes', (v) => lk.settings.workModes[v]); setChips('languages', (v) => v);
    if (state.minExp || state.maxExp) chips.push(chip(`${state.minExp || 0}–${state.maxExp || '∞'} yrs`, () => { state.minExp = state.maxExp = ''; minE.value = maxE.value = ''; render(); }));
    active.replaceChildren(...chips, chips.length > 1 ? h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: clearAll }, 'Clear all') : '');

    if (!list.length) {
      grid.replaceChildren(emptyState({
        iconName: state.scope === 'all' ? 'search' : 'heart',
        title: state.scope === 'all' ? 'No professionals match these filters' : state.scope === 'saved' ? 'No saved profiles yet' : 'Your shortlist is empty',
        text: state.scope === 'all' ? 'Try removing a filter or searching for a broader term.' : 'Use Save or Shortlist on any profile card to collect professionals here (stored in this browser only).',
        action: h('button', { class: 'btn btn-outline', type: 'button', onclick: () => { state.scope = 'all'; clearAll(); } }, 'Show all professionals'),
      }));
      more.replaceChildren();
      return;
    }
    grid.replaceChildren(...list.slice(0, state.shown).map((t) => talentCard(t, { catName: lk.catName, workByTalent, onHire: (x) => hireEnquiry(x, lk.catName(x.category)) })));
    more.replaceChildren(list.length > state.shown
      ? h('button', { class: 'btn btn-outline', type: 'button', onclick: () => { state.shown += PAGE; render(); } }, `Load more (${list.length - state.shown} remaining)`)
      : h('span', { class: 'small subtle', text: `Showing all ${list.length}` }));
  }
  render();
  document.addEventListener('cid:store', () => { if (state.scope !== 'all') render(); });
}
