// Static (pre-rendered) versions of every data-driven page section, written into the HTML at
// build time from /data. They make the whole site readable with sample data even when its
// scripts cannot run (for example a page opened straight from disk, or JavaScript disabled).
// When the scripts do run, each page module replaces this markup with the interactive version.
// Everything here is synthetic demonstration content and is labelled as such.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconSvg as i } from '../js/icons.js';
import { categoryPhoto, workPhoto } from '../js/photos.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = (n) => JSON.parse(readFileSync(join(root, 'data', `${n}.json`), 'utf8'));
const talent = data('talent').filter((t) => t.active !== false);
const works = data('portfolios');
const jobs = data('jobs');
const employers = data('employers');
const apps = data('applications');
const { projects, assignments } = data('projects');
const categories = data('categories');
const settings = data('settings');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const date = (iso) => (iso ? fmt.format(new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)) : '—');
const catName = (id) => categories.find((c) => c.id === id)?.name || id;
const emp = (id) => employers.find((e) => e.id === id);
const empName = (id) => emp(id)?.displayName || emp(id)?.name || '';
const person = (id) => talent.find((t) => t.id === id) || data('talent').find((t) => t.id === id);
const job = (id) => jobs.find((j) => j.id === id);
const stageLabel = (id) => settings.stages.find((s) => s.id === id)?.label || id;
const typeLabel = (id) => settings.employmentTypes[id] || id;
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2);
const tags = (list, n = 4) => `<div class="tags">${list.slice(0, n).map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</div>`;
const demoBadge = (t = 'Demo') => `<span class="badge badge-demo">${esc(t)}</span>`;
const photoSrc = (rel, key, size = 'sm') => `${rel}assets/photos/${key}${size === 'sm' ? '-sm' : size === 'md' ? '-md' : ''}.jpg`;
const worksBy = (tid) => works.filter((w) => w.talentId === tid);
const bestWork = (tid) => worksBy(tid).find((w) => w.featured) || worksBy(tid)[0];

// Detail links carry the id twice: ?id= for the interactive page, #id for the static fallback.
export const talentUrl = (rel, id) => `${rel}talent-profile.html?id=${id}#${id}`;
export const jobUrl = (rel, id) => `${rel}job-details.html?id=${id}#${id}`;
export const workUrl = (rel, id) => `${rel}portfolio-details.html?id=${id}#${id}`;

// ------------------------------------------------------------------ building blocks
export function art(rel, key, { iconName = 'film', demo = true, play = false, cls = '', large = false } = {}) {
  const img = large
    ? `<img class="art-photo" src="${photoSrc(rel, key, 'md')}" srcset="${photoSrc(rel, key)} 720w, ${photoSrc(rel, key, 'md')} 1200w, ${photoSrc(rel, key, 'lg')} 1600w" sizes="(min-width: 1100px) 900px, 100vw" alt="" width="1600" height="1066" loading="lazy" decoding="async">`
    : `<img class="art-photo" src="${photoSrc(rel, key)}" alt="" width="720" height="480" loading="lazy" decoding="async">`;
  return `<div class="art has-photo ${cls}">${img}${demo ? demoBadge() : ''}${i(iconName, 'icon art-icon')}${play ? `<span class="play" aria-hidden="true">${i('play')}</span>` : ''}</div>`;
}
const avail = (a) => `<span class="avail ${esc(a.status)}"><span class="dot"></span>${esc(a.label)}</span>`;
const avatar = (t, cls = '') => `<span class="avatar ${cls}" aria-hidden="true">${esc(t.initials)}</span>`;

