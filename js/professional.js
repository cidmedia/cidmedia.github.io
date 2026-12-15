// Media professional dashboard: overview, profile editor, applications.
import { h, icon, $, fmtDate, plural, clean } from './dom.js';
import { url } from './config.js';
import { talentById, jobList, applicationList, portfolioList, lookups, load } from './data.js';
import { store } from './demo-store.js';
import { statusBadge, emptyState, toast, field, selectEl, noticeEl, confirmDialog } from './ui.js';
import { head, stat, panel, gate, tableEl } from './dash-core.js';
import { proStatus, skillMatch } from './recruit-core.js';

const ROLES = ['professional', 'admin'];

export async function init(page) {
  const app = $('#dash-app');
  const lk = await lookups();
  const pid = lk.settings.demoPersona.professionalId;
  const views = { 'dash-professional': overview, 'dash-profile': profileEditor, 'dash-applications': applications };
  gate(app, ROLES, () => views[page](app, lk, pid));
  if (page !== 'dash-profile') store.subscribe(() => { if (ROLES.includes(store.role())) views[page](app, lk, pid); });
}

export function completion(t, worksCount, bestCount) {
  const checks = [
    ['Professional summary', t.summary?.length > 40], ['At least 5 skills', t.skills.length >= 5], ['Software listed', t.software.length > 0],
    ['Work experience', t.experience.length > 0], ['Education', t.education.length > 0], ['CV available', t.hasCV],
    ['3+ portfolio works', worksCount >= 3], ['Best works selected', bestCount > 0], ['Availability set', !!t.availability?.status], ['Languages', t.languages.length > 0],
  ];
  return { percent: Math.round((checks.filter(([, ok]) => ok).length / checks.length) * 100), checks };
}

