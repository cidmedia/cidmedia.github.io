// Jobs & Projects board, job details and the demonstration application workflow.
import { h, icon, $, params, debounce, fmtDate, plural, clean, uid, today } from './dom.js';
import { url } from './config.js';
import { jobList, talentList, portfolioList, applicationList, lookups } from './data.js';
import { store } from './demo-store.js';
import { animateList } from './motion.js';
import { jobCard, emptyState, selectEl, demoBadge, saveButton, share, modal, noticeEl, toast, art, field, workPhoto } from './ui.js';
import { skillMatch, stageLabel } from './recruit-core.js';

export async function init(page) {
  const [jobs, lk] = await Promise.all([jobList({ all: true }), lookups()]);
  if (page === 'job-details') return details(jobs, lk);

  const app = $('#jobs-app');
  const p = params();
  const state = { q: p.get('q') || '', category: p.get('category') || '', location: '', type: '', mode: '', exp: '', sort: 'recent', scope: p.get('view') === 'saved' ? 'saved' : 'all', shown: 10, includeClosed: false };
  const open = jobs.filter((j) => j.status === 'open' || state.includeClosed);
  const cats = [...new Set(jobs.map((j) => j.category))].sort((a, b) => lk.catName(a).localeCompare(lk.catName(b)));
  const locs = [...new Set(jobs.map((j) => j.location))].sort();

  const search = h('input', { class: 'input', type: 'search', placeholder: 'Job title, skill or employer', value: state.q, maxlength: 80, 'aria-label': 'Search jobs' });
  const catSel = selectEl([['', 'All categories'], ...cats.map((c) => [c, lk.catName(c)])], state.category, { 'aria-label': 'Category' });
  const locSel = selectEl([['', 'All locations'], ...locs.map((l) => [l, l])], '', { 'aria-label': 'Location' });
  const typeSel = selectEl([['', 'All employment types'], ...Object.entries(lk.settings.employmentTypes)], '', { 'aria-label': 'Employment type' });
  const modeSel = selectEl([['', 'Any work mode'], ...Object.entries(lk.settings.workModes)], '', { 'aria-label': 'Work mode' });
  const expSel = selectEl([['', 'Any experience'], ['0', 'Entry level (0–1 yrs)'], ['2', '2+ years'], ['5', '5+ years']], '', { 'aria-label': 'Experience' });
  const sortSel = selectEl([['recent', 'Most recent'], ['deadline', 'Closing soon'], ['title', 'Title (A–Z)'], ['experience', 'Experience required']], 'recent', { 'aria-label': 'Sort jobs' });
  const scope = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Show' }, [['all', 'All jobs'], ['saved', 'Saved jobs']].map(([v, l]) => h('button', { type: 'button', dataset: { scope: v }, 'aria-pressed': String(state.scope === v), onclick: () => { state.scope = v; render(); } }, l)));
  const count = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });
  const grid = h('div', { class: 'results-grid' });
  const more = h('div', { class: 'pager' });

  search.addEventListener('input', debounce(() => { state.q = search.value.trim().toLowerCase(); render(); }));
  [[catSel, 'category'], [locSel, 'location'], [typeSel, 'type'], [modeSel, 'mode'], [expSel, 'exp'], [sortSel, 'sort']].forEach(([el, key]) => el.addEventListener('change', () => { state[key] = el.value; state.shown = 10; render(); }));

  app.replaceChildren(
    noticeEl('These are sample listings from fictional employers, shown to demonstrate the job board. They are not real vacancies.', 'warning', 'alert'),
    h('div', { class: 'section-tight stack' },
      h('div', { class: 'card toolbar', style: { 'margin-bottom': '0' } }, h('div', { class: 'input-icon' }, icon('search'), search), catSel, locSel, typeSel, modeSel, expSel),
      h('div', { class: 'results-bar' }, h('div', { class: 'cluster' }, scope, count), h('label', { class: 'cluster small' }, 'Sort', sortSel)),
      grid, more));

  let rendered = false;
  function render() {
    scope.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === state.scope)));
    const saved = store.get().savedJobs;
    let list = (state.scope === 'saved' ? jobs.filter((j) => saved.includes(j.id)) : open).filter((j) =>
      (!state.q || `${j.title} ${j.skills.join(' ')} ${lk.empName(j.employerId)} ${lk.catName(j.category)}`.toLowerCase().includes(state.q))
      && (!state.category || j.category === state.category) && (!state.location || j.location === state.location)
      && (!state.type || j.employmentType === state.type) && (!state.mode || j.workMode === state.mode)
      && (state.exp === '' || (state.exp === '0' ? j.experience.min <= 1 : j.experience.min >= Number(state.exp))));
    list = list.sort({ recent: (a, b) => b.postedAt.localeCompare(a.postedAt), deadline: (a, b) => a.deadline.localeCompare(b.deadline), title: (a, b) => a.title.localeCompare(b.title), experience: (a, b) => a.experience.min - b.experience.min }[state.sort]);
    count.textContent = plural(list.length, 'opportunity', 'opportunities');
    count.classList.remove('count-pulse'); void count.offsetWidth; count.classList.add('count-pulse');
    animateList(grid, () => grid.replaceChildren(...(list.length ? list.slice(0, state.shown).map((j) => jobCard(j, lk)) : [emptyState({ iconName: state.scope === 'saved' ? 'bookmark' : 'briefcase', title: state.scope === 'saved' ? 'No saved jobs yet' : 'No opportunities match', text: state.scope === 'saved' ? 'Use Save on any job to keep it here (this browser only).' : 'Try a different category, location or employment type.' })])), { first: !rendered });
    rendered = true;
    more.replaceChildren(list.length > state.shown ? h('button', { class: 'btn btn-outline', type: 'button', onclick: () => { state.shown += 10; render(); } }, 'Load more') : '');
  }
  render();
  document.addEventListener('cid:store', () => { if (state.scope === 'saved') render(); });
}