export function talentCard(rel, t) {
  const w = bestWork(t.id);
  const href = talentUrl(rel, t.id);
  return `<article class="card card-hover talent-card">
${art(rel, categoryPhoto(t.category), { iconName: 'sparkles', demo: false, cls: 'tc-cover' })}
<div class="tc-flags">${demoBadge()}${t.verification === 'approved' ? `<span class="badge badge-gold">${i('shield-check')}Verified</span>` : ''}</div>
<div class="tc-body">
<div class="tc-head">${avatar(t)}<div><h3><a href="${href}">${esc(t.name)}</a></h3><div class="tc-title">${esc(catName(t.category))}</div></div></div>
<div class="tc-meta"><span>${i('map-pin')}${esc(t.city || t.location)}</span><span>${i('briefcase')}${t.experienceYears} yrs exp.</span>${avail(t.availability)}</div>
<div class="tags">${t.skills.slice(0, 3).map((s) => `<span class="tag">${esc(s)}</span>`).join('')}<span class="tag">${esc(t.employment.map((e) => e.replace('-', ' ')).join(' · '))}</span></div>
${w ? `<div class="tc-work">${art(rel, workPhoto(w), { iconName: w.media?.[0]?.icon || 'film', demo: false })}<span>Featured: <strong>${esc(w.title)}</strong></span></div>` : ''}
<div class="tc-actions"><a class="btn btn-sm btn-outline" href="${href}">View Profile</a>${t.hasCV ? `<a class="btn btn-sm btn-ghost" href="${talentUrl(rel, t.id)}">${i('file-text')}CV</a>` : ''}<a class="btn btn-sm btn-primary" href="${rel}hire-talent.html">Hire Talent</a></div>
</div>
</article>`;
}

export function jobCard(rel, j) {
  const e = empName(j.employerId);
  return `<article class="card card-hover job-card">
<div class="jc-top"><div class="cluster"><span class="logo-tile" aria-hidden="true">${esc(initials(e))}</span><div><h3><a href="${jobUrl(rel, j.id)}">${esc(j.title)}</a></h3><div class="employer">${esc(e)}</div></div></div>${demoBadge('Sample')}</div>
<div class="jc-meta"><span>${i('briefcase')}${esc(typeLabel(j.employmentType))}</span><span>${i('map-pin')}${esc(j.location)}</span><span>${i('award')}${j.experience.min}–${j.experience.max} yrs</span><span>${i('clock')}Apply by ${date(j.deadline)}</span></div>
${tags(j.skills)}
<div class="jc-foot"><span class="xs subtle">${esc(catName(j.category))} · Posted ${date(j.postedAt)}</span><div class="cluster"><a class="btn btn-sm btn-primary" href="${jobUrl(rel, j.id)}">Apply</a></div></div>
</article>`;
}

export function workCard(rel, w) {
  return `<article class="card card-hover work-card">
<a class="wc-open" href="${workUrl(rel, w.id)}" aria-label="Open ${esc(w.title)}">${art(rel, workPhoto(w), { iconName: w.media?.[0]?.icon || 'film', play: w.mediaKind === 'video' })}</a>
<div class="wc-body"><span class="xs subtle">${esc(w.type)}${w.featured ? ' · Best work' : ''}</span><h3><a href="${workUrl(rel, w.id)}">${esc(w.title)}</a></h3><span class="small muted">by ${esc(person(w.talentId)?.name || '')}</span></div>
</article>`;
}

const notice = (text, icon = 'info') => `<div class="notice">${i(icon)}<div>${esc(text)}</div></div>`;
const staticNote = (rel) => `<p class="xs subtle static-note">${i('info')} Showing the built-in sample data. Filters, saving, applying and other interactive features run when the site is served over the web (GitHub Pages or <code>node tools/serve.mjs</code>).</p>`;
const resultsBar = (text) => `<div class="results-bar"><div class="cluster"><p class="small muted">${esc(text)}</p></div></div>`;

// ------------------------------------------------------------------ listing pages
export function jobsListing(rel) {
  const open = jobs.filter((j) => j.status === 'open').sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  return `${notice('These are sample listings from fictional employers, shown to demonstrate the job board. They are not real vacancies.', 'alert')}
${resultsBar(`${open.length} opportunities`)}
<div class="results-grid">${open.map((j) => jobCard(rel, j)).join('\n')}</div>
${staticNote(rel)}`;
}