async function overview(app, lk, pid) {
  const [t, jobs, apps, works, notes] = await Promise.all([talentById(pid), jobList(), applicationList(), portfolioList({ all: true }), load('notifications')]);
  const mine = apps.filter((a) => a.talentId === pid);
  const myWorks = works.filter((w) => w.talentId === pid);
  const comp = completion(t, myWorks.length, myWorks.filter((w) => w.featured).length);
  const s = store.get();
  const recommended = jobs.map((j) => ({ j, m: skillMatch(t, j.skills) })).filter((x) => x.m.matched.length > 0 || x.j.category === t.category)
    .sort((a, b) => (b.j.category === t.category) - (a.j.category === t.category) || b.m.percent - a.m.percent).slice(0, 5);
  const requests = [
    { id: 'cr1', from: 'Kochi Creators Collective (demo)', text: 'Edit a 6-part reel series for a restaurant launch.' },
    { id: 'cr2', from: 'Backwater Digital (demo)', text: 'Colour grade a 3-minute tourism film.' },
  ];
  const reqState = s.verificationRequests;
  const myNotes = notes.filter((n) => n.role === 'professional');

  app.replaceChildren(
    head(`Welcome back, ${t.name.split(' ')[0]}`, `${lk.catName(t.category)} · demo persona`,
      h('a', { class: 'btn btn-outline', href: url(`talent-profile.html?id=${pid}`) }, icon('eye'), 'Preview public profile'),
      h('a', { class: 'btn btn-primary', href: url('dashboard/profile.html') }, icon('edit'), 'Edit profile')),
    h('div', { class: 'stat-grid' },
      stat('Profile completion', `${comp.percent}%`, 'user-check'),
      stat('Applications', mine.filter((a) => a.stage !== 'draft' && !a.withdrawn).length, 'send'),
      stat('Shortlisted / interviews', mine.filter((a) => ['shortlisted', 'interview'].includes(a.stage)).length, 'bookmark'),
      stat('Saved jobs', s.savedJobs.length, 'briefcase'),
      stat('Portfolio works', myWorks.length, 'image')),
    h('div', { class: 'panel-grid' },
      panel('Profile completion', h('div', { class: 'stack' },
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': comp.percent, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Profile completion' }, h('span', { style: { width: `${comp.percent}%` } })),
        h('ul', { class: 'list' }, comp.checks.map(([label, ok]) => h('li', {}, icon(ok ? 'check-circle' : 'x-circle'), h('span', { class: 'grow', text: label }), ok ? h('span', { class: 'badge badge-success', text: 'Done' }) : h('a', { class: 'btn btn-xs btn-outline', href: url(label.includes('CV') ? 'dashboard/cv.html' : label.includes('portfolio') || label.includes('Best') ? 'dashboard/portfolio.html' : 'dashboard/profile.html') }, 'Fix'))))), 'w4'),
      panel('Recommended jobs', h('div', { class: 'stack' },
        h('p', { class: 'xs subtle', text: 'Based on your sample skills: matched required skills ÷ total required skills.' }),
        h('ul', { class: 'list' }, recommended.map(({ j, m }) => h('li', {}, h('div', { class: 'grow' }, h('strong', {}, h('a', { href: url(`job-details.html?id=${j.id}`), text: j.title })), h('span', { class: 'small muted', text: `${lk.empName(j.employerId)} · ${j.location}` })),
          h('span', { class: 'badge badge-gold tnum', title: `Matches ${m.matched.join(', ') || 'none'}`, text: `${m.matched.length}/${m.total} skills` }))))), 'w8',
        h('a', { class: 'btn btn-sm btn-ghost', href: url('jobs.html') }, 'All jobs')),
      panel('Application status', mine.length ? h('ul', { class: 'list' }, mine.slice(0, 6).map((a) => { const j = jobs.find((x) => x.id === a.jobId); const [st, label] = proStatus(a); return h('li', {}, h('div', { class: 'grow' }, h('strong', { text: j?.title || 'Closed job' }), h('span', { class: 'small muted', text: `Applied ${fmtDate(a.appliedAt)}` })), statusBadge(st, label)); })) : emptyState({ iconName: 'inbox', title: 'No applications yet' }), 'w8',
        h('a', { class: 'btn btn-sm btn-ghost', href: url('dashboard/applications.html') }, 'Manage')),
      panel('Collaboration requests', h('ul', { class: 'list' }, requests.map((r) => h('li', {}, h('div', { class: 'grow' }, h('strong', { text: r.from }), h('span', { class: 'small muted', text: r.text })),
        reqState[r.id] ? statusBadge(reqState[r.id] === 'accepted' ? 'approved' : 'rejected', reqState[r.id] === 'accepted' ? 'Interested' : 'Declined')
          : h('div', { class: 'cluster' }, h('button', { class: 'btn btn-xs btn-primary', type: 'button', onclick: () => { store.update((x) => { x.verificationRequests[r.id] = 'accepted'; }); toast('Marked as interested (demo — nothing was sent).', 'info'); } }, 'Interested'), h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => store.update((x) => { x.verificationRequests[r.id] = 'declined'; }) }, 'Decline'))))), 'w4'),
      panel('Notifications', h('ul', { class: 'list' }, myNotes.map((n) => {
        const read = n.read || s.notificationsRead.includes(n.id);
        return h('li', {}, icon('bell'), h('div', { class: 'grow' }, h('strong', { text: n.title }), h('span', { class: 'small muted', text: n.body })), read ? h('span', { class: 'xs subtle', text: 'Read' }) : h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => store.update((x) => { x.notificationsRead.push(n.id); }) }, 'Mark read'));
      })), 'w12')));
}

