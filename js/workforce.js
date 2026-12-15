// Workforce management (demo): availability, project teams, assignment calendar and
// automatic double-booking (conflict) detection.
import { h, icon, $, fmtDate, plural, uid } from './dom.js';
import { url } from './config.js';
import { talentList, lookups, load } from './data.js';
import { store } from './demo-store.js';
import { statusBadge, emptyState, toast, field, selectEl, modal, avatar, availability, noticeEl } from './ui.js';
import { head, stat, panel, gate, tableEl } from './dash-core.js';

const ROLES = ['admin', 'recruiter'];
const overlaps = (a, b) => a.start <= b.end && b.start <= a.end;

export function findConflicts(assignments) {
  const out = new Set();
  const live = assignments.filter((a) => a.status !== 'completed');
  for (let i = 0; i < live.length; i += 1) for (let j = i + 1; j < live.length; j += 1) {
    if (live[i].talentId === live[j].talentId && overlaps(live[i], live[j])) { out.add(live[i].id); out.add(live[j].id); }
  }
  return out;
}

export async function init() {
  const app = $('#dash-app');
  const lk = await lookups();
  let month = null;
  let filter = '';
  const render = async () => {
    const [talent, pj, employers] = await Promise.all([talentList({ includeInactive: true }), load('projects'), load('employers')]);
    const assignments = [...pj.assignments, ...store.get().assignmentsAdded];
    const conflicts = findConflicts(assignments);
    const person = (id) => talent.find((t) => t.id === id);
    const project = (id) => pj.projects.find((p) => p.id === id);
    const assignedNow = new Set(assignments.filter((a) => a.status === 'active').map((a) => a.talentId));

    if (!month) {
      const now = new Date();
      const hasNow = assignments.some((a) => a.start.slice(0, 7) <= now.toISOString().slice(0, 7) && a.end.slice(0, 7) >= now.toISOString().slice(0, 7));
      month = hasNow ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(2026, 11, 1);
    }
    const calendar = buildCalendar(month, assignments, conflicts, person, project);
    const list = assignments.filter((a) => !filter || (filter === 'conflict' ? conflicts.has(a.id) : a.status === filter));

    app.replaceChildren(
      head('Workforce management', 'Who is available, who is assigned where, and where bookings clash.',
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => assign(talent, pj.projects, assignments) }, icon('plus'), 'Assign professional')),
      h('div', { class: 'stat-grid' },
        stat('Available professionals', talent.filter((t) => t.active !== false && t.availability.status === 'available' && !assignedNow.has(t.id)).length, 'user-check'),
        stat('Assigned now', assignedNow.size, 'users'),
        stat('Upcoming assignments', assignments.filter((a) => a.status === 'upcoming').length, 'calendar'),
        stat('Active assignments', assignments.filter((a) => a.status === 'active').length, 'clapperboard'),
        stat('Completed', assignments.filter((a) => a.status === 'completed').length, 'check-circle'),
        stat('Assignments in conflict', conflicts.size, 'alert')),
      conflicts.size ? noticeEl(`Assignment conflict: ${[...new Set([...conflicts].map((id) => person(assignments.find((a) => a.id === id).talentId)?.name))].join(', ')} ${conflicts.size > 2 ? 'are' : 'is'} double-booked on overlapping dates. Review the highlighted assignments below.`, 'warning', 'alert') : null,
      h('div', { class: 'panel-grid', style: { 'margin-top': '1rem' } },
        panel(`Availability calendar — ${month.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`, calendar, 'w12', h('div', { class: 'cluster' },
          h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'Previous month', onclick: () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); render(); } }, icon('chevron-left')),
          h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'Next month', onclick: () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); render(); } }, icon('chevron-right')))),
        panel('Project teams', h('div', { class: 'stack' }, pj.projects.map((p) => {
          const members = assignments.filter((a) => a.projectId === p.id);
          return h('div', { class: 'repeater-item' },
            h('div', { class: 'panel-head', style: { 'margin-bottom': 0 } }, h('div', {}, h('strong', { text: p.name }), h('div', { class: 'small muted', text: `${p.type} · ${employers.find((e) => e.id === p.clientId)?.displayName} · ${fmtDate(p.start)} – ${fmtDate(p.end)}` })), statusBadge(p.status)),
            h('div', { class: 'cluster' }, members.map((a) => { const t = person(a.talentId); return t ? h('a', { class: `chip ${conflicts.has(a.id) ? 'is-active' : ''}`, href: url(`talent-profile.html?id=${t.id}`), title: conflicts.has(a.id) ? 'Conflict' : '' }, avatar(t, 'avatar-sm'), `${t.name.split(' ')[0]} · ${a.role}`) : ''; })));
        })), 'w6'),
        panel('Available now', h('ul', { class: 'list' }, talent.filter((t) => t.active !== false && t.availability.status !== 'busy' && !assignedNow.has(t.id)).slice(0, 8).map((t) => h('li', {}, avatar(t, 'avatar-sm'),
          h('div', { class: 'grow' }, h('strong', { text: t.name }), h('span', { class: 'small muted', text: `${lk.catName(t.category)} · ${t.city}` })), availability(t.availability)))), 'w6'),
        panel('Assignments', h('div', { class: 'stack' },
          (() => { const sel = selectEl([['', 'All'], ['upcoming', 'Upcoming'], ['active', 'Active'], ['completed', 'Completed'], ['conflict', 'Conflicts only']], filter, { 'aria-label': 'Filter assignments' }); sel.addEventListener('change', () => { filter = sel.value; render(); }); return h('div', { class: 'toolbar' }, sel, h('span', { class: 'small muted', text: plural(list.length, 'assignment') })); })(),
          tableEl(['Professional', 'Role', 'Project', 'Dates', 'Status', ''], list.map((a) => { const t = person(a.talentId); const p = project(a.projectId); return h('tr', {},
            h('td', {}, t ? h('div', { class: 'cell-person' }, avatar(t, 'avatar-sm'), h('span', { text: t.name })) : '—'), h('td', { text: a.role }), h('td', { text: p?.name || '—' }),
            h('td', { text: `${fmtDate(a.start)} – ${fmtDate(a.end)}` }), h('td', {}, conflicts.has(a.id) ? statusBadge('rejected', 'Conflict') : statusBadge(a.status)),
            h('td', {}, a.local ? h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => { store.update((s) => { s.assignmentsAdded = s.assignmentsAdded.filter((x) => x.id !== a.id); }); toast('Assignment removed (demo).'); } }, icon('trash'), 'Remove') : h('span', { class: 'xs subtle', text: 'Seed data' }))); }), 'Assignments')), 'w12')));
  };
  gate(app, ROLES, render);
  store.subscribe(() => { if (ROLES.includes(store.role()) && !document.querySelector('dialog[open]')) render(); });
}

