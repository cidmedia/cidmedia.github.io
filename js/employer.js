// Employer & hiring dashboards: overview, post a job, candidate management.
import { h, icon, $, fmtDate, plural, clean, uid, today } from './dom.js';
import { url } from './config.js';
import { jobList, applicationList, talentList, lookups, portfolioList } from './data.js';
import { store } from './demo-store.js';
import { statusBadge, emptyState, toast, field, selectEl, noticeEl, modal, avatar, saveButton } from './ui.js';
import { head, stat, panel, gate, tableEl } from './dash-core.js';
import { STAGES, stageLabel, skillMatch } from './recruit-core.js';
import { validate } from './forms.js';

const ROLES = ['employer', 'recruiter', 'admin'];

export async function init(page) {
  const app = $('#dash-app');
  const lk = await lookups();
  const views = { 'dash-employer': overview, 'dash-post-job': postJob, 'dash-candidates': candidates };
  gate(app, ROLES, () => views[page](app, lk));
  if (page === 'dash-employer') store.subscribe(() => { if (ROLES.includes(store.role()) && !document.querySelector('dialog[open]')) views[page](app, lk); });
}

/** Employers see their own jobs; CID recruiters and admins see every job. */
export async function scope(lk) {
  const eid = lk.settings.demoPersona.employerId;
  const [jobs, apps, talent] = await Promise.all([jobList({ all: true }), applicationList(), talentList({ includeInactive: true })]);
  const mine = store.role() === 'employer' ? jobs.filter((j) => j.employerId === eid) : jobs;
  const ids = new Set(mine.map((j) => j.id));
  return { eid, jobs: mine, apps: apps.filter((a) => ids.has(a.jobId) && a.stage !== 'draft' && !a.withdrawn), talent };
}

export function setStage(app, stage, jobTitle, name) {
  store.update((s) => { s.applicationOverrides[app.id] = { ...(s.applicationOverrides[app.id] || {}), stage }; });
  store.log(`Moved ${name} to ${stageLabel(stage)} — ${jobTitle}`);
}

async function overview(app, lk) {
  const { eid, jobs, apps, talent } = await scope(lk);
  const s = store.get();
  const open = jobs.filter((j) => j.status === 'open');
  const count = (st) => apps.filter((a) => a.stage === st).length;
  const saved = talent.filter((t) => s.savedTalent.includes(t.id) || s.shortlist.includes(t.id));
  const company = store.role() === 'employer' ? lk.emp[eid].displayName : 'All employers (CID view)';
  app.replaceChildren(
    head('Employer dashboard', company,
      h('a', { class: 'btn btn-outline', href: url('dashboard/candidates.html') }, icon('users'), 'Candidates'),
      h('a', { class: 'btn btn-primary', href: url('dashboard/post-job.html') }, icon('plus'), 'Post a job')),
    h('div', { class: 'stat-grid' },
      stat('Active jobs', open.length, 'briefcase'), stat('Total applications', apps.length, 'inbox'), stat('Shortlisted', count('shortlisted'), 'bookmark'),
      stat('Interviews', count('interview'), 'calendar'), stat('Selected / hired', count('selected') + count('hired'), 'check-circle'), stat('Saved talent', saved.length, 'heart')),
    h('div', { class: 'panel-grid' },
      panel('Jobs', tableEl(['Job', 'Type', 'Applications', 'Deadline', 'Status', ''], jobs.map((j) => h('tr', {},
        h('td', {}, h('a', { href: url(`job-details.html?id=${j.id}`), text: j.title }), j.local ? h('span', { class: 'badge badge-demo', style: { 'margin-left': '0.4rem' }, text: 'Created in demo' }) : ''),
        h('td', { text: lk.settings.employmentTypes[j.employmentType] }), h('td', { class: 'tnum', text: String(apps.filter((a) => a.jobId === j.id).length) }),
        h('td', { text: fmtDate(j.deadline) }), h('td', {}, statusBadge(j.status)),
        h('td', {}, h('div', { class: 'actions' },
          h('a', { class: 'btn btn-xs btn-ghost', href: url(`dashboard/candidates.html?job=${j.id}`) }, 'Applicants'),
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => { store.update((x) => { x.jobOverrides[j.id] = { ...(x.jobOverrides[j.id] || {}), status: j.status === 'open' ? 'closed' : 'open' }; }); store.log(`${j.status === 'open' ? 'Closed' : 'Reopened'} job ${j.title}`); } }, j.status === 'open' ? 'Close' : 'Reopen'))))), 'Jobs'), 'w8'),
      panel('Recent activity', s.activity.length ? h('ul', { class: 'list' }, s.activity.slice(0, 8).map((a) => h('li', {}, icon('clock'), h('span', { class: 'grow', text: a.text }), h('span', { class: 'xs subtle', text: fmtDate(a.at) })))) : h('p', { class: 'muted small', text: 'Actions you take in the demo (moving candidates, posting jobs, notes) appear here.' }), 'w4'),
      panel('Saved & shortlisted talent', saved.length ? h('ul', { class: 'list' }, saved.map((t) => h('li', {}, avatar(t, 'avatar-sm'), h('div', { class: 'grow' }, h('strong', {}, h('a', { href: url(`talent-profile.html?id=${t.id}`), text: t.name })), h('span', { class: 'small muted', text: lk.catName(t.category) })), saveButton('compare', t.id, { label: 'Compare', savedLabel: 'Comparing', iconName: 'git-compare' })))) : emptyState({ iconName: 'heart', title: 'No saved talent', text: 'Save or shortlist professionals from the talent directory.', action: h('a', { class: 'btn btn-outline', href: url('talent.html') }, 'Discover talent') }), 'w12', h('a', { class: 'btn btn-sm btn-ghost', href: url('compare-talent.html') }, 'Compare'))));
}

