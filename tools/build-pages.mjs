// Generates every static HTML page of the CID recruitment prototype from shared layout + /data.
// Run: node tools/build-pages.mjs — the generated .html files are committed, so GitHub Pages
// serves them directly with no build step.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconSvg as i } from '../js/icons.js';

const SITE_URL = process.env.CID_SITE_URL || 'https://cidmedia.github.io/';
const GSC_TOKEN = process.env.CID_GSC_TOKEN || '';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = (n) => JSON.parse(readFileSync(join(root, 'data', `${n}.json`), 'utf8'));
const company = data('company');
const founders = data('founders');
const { roles, categories } = data('roles');
const campaign = data('campaigns')[0];
const SITE_NAME = 'CID Recruitment';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = (href, label, cls = 'btn btn-sm btn-outline', ic = 'external') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${i(ic)}${esc(label)}<span class="sr-only"> (opens in a new tab)</span></a>`;
const fmtIST = (iso) => `${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso))} IST`;

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self'",
  "connect-src 'self'", "frame-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "manifest-src 'self'", "worker-src 'self'", 'upgrade-insecure-requests',
].join('; ');

// Module preloads: main.js's static imports plus the page module and its static imports.
const mainSrc = readFileSync(join(root, 'js', 'main.js'), 'utf8');
const PAGE_MODULE = Object.fromEntries([...mainSrc.matchAll(/'?([\w-]+)'?: \(\) => import\('\.\/([\w/-]+\.js)'\)/g)].map((m) => [m[1], m[2]]));
function moduleGraph(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  let src = '';
  try { src = readFileSync(join(root, 'js', file), 'utf8'); } catch { return seen; }
  const dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/') + 1) : '';
  for (const m of src.matchAll(/^\s*import\s[^'"]*?from\s+'(\.{1,2}\/[\w/.-]+\.js)'/gm)) {
    const resolved = new URL(m[1], `http://x/js/${dir}`).pathname.replace(/^\/js\//, '');
    moduleGraph(resolved, seen);
  }
  return seen;
}
const preloads = (p, rel) => {
  const set = moduleGraph('main.js');
  if (p.admin) moduleGraph('admin/shell.js', set);
  if (PAGE_MODULE[p.page]) moduleGraph(PAGE_MODULE[p.page], set);
  set.delete('main.js');
  return [...set].map((f) => `<link rel="modulepreload" href="${rel}js/${f}">`).join('\n');
};

function head(p, rel) {
  const canonical = SITE_URL + (p.path === 'index.html' ? '' : p.path);
  const title = p.path === 'index.html' ? `CID Recruitment 2026 | ${company.campaignTitle}` : `${p.title} | ${SITE_NAME}`;
  const robots = p.noindex ? 'noindex, nofollow' : 'index, follow';
  const ld = (p.jsonld || []).map((g) => `<script type="application/ld+json">${JSON.stringify(g).replace(/</g, '\\u003c')}</script>`).join('\n');
  const ogImage = `${SITE_URL}assets/branding/og-image.jpg`;
  const social = p.noindex ? '' : `
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="CID – Join the Future of Media">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${esc(ogImage)}">${GSC_TOKEN ? `
<meta name="google-site-verification" content="${esc(GSC_TOKEN)}">` : ''}`;
  return `<!DOCTYPE html>
<html lang="en-IN" data-theme="dark">
<head>
<meta charset="utf-8">${p.path === '404.html' ? `
<base href="${new URL(SITE_URL).pathname}">` : ''}${p.refresh ? `
<meta http-equiv="refresh" content="0; url=${p.refresh}">` : ''}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#080808">
<meta name="color-scheme" content="dark light">${social}
<meta name="application-name" content="CID Recruitment">
<link rel="manifest" href="${rel}manifest.webmanifest">
<link rel="icon" href="${rel}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${rel}assets/icons/favicon-32.png">
<link rel="apple-touch-icon" href="${rel}assets/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="CID">
<link rel="preload" href="${rel}assets/fonts/manrope-latin-wght.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${rel}css/cid.min.css">
<script src="${rel}js/core-ui.js"></script>${(p.vendor || []).map((v) => `
<script src="${rel}assets/vendor/${v}" defer></script>`).join('')}
<script type="module" src="${rel}js/main.js"></script>
${preloads(p, rel)}
${ld}
</head>`;
}

