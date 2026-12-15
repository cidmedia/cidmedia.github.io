// Demo centre (role switcher, state summary, reset) and dashboard/settings.html.
import { h, icon, $, fmtDate } from './dom.js';
import { url } from './config.js';
import { store } from './demo-store.js';
import { ROLES, roleLabel } from './navigation.js';
import { confirmDialog, toast, noticeEl, selectEl, field, downloadJson } from './ui.js';

const ROLE_INFO = {
  guest: ['eye', 'Browse talent, portfolios, jobs and founder pages.', [['talent.html', 'Discover talent'], ['jobs.html', 'Jobs & projects'], ['portfolios.html', 'Portfolios']]],
  professional: ['user', 'Manage a profile, CV, best works and applications.', [['dashboard/professional.html', 'Professional dashboard'], ['dashboard/cv.html', 'CV builder'], ['dashboard/portfolio.html', 'Portfolio manager']]],
  employer: ['building', 'Post jobs, review candidates, run the pipeline and build teams.', [['dashboard/employer.html', 'Employer dashboard'], ['dashboard/candidates.html', 'Candidates'], ['build-team.html', 'Team builder']]],
  recruiter: ['user-check', 'Coordinate recruitment, shortlists, interviews and assignments.', [['dashboard/recruitment.html', 'Recruitment board'], ['dashboard/workforce.html', 'Workforce'], ['dashboard/talent-management.html', 'Talent management']]],
  admin: ['shield', 'Run the whole network: verification, portfolios, clients and platform content.', [['dashboard/admin.html', 'Admin dashboard'], ['dashboard/talent-management.html', 'Talent management'], ['dashboard/settings.html', 'Platform settings']]],
};

export async function init(page) {
  const app = $(page === 'dash-settings' ? '#dash-app' : '#demo-app');
  const dynamic = h('div');
  app.replaceChildren(
    page === 'dash-settings' ? h('div', { class: 'dash-head' }, h('div', {}, h('h1', { text: 'Settings' }), h('p', { text: 'Account preferences and demo controls. All values are stored only in this browser.' }))) : '',
    noticeEl('Demo Mode replaces sign-in for this prototype. Roles are switched freely and are NOT a security boundary — the production platform will use secure authentication, MFA and server-side role-based access control.', 'warning', 'lock'),
    page === 'dash-settings' ? settingsPanel(store.get()) : '',
    dynamic);
  // Only the role cards and stats re-render, so focus in the settings form is never lost.
  const render = () => {
    const s = store.get();
    const stats = [['Saved profiles', s.savedTalent.length], ['Shortlisted', s.shortlist.length], ['Comparing', s.compare.length], ['Saved jobs', s.savedJobs.length], ['Demo applications', s.applicationsAdded.length], ['Pipeline changes', Object.keys(s.applicationOverrides).length]];
    const roleCards = h('div', { class: 'feature-grid' }, ROLES.map(([id, label]) => {
      const [ic, text, links] = ROLE_INFO[id];
      const active = s.role === id;
      return h('article', { class: `card stack ${active ? 'card-glass' : ''}`, style: active ? { 'border-color': 'var(--gold)' } : {} },
        h('span', { class: 'si' }, icon(ic)), h('h3', {}, label, active ? h('span', { class: 'badge badge-gold', style: { 'margin-left': '0.5rem' }, text: 'Current' }) : ''),
        h('p', { class: 'muted small', text }),
        h('button', { class: `btn btn-sm ${active ? 'btn-ghost' : 'btn-primary'}`, type: 'button', disabled: active, onclick: () => { store.setRole(id); toast(`Viewing as ${label} (demo).`, 'info'); } }, active ? 'Active role' : `Switch to ${label}`),
        h('ul', { class: 'list' }, links.map(([href, l]) => h('li', {}, h('a', { href: url(href), text: l }), icon('arrow-right')))));
    }));
    dynamic.replaceChildren(
      h('h2', { class: 'section-tight', style: { 'padding-bottom': '0' }, text: 'Demonstration roles' }),
      roleCards,
      h('div', { class: 'section-tight' }, h('h2', { text: 'Your demo data in this browser' }),
        h('div', { class: 'stat-grid' }, stats.map(([l, v]) => h('div', { class: 'stat' }, h('div', { class: 'label', text: l }), h('div', { class: 'value', text: String(v) })))),
        h('div', { class: 'cluster' },
          h('button', { class: 'btn btn-danger', type: 'button', onclick: async () => { if (await confirmDialog({ title: 'Reset all demo data?', text: 'Clears saved profiles, demo applications, pipeline moves, edits and settings in this browser.', confirmLabel: 'Reset demo data', danger: true })) { store.reset(); toast('Demo data reset.'); } } }, icon('refresh'), 'Reset demo data'),
          h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => downloadJson(store.get(), 'cid-demo-state.json') }, icon('download'), 'Export demo state (JSON)')),
        s.activity.length ? h('div', { class: 'panel', style: { 'margin-top': '1rem' } }, h('h3', { text: 'Recent demo activity' }), h('ul', { class: 'list' }, s.activity.slice(0, 10).map((a) => h('li', {}, h('span', { class: 'grow', text: a.text }), h('span', { class: 'xs subtle', text: fmtDate(a.at) }))))) : null));
  };
  render();
  store.subscribe(render);
}

function settingsPanel(s) {
  const vis = selectEl([['public', 'Public'], ['registered-employers', 'Registered employers'], ['cid-recruiters', 'CID recruiters only'], ['private', 'Private'], ['consent', 'Shared by explicit consent']], s.settings.profileVisibility);
  const cvVis = selectEl([['public', 'Public'], ['registered-employers', 'Registered employers'], ['cid-recruiters', 'CID recruiters only'], ['private', 'Private'], ['consent', 'Shared by explicit consent']], s.settings.cvVisibility);
  const check = (key, label) => { const cb = h('input', { type: 'checkbox' }); cb.checked = !!s.settings[key]; cb.addEventListener('change', () => store.update((st) => { st.settings[key] = cb.checked; })); return h('label', { class: 'check' }, cb, label); };
  vis.addEventListener('change', () => store.update((st) => { st.settings.profileVisibility = vis.value; }));
  cvVis.addEventListener('change', () => store.update((st) => { st.settings.cvVisibility = cvVis.value; }));
  return h('div', { class: 'panel-grid section-tight' },
    h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', { text: 'Privacy (simulated)' })),
      h('div', { class: 'stack' }, field('Profile visibility', vis), field('CV visibility', cvVis),
        h('p', { class: 'xs subtle', text: 'These options are simulated and do not enforce security in Phase 1.' }))),
    h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', { text: 'Notifications (simulated)' })),
      h('div', { class: 'stack' }, check('emailAlerts', 'Email alerts for application updates'), check('jobAlerts', 'Recommended job alerts'),
        h('p', { class: 'xs subtle', text: 'No emails are sent by the prototype.' }))),
    h('section', { class: 'panel w12' }, h('div', { class: 'panel-head' }, h('h2', { text: 'Account (demo)' })),
      h('p', { class: 'muted small', text: `Signed in as: ${roleLabel(s.role)} (demo role — no password, no account). Password, MFA and session management will be provided by the production authentication service.` })));
}
