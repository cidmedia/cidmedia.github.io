// Candidate comparison (up to four) with transparent, optional skill matching.
import { h, icon, $, debounce } from './dom.js';
import { url } from './config.js';
import { talentList, portfolioList, lookups } from './data.js';
import { store } from './demo-store.js';
import { avatar, availability, emptyState, selectEl, saveButton, noticeEl, demoBadge } from './ui.js';
import { skillMatch } from './recruit-core.js';

export async function init() {
  const app = $('#compare-app');
  const [talent, works, lk] = await Promise.all([talentList(), portfolioList(), lookups()]);
  const reqInput = h('input', { class: 'input', placeholder: 'e.g. Colour grading, DaVinci Resolve, Storytelling', maxlength: 300, 'aria-describedby': 'match-help' });
  const adder = selectEl([['', 'Add a professional…'], ...talent.map((t) => [t.id, `${t.name} — ${lk.catName(t.category)}`])], '', { 'aria-label': 'Add a professional to compare' });
  const table = h('div');
  adder.addEventListener('change', () => { if (adder.value) { store.toggle('compare', adder.value, 4); adder.value = ''; } });
  reqInput.addEventListener('input', debounce(render, 250));

  app.replaceChildren(
    h('div', { class: 'card stack' },
      h('div', { class: 'form-grid' },
        h('div', { class: 'field' }, h('label', { for: 'cmp-add', text: 'Professionals (up to 4)' }), Object.assign(adder, { id: 'cmp-add' })),
        h('div', { class: 'field' }, h('label', { for: 'cmp-req', text: 'Required skills for matching (optional)' }), Object.assign(reqInput, { id: 'cmp-req' }),
          h('span', { class: 'hint', id: 'match-help', text: 'Comma-separated. Match % = required skills the professional lists ÷ number of required skills. Skills, software and equipment all count.' })))),
    h('div', { class: 'section-tight' }, table));

  function render() {
    const ids = store.get().compare;
    const people = ids.map((id) => talent.find((t) => t.id === id)).filter(Boolean);
    adder.disabled = people.length >= 4;
    if (!people.length) {
      table.replaceChildren(emptyState({ iconName: 'git-compare', title: 'No professionals selected', text: 'Use Compare on any talent card, or add someone above.', action: h('a', { class: 'btn btn-primary', href: url('talent.html') }, 'Discover talent') }));
      return;
    }
    const required = reqInput.value.split(',').map((s) => s.trim()).filter(Boolean);
    const rows = [
      ['Professional category', (t) => [t.category, ...t.extraCategories].map(lk.catName).join(', ')],
      ['Experience', (t) => `${t.experienceYears} years`],
      ['Location', (t) => t.location],
      ['Availability', (t) => availability(t.availability)],
      ['Skills', (t) => h('div', { class: 'tags' }, t.skills.map((s) => h('span', { class: `tag ${required.some((r) => r.toLowerCase() === s.toLowerCase()) ? 'badge-gold' : ''}`, text: s })))],
      ['Software', (t) => t.software.join(', ') || '—'],
      ['Equipment', (t) => t.equipment.join(', ') || '—'],
      ['Portfolio works', (t) => { const w = works.filter((x) => x.talentId === t.id); return h('span', {}, `${w.length} works`, w[0] ? h('br') : '', w[0] ? h('span', { class: 'small muted', text: `Best: ${w.find((x) => x.featured)?.title || w[0].title}` }) : ''); }],
      ['CV available', (t) => (t.hasCV ? 'Yes (sample)' : 'No')],
      ['Employment preference', (t) => t.employment.map((e) => lk.settings.employmentTypes[e]).join(', ')],
      ['Work mode', (t) => t.workModes.map((m) => lk.settings.workModes[m]).join(', ')],
      ['Languages', (t) => t.languages.join(', ')],
    ];
    if (required.length) rows.unshift(['Skill match', (t) => {
      const m = skillMatch(t, required);
      return h('div', {}, h('strong', { class: 'tnum', text: `${m.percent}%` }), h('div', { class: 'small muted', text: `${m.matched.length} of ${m.total} required` }),
        h('div', { class: 'progress', style: { margin: '0.4rem 0' } }, h('span', { style: { width: `${m.percent}%` } })),
        m.missing.length ? h('div', { class: 'xs subtle', text: `Missing: ${m.missing.join(', ')}` }) : null);
    }]);
    table.replaceChildren(
      noticeEl('Comparison uses demonstration profiles only. No AI or hidden suitability scoring is used.', '', 'info'),
      h('div', { class: 'table-wrap', style: { 'margin-top': '1rem' } }, h('table', { class: 'table compare-table' },
        h('caption', { class: 'sr-only', text: 'Candidate comparison' }),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Criteria' }), people.map((t) => h('th', { scope: 'col' },
          h('div', { class: 'cluster', style: { 'flex-wrap': 'nowrap', 'text-transform': 'none', 'letter-spacing': '0' } }, avatar(t, 'avatar-sm'), h('div', {}, h('a', { href: url(`talent-profile.html?id=${t.id}`), text: t.name, style: { color: 'var(--text)', 'font-size': '0.9rem' } }), h('br'), demoBadge('Demo')))
        )))),
        h('tbody', {},
          rows.map(([label, fn]) => h('tr', {}, h('th', { scope: 'row', text: label }), people.map((t) => { const v = fn(t); return h('td', {}, v); }))),
          h('tr', {}, h('th', { scope: 'row', text: 'Actions' }), people.map((t) => h('td', {}, h('div', { class: 'cluster' },
            saveButton('shortlist', t.id, { label: 'Shortlist', savedLabel: 'Shortlisted', iconName: 'bookmark' }),
            h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => store.toggle('compare', t.id) }, icon('x'), 'Remove')))))))));
  }
  render();
  document.addEventListener('cid:store', render);
}