// ------------------------------------------------------------------ public layout
const NAV = [['index.html', 'Home'], ['index.html#about', 'About CID'], ['index.html#roles', 'Available Roles'], ['index.html#founders', 'Our Founders'], ['index.html#how', 'How to Apply'], ['index.html#faqs', 'FAQs']];

function header(p, rel) {
  const cur = (h) => (h === p.path ? ' aria-current="page"' : '');
  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container-wide bar">
    <a class="brand" href="${rel}index.html" aria-label="CID Recruitment, home">
      <img src="${rel}assets/branding/cid-wordmark.jpg" width="99" height="38" alt="CID logo">
      <span class="brand-text"><strong>Recruitment 2026</strong><span>Celebrities Influencers Direct You</span></span>
    </a>
    <nav class="primary-nav" aria-label="Primary">
      <ul>${NAV.map(([h, l]) => `<li><a href="${rel}${h}"${cur(h)}>${l}</a></li>`).join('')}</ul>
    </nav>
    <div class="header-actions">
      <button class="icon-btn" type="button" data-install hidden aria-label="Install the CID app" title="Install app">${i('download')}</button>
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme">${i('sun')}</button>
      <a class="btn btn-sm btn-primary btn-cta-primary" href="${rel}apply.html" data-apply-link>Apply Now</a>
      <button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="Menu">${i('menu')}</button>
    </div>
  </div>
</header>
<nav class="mobile-nav" id="mobile-nav" aria-label="Mobile" hidden>
  <ul>${NAV.map(([h, l]) => `<li><a href="${rel}${h}"${cur(h)}>${l}${i('chevron-right')}</a></li>`).join('')}</ul>
  <div class="cta-stack">
    <a class="btn btn-primary btn-lg" href="${rel}apply.html" data-apply-link>Apply Now</a>
    <button class="btn btn-ghost" type="button" data-install hidden>${i('download')}Install app</button>
  </div>
</nav>`;
}

function footer(rel) {
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand">
      <img src="${rel}assets/branding/cid-logo-640.jpg" width="120" height="120" alt="CID – Celebrities Influencers Direct You logo" loading="lazy">
      <p class="muted small">${esc(company.fullName)}<br>${esc(company.headline)}</p>
      <div class="cluster"><span class="status-pill" data-network>Online</span><button class="btn btn-xs btn-ghost" type="button" data-install hidden>${i('download')}Install app</button></div>
    </div>
    <div><h2>Recruitment</h2><ul>
      <li><a href="${rel}index.html#roles">Available Roles</a></li><li><a href="${rel}apply.html">Apply Now</a></li><li><a href="${rel}index.html#how">How to Apply</a></li><li><a href="${rel}index.html#faqs">FAQs</a></li></ul></div>
    <div><h2>CID</h2><ul>
      <li><a href="${rel}index.html#about">About CID</a></li><li><a href="${rel}index.html#founders">Our Founders</a></li>${founders.flatMap((f) => f.links.filter((l) => l.type === 'instagram').slice(0, 1).map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.handle)} on Instagram<span class="sr-only"> (opens in a new tab)</span></a></li>`)).join('')}</ul></div>
    <div><h2>Help</h2><ul>
      <li><a href="${rel}privacy-policy.html">Privacy Policy</a></li><li><a href="${rel}terms.html">Terms of Use</a></li><li><a href="${rel}photo-credits.html">Photo credits</a></li><li><a href="${rel}admin/login.html">Admin demo</a></li></ul></div>
  </div>
  <div class="container footer-bottom">
    <span>© <span data-year>2026</span> CID — Celebrities Influencers Direct You.</span>
    <span>Interactive prototype: applications submitted here are simulated and are not sent to CID.</span>
  </div>