async function details(jobs, lk) {
  const app = $('#job-app');
  const j = jobs.find((x) => x.id === params().get('id'));
  if (!j) { app.replaceChildren(emptyState({ iconName: 'briefcase', title: 'Job not found', text: 'This sample listing does not exist.', action: h('a', { class: 'btn btn-primary', href: url('jobs.html') }, 'Browse jobs') })); return; }
  document.title = `${j.title} (sample) | CID Jobs`;
  const emp = lk.emp[j.employerId];
  const related = jobs.filter((x) => x.id !== j.id && x.status === 'open' && (x.category === j.category || x.employerId === j.employerId || x.workMode === j.workMode)).slice(0, 3);
  const applyBtn = h('button', { class: 'btn btn-primary btn-lg', type: 'button', disabled: j.status !== 'open', onclick: () => applyWizard(j, lk) }, icon('send'), j.status === 'open' ? 'Apply (demo)' : 'Applications closed');
  const row = (label, value) => [h('dt', { text: label }), h('dd', { text: value })];
  app.replaceChildren(
    h('nav', { 'aria-label': 'Breadcrumb' }, h('ol', { class: 'breadcrumb' }, h('li', {}, h('a', { href: url('index.html'), text: 'Home' })), h('li', {}, h('a', { href: url('jobs.html'), text: 'Jobs & Projects' })), h('li', { 'aria-current': 'page', text: j.title }))),
    noticeEl('Sample listing from a fictional employer. Applying runs a demonstration that is saved only in this browser — nothing is sent to any employer.', 'warning', 'alert'),
    h('div', { class: 'profile-grid section-tight' },
      h('article', { class: 'stack' },
        h('div', { class: 'cluster' }, j.local ? h('span', { class: 'badge badge-gold', text: 'Your demo post' }) : demoBadge('Sample listing'), h('span', { class: 'badge badge-gold', text: lk.settings.employmentTypes[j.employmentType] }), j.status !== 'open' ? h('span', { class: 'badge badge-danger', text: 'Closed' }) : null),
        h('h1', { text: j.title }),
        h('p', { class: 'lead', text: `${lk.empName(j.employerId)} · ${j.location}` }),
        h('div', { class: 'cluster' }, applyBtn, saveButton('savedJobs', j.id, { iconName: 'bookmark', small: false, label: 'Save job', savedLabel: 'Saved' }), h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => share({ title: j.title, text: `${j.title} — sample listing on CID`, link: location.href.split('#')[0] }) }, icon('share'), 'Share')),
        h('h2', { text: 'Description' }), h('p', { text: j.description }),
        h('h2', { text: 'Responsibilities' }), h('ul', { class: 'prose' }, j.responsibilities.map((r) => h('li', { text: r }))),
        h('h2', { text: 'Qualifications' }), h('ul', { class: 'prose' }, j.qualifications.map((r) => h('li', { text: r }))),
        h('h2', { text: 'Required skills' }), h('div', { class: 'tags' }, j.skills.map((s) => h('span', { class: 'tag', text: s })))),
      h('aside', { class: 'card stack' },
        h('h3', { text: 'Job overview' }),
        h('dl', { class: 'detail-grid' },
          row('Category', lk.catName(j.category)), row('Employment', lk.settings.employmentTypes[j.employmentType]), row('Work mode', lk.settings.workModes[j.workMode]),
          row('Location', j.location), row('Experience', `${j.experience.min}–${j.experience.max} years`), row('Duration', j.duration), row('Positions', String(j.positions)),
          row('Compensation', j.compensation), row('Posted', fmtDate(j.postedAt)), row('Apply by', fmtDate(j.deadline))),
        emp ? h('div', { class: 'stack' }, h('h3', { text: 'About the employer' }), h('p', { class: 'small muted', text: `${emp.displayName} — ${emp.industry}, ${emp.city}. A fictional organisation for demonstration.` })) : null)),
    related.length ? h('section', { class: 'section-tight' }, h('h2', { text: 'Related opportunities' }), h('div', { class: 'results-grid' }, related.map((x) => jobCard(x, lk)))) : null);
  if (location.hash === '#apply' && j.status === 'open') applyWizard(j, lk);
  const mine = (await applicationList()).find((a) => a.jobId === j.id && a.talentId === lk.settings.demoPersona.professionalId && !a.withdrawn && a.stage !== 'draft');
  if (mine) applyBtn.after(h('a', { class: 'btn btn-outline btn-lg', href: url('dashboard/applications.html') }, icon('check-circle'), `Demo persona applied · ${stageLabel(mine.stage)}`));
}