function buildCalendar(month, assignments, conflicts, person, project) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday first
  const days = [];
  for (let i = -startOffset; i < 42 - startOffset; i += 1) days.push(new Date(month.getFullYear(), month.getMonth(), 1 + i));
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayIso = iso(new Date());
  return h('div', { class: 'calendar', role: 'grid', 'aria-label': 'Assignment calendar' },
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('div', { class: 'dow', role: 'columnheader', text: d })),
    days.map((d) => {
      const di = iso(d);
      const evs = assignments.filter((a) => a.start <= di && a.end >= di);
      return h('div', { class: `day ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${di === todayIso ? 'today' : ''}`, role: 'gridcell', 'aria-label': `${fmtDate(di)}: ${evs.length} assignments` },
        h('span', { class: 'n', text: String(d.getDate()) }),
        evs.slice(0, 3).map((a) => h('span', { class: `ev ${conflicts.has(a.id) ? 'conflict' : a.status === 'completed' ? 'done' : ''}`, title: `${person(a.talentId)?.name} — ${a.role}, ${project(a.projectId)?.name}`, text: `${person(a.talentId)?.name.split(' ')[0]} · ${a.role}` })),
        evs.length > 3 ? h('span', { class: 'xs subtle', text: `+${evs.length - 3} more` }) : null);
    }));
}

function assign(talent, projects, assignments) {
  const projSel = selectEl(projects.filter((p) => p.status !== 'completed').map((p) => [p.id, p.name]));
  const talentSel = selectEl(talent.filter((t) => t.active !== false).map((t) => [t.id, t.name]));
  const role = h('input', { class: 'input', maxlength: 60, value: 'Crew member' });
  const p0 = projects.find((p) => p.id === projSel.value);
  const start = h('input', { class: 'input', type: 'date', value: p0?.start });
  const end = h('input', { class: 'input', type: 'date', value: p0?.end });
  projSel.addEventListener('change', () => { const p = projects.find((x) => x.id === projSel.value); start.value = p.start; end.value = p.end; });
  const warn = h('div', { 'aria-live': 'polite' });
  const check = () => {
    const clash = assignments.filter((a) => a.talentId === talentSel.value && a.status !== 'completed' && overlaps(a, { start: start.value, end: end.value }));
    warn.replaceChildren(clash.length ? noticeEl(`Conflict: already assigned on overlapping dates (${clash.map((a) => `${fmtDate(a.start)}–${fmtDate(a.end)}`).join(', ')}). You can still save to see how conflicts are flagged.`, 'warning', 'alert') : '');
  };
  [talentSel, start, end, projSel].forEach((el) => el.addEventListener('change', check));
  const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save assignment');
  const m = modal({ title: 'Assign professional', label: 'Workforce (demo)', body: h('div', { class: 'stack' }, h('div', { class: 'form-grid' }, field('Project', projSel), field('Professional', talentSel), field('Role', role), field('Start', start), field('End', end)), warn), footer: [save] });
  check();
  save.addEventListener('click', () => {
    if (!start.value || !end.value || end.value < start.value) { toast('Choose a valid date range.', 'error'); return; }
    const p = projects.find((x) => x.id === projSel.value);
    store.update((s) => { s.assignmentsAdded.push({ id: uid('as'), demo: true, local: true, projectId: p.id, talentId: talentSel.value, role: role.value.trim().slice(0, 60) || 'Crew member', start: start.value, end: end.value, status: p.status }); });
    store.log(`Assigned ${talent.find((t) => t.id === talentSel.value)?.name} to ${p.name}`);
    m.close(); toast('Assignment saved (demo).');
  });
}