</footer>`;
}

// ------------------------------------------------------------------ admin layout
const ADMIN_NAV = [
  ['Overview', [['dashboard.html', 'Dashboard', 'layout'], ['activity.html', 'Activity log', 'list']]],
  ['Candidates', [['candidates.html', 'All candidates', 'users'], ['shortlist.html', 'Shortlist', 'bookmark'], ['candidate-lists.html', 'Candidate lists', 'layers'], ['compare.html', 'Compare', 'git-compare'], ['candidate-form.html', 'Add candidate', 'user-plus']]],
  ['Hiring', [['recruitment-pipeline.html', 'Pipeline', 'columns'], ['interviews.html', 'Interviews', 'calendar'], ['selected-candidates.html', 'Selected team', 'award'], ['communications.html', 'Communications', 'send']]],
  ['Setup', [['roles.html', 'Roles', 'briefcase'], ['campaigns.html', 'Campaign', 'megaphone'], ['reports.html', 'Reports & export', 'bar-chart'], ['settings.html', 'Settings', 'settings']]],
];

function adminShell(p, rel) {
  const file = p.path.replace('admin/', '');
  const cur = (h) => (h === file ? ' aria-current="page"' : '');
  return `<a class="skip-link" href="#main">Skip to content</a>
<div class="admin">
  <aside class="admin-side" id="admin-side" aria-label="Admin navigation">
    <a class="admin-brand" href="${rel}admin/dashboard.html"><img src="${rel}assets/branding/cid-wordmark.jpg" width="84" height="32" alt="CID"><span>Recruitment<br><small>Admin demo</small></span></a>
    <nav>${ADMIN_NAV.map(([t, links]) => `<h2>${t}</h2><ul>${links.map(([h, l, ic]) => `<li><a href="${rel}admin/${h}"${cur(h)}>${i(ic)}${l}</a></li>`).join('')}</ul>`).join('')}</nav>
    <div class="admin-side-foot">
      <span class="status-pill" data-campaign-pill>Campaign</span>
      <a class="btn btn-xs btn-ghost" href="${rel}index.html">${i('external')}Public site</a>
      <button class="btn btn-xs btn-ghost" type="button" data-reset-demo>${i('refresh')}Reset demo data</button>
    </div>
  </aside>
  <div class="admin-main">
    <header class="admin-top">
      <button class="icon-btn admin-side-toggle" type="button" data-side-toggle aria-controls="admin-side" aria-expanded="false" aria-label="Admin menu">${i('menu')}</button>
      <form class="admin-search" role="search" action="${rel}admin/candidates.html">
        <label class="sr-only" for="global-search">Search candidates</label>
        <span class="input-icon">${i('search')}<input class="input" id="global-search" name="q" type="search" autocomplete="off" placeholder="Search candidates  ( / )" role="combobox" aria-expanded="false" aria-controls="global-search-results" aria-autocomplete="list"></span>
        <ul class="search-results" id="global-search-results" role="listbox" aria-label="Matching candidates" hidden></ul>
      </form>
      <div class="admin-top-actions">
        <span class="badge badge-demo" title="Frontend demonstration mode. This is not a secure login.">Demo mode</span>
        <div class="notif-wrap"><button class="icon-btn" type="button" data-notifications aria-expanded="false" aria-label="Notifications">${i('bell')}<span class="count" hidden>0</span></button></div>
        <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme">${i('sun')}</button>
        <label class="role-switch"><span class="sr-only">Demo permission role</span><select class="select select-sm" data-role-switch aria-label="Demo permission role"></select></label>
        <button class="btn btn-sm btn-ghost" type="button" data-signout>${i('log-in')}<span class="hide-sm">Sign out</span></button>
      </div>
    </header>
    <main class="admin-view" id="main" tabindex="-1">
      <noscript><div class="notice">JavaScript is required for the admin demonstration.</div></noscript>
      <div id="view" aria-live="polite"><div class="skeleton skeleton-head" aria-hidden="true"></div><div class="skeleton" aria-hidden="true"></div><div class="skeleton" aria-hidden="true"></div></div>
    </main>
  </div>