async function postJob(app, lk) {
  const eid = lk.settings.demoPersona.employerId;
  const cats = Object.values(lk.cat).filter((c) => c.active);
  const f = {
    title: h('input', { class: 'input', maxlength: 100, required: true, placeholder: 'e.g. Cinematographer for Commercial Shoot' }),
    category: selectEl([['', 'Select…'], ...cats.map((c) => [c.id, c.name])], '', { required: true }),
    type: selectEl(Object.entries(lk.settings.employmentTypes), 'freelance'),
    mode: selectEl(Object.entries(lk.settings.workModes), 'onsite'),
    location: h('input', { class: 'input', maxlength: 60, required: true, value: 'Kochi, Kerala' }),
    min: h('input', { class: 'input', type: 'number', min: 0, max: 40, value: 2 }),
    max: h('input', { class: 'input', type: 'number', min: 0, max: 40, value: 6 }),
    skills: h('input', { class: 'input', maxlength: 300, required: true, placeholder: 'Comma-separated' }),
    description: h('textarea', { class: 'textarea', maxlength: 1500, required: true }),
    responsibilities: h('textarea', { class: 'textarea', maxlength: 1000, placeholder: 'One per line' }),
    qualifications: h('textarea', { class: 'textarea', maxlength: 1000, placeholder: 'One per line' }),
    duration: h('input', { class: 'input', maxlength: 60, placeholder: 'e.g. 5 shoot days' }),
    positions: h('input', { class: 'input', type: 'number', min: 1, max: 100, value: 1 }),
    comp: h('input', { class: 'input', maxlength: 80, placeholder: 'Optional — e.g. Per-day rate on request' }),
    deadline: h('input', { class: 'input', type: 'date', required: true }),
  };
  const form = h('form', { class: 'stack', novalidate: true },
    noticeEl('Posting creates a demonstration listing visible only in this browser (marked “Your demo post”). It is not published publicly or sent to CID.', 'info', 'info'),
    h('div', { class: 'panel-grid' },
      panel('Role', h('div', { class: 'form-grid' }, h('div', { class: 'span-all' }, field('Job title', f.title)), field('Professional category', f.category), field('Employment type', f.type), field('Work mode', f.mode), field('Location', f.location), field('Min. experience (years)', f.min), field('Max. experience (years)', f.max), field('Number of positions', f.positions), field('Project duration', f.duration)), 'w12'),
      panel('Details', h('div', { class: 'form-grid' }, h('div', { class: 'span-all' }, field('Required skills', f.skills, { hint: 'Comma-separated; used for transparent skill matching.' })), h('div', { class: 'span-all' }, field('Job description', f.description)), field('Responsibilities', f.responsibilities), field('Qualifications', f.qualifications), field('Compensation (optional)', f.comp), field('Application deadline', f.deadline)), 'w12')),
    h('div', { class: 'cluster' }, h('button', { class: 'btn btn-primary', type: 'submit' }, icon('send'), 'Publish demo job'), h('button', { class: 'btn btn-ghost', type: 'reset' }, 'Clear')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate(form)) { toast('Please complete the required fields.', 'error'); return; }
    const lines = (el) => el.value.split('\n').map((s) => clean(s, 200)).filter(Boolean).slice(0, 10);
    const min = Math.max(0, Number(f.min.value) || 0); const max = Math.max(min, Number(f.max.value) || min);
    const job = {
      id: uid('j'), demo: true, local: true, title: clean(f.title.value, 100), category: f.category.value, employerId: store.role() === 'employer' ? eid : eid,
      employmentType: f.type.value, location: clean(f.location.value, 60), workMode: f.mode.value, experience: { min, max },
      skills: f.skills.value.split(',').map((s) => clean(s, 40)).filter(Boolean).slice(0, 12), compensation: clean(f.comp.value, 80) || 'Not disclosed',
      positions: Math.max(1, Number(f.positions.value) || 1), duration: clean(f.duration.value, 60) || 'To be confirmed',
      description: clean(f.description.value, 1500), responsibilities: lines(f.responsibilities), qualifications: lines(f.qualifications),
      postedAt: today(), deadline: f.deadline.value, status: 'open',
    };
    store.update((s) => { s.jobsAdded.unshift(job); });
    store.log(`Posted demo job “${job.title}”`);
    toast('Demo job published in this browser.');
    location.href = url(`job-details.html?id=${job.id}`);
  });
  app.replaceChildren(head('Post a job or project', 'Full-time, part-time, freelance, contract, internship or temporary production staffing.'), form);
}