export function talentListing(rel) {
  const list = [...talent].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  return `${notice('Every profile here is a fictional demonstration profile. No real people are shown.')}
${resultsBar(`${list.length} professionals`)}
<div class="results-grid">${list.map((t) => talentCard(rel, t)).join('\n')}</div>
${staticNote(rel)}`;
}

export function portfolioListing(rel) {
  const list = [...works].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  return `${notice('Demonstration portfolio entries. Images are freely licensed illustrative photos (see Photo credits); no real client work is shown.')}
${resultsBar(`${list.length} works`)}
<div class="results-grid">${list.map((w) => workCard(rel, w)).join('\n')}</div>
${staticNote(rel)}`;
}

// ------------------------------------------------------------------ detail pages
// One section per item; CSS shows the one named in the URL hash (or the first by default).
const panel = (title, body) => `<section class="card stack"><h2 class="h4">${esc(title)}</h2>${body}</section>`;
const dl = (rows) => `<dl class="facts">${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const ul = (list) => `<ul class="ticks">${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

export function jobDetails(rel) {
  return `<div class="static-details">${jobs.map((j) => {
    const e = emp(j.employerId);
    const related = jobs.filter((x) => x.id !== j.id && x.category === j.category && x.status === 'open').slice(0, 3);
    return `<article class="static-detail container section" id="${j.id}">
<nav class="breadcrumb" aria-label="Breadcrumb"><a href="${rel}index.html">Home</a> / <a href="${rel}jobs.html">Jobs &amp; Projects</a></nav>
${notice('Sample listing from a fictional employer. It is not a real vacancy.', 'alert')}
<div class="profile-grid">
<div class="stack">
<div class="cluster"><span class="logo-tile" aria-hidden="true">${esc(e?.initials || initials(empName(j.employerId)))}</span><div><h1>${esc(j.title)}</h1><p class="muted">${esc(empName(j.employerId))} · ${esc(e?.industry || '')}</p></div></div>
<div class="jc-meta"><span>${i('briefcase')}${esc(typeLabel(j.employmentType))}</span><span>${i('map-pin')}${esc(j.location)} · ${esc(j.workMode)}</span><span>${i('award')}${j.experience.min}–${j.experience.max} yrs</span><span>${i('users')}${j.positions} position${j.positions > 1 ? 's' : ''}</span></div>
${panel('About the role', `<p>${esc(j.description)}</p>`)}
${panel('Responsibilities', ul(j.responsibilities || []))}
${panel('What we are looking for', ul(j.qualifications || []))}
${panel('Skills', tags(j.skills, 12))}
</div>
<aside class="stack">
<div class="card stack card-glass">${dl([['Compensation', esc(j.compensation)], ['Duration', esc(j.duration)], ['Apply by', date(j.deadline)], ['Posted', date(j.postedAt)], ['Category', esc(catName(j.category))], ['Status', j.status === 'open' ? 'Open' : 'Closed']])}
<a class="btn btn-primary btn-block" href="${jobUrl(rel, j.id)}">Apply (demo)</a></div>
<div class="card stack"><h2 class="h4">Similar opportunities</h2>${related.map((x) => `<a class="related-link" href="${jobUrl(rel, x.id)}"><strong>${esc(x.title)}</strong><span class="xs subtle">${esc(empName(x.employerId))} · ${esc(x.location)}</span></a>`).join('') || '<p class="small muted">No similar listings.</p>'}</div>
</aside>
</div>
</article>`;
  }).join('\n')}</div>`;
}

export function talentProfiles(rel) {
  return `<div class="static-details">${talent.map((t) => {
    const mine = worksBy(t.id);
    return `<article class="static-detail" id="${t.id}">
${art(rel, categoryPhoto(t.category), { iconName: 'sparkles', demo: false, large: true, cls: 'profile-cover' })}
<div class="container section-tight">
<nav class="breadcrumb" aria-label="Breadcrumb"><a href="${rel}index.html">Home</a> / <a href="${rel}talent.html">Discover Talent</a></nav>
${notice('Fictional demonstration profile. No real person is shown.')}
<div class="profile-grid">
<div class="stack">
<div class="cluster">${avatar(t, 'avatar-lg')}<div><h1>${esc(t.name)}</h1><p class="lead">${esc(t.headline)}</p><div class="tc-meta"><span>${i('map-pin')}${esc(t.location)}</span><span>${i('briefcase')}${t.experienceYears} yrs experience</span>${avail(t.availability)}</div></div></div>
${panel('About', `<p>${esc(t.summary)}</p>`)}
${mine.length ? panel('Portfolio', `<div class="results-grid">${mine.map((w) => workCard(rel, w)).join('')}</div>`) : ''}
${panel('Experience', (t.experience || []).map((x) => `<div class="timeline-item"><strong>${esc(x.title)}</strong> · <span class="muted">${esc(x.org)}</span><div class="xs subtle">${esc(x.from)} – ${esc(x.to)}</div><p class="small">${esc(x.summary)}</p></div>`).join(''))}
${panel('Education', (t.education || []).map((x) => `<p class="small"><strong>${esc(x.course)}</strong> · ${esc(x.school)} · ${esc(x.year)}</p>`).join(''))}
</div>
<aside class="stack">
<div class="card stack card-glass">${dl([['Category', esc(catName(t.category))], ['Languages', esc((t.languages || []).join(', '))], ['Work types', esc(t.employment.map((e) => e.replace('-', ' ')).join(', '))], ['Work modes', esc((t.workModes || []).join(', '))], ['Verification', t.verification === 'approved' ? 'Verified (demo)' : 'Pending (demo)']])}
<a class="btn btn-primary btn-block" href="${rel}hire-talent.html">Hire ${esc(t.name.split(' ')[0])}</a></div>
${panel('Skills', tags(t.skills, 12))}
${t.software?.length ? panel('Software', tags(t.software, 10)) : ''}
${t.equipment?.length ? panel('Equipment', tags(t.equipment, 10)) : ''}
</aside>
</div>
</div>
</article>`;
  }).join('\n')}</div>`;
}

export function workDetails(rel) {
  return `<div class="static-details">${works.map((w) => {
    const t = person(w.talentId);
    const more = worksBy(w.talentId).filter((x) => x.id !== w.id).slice(0, 3);
    return `<article class="static-detail container section" id="${w.id}">
<nav class="breadcrumb" aria-label="Breadcrumb"><a href="${rel}index.html">Home</a> / <a href="${rel}portfolios.html">Explore Portfolios</a></nav>
<div class="profile-grid">
<div class="stack">
${art(rel, workPhoto(w), { iconName: w.media?.[0]?.icon || 'film', play: w.mediaKind === 'video', large: true, cls: 'work-hero-art' })}
<div class="thumbs">${(w.media || []).slice(0, 4).map((m, k) => art(rel, workPhoto(w, k), { iconName: m.icon || 'image', demo: false })).join('')}</div>
<h1>${esc(w.title)}</h1>
<p>${esc(w.description)}</p>
<p class="xs subtle">Illustrative photos — see <a href="${rel}photo-credits.html">Photo credits</a>.</p>
</div>
<aside class="stack">
<div class="card stack card-glass">${dl([['Type', esc(w.type)], ['Role', esc(w.role)], ['Client', esc(w.client)], ['Date', date(w.date)], ['Tools', esc((w.tools || []).join(', '))]])}${tags(w.skills || [], 6)}</div>
${t ? `<div class="card stack"><div class="cluster">${avatar(t)}<div><strong>${esc(t.name)}</strong><div class="xs subtle">${esc(catName(t.category))}</div></div></div><a class="btn btn-outline btn-block" href="${talentUrl(rel, t.id)}">View profile</a></div>` : ''}
${more.length ? `<div class="card stack"><h2 class="h4">More by ${esc(t?.name.split(' ')[0] || 'this creator')}</h2>${more.map((x) => `<a class="related-link" href="${workUrl(rel, x.id)}"><strong>${esc(x.title)}</strong><span class="xs subtle">${esc(x.type)}</span></a>`).join('')}</div>` : ''}
</aside>
</div>
</article>`;
  }).join('\n')}</div>`;
}

// ------------------------------------------------------------------ interactive tools
const featured = () => talent.filter((t) => t.featured);

export function compareStatic(rel) {
  const list = featured().slice(0, 3);
  const row = (label, fn) => `<tr><th scope="row">${esc(label)}</th>${list.map((t) => `<td>${fn(t)}</td>`).join('')}</tr>`;
  return `${notice('Example comparison of three demonstration profiles.')}
<div class="table-wrap"><table class="table compare-table"><thead><tr><th scope="col">Professional</th>${list.map((t) => `<th scope="col"><div class="cluster">${avatar(t)}<a href="${talentUrl(rel, t.id)}">${esc(t.name)}</a></div></th>`).join('')}</tr></thead><tbody>
${row('Category', (t) => esc(catName(t.category)))}
${row('Location', (t) => esc(t.location))}
${row('Experience', (t) => `${t.experienceYears} years`)}
${row('Availability', (t) => avail(t.availability))}
${row('Top skills', (t) => esc(t.skills.slice(0, 4).join(', ')))}
${row('Languages', (t) => esc((t.languages || []).join(', ')))}
${row('Work types', (t) => esc(t.employment.join(', ')))}
${row('Portfolio works', (t) => String(worksBy(t.id).length))}
</tbody></table></div>
${staticNote(rel)}`;
}

const TEAM = [['director', 1], ['cinematographer', 1], ['cameraman', 2], ['video-editor', 1], ['sound-engineer', 1], ['makeup-artist', 1]];
export function teamStatic(rel) {
  const picks = TEAM.map(([cat]) => talent.find((t) => t.category === cat)).filter(Boolean);
  return `<div class="team-panel">
<div class="card stack"><h2 class="h4">Example crew: brand film shoot</h2>
<ul class="list">${TEAM.map(([cat, n]) => `<li><span class="grow"><strong>${esc(catName(cat))}</strong></span><span class="badge">${n}</span></li>`).join('')}</ul>
<h3 class="h4">Suggested professionals (demo)</h3>
<div class="results-grid">${picks.map((t) => talentCard(rel, t)).join('')}</div></div>
<aside class="card card-glass team-summary stack"><h2 class="h4">Team summary</h2>${dl([['Roles', String(TEAM.length)], ['Headcount', String(TEAM.reduce((a, [, n]) => a + n, 0))], ['Production type', 'Brand / commercial film'], ['Location', 'Kochi, Kerala']])}<a class="btn btn-primary btn-block" href="${rel}hire-talent.html">Send team enquiry</a></aside>
</div>
${staticNote(rel)}`;
}

export function joinStatic(rel) {
  const card = (title, icon, steps) => `<article class="card stack card-hover"><span class="si">${i(icon)}</span><h2 class="h4">${esc(title)}</h2><ol class="ticks">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></article>`;
  return `<div class="feature-grid">
${card('Join as a media professional', 'user', ['Pick your craft from 49 categories', 'Add headline, skills and availability', 'Build or attach a CV', 'Showcase your best works', 'Get discovered and apply to jobs'])}
${card('Join as an employer', 'building', ['Tell us about your organisation', 'Post jobs, gigs or a whole crew', 'Search and compare talent', 'Shortlist and interview', 'Hire through CID'])}
${card('Partner with CID', 'handshake', ['Influencer and celebrity collaborations', 'Media production partnerships', 'Brand and business tie-ups', 'Talk to the CID team', 'Grow together'])}
</div>
${staticNote(rel)}`;
}

export function contactStatic(rel) {
  return `${notice('Official CID contact channels will appear here once they are confirmed. Until then, use the enquiry topics below with the founders’ verified Instagram pages.')}
<div class="feature-grid">${settings.enquiryCategories.map((c) => `<article class="card"><span class="si">${i('mail')}</span><h2 class="h4">${esc(c)}</h2><p>Tell CID what you need and the team will route it to the right people.</p></article>`).join('')}</div>
${staticNote(rel)}`;
}

export function demoStatic(rel) {
  const roles = [['professional', 'Media Professional', 'user', 'dashboard/professional.html', 'Profile, CV, portfolio and applications.'], ['employer', 'Employer', 'building', 'dashboard/employer.html', 'Post jobs, review candidates, run the pipeline.'], ['recruiter', 'CID Recruiter', 'target', 'dashboard/recruitment.html', 'Kanban pipeline across every job.'], ['admin', 'CID Administrator', 'shield', 'dashboard/admin.html', 'Talent management, workforce and settings.']];
  return `<div class="feature-grid">${roles.map(([, label, icon, href, text]) => `<article class="card card-hover stack"><span class="si">${i(icon)}</span><h2 class="h4">${esc(label)}</h2><p>${esc(text)}</p><a class="btn btn-outline" href="${rel}${href}">Open dashboard ${i('arrow-right')}</a></article>`).join('')}</div>
<div class="stat-grid section-tight">${[['Professionals', talent.length], ['Portfolio works', works.length], ['Jobs', jobs.length], ['Applications', apps.length], ['Employers', employers.length], ['Projects', projects.length]].map(([l, v]) => `<div class="stat"><div class="label">${esc(l)}</div><div class="value">${v}</div></div>`).join('')}</div>
${staticNote(rel)}`;
}

// ------------------------------------------------------------------ homepage sections
export const homeFeaturedTalent = (rel) => featured().slice(0, 10).map((t) => talentCard(rel, t)).join('');
export function homeWorks(rel) {
  const shapes = ['b-big', '', 'b-tall', '', 'b-wide', '', '', 'b-wide', ''];
  return works.filter((w) => w.featured).slice(0, 9).map((w, k) => `<div class="bento-item ${shapes[k] || ''}">${art(rel, workPhoto(w), { iconName: w.media?.[0]?.icon || 'film', play: w.mediaKind === 'video' })}<div class="bento-cap"><strong>${esc(w.title)}</strong><span>${esc(w.type)} · ${esc(person(w.talentId)?.name || '')}</span></div><a class="bento-link" href="${workUrl(rel, w.id)}" aria-label="Open ${esc(w.title)}"></a></div>`).join('');
}
export const homeJobs = (rel) => jobs.filter((j) => j.status === 'open').sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, 6).map((j) => jobCard(rel, j)).join('');
export const homeRoles = () => TEAM.map(([cat]) => `<span class="chip is-active">${esc(catName(cat))}</span>`).join('');
export const homeTeamSummary = () => `<p class="small">Example crew: ${TEAM.reduce((a, [, n]) => a + n, 0)} people across ${TEAM.length} roles.</p><ul class="list">${TEAM.map(([cat, n]) => `<li><span class="grow">${esc(catName(cat))}</span><span class="badge">${n}</span></li>`).join('')}</ul>`;