</div>`;
}

function page(p) {
  const depth = p.path.split('/').length - 1;
  const rel = depth ? '../'.repeat(depth) : '';
  const attrs = [`data-page="${p.page || 'static'}"`, p.admin ? 'data-admin' : '', p.bare ? 'data-bare' : ''].filter(Boolean).join(' ');
  const body = typeof p.body === 'function' ? p.body(rel) : (p.body || '');
  const inner = p.admin ? adminShell(p, rel) : p.bare ? `<a class="skip-link" href="#main">Skip to content</a><main id="main" tabindex="-1">${body}</main>` : `${header(p, rel)}\n<main id="main" tabindex="-1">${body}</main>\n${footer(rel)}`;
  const html = `${head(p, rel)}\n<body ${attrs}>\n${inner}\n</body>\n</html>\n`;
  const file = join(root, p.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

// ------------------------------------------------------------------ public pages
const pages = [];
const pageHero = (eyebrow, title, lead, extra = '') => `<section class="page-hero"><div class="container"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}${extra}</div></section>`;
const openRoles = roles.filter((r) => r.active && !r.archived && r.applicationsOpen).sort((a, b) => a.order - b.order);
const catName = (id) => categories.find((c) => c.id === id)?.name || '';
const roleCard = (r, rel) => `<article class="card role-card" data-role="${esc(r.id)}" data-category="${esc(r.categoryId)}">
  <span class="role-icon">${i(r.icon || 'sparkles')}</span>
  <div class="role-body"><span class="xs subtle">${esc(catName(r.categoryId))}</span><h3>${esc(r.name)}</h3><p class="small muted">${esc(r.description)}</p></div>
  <a class="btn btn-sm btn-outline role-apply" href="${rel}apply.html?role=${encodeURIComponent(r.id)}">Apply for This Role<span class="sr-only">: ${esc(r.name)}</span>${i('arrow-right')}</a>
</article>`;
const safePhoto = (f) => (typeof f.photo === 'string' && /^assets\/[\w/.-]+\.(jpe?g|png|webp)$/i.test(f.photo) && !f.photo.includes('..') ? f.photo : null);
const founderCard = (f, rel) => `<article class="card founder-card reveal">
  <div class="founder-portrait">${safePhoto(f) ? `<img class="founder-avatar" src="${rel}${safePhoto(f)}" alt="${esc(f.name)}" width="150" height="150" loading="lazy" decoding="async">` : `<span class="monogram gold-text" aria-hidden="true">${esc(f.initials)}</span>`}</div>
  <div class="founder-body">
    <span class="founder-role">${esc(f.designation)}</span>
    <h3>${esc(f.name)}</h3>
    <p class="muted small">${esc(f.profession)}</p>
    <div class="social-links">${f.links.map((l) => ext(l.url, l.type === 'instagram' ? l.handle : l.label, 'btn btn-sm btn-outline', l.type === 'instagram' ? 'instagram' : 'globe')).join('')}</div>
    ${f.photoCredit ? `<p class="xs subtle">${esc(f.photoCredit)}</p>` : ''}
  </div>
</article>`;

const orgLD = {
  '@context': 'https://schema.org', '@type': 'Organization', name: 'CID – Celebrities Influencers Direct You', alternateName: 'CID', url: SITE_URL,
  logo: `${SITE_URL}assets/branding/cid-logo-640.jpg`, description: company.about,
  founder: founders.map((f) => ({ '@type': 'Person', name: f.name, jobTitle: f.designation, sameAs: f.links.filter((l) => l.type === 'instagram').map((l) => l.url) })),
  sameAs: founders.flatMap((f) => f.links.filter((l) => l.type === 'instagram').map((l) => l.url)).slice(0, 0),
};
const faqLD = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: company.faqs.filter((f) => !f.draft).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };

pages.push({
  path: 'index.html', page: 'home', vendor: ['gsap.min.js', 'ScrollTrigger.min.js'],
  title: 'Home',
  description: `CID Recruitment 2026: ${company.campaignTitle} Apply online for media and creative roles – cameraman, video editor, scriptwriter, anchor, content creator, graphic designer and more. Upload your CV and best works.`,
  jsonld: [orgLD, { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL, inLanguage: 'en-IN' }, faqLD],
  body: (rel) => `
