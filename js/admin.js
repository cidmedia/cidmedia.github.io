// CID administration (demo): network overview, verification, portfolio review, recruitment,
// clients, platform content, and the talent management table. Statistics are computed from
// the demonstration dataset plus this browser's demo changes.
import { h, icon, $, fmtDate, plural, clean, uid, today, debounce } from './dom.js';
import { url } from './config.js';
import { talentList, portfolioList, jobList, applicationList, categoryList, lookups, load } from './data.js';
import { store } from './demo-store.js';
import { statusBadge, emptyState, toast, field, selectEl, modal, avatar, barChart, donut, noticeEl, confirmDialog, availability, art, workPhoto } from './ui.js';
import { head, stat, panel, gate, tableEl } from './dash-core.js';
import { STAGES } from './recruit-core.js';

const ROLES = ['admin', 'recruiter'];

export async function init(page) {
  const app = $('#dash-app');
  const lk = await lookups();
  const view = page === 'dash-admin' ? overview : talentManagement;
  gate(app, ROLES, () => view(app, lk));
  if (page === 'dash-admin') store.subscribe(() => { if (ROLES.includes(store.role()) && !document.querySelector('dialog[open]')) view(app, lk); });
}

const setTalent = (id, patch, log) => {
  store.update((s) => {
    const added = s.talentAdded.find((t) => t.id === id);
    if (added) Object.assign(added, patch); else s.talentOverrides[id] = { ...(s.talentOverrides[id] || {}), ...patch };
  });
  if (log) store.log(log);
};
const setWork = (id, patch) => store.update((s) => {
  const added = s.portfolioAdded.find((w) => w.id === id);
  if (added) Object.assign(added, patch); else s.portfolioOverrides[id] = { ...(s.portfolioOverrides[id] || {}), ...patch };
});

function verificationActions(t, compact = false) {
  const act = (status, label, cls) => h('button', { class: `btn btn-xs ${cls}`, type: 'button', onclick: () => { setTalent(t.id, { verification: status }, `${label}: ${t.name}`); toast(`${t.name}: ${label.toLowerCase()} (demo).`); } }, label);
  return h('div', { class: 'actions' },
    act('approved', 'Approve', 'btn-primary'),
    act('rejected', 'Reject', 'btn-danger'),
    compact ? null : act('under-review', 'Mark under review', 'btn-ghost'),
    h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => requestInfo(t) }, 'Request info'));
}

function requestInfo(t) {
  const ta = h('textarea', { class: 'textarea', maxlength: 400 });
  ta.value = `Hi ${t.name.split(' ')[0]}, please add a showreel link and update your CV so we can complete verification. (Synthetic message)`;
  const send = h('button', { class: 'btn btn-primary', type: 'button' }, 'Record request');
  const m = modal({ title: `Request more information — ${t.name}`, body: h('div', { class: 'stack' }, field('Message', ta), noticeEl('Nothing is sent. The request is recorded in the demo activity log and the profile is marked Under Review.', 'info', 'info')), footer: [send] });
  send.addEventListener('click', () => { setTalent(t.id, { verification: 'under-review' }, `Requested more information from ${t.name}`); m.close(); toast('Request recorded (demo).'); });
}

