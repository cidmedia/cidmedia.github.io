// Media production team builder: production type → roles & headcount → suggested
// professionals → assembled team → enquiry. State persists locally (demo).
import { h, icon, $, params, fmtDate, plural, clean } from './dom.js';
import { url } from './config.js';
import { talentList, lookups } from './data.js';
import { store } from './demo-store.js';
import { avatar, availability, selectEl, field, toast, demoBadge } from './ui.js';
import { openEnquiry } from './forms.js';

export async function init() {
  const app = $('#team-app');
  const [talent, lk] = await Promise.all([talentList(), lookups()]);
  const types = lk.settings.productionTypes;
  const preset = params().get('roles');
  const saved = store.get().team;
  const team = saved && !preset ? saved : {
    type: preset ? 'commercial' : types[0].id,
    roles: Object.fromEntries((preset ? preset.split(',').filter((r) => lk.cat[r]) : types[0].roles).map((r) => [r, 1])),
    members: {}, location: 'Kochi', duration: '', start: '', end: '', skills: '',
  };
  const persist = () => store.update((s) => { s.team = team; });

  const typeSel = selectEl(types.map((t) => [t.id, t.name]), team.type);
  const loc = h('input', { class: 'input', value: team.location, maxlength: 60 });
  const duration = h('input', { class: 'input', value: team.duration, placeholder: 'e.g. 5 shoot days', maxlength: 60 });
  const start = h('input', { class: 'input', type: 'date', value: team.start });
  const end = h('input', { class: 'input', type: 'date', value: team.end });
  const skills = h('input', { class: 'input', value: team.skills, placeholder: 'e.g. Food styling, Colour grading', maxlength: 200 });
  const addRole = selectEl([['', 'Add another role…'], ...Object.values(lk.cat).filter((c) => c.active).map((c) => [c.id, c.name])], '', { 'aria-label': 'Add role' });
  const rolesBox = h('div', { class: 'stack' });
  const summary = h('div', { 'aria-live': 'polite' });

  typeSel.addEventListener('change', () => {
    const t = types.find((x) => x.id === typeSel.value);
    team.type = t.id; team.roles = Object.fromEntries(t.roles.map((r) => [r, team.roles[r] || 1]));
    Object.keys(team.members).forEach((r) => { if (!team.roles[r]) delete team.members[r]; });
    persist(); render();
  });
  [[loc, 'location'], [duration, 'duration'], [start, 'start'], [end, 'end'], [skills, 'skills']].forEach(([el, key]) => el.addEventListener('change', () => { team[key] = clean(el.value, 200); persist(); render(); }));
  addRole.addEventListener('change', () => { if (addRole.value && !team.roles[addRole.value]) { team.roles[addRole.value] = 1; persist(); render(); } addRole.value = ''; });

  app.replaceChildren(h('div', { class: 'team-panel' },
    h('div', { class: 'stack' },
      h('div', { class: 'card stack' }, h('h2', { text: '1. Production details' }),
        h('div', { class: 'form-grid' }, field('Production type', typeSel), field('Location', loc), field('Project duration', duration), field('Preferred start date', start), field('Preferred end date', end), field('Key skills (optional)', skills, { hint: 'Used to highlight matching professionals.' }))),
      h('div', { class: 'card stack' }, h('div', { class: 'panel-head' }, h('h2', { text: '2. Roles, headcount & suggested professionals' }), addRole), rolesBox)),
    h('aside', { class: 'card card-glass team-summary' }, h('h2', { text: '3. Team summary' }), summary)));

  function suggestions(role) {
    const want = team.skills.toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
    return talent.filter((t) => t.category === role || t.extraCategories.includes(role))
      .map((t) => ({ t, skillHits: want.filter((w) => t.skills.some((s) => s.toLowerCase().includes(w))).length, local: t.city.toLowerCase() === team.location.toLowerCase() }))
      .sort((a, b) => (a.t.availability.status === 'busy') - (b.t.availability.status === 'busy') || b.skillHits - a.skillHits || Number(b.local) - Number(a.local));
  }

  function render() {
    rolesBox.replaceChildren(...Object.entries(team.roles).map(([role, count]) => {
      const members = team.members[role] || [];
      const sugg = suggestions(role);
      const minus = h('button', { class: 'btn btn-xs', type: 'button', 'aria-label': `Fewer ${lk.catName(role)}` }, icon('minus'));
      const plus = h('button', { class: 'btn btn-xs', type: 'button', 'aria-label': `More ${lk.catName(role)}` }, icon('plus'));
      minus.addEventListener('click', () => { team.roles[role] = Math.max(1, count - 1); team.members[role] = members.slice(0, team.roles[role]); persist(); render(); });
      plus.addEventListener('click', () => { team.roles[role] = Math.min(20, count + 1); persist(); render(); });
      return h('div', { class: 'repeater-item' },
        h('div', { class: 'panel-head', style: { 'margin-bottom': '0' } },
          h('h3', { style: { margin: 0 } }, icon(lk.cat[role]?.icon || 'user'), ` ${lk.catName(role)}`),
          h('div', { class: 'cluster' }, minus, h('span', { class: 'tnum', 'aria-live': 'polite', text: `${count} needed` }), plus,
            h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => { delete team.roles[role]; delete team.members[role]; persist(); render(); } }, icon('trash'), 'Remove role'))),
        sugg.length ? h('ul', { class: 'list' }, sugg.slice(0, 4).map(({ t, skillHits, local }) => {
          const inTeam = members.includes(t.id);
          const full = !inTeam && members.length >= count;
          return h('li', {}, avatar(t, 'avatar-sm'),
            h('div', { class: 'grow' }, h('strong', {}, h('a', { href: url(`talent-profile.html?id=${t.id}`), text: t.name })), h('span', { class: 'small muted' }, `${t.city} · ${t.experienceYears} yrs${skillHits ? ` · ${skillHits} skill match` : ''}${local ? ' · local' : ''} · `, availability(t.availability))),
            h('button', { class: `btn btn-xs ${inTeam ? 'btn-ghost' : 'btn-outline'}`, type: 'button', disabled: full || (t.availability.status === 'busy' && !inTeam), title: t.availability.status === 'busy' ? 'On assignment' : full ? 'Increase headcount to add more' : '', onclick: () => {
              team.members[role] = inTeam ? members.filter((x) => x !== t.id) : [...members, t.id];
              persist(); render(); if (!inTeam) toast(`${t.name} added to the team (demo).`);
            } }, icon(inTeam ? 'minus' : 'plus'), inTeam ? 'Remove' : 'Add'));
        })) : h('p', { class: 'small muted', text: 'No demonstration professionals in this category yet — CID would source candidates for this role.' }));
    }));

    const roles = Object.entries(team.roles);
    const headcount = roles.reduce((s, [, c]) => s + c, 0);
    const filled = roles.reduce((s, [r]) => s + (team.members[r] || []).length, 0);
    const typeName = types.find((t) => t.id === team.type)?.name;
    const lines = roles.map(([r, c]) => `${lk.catName(r)} × ${c}${(team.members[r] || []).length ? ` (selected: ${(team.members[r] || []).map((id) => talent.find((t) => t.id === id)?.name).join(', ')})` : ''}`);
    const details = `Production: ${typeName}\nLocation: ${team.location || '—'}\nDuration: ${team.duration || '—'}\nDates: ${team.start ? fmtDate(team.start) : '—'} to ${team.end ? fmtDate(team.end) : '—'}\n\nRoles:\n${lines.map((l) => `- ${l}`).join('\n')}\n\n(Selected names are demonstration profiles.)`;
    summary.replaceChildren(
      h('p', { class: 'muted small' }, `${typeName} · ${team.location || 'Location TBC'}${team.start ? ` · from ${fmtDate(team.start)}` : ''}`),
      h('div', { class: 'stat' }, h('div', { class: 'label', text: 'Team filled' }), h('div', { class: 'value tnum', text: `${filled} / ${headcount}` }), h('div', { class: 'progress' }, h('span', { style: { width: `${headcount ? (filled / headcount) * 100 : 0}%` } }))),
      h('ul', {}, roles.map(([r, c]) => h('li', {}, h('span', { text: lk.catName(r) }), h('span', { class: 'muted tnum', text: `${(team.members[r] || []).length}/${c}` })))),
      h('p', { class: 'xs subtle', text: `${plural(roles.length, 'role')}, ${plural(headcount, 'person', 'people')}. Rates are quoted by CID per project; no pricing is shown in this prototype.` }),
      h('div', { class: 'stack' },
        h('button', { class: 'btn btn-primary btn-block', type: 'button', disabled: !roles.length, onclick: () => openEnquiry({ category: 'Build a production team', subject: `Production team — ${typeName}`, details }) }, icon('send'), 'Send team enquiry to CID'),
        h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: () => { store.update((s) => { s.team = null; }); location.href = url('build-team.html'); } }, icon('refresh'), 'Start over')),
      h('div', { class: 'cluster', style: { 'margin-top': '0.6rem' } }, demoBadge('Demo builder'), h('span', { class: 'xs subtle', text: 'Saved in this browser.' })));
  }
  render();
}