<section class="hero-recruit" aria-labelledby="hero-title">
  <img class="hero-photo" src="${rel}assets/photos/set-night-md.jpg" srcset="${rel}assets/photos/set-night-sm.jpg 720w, ${rel}assets/photos/set-night-md.jpg 1200w, ${rel}assets/photos/set-night.jpg 1600w" sizes="100vw" alt="" width="1600" height="1066" fetchpriority="high" decoding="async">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="container hero-inner">
    <p class="eyebrow hero-anim">CID Recruitment 2026 · Founding team</p>
    <h1 id="hero-title" class="hero-anim">${esc(company.campaignTitle)}</h1>
    <p class="hero-headline gold-text hero-anim">${esc(company.headline)}</p>
    <p class="lead hero-anim">${esc(company.heroText)}</p>
    <div class="campaign-box card-glass hero-anim" data-campaign>
      <div class="campaign-status"><span class="status-pill status-open" data-campaign-status>Applications Open</span><span class="small muted" data-campaign-close>Applications close on ${esc(fmtIST(campaign.closeAt))}</span></div>
      <div class="countdown" data-countdown role="timer" aria-live="off" aria-label="Time left to apply">
        ${['Days', 'Hours', 'Minutes', 'Seconds'].map((u) => `<div class="cd-unit"><span class="cd-num tnum" data-cd="${u.toLowerCase()}">--</span><span class="cd-label">${u}</span></div>`).join('')}
      </div>
      <p class="sr-only" data-countdown-sr aria-live="polite"></p>
    </div>
    <div class="cluster hero-anim">
      <a class="btn btn-primary btn-lg" href="${rel}apply.html" data-apply-link>${i('send')}Apply Now</a>
      <a class="btn btn-outline btn-lg" href="#roles">${i('briefcase')}View Available Roles</a>
    </div>
    <p class="xs subtle hero-anim">Interactive prototype: applications are simulated and are not sent to CID.</p>
  </div>
</section>

${company.launchAnnouncement?.enabled ? `<section class="section-tight"><div class="container"><div class="notice gold" role="note">${i('megaphone')}<div><strong>${esc(company.launchAnnouncement.title)}</strong><p>${esc(company.launchAnnouncement.text)}</p></div></div></div></section>` : ''}