async function overview(app, lk) {
  const [talent, works, jobs, apps, cats, employers, services, founders, brands, projects, notes] = await Promise.all([
    talentList({ includeInactive: true }), portfolioList({ all: true }), jobList({ all: true }), applicationList(), categoryList({ all: true }),
    load('employers'), load('services'), load('founders'), load('brands'), load('projects'), load('notifications')]);
  const s = store.get();
  const active = talent.filter((t) => t.active !== false);
  const queue = talent.filter((t) => ['pending', 'under-review'].includes(t.verification));
  const pendingWorks = works.filter((w) => w.status === 'pending');
  const liveApps = apps.filter((a) => a.stage !== 'draft' && !a.withdrawn);
  const groups = {};
  active.forEach((t) => { const g = lk.cat[t.category]?.group || 'Other'; groups[g] = (groups[g] || 0) + 1; });
  const stageRows = STAGES.map(([id, label]) => ({ label, value: liveApps.filter((a) => a.stage === id).length }));
  const verRows = ['approved', 'pending', 'under-review', 'rejected', 'suspended'].map((v) => ({ label: v.replace('-', ' '), value: talent.filter((t) => t.verification === v).length }));
  const activeAssign = projects.assignments.filter((x) => x.status === 'active').length;

  app.replaceChildren(
    head('CID admin dashboard', 'How the future system will run the whole media talent network.',
      h('a', { class: 'btn btn-outline', href: url('dashboard/workforce.html') }, icon('calendar'), 'Workforce'),
      h('a', { class: 'btn btn-primary', href: url('dashboard/talent-management.html') }, icon('user-check'), 'Talent management')),
    h('div', { class: 'stat-grid' },
      stat('Registered professionals', talent.length, 'users', `${active.length} active`),
      stat('Awaiting verification', queue.length, 'shield'),
      stat('Employers', employers.length, 'building'),
      stat('Open jobs', jobs.filter((j) => j.status === 'open').length, 'briefcase'),
      stat('Applications', liveApps.length, 'inbox'),
      stat('Hired', liveApps.filter((a) => a.stage === 'hired').length, 'check-circle'),
      stat('Active assignments', activeAssign, 'calendar'),
      stat('Works awaiting review', pendingWorks.length, 'image')),
    h('div', { class: 'panel-grid' },
      panel('Talent by discipline', barChart(Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))), 'w6'),
      panel('Applications by stage', donut(stageRows.filter((r) => r.value)), 'w6', h('a', { class: 'btn btn-sm btn-ghost', href: url('dashboard/recruitment.html') }, 'Pipeline')),
      panel('Talent verification queue', queue.length ? h('ul', { class: 'list' }, queue.map((t) => h('li', {}, avatar(t, 'avatar-sm'),
        h('div', { class: 'grow' }, h('strong', {}, h('a', { href: url(`talent-profile.html?id=${t.id}`), text: t.name })), h('span', { class: 'small muted', text: `${lk.catName(t.category)} · CV ${t.hasCV ? 'provided' : 'missing'} · ${works.filter((w) => w.talentId === t.id).length} works` })),
        statusBadge(t.verification), verificationActions(t, true)))) : emptyState({ iconName: 'shield-check', title: 'Queue clear', text: 'Every profile has been reviewed.' }), 'w8'),
      panel('Verification status', barChart(verRows), 'w4'),
      panel('Portfolio review', pendingWorks.length ? h('ul', { class: 'list' }, pendingWorks.map((w) => h('li', {},
        h('span', { style: { width: '52px', 'flex-shrink': 0 } }, art(w.palette, w.media[0].icon, { demo: false, cls: 'art-square', photo: workPhoto(w) })),
        h('div', { class: 'grow' }, h('strong', { text: w.title }), h('span', { class: 'small muted', text: `${w.type} · by ${talent.find((t) => t.id === w.talentId)?.name || '—'}${w.local ? ' · submitted in demo' : ''}` })),
        h('div', { class: 'actions' },
          h('button', { class: 'btn btn-xs btn-primary', type: 'button', onclick: () => { setWork(w.id, { status: 'approved' }); store.log(`Approved work “${w.title}”`); } }, 'Approve'),
          h('button', { class: 'btn btn-xs btn-danger', type: 'button', onclick: () => { setWork(w.id, { status: 'rejected' }); store.log(`Rejected work “${w.title}”`); } }, 'Reject'))))) : emptyState({ iconName: 'image', title: 'No works awaiting review' }), 'w6'),
      panel('Featured works', h('ul', { class: 'list' }, works.filter((w) => w.status === 'approved').slice(0, 6).map((w) => h('li', {}, h('span', { class: 'grow', text: w.title }),
        h('label', { class: 'check small' }, (() => { const cb = h('input', { type: 'checkbox' }); cb.checked = !!w.featured; cb.addEventListener('change', () => { setWork(w.id, { featured: cb.checked }); }); return cb; })(), 'Featured')))), 'w6'),
      panel('Recruitment management', tableEl(['Job', 'Employer', 'Applications', 'Shortlisted', 'Hired', 'Status'], jobs.slice(0, 10).map((j) => {
        const ja = liveApps.filter((a) => a.jobId === j.id);
        return h('tr', {}, h('td', {}, h('a', { href: url(`dashboard/candidates.html?job=${j.id}`), text: j.title })), h('td', { text: lk.empName(j.employerId) }),
          h('td', { class: 'tnum', text: String(ja.length) }), h('td', { class: 'tnum', text: String(ja.filter((a) => a.stage === 'shortlisted').length) }), h('td', { class: 'tnum', text: String(ja.filter((a) => a.stage === 'hired').length) }), h('td', {}, statusBadge(j.status)));
      }), 'Recruitment by job'), 'w12'),
      panel('Client management', tableEl(['Client', 'Industry', 'City', 'Jobs', 'Projects', 'Status'], employers.map((e) => h('tr', {},
        h('td', {}, h('div', { class: 'cell-person' }, h('span', { class: 'logo-tile', text: e.initials }), h('span', { text: e.displayName }))), h('td', { text: e.industry }), h('td', { text: e.city }),
        h('td', { class: 'tnum', text: String(jobs.filter((j) => j.employerId === e.id).length) }), h('td', { class: 'tnum', text: String(projects.projects.filter((p) => p.clientId === e.id).length) }),
        h('td', {}, statusBadge(e.verified ? 'approved' : 'pending', e.verified ? 'Verified' : 'Verification pending')))), 'Clients'), 'w12'),
      panel('Professional categories', h('div', { class: 'stack' }, h('p', { class: 'xs subtle', text: 'Categories are configurable. Inactive categories disappear from public filters (demo).' }),
        h('div', { class: 'role-picker' }, cats.map((c) => { const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(c.active), text: c.name }); b.addEventListener('click', () => { store.update((x) => { x.categoryOverrides[c.id] = { active: !c.active }; }); store.log(`${c.active ? 'Deactivated' : 'Activated'} category ${c.name}`); }); return b; }))), 'w8'),
      panel('Platform content', h('ul', { class: 'list' },
        h('li', {}, icon('users'), h('span', { class: 'grow', text: `Founders: ${founders.map((f) => f.name).join(' & ')}` }), h('a', { class: 'btn btn-xs btn-ghost', href: url('founders.html') }, 'View')),
        h('li', {}, icon('star'), h('span', { class: 'grow', text: `Associated brands: ${brands.map((b) => b.name).join(', ')}` }), h('a', { class: 'btn btn-xs btn-ghost', href: url('associated-brands.html') }, 'View')),
        h('li', {}, icon('sparkles'), h('span', { class: 'grow', text: `${services.length} services` }), h('a', { class: 'btn btn-xs btn-ghost', href: url('services.html') }, 'View')),
        h('li', {}, icon('briefcase'), h('span', { class: 'grow', text: `${jobs.length} jobs · ${talent.length} professionals · ${works.length} works` })),
        h('li', {}, icon('settings'), h('span', { class: 'grow', text: 'Demo settings & reset' }), h('a', { class: 'btn btn-xs btn-ghost', href: url('dashboard/settings.html') }, 'Open'))), 'w4',
        h('span', { class: 'xs subtle', text: 'Edited in /data JSON' })),
      panel('Notifications', h('ul', { class: 'list' }, notes.filter((n) => ['admin', 'recruiter'].includes(n.role)).map((n) => h('li', {}, icon('bell'), h('div', { class: 'grow' }, h('strong', { text: n.title }), h('span', { class: 'small muted', text: n.body })), h('span', { class: 'xs subtle', text: fmtDate(n.at) })))), 'w6'),
      panel('Recent demo activity', s.activity.length ? h('ul', { class: 'list' }, s.activity.slice(0, 8).map((a) => h('li', {}, icon('clock'), h('span', { class: 'grow', text: a.text }), h('span', { class: 'xs subtle', text: fmtDate(a.at) })))) : h('p', { class: 'small muted', text: 'Nothing yet.' }), 'w6')));
}