// ------------------------------------------------------------------ dashboards
const statGrid = (rows) => `<div class="stat-grid">${rows.map(([l, v, icon]) => `<div class="stat"><div class="label">${icon ? i(icon) : ''}${esc(l)}</div><div class="value">${esc(v)}</div></div>`).join('')}</div>`;
const dpanel = (title, body, cls = '') => `<section class="panel ${cls}"><div class="panel-head"><h2>${esc(title)}</h2></div>${body}</section>`;
const table = (heads, rows) => `<div class="table-wrap"><table class="table"><thead><tr>${heads.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const dhead = (role, title, sub) => `<div class="dash-head"><div><div class="cluster"><span class="badge badge-demo">Demo · ${esc(role)}</span></div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></div>`;
const stageBadge = (s) => `<span class="badge">${esc(stageLabel(s))}</span>`;

const pro = person(settings.demoPersona.professionalId) || talent[0];
const employer = emp(settings.demoPersona.employerId) || employers[0];
const proApps = apps.filter((a) => a.talentId === pro.id);
const empJobs = jobs.filter((j) => j.employerId === employer.id);
const empApps = apps.filter((a) => empJobs.some((j) => j.id === a.jobId));
const appRow = (rel, a, withPerson = false) => {
  const j = job(a.jobId); const t = person(a.talentId);
  if (!j || !t) return '';
  return `<tr>${withPerson ? `<td><a href="${talentUrl(rel, t.id)}">${esc(t.name)}</a><div class="xs subtle">${esc(catName(t.category))}</div></td>` : ''}<td><a href="${jobUrl(rel, j.id)}">${esc(j.title)}</a><div class="xs subtle">${esc(empName(j.employerId))}</div></td><td>${stageBadge(a.stage)}</td><td>${date(a.appliedAt)}</td><td>${a.interview ? `${date(a.interview.date)} · ${esc(a.interview.time)}` : '—'}</td></tr>`;
};

export function dashboard(page, rel) {
  const n = (x) => String(x);
  switch (page) {
    case 'dash-professional':
    case 'dash-applications':
      return `${dhead('Media Professional', page === 'dash-professional' ? `Welcome back, ${pro.name.split(' ')[0]}` : 'My applications', 'Sample data for the demonstration persona.')}