/** Eight-step demonstration application. Saved locally; never transmitted. */
async function applyWizard(job, lk) {
  const [talent, works, apps] = await Promise.all([talentList(), portfolioList(), applicationList()]);
  const persona = lk.settings.demoPersona.professionalId;
  const best = [...talent].sort((a, b) => skillMatch(b, job.skills).matched.length - skillMatch(a, job.skills).matched.length);
  const applied = (id) => apps.some((a) => a.jobId === job.id && a.talentId === id && !a.withdrawn && a.stage !== 'draft');
  const pick = [talent.find((t) => t.id === persona && t.category === job.category), ...best].find((t) => t && !applied(t.id)) || best[0];
  const data = { talentId: pick.id, cv: 'generated-modern', portfolioIds: [], cover: '' };
  const steps = ['Select job', 'Review requirements', 'Select profile', 'Select CV', 'Select works', 'Cover letter', 'Review', 'Submit'];
  let step = 0;
  const stepper = h('ol', { class: 'stepper', 'aria-label': 'Application progress' });
  const content = h('div', { class: 'stack' });
  const back = h('button', { class: 'btn btn-ghost', type: 'button' }, icon('chevron-left'), 'Back');
  const draft = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Save draft');
  const next = h('button', { class: 'btn btn-primary', type: 'button' });
  const m = modal({ title: `Apply: ${job.title}`, label: 'Demonstration application', body: h('div', {}, stepper, content), footer: [back, draft, next], size: 'modal-lg' });
  const person = () => talent.find((t) => t.id === data.talentId);

  const views = [
    () => [h('div', { class: 'card' }, h('h3', { text: job.title }), h('p', { class: 'muted', text: `${lk.empName(job.employerId)} · ${job.location} · ${lk.settings.employmentTypes[job.employmentType]}` }), h('p', { class: 'small', text: job.description })),
      noticeEl('You are about to run a demonstration application using synthetic data. It will be stored only in this browser and will not be sent to the employer.', 'info', 'info')],
    () => {
      const mt = skillMatch(person(), job.skills);
      return [h('h3', { text: 'Requirements' }), h('ul', { class: 'prose' }, [...job.qualifications, `Required skills: ${job.skills.join(', ')}`].map((q) => h('li', { text: q }))),
        h('p', { class: 'small muted', text: `Selected profile matches ${mt.matched.length} of ${mt.total} required skills${mt.percent !== null ? ` (${mt.percent}%)` : ''}. Calculation: matched required skills ÷ total required skills.` })];
    },
    () => [h('p', { class: 'muted', text: 'Choose a sample professional profile to apply with. Profiles are sorted by how many required skills they list.' }),
      h('div', { class: 'stack', role: 'radiogroup', 'aria-label': 'Sample profile' }, best.slice(0, 6).map((t) => {
        const mt = skillMatch(t, job.skills);
        const r = h('input', { type: 'radio', name: 'apply-profile', value: t.id, disabled: applied(t.id) });
        r.checked = t.id === data.talentId;
        r.addEventListener('change', () => { data.talentId = t.id; data.portfolioIds = []; });
        return h('label', { class: 'check card' }, r, h('span', {}, h('strong', { text: t.name }), ` · ${lk.catName(t.category)} · ${t.experienceYears} yrs · `, h('span', { class: 'muted', text: `${mt.matched.length}/${mt.total} skills` }), applied(t.id) ? h('span', { class: 'badge', text: 'Already applied' }) : null));
      }))],
    () => [h('div', { class: 'stack', role: 'radiogroup', 'aria-label': 'Sample CV' }, [['generated-modern', 'Generated sample CV — Modern template'], ['generated-classic', 'Generated sample CV — Classic template'], ['none', 'Apply without a CV']].map(([v, l]) => {
      const r = h('input', { type: 'radio', name: 'apply-cv', value: v }); r.checked = data.cv === v; r.addEventListener('change', () => { data.cv = v; });
      return h('label', { class: 'check card' }, r, l);
    })), noticeEl('Real CV upload is disabled in this static prototype. Production CVs will be stored securely with access control.', '', 'shield')],
    () => {
      const mine = works.filter((w) => w.talentId === data.talentId);
      if (!data.portfolioIds.length) data.portfolioIds = mine.filter((w) => w.featured).map((w) => w.id);
      return [h('p', { class: 'muted', text: 'Select the portfolio works most relevant to this role.' }), h('div', { class: 'stack' }, mine.length ? mine.map((w) => {
        const cb = h('input', { type: 'checkbox', value: w.id }); cb.checked = data.portfolioIds.includes(w.id);
        cb.addEventListener('change', () => { data.portfolioIds = cb.checked ? [...data.portfolioIds, w.id] : data.portfolioIds.filter((x) => x !== w.id); });
        return h('label', { class: 'check card' }, cb, h('span', { style: { width: '56px' } }, art(w.palette, w.media[0].icon, { demo: false, cls: 'art-square', photo: workPhoto(w) })), h('span', {}, h('strong', { text: w.title }), h('br'), h('span', { class: 'small muted', text: w.type })));
      }) : h('p', { text: 'This profile has no portfolio works.' }))];
    },
    () => {
      const ta = h('textarea', { class: 'textarea', maxlength: 1000, rows: 8 });
      ta.value = data.cover || `Dear hiring team,\n\nI'm applying for the ${job.title} role. My experience in ${person().skills.slice(0, 2).join(' and ').toLowerCase()} fits this production, and my selected works show comparable projects.\n\n(Synthetic cover letter for demonstration.)`;
      data.cover = ta.value;
      ta.addEventListener('input', () => { data.cover = ta.value; });
      return [field('Cover letter (synthetic content)', ta, { hint: 'Up to 1,000 characters. Do not enter real personal information.' })];
    },
    () => {
      const t = person();
      return [h('h3', { text: 'Review your application' }), h('dl', { class: 'detail-grid' },
        h('dt', { text: 'Job' }), h('dd', { text: `${job.title} — ${lk.empName(job.employerId)}` }),
        h('dt', { text: 'Profile' }), h('dd', { text: `${t.name} (${lk.catName(t.category)})` }),
        h('dt', { text: 'CV' }), h('dd', { text: { 'generated-modern': 'Generated sample CV (Modern)', 'generated-classic': 'Generated sample CV (Classic)', none: 'No CV' }[data.cv] }),
        h('dt', { text: 'Works' }), h('dd', { text: plural(data.portfolioIds.length, 'work') }),
        h('dt', { text: 'Cover letter' }), h('dd', { text: `${clean(data.cover, 1000).slice(0, 160)}…` }))];
    },
    () => [h('div', { class: 'gate', style: { margin: '1rem auto' } }, icon('check-circle', 'icon icon-lg'), h('h3', { text: 'Demonstration application saved' }),
      h('p', { class: 'muted', text: 'Saved in this browser only. It has NOT been sent to the employer or to CID. Track it under My Applications, or switch to an employer/recruiter role to move it through the pipeline.' }),
      h('div', { class: 'cluster' }, h('a', { class: 'btn btn-primary', href: url('dashboard/applications.html') }, 'View my applications'), h('a', { class: 'btn btn-outline', href: url('dashboard/recruitment.html') }, 'Open recruitment board')))],
  ];

  const save = (stage) => {
    const existing = apps.find((a) => a.jobId === job.id && a.talentId === data.talentId && !a.withdrawn);
    if (existing && stage !== 'draft') { toast('This profile already has an application for this job (demo).', 'warning'); return false; }
    store.update((s) => {
      s.applicationsAdded.push({ id: uid('a'), demo: true, local: true, jobId: job.id, talentId: data.talentId, stage, appliedAt: today(), cv: data.cv, coverLetter: clean(data.cover, 1000), portfolioIds: data.portfolioIds, notes: [], interview: null });
    });
    store.log(`${stage === 'draft' ? 'Draft saved' : 'Application submitted'} for ${job.title} (demo)`);
    return true;
  };
  let lastStep = 0;
  const render = () => {
    stepper.replaceChildren(...steps.map((s, i) => h('li', { class: i < step ? 'done' : '', 'aria-current': i === step ? 'step' : null, text: s })));
    content.replaceChildren(...views[step]());
    content.classList.remove('step-in', 'step-back'); void content.offsetWidth;
    content.classList.add('step-in'); content.classList.toggle('step-back', step < lastStep); lastStep = step;
    back.hidden = step === 0 || step === 7;
    draft.hidden = step === 0 || step >= 6;
    next.replaceChildren(step === 6 ? 'Submit demo application' : step === 7 ? 'Close' : 'Continue', step < 6 ? icon('chevron-right') : '');
    content.querySelector('input, textarea, button')?.focus();
  };
  back.addEventListener('click', () => { step = Math.max(0, step - 1); render(); });
  draft.addEventListener('click', () => { if (save('draft')) { toast('Draft saved in this browser (demo).', 'info'); m.close(); } });
  next.addEventListener('click', () => {
    if (step === 7) return m.close();
    if (step === 6 && !save('new')) return;
    step += 1; render();
  });
  render();
}
