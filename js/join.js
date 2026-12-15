// Registration & onboarding demonstration (prefilled synthetic data, no accounts created).
import { h, icon, $ } from './dom.js';
import { url } from './config.js';
import { lookups, talentById } from './data.js';
import { store } from './demo-store.js';
import { field, selectEl, noticeEl, toast, avatar, availability } from './ui.js';

export async function init() {
  const app = $('#join-app');
  const lk = await lookups();
  const choose = () => app.replaceChildren(
    noticeEl('Demonstration onboarding: fields are prefilled with synthetic data. No account is created, and nothing is sent to CID. To contact CID for real, use the Contact page.', 'info', 'info'),
    h('div', { class: 'feature-grid section-tight' },
      h('article', { class: 'card card-hover stack' }, h('span', { class: 'si' }, icon('user-plus')), h('h2', { text: 'Join as a Media Professional' }), h('p', { class: 'muted', text: 'Create a profile, add your CV and best works, and set your availability.' }), h('button', { class: 'btn btn-primary', type: 'button', onclick: () => wizard('professional') }, 'Start professional demo')),
      h('article', { class: 'card card-hover stack' }, h('span', { class: 'si' }, icon('building')), h('h2', { text: 'Join as an Employer' }), h('p', { class: 'muted', text: 'Set up a company profile and your hiring requirements.' }), h('button', { class: 'btn btn-primary', type: 'button', onclick: () => wizard('employer') }, 'Start employer demo')),
      h('article', { class: 'card card-hover stack' }, h('span', { class: 'si' }, icon('eye')), h('h2', { text: 'Explore as a Guest' }), h('p', { class: 'muted', text: 'Browse talent, portfolios and jobs without any setup.' }), h('a', { class: 'btn btn-outline', href: url('talent.html'), onclick: () => store.setRole('guest') }, 'Explore talent'))),
    h('div', { class: 'cluster' }, h('a', { class: 'btn btn-ghost', href: url('contact.html') }, icon('mail'), 'Contact CID for real enquiries')));

  async function wizard(kind) {
    const persona = await talentById(lk.settings.demoPersona.professionalId);
    const steps = kind === 'professional'
      ? ['Professional category', 'Basic profile', 'Skills & experience', 'CV & résumé', 'Best works & portfolio', 'Availability', 'Profile preview', 'Completion']
      : ['Company profile', 'Industry', 'Hiring requirements', 'Preferred categories', 'Project information', 'Completion'];
    const data = kind === 'professional'
      ? { category: persona.category, name: persona.name, headline: persona.headline, city: persona.city, skills: persona.skills.join(', '), years: persona.experienceYears, cv: 'builder', works: 3, availability: 'available' }
      : { company: 'Monsoon Frames Productions (demo)', city: 'Kochi', industry: 'Advertising & ad films', hiring: 'Crew for a 5-day commercial shoot', categories: ['cinematographer', 'makeup-artist', 'video-editor'], project: 'TV commercial for a regional food brand (fictional)' };
    let step = 0;
    const stepper = h('ol', { class: 'stepper', 'aria-label': 'Onboarding progress' });
    const body = h('div', { class: 'card stack' });
    const back = h('button', { class: 'btn btn-ghost', type: 'button' }, icon('chevron-left'), 'Back');
    const next = h('button', { class: 'btn btn-primary', type: 'button' });
    const input = (key, attrs = {}) => { const el = h('input', { class: 'input', value: data[key], maxlength: 120, ...attrs }); el.addEventListener('input', () => { data[key] = el.value; }); return el; };
    const proViews = [
      () => [field('Primary professional category', (() => { const s = selectEl(Object.values(lk.cat).map((c) => [c.id, c.name]), data.category); s.addEventListener('change', () => { data.category = s.value; }); return s; })())],
      () => [h('div', { class: 'form-grid' }, field('Professional name', input('name')), field('City', input('city')), h('div', { class: 'span-all' }, field('Headline', input('headline'))))],
      () => [h('div', { class: 'form-grid' }, field('Skills (comma-separated)', input('skills')), field('Years of experience', input('years', { type: 'number', min: 0, max: 50 })))],
      () => [noticeEl('Real CV upload is disabled in the static prototype. Choose the CV builder to create a sample CV from your profile.', 'warning', 'shield'),
        ...[['builder', 'Build a CV with the CID CV builder (recommended for the demo)'], ['later', 'Add a CV later']].map(([v, l]) => { const r = h('input', { type: 'radio', name: 'cv', value: v }); r.checked = data.cv === v; r.addEventListener('change', () => { data.cv = v; }); return h('label', { class: 'check card' }, r, l); })],
      () => [h('p', { class: 'muted', text: 'Your best works appear first on your profile. In the demo, three sample works are attached to the persona profile.' }), h('div', { class: 'tags' }, ['Showreel', 'Commercial edit', 'Before/after reel'].map((t) => h('span', { class: 'tag', text: t })))],
      () => [field('Availability', (() => { const s = selectEl([['available', 'Available now'], ['soon', 'Available soon'], ['busy', 'On assignment']], data.availability); s.addEventListener('change', () => { data.availability = s.value; }); return s; })())],
      () => [h('div', { class: 'cluster' }, avatar({ initials: data.name.split(' ').map((w) => w[0]).join('').slice(0, 2) }, 'avatar-lg'), h('div', {}, h('h3', { text: data.name }), h('p', { class: 'muted', text: `${lk.catName(data.category)} · ${data.city} · ${data.years} yrs` }), availability({ status: data.availability, label: { available: 'Available now', soon: 'Available soon', busy: 'On assignment' }[data.availability] }))), h('p', { text: data.headline }), h('div', { class: 'tags' }, data.skills.split(',').map((s) => h('span', { class: 'tag', text: s.trim() })))],
      () => [h('div', { class: 'gate', style: { margin: '1rem auto' } }, icon('check-circle', 'icon icon-lg'), h('h3', { text: 'Demonstration onboarding complete' }), h('p', { class: 'muted', text: 'No account was created. You are now viewing the prototype in the Media Professional role.' }), h('div', { class: 'cluster' }, h('a', { class: 'btn btn-primary', href: url('dashboard/professional.html') }, 'Open professional dashboard'), h('a', { class: 'btn btn-outline', href: url('dashboard/cv.html') }, 'Try the CV builder')))],
    ];
    const empViews = [
      () => [h('div', { class: 'form-grid' }, field('Company name', input('company')), field('City', input('city')))],
      () => [field('Industry', (() => { const s = selectEl(['Film production house', 'Television channel', 'Digital media company', 'Advertising & ad films', 'Creative agency', 'Influencer marketing agency', 'YouTube channel', 'Photography studio', 'Wedding production company', 'Event management company', 'Restaurant & hospitality brand', 'Corporate business', 'Startup', 'Independent creator', 'Individual client'], data.industry); s.addEventListener('change', () => { data.industry = s.value; }); return s; })())],
      () => [field('What are you hiring for?', input('hiring'))],
      () => [h('fieldset', {}, h('legend', { text: 'Preferred professional categories' }), h('div', { class: 'role-picker' }, ['director', 'cinematographer', 'cameraman', 'video-editor', 'scriptwriter', 'makeup-artist', 'photographer', 'influencer', 'social-media-manager'].map((c) => {
        const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(data.categories.includes(c)), text: lk.catName(c) });
        b.addEventListener('click', () => { data.categories = data.categories.includes(c) ? data.categories.filter((x) => x !== c) : [...data.categories, c]; b.setAttribute('aria-pressed', String(data.categories.includes(c))); });
        return b;
      })))],
      () => [field('Project information', input('project'))],
      () => [h('div', { class: 'gate', style: { margin: '1rem auto' } }, icon('check-circle', 'icon icon-lg'), h('h3', { text: 'Demonstration employer setup complete' }), h('p', { class: 'muted', text: 'No account was created. You are now viewing the prototype in the Employer role.' }), h('div', { class: 'cluster' }, h('a', { class: 'btn btn-primary', href: url('dashboard/employer.html') }, 'Open employer dashboard'), h('a', { class: 'btn btn-outline', href: url(`build-team.html?roles=${data.categories.join(',')}`) }, 'Build a team')))],
    ];
    const views = kind === 'professional' ? proViews : empViews;
    const render = () => {
      stepper.replaceChildren(...steps.map((s, i) => h('li', { class: i < step ? 'done' : '', 'aria-current': i === step ? 'step' : null, text: s })));
      body.replaceChildren(h('h2', { text: steps[step] }), ...views[step]());
      back.hidden = step === 0 || step === steps.length - 1;
      next.hidden = step === steps.length - 1;
      next.replaceChildren(step === steps.length - 2 ? 'Finish demo' : 'Continue', icon('chevron-right'));
      body.querySelector('input, select')?.focus();
    };
    back.addEventListener('click', () => { step -= 1; render(); });
    next.addEventListener('click', () => {
      step += 1;
      if (step === steps.length - 1) { store.setRole(kind); store.log(`Completed ${kind} onboarding demo`); toast('Demo onboarding complete — no account was created.', 'info'); }
      render();
    });
    app.replaceChildren(h('div', { class: 'cluster', style: { 'margin-bottom': '1rem' } }, h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: choose }, icon('chevron-left'), 'Change role'), h('span', { class: 'badge badge-demo', text: 'Demo onboarding' })), stepper, body, h('div', { class: 'cluster', style: { 'margin-top': '1rem', 'justify-content': 'flex-end' } }, back, next));
    render();
  }
  choose();
}