${statGrid([['Applications', n(proApps.length), 'send'], ['Interviews', n(proApps.filter((a) => a.stage === 'interview').length), 'calendar'], ['Shortlisted', n(proApps.filter((a) => a.stage === 'shortlisted').length), 'star'], ['Portfolio works', n(worksBy(pro.id).length), 'image']])}
${dpanel('Applications', table(['Job', 'Stage', 'Applied', 'Interview'], proApps.map((a) => appRow(rel, a))))}
${page === 'dash-professional' ? dpanel('Recommended jobs', `<div class="results-grid">${jobs.filter((j) => j.category === pro.category && j.status === 'open').slice(0, 3).map((j) => jobCard(rel, j)).join('') || jobs.slice(0, 3).map((j) => jobCard(rel, j)).join('')}</div>`) : ''}`;
    case 'dash-profile':
      return `${dhead('Media Professional', 'Edit profile', 'Personal and professional information shown on your public profile.')}
<div class="card stack"><div class="cluster">${avatar(pro, 'avatar-lg')}<div><h2>${esc(pro.name)}</h2><p class="muted">${esc(pro.headline)}</p></div></div>
${dl([['Category', esc(catName(pro.category))], ['Location', esc(pro.location)], ['Experience', `${pro.experienceYears} years`], ['Availability', esc(pro.availability.label)], ['Languages', esc((pro.languages || []).join(', '))]])}${tags(pro.skills, 10)}</div>`;
    case 'dash-cv':
      return `${dhead('Media Professional', 'CV & résumé', 'Preview of the sample CV built from the profile.')}