<section class="section" id="about" aria-labelledby="about-title">
  <div class="container about-grid">
    <div class="reveal">
      <p class="eyebrow">About CID</p>
      <h2 id="about-title">${esc(company.fullName)}</h2>
      <p class="lead">${esc(company.about)}</p>
      <p class="muted">${esc(company.supporting)}</p>
    </div>
    <div class="reveal">
      <ul class="industry-chips" aria-label="Industries">${company.industries.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </div>
  </div>
</section>

<section class="section section-alt" id="why" aria-labelledby="why-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">Why join CID</p><h2 id="why-title">Build what comes next with us.</h2></div>
    <div class="why-grid reveal-stagger">${company.whyJoin.map((w) => `<article class="card why-card"><span class="why-icon">${i(w.icon)}</span><h3>${esc(w.title)}</h3><p class="small muted">${esc(w.text)}</p></article>`).join('')}</div>
  </div>
</section>

<section class="section" id="roles" aria-labelledby="roles-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">Available roles</p><h2 id="roles-title">Find your place in the team.</h2><p class="lead">${openRoles.length} roles across ${categories.length} areas. Choose one and apply in a few minutes.</p></div>
    <div class="roles-toolbar">
      <span class="input-icon">${i('search')}<input class="input" type="search" id="role-search" placeholder="Search roles" aria-label="Search roles" aria-controls="role-grid"></span>
      <div class="chip-row" role="group" aria-label="Filter by area">
        <button class="chip is-active" type="button" data-cat="" aria-pressed="true">All</button>
        ${categories.map((c) => `<button class="chip" type="button" data-cat="${esc(c.id)}" aria-pressed="false">${i(c.icon)}${esc(c.name)}</button>`).join('')}
      </div>
    </div>
    <p class="small muted" id="role-count" aria-live="polite">${openRoles.length} roles</p>
    <div class="role-grid" id="role-grid">${openRoles.map((r) => roleCard(r, rel)).join('')}</div>
  </div>
</section>

<section class="section section-alt" id="founders" aria-labelledby="founders-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">Our founders</p><h2 id="founders-title">The people behind CID.</h2></div>
    <div class="founder-grid">${founders.map((f) => founderCard(f, rel)).join('')}</div>
  </div>
</section>

<section class="section" id="how" aria-labelledby="how-title">
  <div class="container">
    <div class="section-head reveal"><p class="eyebrow">How to apply</p><h2 id="how-title">Six simple steps.</h2></div>
    <ol class="how-steps reveal-stagger">${company.howToApply.map((s, n) => `<li class="card"><span class="how-num">${n + 1}</span><h3>${esc(s.title)}</h3><p class="small muted">${esc(s.text)}</p></li>`).join('')}</ol>
    <div class="center"><a class="btn btn-primary btn-lg" href="${rel}apply.html" data-apply-link>${i('send')}Start your application</a></div>
  </div>
</section>

<section class="section section-alt" id="faqs" aria-labelledby="faqs-title">
  <div class="container narrow">
    <div class="section-head reveal"><p class="eyebrow">FAQs</p><h2 id="faqs-title">Questions, answered.</h2></div>
    <div class="faq-list">${company.faqs.map((f) => `<details class="faq"><summary>${esc(f.q)}${i('chevron-down')}</summary><div class="faq-a"><p>${esc(f.a)}</p>${f.draft ? '<p class="xs subtle">To be confirmed by CID.</p>' : ''}</div></details>`).join('')}</div>
  </div>
</section>

<section class="section"><div class="container"><div class="final-cta reveal">
  <p class="eyebrow">Your moment</p>
  <h2>Show us your best work.</h2>
  <p class="lead">${esc(company.supporting)}</p>
  <div class="cluster"><a class="btn btn-primary btn-lg" href="${rel}apply.html" data-apply-link>${i('send')}Apply Now</a><a class="btn btn-outline btn-lg" href="#roles">View roles</a></div>
</div></div></section>`,
});

pages.push({
  path: 'apply.html', page: 'apply', title: 'Apply Now',
  description: 'Apply to join CID: choose your role, add your details, showcase your best works and upload your CV. No account needed.',
  body: (rel) => `${pageHero('Application form', 'Apply to join CID', 'No account needed. It takes about 10 minutes. Have your CV and links to your best work ready.')}
<section class="section-tight"><div class="container apply-container">
  <div id="apply-app"><div class="skeleton skeleton-head" aria-hidden="true"></div><div class="skeleton" aria-hidden="true"></div>
  <noscript><div class="notice">The application form needs JavaScript. Please enable it, or use a recent browser.</div></noscript></div>
</div></section>`,
});

pages.push({
  path: 'application-success.html', page: 'success', noindex: true, title: 'Application received',
  description: 'Your demonstration application was received.',
  body: () => `<section class="section"><div class="container narrow"><div id="success-app" class="success-card card">
  <span class="success-icon">${i('check-circle', 'icon icon-lg')}</span>
  <h1>Application Submitted Successfully</h1>
  <p class="lead">${esc(campaign.confirmationMessage.split('\n\n')[0])}</p>
</div></div></section>`,
});

pages.push({
  path: 'application-closed.html', page: 'closed', title: 'Applications closed',
  description: 'CID recruitment applications are currently closed.',
  body: (rel) => `<section class="section"><div class="container narrow"><div id="closed-app" class="success-card card">
  <span class="success-icon">${i('clock', 'icon icon-lg')}</span>
  <p class="eyebrow" data-closed-status>Applications Closed</p>
  <h1>Recruitment Closed</h1>
  ${campaign.closedMessage.split('\n\n').map((p) => `<p class="lead">${esc(p)}</p>`).join('')}
  <div class="cluster"><a class="btn btn-outline" href="${rel}index.html">${i('home')}Back to home</a>${founders.flatMap((f) => f.links.filter((l) => l.type === 'instagram').slice(0, 1)).map((l) => ext(l.url, `Follow ${l.handle}`, 'btn btn-ghost', 'instagram')).join('')}</div>
</div></div></section>`,
});

pages.push({
  path: 'privacy-policy.html', title: 'Privacy Policy', description: 'How the CID recruitment prototype handles information.',
  body: () => `${pageHero('Privacy', 'Privacy Policy', 'Plain-language summary for this interactive prototype. CID will publish a full privacy policy before real applications are accepted.')}
<section class="section-tight"><div class="container narrow prose">
<div class="notice warning" role="note">${i('alert')}<p>This site is a demonstration. Applications are simulated: nothing you enter is sent to CID or to any server.</p></div>
<h2>What happens to what you enter</h2>
<ul>
<li><strong>Personal details are not stored.</strong> When you submit the form, your name, email, phone number, links and files are replaced with synthetic placeholders before a demonstration record is saved in your own browser.</li>
<li><strong>Files stay on your device.</strong> CVs and portfolio files you choose are previewed temporarily in this tab only. They are never uploaded, cached or saved, and previews are discarded when you leave the page.</li>
<li><strong>Drafts.</strong> A draft of non-sensitive answers (role choices and written answers, but not contact details or files) can be kept in this browser so you can continue later. You can clear it at any time from the form.</li>
<li><strong>Offline cache.</strong> The public pages and synthetic demonstration data are cached so the site works offline. Candidate files and personal information are never cached.</li>
</ul>
<h2>What we never ask for</h2>
<p>We do not ask for Aadhaar, passport, bank details, religion, caste or similar sensitive information.</p>
<h2>Hosting</h2>
<p>This site is hosted on GitHub Pages, which may record technical information such as IP addresses in server logs. See GitHub's privacy statement.</p>
<h2>Production</h2>
<p>Before real recruitment, CID will use a secure backend with encrypted storage, access control, retention rules and a full privacy policy that complies with applicable Indian law.</p>
</div></section>`,
});

pages.push({
  path: 'terms.html', title: 'Terms of Use', description: 'Terms of use for the CID recruitment prototype.',
  body: () => `${pageHero('Terms', 'Terms of Use', 'The short version: this is a prototype for review.')}
<section class="section-tight"><div class="container narrow prose">
<ul>
<li>This site demonstrates how CID's recruitment process will work. Submitting the form does not create a real application.</li>
<li>All candidate records in the admin demonstration are synthetic and fictional. Any resemblance to real people is coincidental.</li>
<li>Applying does not guarantee an interview, employment or any particular compensation or benefits.</li>
<li>Recruitment policies, eligibility rules and timelines shown here are drafts until CID confirms them.</li>
<li>Do not upload confidential or third-party material you do not have the right to share.</li>
<li>Founder photographs and names are used with reference to their public profiles; brand names belong to their owners.</li>
</ul>
</div></section>`,
});

const credits = data('photo-credits');
pages.push({
  path: 'photo-credits.html', title: 'Photo credits', description: 'Credits and licences for the illustrative photographs used on the CID recruitment prototype.',
  body: (rel) => `${pageHero('Credits', 'Photo credits', 'Illustrative photographs come from Wikimedia Commons under free licences. In the admin demonstration they stand in for candidate work; they are not work by the synthetic candidates.')}
<section class="section-tight"><div class="container">
  <div class="credits-grid">${Object.entries(credits).map(([k, v]) => `<figure class="card credit-card"><img src="${rel}assets/photos/${k}-sm.jpg" alt="${esc(v.title)}" width="720" height="480" loading="lazy" decoding="async"><figcaption><strong>${esc(v.title)}</strong><span>${esc(v.artist)} · ${v.licenseUrl ? `<a href="${esc(v.licenseUrl)}" rel="noopener noreferrer license" target="_blank">${esc(v.license)}</a>` : esc(v.license)} · <a href="${esc(v.source)}" rel="noopener noreferrer" target="_blank">Source</a></span></figcaption></figure>`).join('')}</div>
  <p class="small muted">Images were resized and compressed for the web. CC BY and CC BY-SA images are credited above with links to their licences. The synthetic sample reels in assets/sample-portfolios are made from these photographs.</p>
</div></section>`,
});

pages.push({
  path: 'offline.html', noindex: true, title: 'You are offline', description: 'CID is offline.',
  body: (rel) => `<section class="section"><div class="container narrow gate">${i('wifi-off', 'icon icon-lg')}<h1>You're offline.</h1>
<p class="lead">This page has not been saved for offline use. Pages you have visited are still available. Applications cannot be submitted while offline.</p>
<a class="btn btn-primary" href="${rel}index.html">Go to the home page</a></div></section>`,
});

pages.push({
  path: '404.html', noindex: true, title: 'Page not found', description: 'The page you were looking for could not be found.',
  body: () => `<section class="section"><div class="container narrow gate"><p class="eyebrow">Error 404</p><h1>This scene didn't make the final cut.</h1>
<p class="lead">The page you're looking for doesn't exist or has moved.</p><div class="cluster"><a class="btn btn-primary" href="index.html">Home</a><a class="btn btn-outline" href="apply.html">Apply Now</a></div></div></section>`,
});

// ------------------------------------------------------------------ admin pages
pages.push({
  path: 'admin/login.html', page: 'admin-login', noindex: true, bare: true, title: 'Admin demo sign-in', description: 'Demonstration sign-in for the CID recruitment admin portal.',
  body: (rel) => `<div class="login-wrap"><div class="card login-card">
  <a class="admin-brand" href="${rel}index.html"><img src="${rel}assets/branding/cid-wordmark.jpg" width="84" height="32" alt="CID"><span>Recruitment<br><small>Admin demo</small></span></a>
  <h1>Admin demonstration</h1>
  <div id="login-app"><noscript><div class="notice">JavaScript is required.</div></noscript></div>
</div></div>`,
});
pages.push({ path: 'admin/index.html', noindex: true, bare: true, refresh: 'dashboard.html', title: 'Admin', description: 'CID recruitment admin.', body: () => '<p class="container section"><a href="dashboard.html">Open the admin dashboard</a></p>' });

const ADMIN_PAGES = [
  ['dashboard', 'admin-dashboard', 'Dashboard', ['chart.umd.min.js']],
  ['candidates', 'admin-candidates', 'Candidates'],
  ['candidate-details', 'admin-candidate-details', 'Candidate details'],
  ['candidate-form', 'admin-candidate-form', 'Candidate form'],
  ['shortlist', 'admin-shortlist', 'Shortlist'],
  ['candidate-lists', 'admin-lists', 'Candidate lists'],
  ['compare', 'admin-compare', 'Compare candidates'],
  ['recruitment-pipeline', 'admin-pipeline', 'Recruitment pipeline'],
  ['interviews', 'admin-interviews', 'Interviews'],
  ['selected-candidates', 'admin-selected', 'Selected candidates'],
  ['roles', 'admin-roles', 'Roles'],
  ['campaigns', 'admin-campaigns', 'Campaign'],
  ['reports', 'admin-reports', 'Reports', ['chart.umd.min.js']],
  ['communications', 'admin-communications', 'Communications'],
  ['activity', 'admin-activity', 'Activity log'],
  ['settings', 'admin-settings', 'Settings'],
];
for (const [file, page, title, vendor] of ADMIN_PAGES) pages.push({ path: `admin/${file}.html`, page, admin: true, noindex: true, title, vendor, description: `CID recruitment admin demonstration: ${title}.` });

for (const p of pages) page(p);

// 404 must work from any depth: rewrite its relative links to root-relative ones.
{
  const base = new URL(SITE_URL).pathname;
  const file = join(root, '404.html');
  let html = readFileSync(file, 'utf8');
  html = html.replace(/(href|src)="(?!https?:|#|mailto:|\/|data:)([^"]+)"/g, (m, attr, val) => `${attr}="${base}${val.replace(/^(\.\.\/)+/, '')}"`);
  writeFileSync(file, html);
}

const indexable = pages.filter((p) => !p.noindex).map((p) => p.path);
const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map((p) => `  <url><loc>${SITE_URL}${p === 'index.html' ? '' : p}</loc><lastmod>${today}</lastmod><priority>${p === 'index.html' ? '1.0' : p === 'apply.html' ? '0.9' : '0.5'}</priority></url>`).join('\n')}
</urlset>
`);
// robots.txt only keeps well-behaved crawlers out of the admin demo; it is not a security control.
writeFileSync(join(root, 'robots.txt'), `User-agent: *
Allow: /
Disallow: ${new URL(SITE_URL).pathname}admin/
Disallow: ${new URL(SITE_URL).pathname}application-success.html

Sitemap: ${SITE_URL}sitemap.xml
`);
console.log(`Built ${pages.length} pages for ${SITE_URL}`);