async function candidates(app, lk) {
  let { jobs, apps, talent } = await scope(lk);
  const works = await portfolioList();
  const p = new URLSearchParams(location.search);
  const jobSel = selectEl([['', 'All jobs'], ...jobs.map((j) => [j.id, j.title])], p.get('job') || '', { 'aria-label': 'Filter by job' });
  const stageSel = selectEl([['', 'All stages'], ...STAGES], '', { 'aria-label': 'Filter by stage' });
  const body = h('tbody');
  const person = (id) => talent.find((t) => t.id === id);

  const notesDialog = (a, t, j) => {
    const ta = h('textarea', { class: 'textarea', maxlength: 500, placeholder: 'Recruitment note (synthetic)…' });
    const list = h('ul', { class: 'list' }, (a.notes || []).map((n) => h('li', { text: n })));
    const add = h('button', { class: 'btn btn-primary', type: 'button' }, 'Add note');
    const m = modal({ title: `Notes — ${t.name}`, label: j.title, body: h('div', { class: 'stack' }, list.childNodes.length ? list : h('p', { class: 'muted small', text: 'No notes yet.' }), field('New note', ta)), footer: [add] });
    add.addEventListener('click', () => {
      const text = clean(ta.value, 500); if (!text) { ta.focus(); return; }
      store.update((s) => { const o = s.applicationOverrides[a.id] || {}; s.applicationOverrides[a.id] = { ...o, notes: [...(o.notes || a.notes || []), text] }; });
      store.log(`Added note on ${t.name}`); m.close(); toast('Note saved (demo).');
    });
  };
  const interviewDialog = (a, t, j) => {
    const date = h('input', { class: 'input', type: 'date', value: a.interview?.date || today(), required: true });
    const time = h('input', { class: 'input', type: 'time', value: a.interview?.time || '11:00', required: true });
    const mode = selectEl(['Video call (demo)', 'In person (demo)', 'Phone (demo)'], a.interview?.mode || 'Video call (demo)');
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, icon('calendar'), 'Schedule');
    const m = modal({ title: `Schedule interview — ${t.name}`, label: j.title, body: h('div', { class: 'stack' }, h('div', { class: 'form-grid' }, field('Date', date), field('Time', time), field('Mode', mode)), noticeEl('No invitation is sent — this only records the interview in the demo.', 'info', 'info')), footer: [save] });
    save.addEventListener('click', () => {
      if (!date.value || !time.value) return;
      store.update((s) => { s.applicationOverrides[a.id] = { ...(s.applicationOverrides[a.id] || {}), stage: 'interview', interview: { date: date.value, time: time.value, mode: mode.value } }; });
      store.log(`Scheduled interview with ${t.name} on ${fmtDate(date.value)}`); m.close(); toast('Interview scheduled (demo).');
    });
  };

  const renderRows = async (refresh = false) => {
    if (refresh) ({ jobs, apps, talent } = await scope(lk));
    const rows = apps.filter((a) => (!jobSel.value || a.jobId === jobSel.value) && (!stageSel.value || a.stage === stageSel.value));
    body.replaceChildren(...(rows.length ? rows.map((a) => {
      const t = person(a.talentId); const j = jobs.find((x) => x.id === a.jobId);
      if (!t || !j) return '';
      const m = skillMatch(t, j.skills);
      const sel = selectEl(STAGES, a.stage, { 'aria-label': `Stage for ${t.name}` });
      sel.addEventListener('change', () => { setStage(a, sel.value, j.title, t.name); toast(`${t.name} → ${stageLabel(sel.value)} (demo).`); });
      const best = works.find((w) => w.talentId === t.id && w.featured);
      return h('tr', {},
        h('td', {}, h('div', { class: 'cell-person' }, avatar(t, 'avatar-sm'), h('div', {}, h('a', { href: url(`talent-profile.html?id=${t.id}`), text: t.name }), h('div', { class: 'xs subtle', text: `${lk.catName(t.category)} · ${t.experienceYears} yrs` })))),
        h('td', { text: j.title }),
        h('td', {}, h('span', { class: 'tnum', title: `Matched: ${m.matched.join(', ') || 'none'}`, text: `${m.matched.length}/${m.total}` })),
        h('td', { text: fmtDate(a.appliedAt) }),
        h('td', {}, sel),
        h('td', { text: a.interview ? `${fmtDate(a.interview.date)} ${a.interview.time}` : '—' }),
        h('td', {}, h('div', { class: 'actions' },
          t.hasCV ? h('a', { class: 'btn btn-xs btn-ghost', href: url(`talent-profile.html?id=${t.id}#cv`) }, 'CV') : null,
          best ? h('a', { class: 'btn btn-xs btn-ghost', href: url(`portfolio-details.html?id=${best.id}`) }, 'Portfolio') : null,
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => notesDialog(a, t, j) }, icon('edit'), `Notes${a.notes?.length ? ` (${a.notes.length})` : ''}`),
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => interviewDialog(a, t, j) }, icon('calendar'), 'Interview'),
          saveButton('shortlist', t.id, { label: 'Shortlist', savedLabel: 'Shortlisted', iconName: 'bookmark' }),
          saveButton('compare', t.id, { label: 'Compare', savedLabel: 'Comparing', iconName: 'git-compare' }))));
    }) : [h('tr', {}, h('td', { colspan: 7 }, emptyState({ iconName: 'users', title: 'No candidates match', text: 'Try another job or stage.' })))]));
  };
  jobSel.addEventListener('change', renderRows);
  stageSel.addEventListener('change', renderRows);
  app.replaceChildren(
    head('Candidates', `${plural(apps.length, 'application')} across ${plural(jobs.length, 'job')}. Skill match = required skills listed ÷ required skills.`,
      h('a', { class: 'btn btn-outline', href: url('compare-talent.html') }, icon('git-compare'), 'Compare'),
      h('a', { class: 'btn btn-primary', href: url('dashboard/recruitment.html') }, icon('columns'), 'Pipeline board')),
    h('div', { class: 'toolbar' }, jobSel, stageSel),
    tableEl(['Candidate', 'Job', 'Skills', 'Applied', 'Stage', 'Interview', ''], body, 'Candidates'));
  renderRows();
  // Refresh rows (not the whole page) after demo changes so filters are kept.
  store.subscribe(() => { if (ROLES.includes(store.role())) renderRows(true); });
}