async function profileEditor(app, lk, pid) {
  const t = await talentById(pid);
  const f = {};
  const input = (key, value, attrs = {}) => (f[key] = h('input', { class: 'input', value: value ?? '', maxlength: 160, ...attrs }));
  const area = (key, value, max = 800) => { f[key] = h('textarea', { class: 'textarea', maxlength: max }); f[key].value = value ?? ''; return f[key]; };
  const avail = selectEl([['available', 'Available now'], ['soon', 'Available soon'], ['busy', 'On assignment']], t.availability.status);
  const availLabel = input('availLabel', t.availability.label);
  const multi = (name, options, selected) => h('fieldset', {}, h('legend', { text: name }), options.map(([v, l]) => { const cb = h('input', { type: 'checkbox', value: v, name }); cb.checked = selected.includes(v); return h('label', { class: 'check' }, cb, l); }));
  const employment = multi('Employment preference', Object.entries(lk.settings.employmentTypes).slice(0, 4), t.employment);
  const modes = multi('Work mode', Object.entries(lk.settings.workModes), t.workModes);
  const expBox = h('div', { class: 'repeater' });
  const eduBox = h('div', { class: 'repeater' });
  const exp = t.experience.map((e) => ({ ...e }));
  const edu = t.education.map((e) => ({ ...e }));
  const repeater = (box, items, fields, blank) => {
    const render = () => box.replaceChildren(...items.map((item, idx) => h('div', { class: 'repeater-item' },
      h('div', { class: 'form-grid' }, fields.map(([key, label]) => { const el = h('input', { class: 'input', value: item[key] ?? '', maxlength: key === 'summary' ? 300 : 80 }); el.addEventListener('input', () => { item[key] = el.value; }); return h('div', { class: key === 'summary' ? 'span-all' : '' }, field(label, el)); })),
      h('div', { class: 'cluster' }, h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: idx === 0, onclick: () => { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; render(); } }, icon('arrow-up'), 'Up'), h('button', { class: 'btn btn-xs btn-danger', type: 'button', onclick: () => { items.splice(idx, 1); render(); } }, icon('trash'), 'Remove')))),
    h('button', { class: 'btn btn-sm btn-outline', type: 'button', onclick: () => { items.push({ ...blank }); render(); } }, icon('plus'), 'Add'));
    render();
  };
  repeater(expBox, exp, [['title', 'Role'], ['org', 'Organisation'], ['from', 'From'], ['to', 'To'], ['summary', 'Summary']], { title: '', org: '', from: '', to: 'Present', summary: '' });
  repeater(eduBox, edu, [['course', 'Course'], ['school', 'Institution'], ['year', 'Year']], { course: '', school: '', year: '' });
  const cat = selectEl(Object.values(lk.cat).map((c) => [c.id, c.name]), t.category);

  const form = h('form', { class: 'stack', novalidate: true },
    noticeEl('You are editing a synthetic persona. Changes are saved only in this browser and appear on the demo public profile. Do not enter real personal information.', 'info', 'info'),
    h('div', { class: 'panel-grid' },
      panel('Basic information', h('div', { class: 'form-grid' },
        field('Professional name', input('name', t.name, { required: true })), field('Primary category', cat), field('City', input('city', t.city)), field('Location', input('location', t.location)),
        h('div', { class: 'span-all' }, field('Professional headline', input('headline', t.headline, { required: true }))),
        h('div', { class: 'span-all' }, field('Professional summary', area('summary', t.summary))),
        field('Languages (comma-separated)', input('languages', t.languages.join(', ')))), 'w12'),
      panel('Skills & tools', h('div', { class: 'form-grid' },
        field('Technical skills', input('technicalSkills', t.technicalSkills.join(', ')), { hint: 'Comma-separated' }),
        field('Creative skills', input('creativeSkills', t.creativeSkills.join(', '))),
        field('Software proficiency', input('software', t.software.join(', '))),
        field('Equipment expertise', input('equipment', t.equipment.join(', '))),
        h('div', { class: 'span-all' }, field('Certifications', input('certifications', t.certifications.join(', '))))), 'w12'),
      panel('Availability & preferences', h('div', { class: 'form-grid' }, field('Availability', avail), field('Availability note', availLabel), employment, modes), 'w12'),
      panel('Work experience', expBox, 'w12'),
      panel('Education', eduBox, 'w12')),
    h('div', { class: 'cluster', style: { position: 'sticky', bottom: '0', background: 'var(--bg)', padding: '0.8rem 0', 'border-top': '1px solid var(--border)' } },
      h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check'), 'Save profile (demo)'),
      h('a', { class: 'btn btn-outline', href: url(`talent-profile.html?id=${pid}`) }, icon('eye'), 'Preview public profile'),
      h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => { if (await confirmDialog({ title: 'Discard profile edits?', text: 'Restores the original synthetic persona.', confirmLabel: 'Discard', danger: true })) { store.update((s) => { s.profile = null; }); location.reload(); } } }, 'Discard edits')));

  const list = (v) => clean(v, 600).split(',').map((s) => s.trim()).filter(Boolean).slice(0, 25);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!clean(f.name.value) || !clean(f.headline.value)) { toast('Name and headline are required.', 'error'); (clean(f.name.value) ? f.headline : f.name).focus(); return; }
    const technical = list(f.technicalSkills.value); const creative = list(f.creativeSkills.value);
    store.update((s) => {
      s.profile = {
        id: pid, name: clean(f.name.value, 80), initials: clean(f.name.value, 80).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
        headline: clean(f.headline.value, 160), category: cat.value, city: clean(f.city.value, 60), location: clean(f.location.value, 80), summary: clean(f.summary.value, 800),
        languages: list(f.languages.value), technicalSkills: technical, creativeSkills: creative, skills: [...technical, ...creative],
        software: list(f.software.value), equipment: list(f.equipment.value), certifications: list(f.certifications.value),
        availability: { status: avail.value, label: clean(availLabel.value, 60) || avail.selectedOptions[0].text },
        employment: [...employment.querySelectorAll('input:checked')].map((x) => x.value), workModes: [...modes.querySelectorAll('input:checked')].map((x) => x.value),
        experience: exp.filter((x) => x.title).map((x) => ({ title: clean(x.title, 80), org: clean(x.org, 80), from: clean(x.from, 20), to: clean(x.to, 20), summary: clean(x.summary, 300) })),
        education: edu.filter((x) => x.course).map((x) => ({ course: clean(x.course, 80), school: clean(x.school, 80), year: clean(x.year, 10) })),
      };
    });
    store.log('Updated demo profile');
    toast('Profile saved in this browser (demo).');
  });
  app.replaceChildren(head('Edit profile', 'Personal and professional information shown on your public profile.'), form);
}