<article class="card cv-doc stack"><h2>${esc(pro.name)}</h2><p class="muted">${esc(pro.headline)} · ${esc(pro.location)}</p><p>${esc(pro.summary)}</p>
<h3 class="h4">Experience</h3>${(pro.experience || []).map((x) => `<p class="small"><strong>${esc(x.title)}</strong>, ${esc(x.org)} (${esc(x.from)}–${esc(x.to)})<br>${esc(x.summary)}</p>`).join('')}
<h3 class="h4">Education</h3>${(pro.education || []).map((x) => `<p class="small">${esc(x.course)}, ${esc(x.school)} (${esc(x.year)})</p>`).join('')}
<h3 class="h4">Skills</h3>${tags(pro.skills, 12)}</article>`;
    case 'dash-portfolio':
      return `${dhead('Media Professional', 'Portfolio & best works', 'Your works, in display order.')}<div class="results-grid">${worksBy(pro.id).map((w) => workCard(rel, w)).join('')}</div>`;
    case 'dash-employer':
    case 'dash-post-job':
      return `${dhead('Employer', page === 'dash-employer' ? employer.displayName : 'Post a job or project', 'Sample data for the demonstration employer.')}
${statGrid([['Open jobs', n(empJobs.filter((j) => j.status === 'open').length), 'briefcase'], ['Applications', n(empApps.length), 'inbox'], ['Shortlisted', n(empApps.filter((a) => a.stage === 'shortlisted').length), 'star'], ['Hired', n(empApps.filter((a) => a.stage === 'hired').length), 'check']])}
${dpanel('Your listings', table(['Job', 'Type', 'Applications', 'Deadline'], empJobs.map((j) => `<tr><td><a href="${jobUrl(rel, j.id)}">${esc(j.title)}</a></td><td>${esc(typeLabel(j.employmentType))}</td><td>${apps.filter((a) => a.jobId === j.id).length}</td><td>${date(j.deadline)}</td></tr>`)))}`;
    case 'dash-candidates':
      return `${dhead('Employer', 'Candidates', 'Everyone who applied to your listings.')}${dpanel('Applicants', table(['Candidate', 'Job', 'Stage', 'Applied', 'Interview'], empApps.map((a) => appRow(rel, a, true))))}`;
    case 'dash-recruitment':
      return `${dhead('CID Recruiter', 'Recruitment pipeline', 'Candidates by stage across all sample jobs.')}