async function talentManagement(app, lk) {
  const st = { q: '', cat: '', ver: '', active: '' };
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search name, skill or city', maxlength: 80, 'aria-label': 'Search professionals' });
  const catSel = selectEl([['', 'All categories'], ...Object.values(lk.cat).map((c) => [c.id, c.name])], '', { 'aria-label': 'Category' });
  const verSel = selectEl([['', 'All verification'], ['pending', 'Pending'], ['under-review', 'Under review'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['suspended', 'Suspended']], '', { 'aria-label': 'Verification status' });
  const actSel = selectEl([['', 'Active & inactive'], ['yes', 'Active only'], ['no', 'Inactive only']], '', { 'aria-label': 'Active status' });
  const body = h('tbody');
  const count = h('span', { class: 'small muted', role: 'status' });
  search.addEventListener('input', debounce(() => { st.q = search.value.trim().toLowerCase(); rows(); }));
  [[catSel, 'cat'], [verSel, 'ver'], [actSel, 'active']].forEach(([el, k]) => el.addEventListener('change', () => { st[k] = el.value; rows(); }));

  async function rows() {
    const [talent, works] = await Promise.all([talentList({ includeInactive: true }), portfolioList({ all: true })]);
    const list = talent.filter((t) => (!st.q || `${t.name} ${t.skills.join(' ')} ${t.city}`.toLowerCase().includes(st.q)) && (!st.cat || t.category === st.cat) && (!st.ver || t.verification === st.ver) && (!st.active || (st.active === 'yes') === (t.active !== false)));
    count.textContent = plural(list.length, 'professional');
    body.replaceChildren(...(list.length ? list.map((t) => {
      const activeCb = h('input', { type: 'checkbox', 'aria-label': `${t.name} active` }); activeCb.checked = t.active !== false;
      activeCb.addEventListener('change', () => setTalent(t.id, { active: activeCb.checked }, `${activeCb.checked ? 'Activated' : 'Deactivated'} ${t.name}`));
      const featCb = h('input', { type: 'checkbox', 'aria-label': `${t.name} featured` }); featCb.checked = !!t.featured;
      featCb.addEventListener('change', () => setTalent(t.id, { featured: featCb.checked }, `${featCb.checked ? 'Featured' : 'Unfeatured'} ${t.name}`));
      return h('tr', {},
        h('td', {}, h('div', { class: 'cell-person' }, avatar(t, 'avatar-sm'), h('div', {}, h('strong', { text: t.name }), t.local ? h('span', { class: 'badge badge-demo', style: { 'margin-left': '0.3rem' }, text: 'Added in demo' }) : '', h('div', { class: 'xs subtle', text: t.city })))),
        h('td', { text: lk.catName(t.category) }), h('td', { class: 'tnum', text: `${t.experienceYears} yrs` }), h('td', {}, availability(t.availability)),
        h('td', {}, statusBadge(t.verification)), h('td', {}, h('label', { class: 'check' }, activeCb, 'Active')), h('td', {}, h('label', { class: 'check' }, featCb, 'Featured')),
        h('td', {}, h('div', { class: 'actions' },
          h('button', { class: 'btn btn-xs btn-outline', type: 'button', onclick: () => review(t, works.filter((w) => w.talentId === t.id)) }, 'Review'),
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', 'aria-label': `Edit ${t.name}`, onclick: () => edit(t) }, icon('edit')),
          h('a', { class: 'btn btn-xs btn-ghost', href: url(`talent-profile.html?id=${t.id}`), 'aria-label': `View ${t.name}` }, icon('eye')))));
    }) : [h('tr', {}, h('td', { colspan: 8 }, emptyState({ title: 'No professionals match' })))]));
  }

  function review(t, works) {
    const m = modal({ title: t.name, label: 'Talent review', drawer: true, body: h('div', { class: 'stack' },
      h('div', { class: 'cluster' }, statusBadge(t.verification), t.active === false ? statusBadge('inactive', 'Inactive') : statusBadge('active', 'Active')),
      h('dl', { class: 'detail-grid' }, h('dt', { text: 'Category' }), h('dd', { text: lk.catName(t.category) }), h('dt', { text: 'Experience' }), h('dd', { text: `${t.experienceYears} years` }), h('dt', { text: 'Location' }), h('dd', { text: t.location }), h('dt', { text: 'Skills' }), h('dd', { text: t.skills.join(', ') })),
      h('h3', { text: 'Experience' }), h('ul', { class: 'list' }, t.experience.map((e) => h('li', { text: `${e.title} · ${e.org} (${e.from}–${e.to})` }))),
      h('h3', { text: 'CV review' }), h('p', { class: 'small', text: t.hasCV ? `Sample CV provided, updated ${fmtDate(t.cvUpdated)}.` : 'No CV provided.' }), t.hasCV ? h('a', { class: 'btn btn-sm btn-outline', href: url(`talent-profile.html?id=${t.id}#cv`) }, 'Open sample CV') : null,
      h('h3', { text: `Portfolio review (${works.length})` }), h('ul', { class: 'list' }, works.map((w) => h('li', {}, h('span', { class: 'grow', text: w.title }), statusBadge(w.status)))),
      h('h3', { text: 'Decision' }), verificationActions(t),
      h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: async () => { if (await confirmDialog({ title: `Suspend ${t.name}?`, text: 'Suspended profiles are hidden from employers (demo).', confirmLabel: 'Suspend', danger: true })) { setTalent(t.id, { verification: 'suspended', active: false }, `Suspended ${t.name}`); m.close(); } } }, icon('lock'), 'Suspend profile')) });
  }

  function edit(t) {
    const name = h('input', { class: 'input', value: t.name, maxlength: 80 });
    const city = h('input', { class: 'input', value: t.city, maxlength: 60 });
    const cat = selectEl(Object.values(lk.cat).map((c) => [c.id, c.name]), t.category);
    const exp = h('input', { class: 'input', type: 'number', min: 0, max: 50, value: t.experienceYears });
    const skills = h('input', { class: 'input', value: t.skills.join(', '), maxlength: 400 });
    const avail = selectEl([['available', 'Available now'], ['soon', 'Available soon'], ['busy', 'On assignment']], t.availability.status);
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save');
    const m = modal({ title: `Edit ${t.name}`, label: 'Talent management', body: h('div', { class: 'form-grid' }, field('Name', name), field('City', city), field('Category', cat), field('Experience (years)', exp), field('Availability', avail), h('div', { class: 'span-all' }, field('Skills (comma-separated)', skills))), footer: [save] });
    save.addEventListener('click', () => {
      if (!clean(name.value)) { name.focus(); return; }
      const sk = skills.value.split(',').map((s) => clean(s, 40)).filter(Boolean);
      setTalent(t.id, { name: clean(name.value, 80), initials: clean(name.value, 80).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), city: clean(city.value, 60), category: cat.value, experienceYears: Number(exp.value) || 0, skills: sk, availability: { status: avail.value, label: avail.selectedOptions[0].text } }, `Edited ${clean(name.value, 80)}`);
      m.close(); toast('Saved (demo).'); rows();
    });
  }

  function add() {
    const name = h('input', { class: 'input', maxlength: 80, placeholder: 'Fictional name only' });
    const city = h('input', { class: 'input', maxlength: 60, value: 'Kochi' });
    const cat = selectEl(Object.values(lk.cat).map((c) => [c.id, c.name]), 'photographer');
    const exp = h('input', { class: 'input', type: 'number', min: 0, max: 50, value: 3 });
    const skills = h('input', { class: 'input', maxlength: 400, value: 'Visual composition, Studio lighting, Retouching' });
    const err = h('p', { class: 'error small', role: 'alert' });
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Add professional');
    const m = modal({ title: 'Add demonstration professional', body: h('div', { class: 'stack' }, noticeEl('Use fictional details only. The profile exists only in this browser and starts as Pending verification.', 'warning', 'alert'), h('div', { class: 'form-grid' }, field('Name', name), field('City', city), field('Category', cat), field('Experience (years)', exp), h('div', { class: 'span-all' }, field('Skills', skills))), err), footer: [save] });
    save.addEventListener('click', () => {
      const n = clean(name.value, 80);
      if (n.length < 2) { err.textContent = 'Enter a fictional name.'; name.focus(); return; }
      const sk = skills.value.split(',').map((s) => clean(s, 40)).filter(Boolean);
      store.update((s) => { s.talentAdded.push({
        id: uid('t'), demo: true, local: true, name: n, initials: n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(), headline: `${lk.catName(cat.value)} (demo profile)`, category: cat.value, extraCategories: [],
        location: `${clean(city.value, 60)}, Kerala`, city: clean(city.value, 60), languages: ['Malayalam', 'English'], summary: `A demonstration profile added by CID administration for ${n}.`, experienceYears: Number(exp.value) || 0,
        availability: { status: 'available', label: 'Available now' }, employment: ['freelance'], workModes: ['onsite'], skills: sk, technicalSkills: sk, creativeSkills: [], software: [], equipment: [],
        experience: [], education: [], certifications: [], achievements: [], links: {}, hasCV: false, hasPortfolio: false, cvUpdated: today(), featured: false, createdAt: today(), verification: 'pending', active: true, palette: 3,
      }); });
      store.log(`Added demo professional ${n}`); m.close(); toast('Professional added (demo).'); rows();
    });
  }

  app.replaceChildren(
    head('Talent management', 'Search, verify, edit, activate and feature registered professionals.', h('button', { class: 'btn btn-primary', type: 'button', onclick: add }, icon('user-plus'), 'Add professional')),
    h('div', { class: 'toolbar' }, h('div', { class: 'input-icon' }, icon('search'), search), catSel, verSel, actSel, count),
    tableEl(['Professional', 'Category', 'Experience', 'Availability', 'Verification', 'Active', 'Featured', ''], body, 'Registered professionals'));
  rows();
  store.subscribe(() => { if (ROLES.includes(store.role()) && !document.querySelector('dialog[open]')) rows(); });
}