async function applications(app, lk, pid) {
  const [jobs, apps] = await Promise.all([jobList({ all: true }), applicationList()]);
  const mine = apps.filter((a) => a.talentId === pid).sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
  const filterSel = selectEl([['', 'All statuses'], ...lk.settings.professionalStatuses.map((s) => [s, s])], '', { 'aria-label': 'Filter by status' });
  const body = h('tbody');
  const renderRows = () => {
    const rows = mine.filter((a) => !filterSel.value || proStatus(a)[1] === filterSel.value);
    body.replaceChildren(...(rows.length ? rows.map((a) => {
      const j = jobs.find((x) => x.id === a.jobId); const [st, label] = proStatus(a);
      return h('tr', {},
        h('td', {}, h('a', { href: url(`job-details.html?id=${a.jobId}`), text: j?.title || 'Job' }), a.local ? h('span', { class: 'badge badge-demo', style: { 'margin-left': '0.4rem' }, text: 'Created in demo' }) : ''),
        h('td', { text: lk.empName(j?.employerId) }), h('td', { text: fmtDate(a.appliedAt) }), h('td', {}, statusBadge(st, label)),
        h('td', { text: a.interview ? `${fmtDate(a.interview.date)} ${a.interview.time}` : '—' }),
        h('td', {}, h('div', { class: 'actions' },
          a.stage === 'draft' ? h('a', { class: 'btn btn-xs btn-primary', href: url(`job-details.html?id=${a.jobId}#apply`) }, 'Continue') : null,
          !a.withdrawn && !['rejected', 'hired'].includes(a.stage) ? h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: async () => {
            if (await confirmDialog({ title: 'Withdraw application?', text: 'Marks this demonstration application as withdrawn in this browser.', confirmLabel: 'Withdraw', danger: true })) {
              store.update((s) => { s.applicationOverrides[a.id] = { ...(s.applicationOverrides[a.id] || {}), withdrawn: true }; }); store.log(`Withdrew application for ${j?.title}`);
            }
          } }, 'Withdraw') : null)));
    }) : [h('tr', {}, h('td', { colspan: 6 }, emptyState({ iconName: 'inbox', title: 'No applications', text: 'Apply to a sample job to see it here.', action: h('a', { class: 'btn btn-primary', href: url('jobs.html') }, 'Browse jobs') })))]));
  };
  filterSel.addEventListener('change', renderRows);
  app.replaceChildren(
    head('My applications', `${plural(mine.length, 'application')} · statuses update when a recruiter or employer moves you in the demo pipeline.`, h('a', { class: 'btn btn-primary', href: url('jobs.html') }, icon('search'), 'Find jobs')),
    h('div', { class: 'toolbar' }, filterSel),
    tableEl(['Job', 'Employer', 'Applied', 'Status', 'Interview', ''], body, 'My applications'),
    h('p', { class: 'xs subtle', style: { 'margin-top': '0.8rem' }, text: 'Demonstration data only. No application has been sent to a real employer.' }));
  renderRows();
}