<div class="kanban">${settings.stages.map((s) => { const list = apps.filter((a) => a.stage === s.id).slice(0, 8); return `<section class="kanban-col"><header><span>${esc(s.label)}</span><span class="badge tnum">${apps.filter((a) => a.stage === s.id).length}</span></header><ul>${list.map((a) => { const t = person(a.talentId); const j = job(a.jobId); return t && j ? `<li class="kcard"><strong>${esc(t.name)}</strong><div class="kmeta"><span>${esc(catName(t.category))}</span><span>${t.experienceYears} yrs</span></div><div class="small">${esc(j.title)}</div><div class="kmeta"><span>Applied ${date(a.appliedAt)}</span></div></li>` : ''; }).join('')}</ul></section>`; }).join('')}</div>`;
    case 'dash-admin':
    case 'dash-talent-management':
      return `${dhead('CID Administrator', page === 'dash-admin' ? 'Platform overview' : 'Talent management', 'Sample platform data.')}
${statGrid([['Professionals', n(talent.length), 'users'], ['Verified', n(talent.filter((t) => t.verification === 'approved').length), 'shield'], ['Open jobs', n(jobs.filter((j) => j.status === 'open').length), 'briefcase'], ['Applications', n(apps.length), 'inbox']])}
${dpanel('Professionals', table(['Name', 'Category', 'City', 'Experience', 'Verification'], talent.slice(0, page === 'dash-admin' ? 12 : 72).map((t) => `<tr><td><a href="${talentUrl(rel, t.id)}">${esc(t.name)}</a></td><td>${esc(catName(t.category))}</td><td>${esc(t.city)}</td><td>${t.experienceYears} yrs</td><td>${t.verification === 'approved' ? '<span class="badge badge-gold">Verified</span>' : '<span class="badge">Pending</span>'}</td></tr>`)))}`;
    case 'dash-workforce':
      return `${dhead('CID Administrator', 'Workforce', 'Projects and crew assignments (sample).')}
${statGrid([['Projects', n(projects.length), 'layers'], ['Assignments', n(assignments.length), 'users']])}
${projects.map((p) => dpanel(p.name || p.title, table(['Professional', 'Role', 'From', 'To'], assignments.filter((a) => a.projectId === p.id).map((a) => { const t = person(a.talentId); return `<tr><td>${t ? `<a href="${talentUrl(rel, t.id)}">${esc(t.name)}</a>` : '—'}</td><td>${esc(a.role ? catName(a.role) : '')}</td><td>${date(a.start)}</td><td>${date(a.end)}</td></tr>`; })))).join('')}`;
    case 'dash-settings':
      return `${dhead('CID Administrator', 'Demo settings', 'Switch demo roles and reset sample data.')}${demoStatic(rel)}`;
    default:
      return '';
  }
}
