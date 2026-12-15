// Generates every static HTML page from shared layout + /data.
// Run: node tools/build-pages.mjs  — the generated .html files are committed, so GitHub Pages
// serves them directly with no build step. Edit SITE_URL once the final address is known.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconSvg as i } from '../js/icons.js';
import { categoryPhoto } from '../js/photos.js';
import * as pre from './prerender.mjs';

const SITE_URL = process.env.CID_SITE_URL || 'https://cidmedia.github.io/';
// Optional: Google Search Console HTML-tag verification token (set CID_GSC_TOKEN when building).
const GSC_TOKEN = process.env.CID_GSC_TOKEN || '';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = (n) => JSON.parse(readFileSync(join(root, 'data', `${n}.json`), 'utf8'));
const company = data('company');
const founders = data('founders');
const credits = data('photo-credits');
const talentCount = data('talent').length;
const workCount = data('portfolios').length;
const jobList = data('jobs');
const employerCount = data('employers').length;
// Header photo per page (freely licensed, credited on photo-credits.html).
const HERO_PHOTOS = {
  'talent.html': 'crane-shoot', 'portfolios.html': 'film-can', 'jobs.html': 'press-cameras', 'build-team.html': 'set-night',
  'hire-talent.html': 'studio-camera', 'compare-talent.html': 'control-room', 'employers.html': 'tv-studio', 'professionals.html': 'edit-suite',
  'services.html': 'stage-lights', 'about.html': 'news-set', 'our-story.html': 'backwaters', 'founders.html': 'kerala-food',
  'founders/madly-yummy.html': 'kerala-food', 'founders/yadhil-m-iqbal.html': 'kerala-curry', 'associated-brands.html': 'kerala-curry',
  'join.html': 'ring-light', 'contact.html': 'microphone', 'demo.html': 'control-room', 'photo-credits.html': 'camera-lens',
};
// Responsive photo: the browser picks 720 / 1200 / 1600 px by screen width and density.
const photoSet = (rel, k) => `${rel}assets/photos/${k}-sm.jpg 720w, ${rel}assets/photos/${k}-md.jpg 1200w, ${rel}assets/photos/${k}.jpg 1600w`;
const photoAttrs = (rel, k, sizes = '100vw') => `src="${rel}assets/photos/${k}-md.jpg" srcset="${photoSet(rel, k)}" sizes="${sizes}"`;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
// Static import graph of main.js plus the page's own module, so every page can preload its
// scripts in parallel instead of discovering them one import at a time.
const mainSrc = readFileSync(join(root, 'js', 'main.js'), 'utf8');
const PAGE_MODULE = Object.fromEntries([...mainSrc.matchAll(/'?([\w-]+)'?: \(\) => import\('\.\/([\w-]+\.js)'\)/g)].map((m) => [m[1], m[2]]));
const graphCache = new Map();
function moduleGraph(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  if (!graphCache.has(file)) graphCache.set(file, [...readFileSync(join(root, 'js', file), 'utf8').matchAll(/^\s*import\s[^'"]*?from\s+'\.\/([\w-]+\.js)'/gm)].map((m) => m[1]));
  for (const dep of graphCache.get(file)) moduleGraph(dep, seen);
  return seen;
}
const preloads = (page, rel) => {
  const set = moduleGraph('main.js');
  if (PAGE_MODULE[page]) moduleGraph(PAGE_MODULE[page], set);
  set.delete('main.js');
  return [...set].map((f) => `<link rel="modulepreload" href="${rel}js/${f}">`).join('\n');
};

// Homepage scroll journey: a fixed, decorative 3D parallax background (driven by js/motion.js).
// Icons are placed down a tall layer so they drift past at different depths as the page scrolls.
const JOURNEY_NEAR = [['camera', 8, 18], ['clapperboard', 86, 46], ['mic', 12, 92], ['film', 80, 128], ['drone', 18, 170], ['headphones', 88, 206], ['video', 10, 248], ['palette', 84, 290], ['megaphone', 14, 330]];
const JOURNEY_FAR = [['star', 30, 30], ['play', 64, 70], ['sparkles', 40, 112], ['music', 70, 150], ['image', 26, 196], ['monitor', 62, 236], ['brush', 36, 276], ['award', 68, 318]];
const journeyIcons = (list) => list.map(([n, x, y]) => `<span class="jb-icon" style-x data-x="${x}" data-y="${y}">${i(n)}</span>`).join('');
const journeyBg = () => `<div class="journey-bg" aria-hidden="true">
  <div class="jb-orbs"><i class="o1"></i><i class="o2"></i><i class="o3"></i></div>
  <div class="jb-floor"><div class="jb-plane"></div></div>
  <div class="jb-beam"></div>
  <div class="jb-icons far">${journeyIcons(JOURNEY_FAR)}</div>
  <div class="jb-icons near">${journeyIcons(JOURNEY_NEAR)}</div>
  <div class="jb-vignette"></div>
</div>`;
const FOUNDER_BACKDROP = { 'madly-yummy': 'kerala-food', 'yadhil-m-iqbal': 'kerala-curry' };
const brands = data('brands');
const categories = data('categories');
const services = data('services');
const settings = data('settings');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = (href, label, cls = 'btn btn-sm btn-outline', ic = 'external') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${i(ic)}${esc(label)}<span class="sr-only"> (opens in a new tab)</span></a>`;

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:", "font-src 'self'",
  "connect-src 'self'", 'frame-src https://www.instagram.com blob:', "object-src 'none'", "base-uri 'self'",
  "form-action 'self'", "manifest-src 'self'", "worker-src 'self'", 'upgrade-insecure-requests',
].join('; ');

const NAV_MAIN = [['index.html', 'Home'], ['talent.html', 'Discover Talent'], ['jobs.html', 'Jobs & Projects'], ['portfolios.html', 'Explore Portfolios'], ['hire-talent.html', 'Hire Talent']];
const NAV_MORE = [['services.html', 'Our Services'], ['our-story.html', 'Our Story'], ['founders.html', 'Our Founders'], ['contact.html', 'Contact'], ['employers.html', 'For Employers'], ['professionals.html', 'For Media Professionals'], ['demo.html', 'Demo Dashboard']];
const NAV_EXTRA = [['talent.html?view=saved', 'Saved Profiles'], ['jobs.html?view=saved', 'Saved Jobs'], ['build-team.html', 'Build a Team'], ['compare-talent.html', 'Compare Talent']];

const DASH_NAV = [
  ['Media Professional', [['dashboard/professional.html', 'Overview', 'layout'], ['dashboard/profile.html', 'Edit profile', 'user'], ['dashboard/cv.html', 'CV & resume', 'file-text'], ['dashboard/portfolio.html', 'Portfolio & best works', 'image'], ['dashboard/applications.html', 'Applications', 'inbox']]],
  ['Employer', [['dashboard/employer.html', 'Employer overview', 'building'], ['dashboard/post-job.html', 'Post a job', 'plus'], ['dashboard/candidates.html', 'Candidates', 'users'], ['dashboard/recruitment.html', 'Recruitment pipeline', 'columns'], ['build-team.html', 'Build a team', 'clapperboard']]],
  ['CID Management', [['dashboard/admin.html', 'Admin overview', 'bar-chart'], ['dashboard/talent-management.html', 'Talent management', 'user-check'], ['dashboard/workforce.html', 'Workforce', 'calendar'], ['dashboard/settings.html', 'Settings & demo', 'settings']]],
];

function head(p, rel) {
  const canonical = SITE_URL + (p.path === 'index.html' ? '' : p.path);
  const title = p.path === 'index.html' ? `${company.platform} | ${company.tagline}` : `${p.title} | CID – Media Talent Network`;
  const robots = p.noindex ? 'noindex, nofollow' : 'index, follow';
  const graph = [];
  if (p.jsonld) graph.push(...(Array.isArray(p.jsonld) ? p.jsonld : [p.jsonld]));
  if (!p.noindex && p.path !== 'index.html' && p.path !== '404.html') {
    graph.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: p.title, item: canonical },
    ] });
  }
  const ld = graph.map((g) => `<script type="application/ld+json">${JSON.stringify(g).replace(/</g, '\\u003c')}</script>`).join('\n');
  const ogImage = `${SITE_URL}assets/branding/og-image.jpg`;
  const ogAlt = 'CID – Media Talent Network: Where Talent Meets Opportunity';
  return `<!DOCTYPE html>
<html lang="en-IN" data-theme="dark">
<head>
<meta charset="utf-8">${p.path === '404.html' ? `
<base href="${new URL(SITE_URL).pathname}">` : ''}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="#080808">
<meta name="color-scheme" content="dark light">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CID – Media Talent Network">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:secure_url" content="${esc(ogImage)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<meta name="twitter:image:alt" content="${esc(ogAlt)}">
<meta name="author" content="CID – Media Talent Network">
<meta name="application-name" content="CID">${GSC_TOKEN ? `
<meta name="google-site-verification" content="${esc(GSC_TOKEN)}">` : ''}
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
<script src="${rel}js/core-ui.js"></script>
<script type="module" src="${rel}js/main.js"></script>
${preloads(p.page || 'marketing', rel)}
${ld}
</head>`;
}

function header(p, rel) {
  const cur = (href) => (href.split('?')[0] === p.path ? ' aria-current="page"' : '');
  const more = NAV_MORE.some(([h]) => h === p.path);
  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container-wide bar">
    <a class="brand" href="${rel}index.html" aria-label="CID – Media Talent Network, home">
      <img src="${rel}assets/branding/cid-wordmark.jpg" width="99" height="38" alt="CID logo">
      <span class="brand-text"><strong>Media Talent Network</strong><span>Celebrities Influencers Direct You</span></span>
    </a>
    <nav class="primary-nav" aria-label="Primary">
      <ul>
        ${NAV_MAIN.map(([h, l]) => `<li><a href="${rel}${h}"${cur(h)}>${l}</a></li>`).join('')}
        <li class="nav-more"><button type="button" aria-expanded="false" aria-haspopup="true"${more ? ' class="is-active"' : ''}>More ${i('chevron-down')}</button>
          <ul class="nav-more-menu" hidden>${NAV_MORE.map(([h, l]) => `<li><a href="${rel}${h}"${cur(h)}>${l}</a></li>`).join('')}</ul></li>
      </ul>
    </nav>
    <div class="header-actions">
      <a class="icon-btn" href="${rel}talent.html?view=saved" aria-label="Saved profiles">${i('heart')}<span class="count" data-count="savedTalent" hidden>0</span></a>
      <button class="icon-btn" type="button" data-install hidden aria-label="Install the CID app" title="Install app">${i('download')}</button>
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme">${i('sun')}</button>
      <a class="btn btn-sm btn-outline btn-cta-secondary" href="${rel}hire-talent.html">Find &amp; Hire Talent</a>
      <a class="btn btn-sm btn-primary btn-cta-primary" href="${rel}join.html">Join as a Professional</a>
      <button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="mobile-nav" aria-label="Menu">${i('menu')}</button>
    </div>
  </div>
</header>
<nav class="mobile-nav" id="mobile-nav" aria-label="Mobile" hidden>
  <ul>${[...NAV_MAIN, ...NAV_MORE].map(([h, l]) => `<li><a href="${rel}${h}"${cur(h)}>${l}${i('chevron-right')}</a></li>`).join('')}</ul>
  <h2>Shortcuts</h2>
  <ul>${NAV_EXTRA.map(([h, l]) => `<li><a href="${rel}${h}"${cur(h)}>${l}${i('chevron-right')}</a></li>`).join('')}</ul>
  <div class="cta-stack">
    <a class="btn btn-primary btn-lg" href="${rel}join.html">Join as a Professional</a>
    <a class="btn btn-outline btn-lg" href="${rel}hire-talent.html">Find &amp; Hire Talent</a>
    <button class="btn btn-ghost" type="button" data-install hidden>${i('download')}Install app</button>
  </div>
</nav>`;
}

function footer(rel) {
  const col = (title, links) => `<div><h2>${title}</h2><ul>${links.map(([h, l]) => `<li><a href="${rel}${h}">${l}</a></li>`).join('')}</ul></div>`;
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand">
      <img src="${rel}assets/branding/cid-logo-640.jpg" width="120" height="120" alt="CID – Celebrities Influencers Direct You logo" loading="lazy">
      <p class="muted small">${esc(company.platform)}<br>${esc(company.tagline)} ${esc(company.secondaryTagline)}</p>
      <div class="cluster"><span class="status-pill" data-network>Online</span><button class="btn btn-xs btn-ghost" type="button" data-install hidden>${i('download')}Install app</button></div>
    </div>
    ${col('Platform', [['talent.html', 'Discover Talent'], ['jobs.html', 'Jobs &amp; Projects'], ['portfolios.html', 'Explore Portfolios'], ['build-team.html', 'Build a Media Team'], ['compare-talent.html', 'Compare Talent']])}
    ${col('Company', [['about.html', 'About CID'], ['our-story.html', 'Our Story'], ['founders.html', 'Our Founders'], ['associated-brands.html', 'Associated Brands'], ['services.html', 'Our Services']])}
    ${col('For you', [['employers.html', 'For Employers'], ['professionals.html', 'For Media Professionals'], ['join.html', 'Join CID'], ['demo.html', 'Demo Dashboard'], ['talent.html?view=saved', 'Saved Profiles'], ['jobs.html?view=saved', 'Saved Jobs']])}
    ${col('Help', [['contact.html', 'Contact'], ['privacy-policy.html', 'Privacy Policy'], ['terms.html', 'Terms of Use'], ['photo-credits.html', 'Photo credits']])}
  </div>
  <div class="container footer-bottom">
    <span>© <span data-year>2026</span> CID — Celebrities Influencers Direct You.</span>
    <span>Phase 1 prototype: all professionals, employers, jobs and applications shown are fictional demonstrations.</span>
  </div>
</footer>
<nav class="bottom-nav" aria-label="Quick">
  <ul>
    <li><a href="${rel}index.html">${i('home')}Home</a></li>
    <li><a href="${rel}talent.html">${i('users')}Talent</a></li>
    <li><a href="${rel}jobs.html">${i('briefcase')}Jobs</a></li>
    <li><a href="${rel}talent.html?view=saved">${i('heart')}Saved</a></li>
    <li><a href="${rel}demo.html">${i('layout')}Demo</a></li>
  </ul>
</nav>`;
}

function dashShell(p, rel, inner) {
  const cur = (h) => (h === p.path ? ' aria-current="page"' : '');
  return `<div class="dash">
  <aside class="dash-side" aria-label="Dashboard navigation">
    ${DASH_NAV.map(([title, links]) => `<h2>${title}</h2><ul>${links.map(([h, l, ic]) => `<li><a href="${rel}${h}"${cur(h)}>${i(ic)}${l}</a></li>`).join('')}</ul>`).join('')}
    <h2>Demo</h2><ul><li><a href="${rel}demo.html">${i('refresh')}Demo centre</a></li></ul>
  </aside>
  <main class="dash-main" id="main" tabindex="-1">
    <div class="cluster no-print" style-hook><button class="btn btn-sm dash-side-toggle" type="button" data-dash-toggle>${i('menu')}Dashboard menu</button></div>
    ${inner}
  </main>
</div>`;
}

function page(p) {
  const depth = p.path.split('/').length - 1;
  const rel = depth ? '../'.repeat(depth) : '';
  const attrs = [`data-page="${p.page || 'marketing'}"`, p.demo ? 'data-demo' : '', p.compareTray ? 'data-compare-tray' : '', p.dashboard ? 'data-dashboard' : ''].filter(Boolean).join(' ');
  let body = typeof p.body === 'function' ? p.body(rel) : p.body;
  const heroPhoto = HERO_PHOTOS[p.path];
  if (heroPhoto) body = body.replace('<section class="page-hero">', `<section class="page-hero has-photo"><img class="page-hero-photo" ${photoAttrs(rel, heroPhoto, '(min-width: 1200px) 1200px, 100vw')} alt="" width="1600" height="1066" fetchpriority="high" decoding="async">`);
  const main = p.dashboard ? dashShell(p, rel, body) : `<main id="main" tabindex="-1">${body}</main>`;
  const html = `${head(p, rel)}
<body ${attrs}>
${header(p, rel)}
${main}
${p.dashboard ? '' : footer(rel)}
</body>
</html>
`;
  const file = join(root, p.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html.replace(/ style-(?:[a-z]|hook|none)(?=[ >])/g, ''));
}

// ------------------------------------------------------------------ shared blocks
const pageHero = (eyebrow, title, lead, extra = '', crumbs = '') => `<section class="page-hero"><div class="container">
${crumbs}<div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="lead">${lead}</p>${extra}</div></section>`;
const crumbs = (rel, items) => `<nav aria-label="Breadcrumb"><ol class="breadcrumb"><li><a href="${rel}index.html">Home</a></li>${items.map(([h, l]) => (h ? `<li><a href="${rel}${h}">${l}</a></li>` : `<li aria-current="page">${l}</li>`)).join('')}</ol></nav>`;
const demoNotice = (text) => `<div class="notice" role="note">${i('info')}<p>${text}</p></div>`;

// Only a founder-approved photograph (a relative path under assets/) is ever shown; otherwise a monogram.
const safeAsset = (p) => (typeof p === 'string' && !p.includes('..') && /^assets\/[\w\/.-]+\.(jpe?g|png|webp|svg)$/i.test(p) ? p : null);
const safePhoto = (f) => (typeof f.photo === 'string' && !f.photo.includes('..') && /^assets\/[\w\/.-]+\.(jpe?g|png|webp)$/i.test(f.photo) ? f.photo : null);
const backdrop = (f, rel) => (FOUNDER_BACKDROP[f.slug] ? `<img class="portrait-backdrop" src="${rel}assets/photos/${FOUNDER_BACKDROP[f.slug]}-sm.jpg" alt="" width="720" height="480" loading="lazy" decoding="async">` : '');
const portrait = (f, rel) => (safePhoto(f)
  ? `${backdrop(f, rel)}<img class="founder-avatar" src="${rel}${safePhoto(f)}" alt="${esc(f.name)}" width="150" height="150" loading="lazy" decoding="async">${f.photoCredit ? `<span class="photo-note">${esc(f.photoCredit)}</span>` : ''}`
  : `${backdrop(f, rel)}<span class="monogram gold-text" aria-hidden="true">${esc(f.initials)}</span><span class="photo-note">Official photograph coming soon</span>`);
const founderCard = (f, rel, headingLevel = 'h3') => `<article class="card founder-card reveal">
  <div class="founder-portrait">${portrait(f, rel)}</div>
  <div class="founder-body">
    <span class="founder-role">${esc(f.designation)}</span>
    <${headingLevel}>${esc(f.name)}</${headingLevel}>
    <p class="muted">${esc(f.profession)}${f.business ? ` · ${esc(f.business)}` : ''}${f.businessGroup ? ` · ${esc(f.businessGroup)}` : ''}</p>
    <div class="social-links">${f.links.map((l) => ext(l.url, l.type === 'instagram' ? l.handle : l.label, 'btn btn-sm btn-outline', l.type === 'instagram' ? 'instagram' : 'globe')).join('')}</div>
    <a class="btn btn-sm btn-ghost" href="${rel}founders/${f.slug}.html">Read founder profile ${i('arrow-right')}</a>
  </div>
</article>`;

const brandCards = (rel) => brands.map((b) => `<article class="card brand-card card-hover">
  ${safeAsset(b.logo) ? `<img class="brand-logo${b.logoIsPhoto ? ' is-photo' : ''}" src="${rel}${safeAsset(b.logo)}" alt="${esc(b.name)} ${b.logoIsPhoto ? 'profile picture' : 'logo'}" title="${esc(b.logoCredit || '')}" width="200" height="200" loading="lazy" decoding="async">` : `<span class="brand-mark" aria-hidden="true">${esc(b.initials)}</span>`}
  <div><span class="xs subtle">${esc(b.kind)}</span><h3>${esc(b.name)}</h3></div>
  <p class="muted small">${esc(b.description)}</p>
  <div>${ext(b.url, b.urlLabel, 'btn btn-sm btn-outline', b.url.includes('instagram') ? 'instagram' : 'globe')}</div>
</article>`).join('');

const serviceCards = (filter = () => true) => services.filter(filter).map((s) => `<article class="card service-card card-hover">
  <span class="si">${i(s.icon)}</span><h3>${esc(s.name)}</h3><p>${esc(s.text)}</p>
  ${s.primary ? '' : '<span class="badge" style-none>Secondary service</span>'}
</article>`).join('').replaceAll(' style-none', '');

const groups = [...new Set(categories.map((c) => c.group))];
const catCards = (rel, list, photo = false) => list.map((c) => `<a class="category-card${photo ? ' has-photo' : ''}" href="${rel}talent.html?category=${c.id}">${photo ? `<img class="cc-photo" src="${rel}assets/photos/${categoryPhoto(c.id)}-sm.jpg" alt="" width="720" height="480" loading="lazy" decoding="async">` : ''}<span class="ci">${i(c.icon)}</span><strong>${esc(c.name)}</strong><span>${esc(c.group)}</span></a>`).join('');

const orgLD = {
  '@context': 'https://schema.org', '@type': 'Organization', name: 'CID – Media Talent Network', alternateName: 'Celebrities Influencers Direct You',
  url: SITE_URL, logo: `${SITE_URL}assets/branding/cid-logo-640.jpg`, slogan: company.tagline, description: company.description,
  areaServed: ['Kerala', 'India'],
  founder: founders.map((f) => ({ '@type': 'Person', name: f.name, jobTitle: f.designation, sameAs: f.links.filter((l) => l.type === 'instagram').slice(0, 1).map((l) => l.url) })),
};

const finalCTA = (rel) => `<section class="section"><div class="container"><div class="final-cta reveal">
  <div class="eyebrow">Get started</div>
  <h2>Your Next Creative Opportunity Starts Here.</h2>
  <p class="lead" style-c>Join the network built for media and creative professionals — or find the people who will bring your next production to life.</p>
  <div class="cluster">
    <a class="btn btn-primary btn-lg" href="${rel}join.html">${i('user-plus')}Join as a Professional</a>
    <a class="btn btn-outline btn-lg" href="${rel}hire-talent.html">${i('search')}Hire Media Talent</a>
    <a class="btn btn-ghost btn-lg" href="${rel}dashboard/post-job.html">${i('plus')}Post a Job</a>
    <a class="btn btn-ghost btn-lg" href="${rel}contact.html">${i('handshake')}Collaborate With CID</a>
  </div>
</div></div></section>`.replace(' style-c', '');

// ------------------------------------------------------------------ pages
const pages = [];

// HOME -----------------------------------------------------------------
pages.push({
  path: 'index.html', page: 'home', compareTray: true,
  title: 'Home',
  description: 'CID – Media Talent Network: discover media professionals, showcase creative portfolios and CVs, and find media jobs in Kerala and India. Where Talent Meets Opportunity.',
  jsonld: [orgLD, {
    '@context': 'https://schema.org', '@type': 'WebSite', name: 'CID – Media Talent Network', alternateName: 'CID', url: SITE_URL,
    inLanguage: 'en-IN', description: company.description, publisher: { '@type': 'Organization', name: 'CID – Media Talent Network', url: SITE_URL },
  }],
  body: (rel) => `${journeyBg()}
<section class="hero has-slides" aria-labelledby="hero-title">
  <div class="hero-slides" aria-hidden="true">${['set-night', 'tv-studio', 'stage-lights', 'mixing-desk'].map((k, n) => `${n === 0 ? `<img ${photoAttrs(rel, k, '(min-width: 1200px) 1200px, 100vw')} alt="" width="1600" height="1066" decoding="async" fetchpriority="high" class="is-active">` : `<img src="${BLANK}" data-srcset="${photoSet(rel, k)}" sizes="(min-width: 1200px) 1200px, 100vw" alt="" width="1600" height="1066" decoding="async">`}`).join('')}</div>
  <canvas class="hero-canvas" aria-hidden="true"></canvas>
  <div class="hero-spot" aria-hidden="true"></div>
  <div class="container hero-grid">
    <div class="hero-copy">
      <div class="eyebrow">${esc(company.platform)}</div>
      <h1 id="hero-title" class="split-words"><span class="w"><span>Your</span></span> <span class="w"><span>Talent.</span></span> <span class="w"><span>Your</span></span> <span class="w"><span>Portfolio.</span></span> <em class="gold-text"><span class="w"><span>Your</span></span> <span class="w"><span>Next</span></span> <span class="w"><span>Opportunity.</span></span></em></h1>
      <p class="lead">Discover exceptional media professionals, showcase your creative work and connect with exciting opportunities across the media and entertainment industry.</p>
      <div class="hero-ctas">
        <a class="btn btn-primary btn-lg" data-magnetic href="${rel}talent.html">${i('users')}Explore Talent</a>
        <a class="btn btn-outline btn-lg" data-magnetic href="${rel}jobs.html">${i('briefcase')}Find Opportunities</a>
        <a class="btn btn-ghost btn-lg" href="${rel}join.html">${i('user-plus')}Join CID</a>
      </div>
      <form class="searchbar hero-search" role="search" action="${rel}talent.html" data-hero-search>
        <label class="input-icon"><span class="sr-only">Search by name, job title or skill</span>${i('search')}<input class="input" name="q" type="search" placeholder="Name, job title or skill" autocomplete="off" maxlength="80"></label>
        <label class="input-icon"><span class="sr-only">Location</span>${i('map-pin')}<input class="input" name="location" placeholder="Location" maxlength="60" list="loc-list"></label>
        <label><span class="sr-only">Professional category</span><select class="select" name="category"><option value="">All categories</option>${groups.map((g) => `<optgroup label="${esc(g)}">${categories.filter((c) => c.group === g).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <button class="btn btn-primary" type="submit">${i('search')}Search</button>
        <datalist id="loc-list"><option value="Kochi"><option value="Thiruvananthapuram"><option value="Kozhikode"><option value="Thrissur"><option value="Bengaluru"><option value="Remote"></datalist>
      </form>
      <div class="hero-popular"><span>Popular:</span>${settings.popularSearches.map((s) => `<a class="chip" href="${rel}talent.html?q=${encodeURIComponent(s)}">${esc(s)}</a>`).join('')}</div>
    </div>
    <div class="hero-visual" aria-hidden="true"><div class="hero-stage">
      <div class="hero-glow"></div>
      <div class="hero-orbit"><span></span></div>
      <div class="hero-orbit o2"><span></span></div>
      <div class="hero-logo-frame"><img src="${rel}assets/branding/cid-logo-640.jpg" width="460" height="460" alt="" decoding="async"></div>
      <div class="hero-float f1">${i('camera', 'icon icon-lg')}<div><strong>Cinematographer</strong>Available now · Kochi</div></div>
      <div class="hero-float f2">${i('briefcase', 'icon icon-lg')}<div><strong>New project</strong>Food content creator</div></div>
      <div class="hero-float f3">${i('check-circle', 'icon icon-lg')}<div><strong>Shortlisted</strong>Video editor · demo</div></div>
      <div class="hero-float f4">${i('play', 'icon icon-lg')}<div><strong>Showreel</strong>2:14 · Highlights</div></div>
    </div></div>
  </div>
  <div class="scroll-cue" aria-hidden="true"><span></span></div>
</section>
<div class="marquee" aria-hidden="true"><div class="marquee-track">${[...categories.slice(0, 18), ...categories.slice(0, 18)].map((c) => `<span>${esc(c.name)}</span>`).join('')}</div></div>

<section class="stats-band" aria-label="CID demo at a glance"><div class="container">
  <dl class="stats-grid reveal-stagger">
    <div class="stat-item"><dt>Media professionals</dt><dd><span data-countup="${talentCount}">${talentCount}</span></dd></div>
    <div class="stat-item"><dt>Open jobs &amp; projects</dt><dd><span data-countup="${jobList.filter((j) => j.status === 'open').length}">${jobList.filter((j) => j.status === 'open').length}</span></dd></div>
    <div class="stat-item"><dt>Portfolio works</dt><dd><span data-countup="${workCount}">${workCount}</span></dd></div>
    <div class="stat-item"><dt>Professional categories</dt><dd><span data-countup="${categories.length}">${categories.length}</span></dd></div>
    <div class="stat-item"><dt>Hiring organisations</dt><dd><span data-countup="${employerCount}">${employerCount}</span></dd></div>
  </dl>
  <p class="xs subtle center">Figures count the demonstration dataset in this prototype.</p>
</div></section>

<section class="section" aria-labelledby="cat-title"><div class="container">
  <div class="section-head-row"><div class="section-head reveal"><div class="eyebrow">Explore media categories</div><h2 id="cat-title">Every craft behind the camera — and in front of it.</h2><p class="lead">${categories.length} professional categories across ${groups.length} disciplines, each linking straight to matching talent.</p></div>
  <a class="btn btn-outline" href="${rel}talent.html">Browse all talent ${i('arrow-right')}</a></div>
  <div class="category-grid reveal-stagger">${catCards(rel, categories.filter((c) => ['cameraman', 'cinematographer', 'video-editor', 'scriptwriter', 'photographer', 'influencer', 'director', 'graphic-designer', 'motion-designer', 'sound-engineer', 'makeup-artist', 'social-media-manager'].includes(c.id)), true)}</div>
  <details class="card" style-d><summary class="btn btn-ghost">Show all ${categories.length} categories</summary><div class="category-grid" style-g>${catCards(rel, categories)}</div></details>
</div></section>

<section class="section" aria-labelledby="feat-title"><div class="container">
  <div class="section-head-row"><div class="section-head reveal"><div class="eyebrow">Featured professionals</div><h2 id="feat-title">Talent ready for your next production.</h2><p class="lead">These are <strong>demonstration profiles</strong> showing how CID presents a professional's experience, skills, availability, CV and best work.</p></div>
  <div class="carousel-controls"><button class="icon-btn" type="button" data-carousel-prev aria-label="Previous professionals">${i('chevron-left')}</button><button class="icon-btn" type="button" data-carousel-next aria-label="Next professionals">${i('chevron-right')}</button></div></div>
  <div class="carousel"><div class="carousel-track" id="featured-talent" tabindex="0" aria-label="Featured professionals (demo)">${pre.homeFeaturedTalent(rel)}</div></div>
</div></section>

<section class="section" aria-labelledby="works-title"><div class="container">
  <div class="section-head-row"><div class="section-head reveal"><div class="eyebrow">Featured creative works</div><h2 id="works-title">Portfolios that speak louder than résumés.</h2><p class="lead">A gallery of demonstration portfolio entries. Images are freely licensed illustrative photos (see Photo credits); no real client work is shown.</p></div>
  <a class="btn btn-outline" href="${rel}portfolios.html">Explore portfolios ${i('arrow-right')}</a></div>
  <div class="cluster" role="group" aria-label="Filter featured works" id="works-filter" style-m></div>
  <div class="bento" id="featured-works">${pre.homeWorks(rel)}</div>
</div></section>

<section class="filmstrip-section" aria-labelledby="strip-title">
  <div class="container"><div class="section-head reveal"><div class="eyebrow">Behind every production</div><h2 id="strip-title">From set to screen, every role matters.</h2></div></div>
  <div class="filmstrip" data-filmstrip><div class="filmstrip-tilt">
    <div class="filmstrip-row" data-dir="1">${[['set-night', 'Film sets', 'director'], ['studio-camera', 'Camera crews', 'cameraman'], ['edit-suite', 'Post-production', 'video-editor'], ['console-dark', 'Sound', 'sound-engineer'], ['makeup', 'Makeup & styling', 'makeup-artist'], ['ring-light', 'Creators', 'influencer'], ['drone', 'Aerial', 'drone-operator'], ['typewriter', 'Writers', 'scriptwriter']].map(([k, label, cat]) => `<a class="frame" href="${rel}talent.html?category=${cat}"><img src="${rel}assets/photos/${k}-sm.jpg" alt="" width="720" height="480" loading="lazy" decoding="async"><span>${label}</span></a>`).join('')}</div>
    <div class="filmstrip-row" data-dir="-1">${[['stage-lights', 'Live events', 'event-manager'], ['news-set', 'Broadcast', 'anchor'], ['camera-lens', 'Cinematography', 'cinematographer'], ['microphone', 'Voice-over', 'voice-over'], ['runway', 'Fashion', 'model'], ['kerala-curry', 'Food content', 'content-creator'], ['pen-tablet', 'Design', 'graphic-designer'], ['concert-band', 'Music', 'music-composer']].map(([k, label, cat]) => `<a class="frame" href="${rel}talent.html?category=${cat}"><img src="${rel}assets/photos/${k}-sm.jpg" alt="" width="720" height="480" loading="lazy" decoding="async"><span>${label}</span></a>`).join('')}</div>
  </div></div>
</section>

<section class="section" aria-labelledby="jobs-title"><div class="container">
  <div class="section-head-row"><div class="section-head reveal"><div class="eyebrow">Latest jobs &amp; projects</div><h2 id="jobs-title">Opportunities across the media industry.</h2><p class="lead">Sample listings from fictional employers demonstrate full-time, freelance and project-based hiring. They are not real vacancies.</p></div>
  <a class="btn btn-outline" href="${rel}jobs.html">View all opportunities ${i('arrow-right')}</a></div>
  <div class="grid reveal-stagger" id="latest-jobs" style-j>${pre.homeJobs(rel)}</div>
</div></section>

<section class="section" aria-labelledby="team-title"><div class="container">
  <div class="section-head reveal"><div class="eyebrow">Build your media team</div><h2 id="team-title">Crew an entire production, not just one hire.</h2><p class="lead">Pick the roles you need. CID coordinates the whole creative workforce — from director to makeup artist.</p></div>
  <div class="team-panel">
    <div class="card"><h3>Select roles</h3><p class="small muted">Tap to add or remove. Use the full builder for headcount, dates and suggested professionals.</p><div class="role-picker" id="home-roles">${pre.homeRoles()}</div></div>
    <aside class="card card-glass team-summary" aria-live="polite"><h3>Team summary</h3><div id="home-team-summary">${pre.homeTeamSummary()}</div></aside>
  </div>
</div></section>

<section class="section" aria-labelledby="how-title"><div class="container">
  <div class="section-head center reveal center"><div class="eyebrow">How CID works</div><h2 id="how-title">Two journeys. One network.</h2></div>
  <div class="tabs" role="tablist" aria-label="How CID works">
    <button role="tab" id="tab-pro" aria-controls="panel-pro" aria-selected="true">For professionals</button>
    <button role="tab" id="tab-emp" aria-controls="panel-emp" aria-selected="false" tabindex="-1">For employers</button>
  </div>
  <div role="tabpanel" id="panel-pro" aria-labelledby="tab-pro" class="section-tight"><ol class="flow reveal-stagger">
    <li><strong>Create Profile</strong><p>Your headline, category, skills and availability.</p></li>
    <li><strong>Upload CV</strong><p>Build or attach a résumé with visibility controls.</p></li>
    <li><strong>Showcase Best Work</strong><p>Pick and order your strongest projects.</p></li>
    <li><strong>Discover Opportunities</strong><p>Jobs and projects matched to your skills.</p></li>
    <li><strong>Apply</strong><p>Send your profile, CV and selected works.</p></li>
    <li><strong>Get Hired</strong><p>Track every step through to selection.</p></li>
  </ol></div>
  <div role="tabpanel" id="panel-emp" aria-labelledby="tab-emp" class="section-tight" hidden><ol class="flow">
    <li><strong>Post Requirements</strong><p>Jobs, freelance gigs or a whole crew.</p></li>
    <li><strong>Discover Talent</strong><p>Search and filter by craft, skills and location.</p></li>
    <li><strong>Review Portfolios</strong><p>Best works, showreels and CVs in one place.</p></li>
    <li><strong>Shortlist</strong><p>Save, compare and annotate candidates.</p></li>
    <li><strong>Interview</strong><p>Schedule and record interview outcomes.</p></li>
    <li><strong>Hire</strong><p>Select candidates and staff the project.</p></li>
  </ol></div>
</div></section>

<section class="section" aria-labelledby="founders-title"><div class="container">
  <div class="section-head center reveal"><div class="eyebrow">Meet the founders</div><h2 id="founders-title">The Visionaries Behind CID</h2><p class="lead" style-c>Two creators and entrepreneurs who share one vision: a dedicated professional home for the media industry.</p></div>
  <div class="founder-grid">${founders.map((f) => founderCard(f, rel)).join('')}</div>
</div></section>

<section class="section" aria-labelledby="brands-title"><div class="container">
  <div class="section-head reveal"><div class="eyebrow">Associated brands</div><h2 id="brands-title">Brands connected to our founders.</h2></div>
  <div class="brand-grid reveal-stagger">${brandCards(rel)}</div>
</div></section>

<section class="section" aria-labelledby="services-title"><div class="container">
  <div class="section-head-row"><div class="section-head reveal"><div class="eyebrow">Additional CID services</div><h2 id="services-title">Beyond recruitment.</h2><p class="lead">Talent networking and hiring come first. CID also offers these supporting services.</p></div>
  <a class="btn btn-outline" href="${rel}services.html">All services ${i('arrow-right')}</a></div>
  <div class="service-grid reveal-stagger">${serviceCards()}</div>
</div></section>
${finalCTA(rel)}`.replace(' style-d', '').replace(' style-g', '').replace(' style-m', '').replace(' style-j', '').replace(' style-c', ''),
});

// LISTING / INTERACTIVE SHELLS ----------------------------------------------
pages.push({
  path: 'talent.html', page: 'talent', compareTray: true, title: 'Discover Media Talent',
  description: 'Search media professionals by category, skills, location, experience and availability — cameramen, cinematographers, video editors, scriptwriters, influencers and more. Demonstration profiles.',
  body: (rel) => `${pageHero('Discover talent', 'Find the right media professional.', 'Search and filter demonstration profiles by craft, skills, location, experience, availability and working preferences.', '', crumbs(rel, [[null, 'Discover Talent']]))}
<section class="section-tight"><div class="container-wide" id="talent-app">${pre.talentListing(rel)}</div></section>`.replace(' style-s', ''),
});
pages.push({
  path: 'talent-profile.html', page: 'profile', noindex: true, compareTray: true, demo: false, title: 'Professional Profile',
  description: 'Demonstration professional profile on CID – Media Talent Network: experience, skills, best works, portfolio and sample CV.',
  body: () => `<div id="profile-app">${pre.talentProfiles('')}</div>`,
});
pages.push({
  path: 'portfolios.html', page: 'portfolios', title: 'Explore Creative Portfolios',
  description: 'Explore creative portfolio work across cinematography, photography, editing, scriptwriting, design, motion graphics, music and influencer campaigns. Demonstration entries.',
  body: (rel) => `${pageHero('Explore portfolios', 'Creative work, beautifully presented.', 'Browse demonstration portfolio entries by type of work. Every professional on CID can curate best works and category-specific galleries.', '', crumbs(rel, [[null, 'Explore Portfolios']]))}
<section class="section-tight"><div class="container-wide" id="portfolio-app">${pre.portfolioListing('')}</div></section>`,
});
pages.push({
  path: 'portfolio-details.html', page: 'portfolio-details', noindex: true, title: 'Portfolio Project',
  description: 'Demonstration portfolio project on CID – Media Talent Network.',
  body: () => `<div id="work-app">${pre.workDetails('')}</div>`,
});
pages.push({
  path: 'jobs.html', page: 'jobs', title: 'Media Jobs & Projects',
  description: 'Media jobs in Kerala and India: cameraman jobs, video editor jobs, scriptwriter jobs, cinematographer jobs and freelance media projects. Phase 1 shows sample listings only.',
  body: (rel) => `${pageHero('Jobs &amp; projects', 'Media jobs and creative projects.', 'Full-time roles, freelance gigs, contracts, internships and production staffing. The listings below are samples from fictional employers.', '', crumbs(rel, [[null, 'Jobs &amp; Projects']]))}
<section class="section-tight"><div class="container-wide" id="jobs-app">${pre.jobsListing('')}</div></section>`,
});
pages.push({
  path: 'job-details.html', page: 'job-details', noindex: true, title: 'Job Details',
  description: 'Sample media job listing on CID – Media Talent Network (demonstration).',
  body: () => `<div id="job-app">${pre.jobDetails('')}</div>`,
});
pages.push({
  path: 'compare-talent.html', page: 'compare', noindex: true, title: 'Compare Candidates',
  description: 'Compare up to four media professionals side by side: experience, skills, software, equipment, availability and portfolio.',
  body: (rel) => `${pageHero('Candidate comparison', 'Compare candidates side by side.', 'Select up to four professionals to compare. Optional match percentages are calculated transparently from the skills you enter — no hidden scoring.', '', crumbs(rel, [['talent.html', 'Discover Talent'], [null, 'Compare']]))}
<section class="section-tight"><div class="container-wide" id="compare-app">${pre.compareStatic('')}</div></section>`,
});
pages.push({
  path: 'build-team.html', page: 'build-team', title: 'Build a Media Production Team',
  description: 'Build a complete media production team: choose the production type, roles, headcount, location and dates, and see suitable professionals. Demonstration builder.',
  body: (rel) => `${pageHero('Production team builder', 'Build your media production team.', 'Choose a production type, set the roles and headcount you need, and assemble a crew from suitable demonstration professionals.', '', crumbs(rel, [['hire-talent.html', 'Hire Talent'], [null, 'Build a Team']]))}
<section class="section-tight"><div class="container-wide" id="team-app">${pre.teamStatic('')}</div></section>`,
});

// HIRE TALENT ----------------------------------------------------------------
pages.push({
  path: 'hire-talent.html', page: 'hire-talent', compareTray: true, title: 'Hire Media Talent',
  description: 'Hire media professionals in Kerala and India: cameramen, editors, writers, directors, influencers and full production crews. Media production staffing with CID.',
  body: (rel) => `${pageHero('Hire talent', 'Hire the right people for every production.', 'Search individual professionals, shortlist and compare candidates, post a job or let CID assemble an entire crew.', `<div class="cluster"><a class="btn btn-primary btn-lg" href="${rel}talent.html">${i('search')}Search talent</a><a class="btn btn-outline btn-lg" href="${rel}build-team.html">${i('users')}Build a team</a><button class="btn btn-ghost btn-lg" type="button" data-enquiry="Hire a media professional">${i('send')}Send a hiring enquiry</button></div>`, crumbs(rel, [[null, 'Hire Talent']]))}
<section class="section"><div class="container">
  <div class="section-head reveal"><div class="eyebrow">Ways to hire</div><h2>Four routes to the right talent.</h2></div>
  <div class="feature-grid reveal-stagger" style-f>
    <article class="card card-hover"><span class="si">${i('search')}</span><h3>Search &amp; filter</h3><p>Filter by category, skills, location, experience, availability, languages and work mode.</p><a class="btn btn-sm btn-ghost" href="${rel}talent.html">Discover talent ${i('arrow-right')}</a></article>
    <article class="card card-hover"><span class="si">${i('git-compare')}</span><h3>Shortlist &amp; compare</h3><p>Save candidates and compare up to four side by side, including transparent skill matching.</p><a class="btn btn-sm btn-ghost" href="${rel}compare-talent.html">Compare talent ${i('arrow-right')}</a></article>
    <article class="card card-hover"><span class="si">${i('plus')}</span><h3>Post a job or project</h3><p>Publish full-time, freelance, contract or project roles and manage applications.</p><a class="btn btn-sm btn-ghost" href="${rel}dashboard/post-job.html">Post a job (demo) ${i('arrow-right')}</a></article>
    <article class="card card-hover"><span class="si">${i('clapperboard')}</span><h3>Build a crew</h3><p>Assemble a complete production team by production type, roles and dates.</p><a class="btn btn-sm btn-ghost" href="${rel}build-team.html">Team builder ${i('arrow-right')}</a></article>
    <article class="card card-hover"><span class="si">${i('columns')}</span><h3>Manage the pipeline</h3><p>Move candidates from application to hire on a visual recruitment board.</p><a class="btn btn-sm btn-ghost" href="${rel}dashboard/recruitment.html">Recruitment board ${i('arrow-right')}</a></article>
    <article class="card card-hover"><span class="si">${i('handshake')}</span><h3>Let CID coordinate</h3><p>CID's recruiters can source, verify and coordinate talent for you through official channels.</p><button class="btn btn-sm btn-ghost" type="button" data-enquiry="Build a production team">Contact CID ${i('arrow-right')}</button></article>
  </div>
</div></section>
<section class="section"><div class="container">
  <div class="section-head reveal"><div class="eyebrow">Browse by category</div><h2>Popular crafts to hire.</h2></div>
  <div class="category-grid reveal-stagger">${catCards(rel, categories.slice(0, 16))}</div>
</div></section>
${finalCTA(rel)}`.replace(' style-f', ''),
});

// MARKETING PAGES ------------------------------------------------------------
pages.push({
  path: 'employers.html', title: 'For Employers', description: 'Recruit media professionals with CID: post jobs, discover talent, review portfolios and CVs, shortlist, interview and build production teams.',
  body: (rel) => `${pageHero('For employers', 'Recruit creative talent with confidence.', 'Production houses, channels, agencies, brands and creators use CID to discover, assess and hire media professionals — individually or as complete crews.', `<div class="cluster"><a class="btn btn-primary btn-lg" href="${rel}dashboard/employer.html">${i('layout')}Open employer demo</a><a class="btn btn-outline btn-lg" href="${rel}dashboard/post-job.html">${i('plus')}Post a job (demo)</a></div>`, crumbs(rel, [[null, 'For Employers']]))}
<section class="section"><div class="container"><div class="bento-cards reveal-stagger">
  <article class="card w4"><h3>${i('building')} Company profile</h3><p class="muted">Present your production house or brand, industry and hiring needs.</p></article>
  <article class="card"><h3>${i('plus')} Jobs &amp; projects</h3><p class="muted">Full-time, freelance, contract, internship and temporary staffing.</p></article>
  <article class="card"><h3>${i('search')} Talent search</h3><p class="muted">Filter by craft, skills, software, equipment, location and availability.</p></article>
  <article class="card"><h3>${i('image')} Portfolios &amp; CVs</h3><p class="muted">Review best works and sample CVs before shortlisting.</p></article>
  <article class="card"><h3>${i('git-compare')} Compare</h3><p class="muted">Up to four candidates side by side, with transparent skill matching.</p></article>
  <article class="card w3"><h3>${i('columns')} Recruitment pipeline</h3><p class="muted">Kanban board from new application to hired, with notes and interview scheduling.</p></article>
  <article class="card w3"><h3>${i('clapperboard')} Production teams</h3><p class="muted">Crew a commercial, film, YouTube series or campaign in one go.</p></article>
</div></div></section>
<section class="section-tight"><div class="container">${demoNotice('In Phase 1 every employer workflow is a demonstration using synthetic data stored only in your browser. Production employer accounts will require verified registration and secure authentication.')}</div></section>
${finalCTA(rel)}`,
});
pages.push({
  path: 'professionals.html', title: 'For Media Professionals', description: 'Build your professional media profile on CID: CV, best works, portfolio, skills and availability. Discover media jobs and freelance projects.',
  body: (rel) => `${pageHero('For media professionals', 'Your craft deserves a professional home.', 'Create a profile that shows what you do best: your CV, your strongest work, your skills and when you are available.', `<div class="cluster"><a class="btn btn-primary btn-lg" href="${rel}join.html">${i('user-plus')}Join as a Professional</a><a class="btn btn-outline btn-lg" href="${rel}dashboard/professional.html">${i('layout')}Try the dashboard (demo)</a></div>`, crumbs(rel, [[null, 'For Media Professionals']]))}
<section class="section"><div class="container"><div class="feature-grid reveal-stagger">
  <article class="card"><span class="si">${i('user')}</span><h3>Professional profile</h3><p>Headline, categories, location, languages, summary and employment preferences.</p></article>
  <article class="card"><span class="si">${i('file-text')}</span><h3>CV &amp; résumé</h3><p>Build a CV with templates, print it or download a PDF — and choose who can see it.</p></article>
  <article class="card"><span class="si">${i('star')}</span><h3>Best works</h3><p>Pick your strongest projects and set the order employers see them in.</p></article>
  <article class="card"><span class="si">${i('layers')}</span><h3>Category portfolios</h3><p>Showreels for cinematographers, scripts for writers, galleries for photographers, reels for creators.</p></article>
  <article class="card"><span class="si">${i('briefcase')}</span><h3>Opportunities</h3><p>Jobs recommended from your skills; apply with your profile, CV and selected works.</p></article>
  <article class="card"><span class="si">${i('bell')}</span><h3>Track everything</h3><p>Application statuses, collaboration requests and notifications in one dashboard.</p></article>
</div></div></section>
<section class="section-tight"><div class="container">${demoNotice('Registration is a demonstration in Phase 1. Please do not upload real CVs or personal documents — secure storage and access control arrive with the production platform.')}</div></section>
${finalCTA(rel)}`,
});
pages.push({
  path: 'services.html', title: 'Our Services', description: 'CID services: media production staffing, project-based recruitment, talent management and creative content production, plus influencer marketing and celebrity collaborations.',
  body: (rel) => `${pageHero('Our services', 'Talent first. Everything else follows.', 'CID\'s core is media talent networking and recruitment. Supporting services help brands and productions get more done with the same network.', '', crumbs(rel, [[null, 'Our Services']]))}
<section class="section"><div class="container"><div class="section-head reveal"><div class="eyebrow">Core services</div><h2>Recruitment &amp; workforce</h2></div><div class="service-grid reveal-stagger">${serviceCards((s) => s.primary)}</div></div></section>
<section class="section"><div class="container"><div class="section-head reveal"><div class="eyebrow">Additional services</div><h2>Marketing &amp; collaborations</h2></div><div class="service-grid reveal-stagger">${serviceCards((s) => !s.primary)}</div>
<div class="cluster" style-c><button class="btn btn-primary" type="button" data-enquiry="Media production">${i('send')}Enquire about a service</button></div></div></section>
${finalCTA(rel)}`.replace(' style-c', ''),
});

const visionText = `CID — Celebrities Influencers Direct You — was founded by ${founders[0].name} and ${founders[1].name} to give the media and creative industries a professional network of their own: a place where cameramen, editors, writers, directors, creators and every other craft can showcase their work, and where production houses, agencies and businesses can find and hire them.`;
pages.push({
  path: 'about.html', title: 'About CID', description: 'About CID – Media Talent Network: a dedicated professional network for media professionals, creative talent, influencers, production houses, agencies and businesses in Kerala and India.',
  jsonld: orgLD,
  body: (rel) => `${pageHero('About CID', 'A professional network built for media.', esc(company.description), '', crumbs(rel, [[null, 'About CID']]))}
<section class="section"><div class="container split">
  <div class="prose reveal"><div class="eyebrow">Who we are</div><h2>${esc(company.fullName)}</h2><p>${esc(visionText)}</p><p>Our first market is ${esc(company.market.replace('.', ''))}.</p>
  <p class="quote">${esc(company.tagline)}<br><span class="gold-text">${esc(company.secondaryTagline)}</span></p></div>
  <div class="card reveal"><img src="${rel}assets/branding/cid-logo-640.jpg" width="640" height="640" alt="CID – Celebrities Influencers Direct You official logo" loading="lazy"></div>
</div></section>
<section class="section"><div class="container"><div class="section-head reveal"><div class="eyebrow">What CID does</div><h2>One ecosystem for the creative workforce.</h2></div>
<div class="feature-grid reveal-stagger">
  <article class="card"><span class="si">${i('users')}</span><h3>Talent network</h3><p>Professional profiles for every media craft.</p></article>
  <article class="card"><span class="si">${i('image')}</span><h3>Portfolios &amp; CVs</h3><p>Best works and résumés presented professionally.</p></article>
  <article class="card"><span class="si">${i('briefcase')}</span><h3>Recruitment</h3><p>Jobs, projects, applications and shortlists.</p></article>
  <article class="card"><span class="si">${i('calendar')}</span><h3>Workforce</h3><p>Availability, assignments and project teams.</p></article>
  <article class="card"><span class="si">${i('shield-check')}</span><h3>Verification</h3><p>Profile, CV and portfolio review by CID.</p></article>
  <article class="card"><span class="si">${i('sparkles')}</span><h3>Collaborations</h3><p>Influencer and celebrity collaborations as supporting services.</p></article>
</div></div></section>
<section class="section"><div class="container"><div class="section-head reveal"><div class="eyebrow">Founders</div><h2>The Visionaries Behind CID</h2></div><div class="founder-grid">${founders.map((f) => founderCard(f, rel)).join('')}</div></div></section>
${finalCTA(rel)}`,
});
pages.push({
  path: 'our-story.html', title: 'Our Story', description: 'The story of CID – Media Talent Network and the shared vision of founders Madly Yummy and Yadhil M Iqbal.',
  body: (rel) => `${pageHero('Our story', 'Built by creators, for creators.', 'Why two content creators and entrepreneurs set out to build a professional network for the entire media industry.', '', crumbs(rel, [[null, 'Our Story']]))}
<section class="section"><div class="container split">
  <div class="prose reveal">
    <div class="eyebrow">The vision</div><h2>A dedicated home for media talent</h2>
    <p>${esc(visionText)}</p>
    <p>${esc(founders[0].name)} is a ${esc(founders[0].profession.toLowerCase())}. ${esc(founders[1].name)} is an ${esc(founders[1].profession.toLowerCase())}, behind ${esc(founders[1].business)} and associated with ${esc(founders[1].businessGroup)}. Together they bring first-hand experience of content creation and entrepreneurship to CID.</p>
    <p>Their shared goal: help media professionals build their personal brands and careers, and help businesses find the right creative people quickly and professionally.</p>
  </div>
  <div class="card reveal">
    <h3>Milestones</h3>
    <ol class="timeline">
      <li><strong>The idea</strong><span class="muted small">A professional network dedicated to media, entertainment and creative work.</span></li>
      <li><strong>Phase 1 — this prototype</strong><span class="muted small">An interactive showcase of talent discovery, portfolios, CVs, recruitment and workforce management.</span></li>
      <li><strong>Next — the production platform</strong><span class="muted small">Secure accounts, verified employers, private CV storage and live recruitment.</span></li>
    </ol>
    <p class="xs subtle" style-x>Dated milestones and founder biographies will be published once approved by the founders.</p>
  </div>
</div></section>
<section class="section"><div class="container"><div class="founder-grid">${founders.map((f) => founderCard(f, rel)).join('')}</div></div></section>
${finalCTA(rel)}`.replace(' style-x', ''),
});
pages.push({
  path: 'founders.html', page: 'founders', title: 'Our Founders', description: 'Meet the founders of CID: Madly Yummy, food explorer and digital content creator, and Yadhil M Iqbal, entrepreneur and founder of K-Town Kitchen.',
  jsonld: { '@context': 'https://schema.org', '@graph': founders.map((f) => ({ '@type': 'Person', name: f.name, jobTitle: f.designation, worksFor: { '@type': 'Organization', name: 'CID – Media Talent Network' }, sameAs: f.links.map((l) => l.url) })) },
  body: (rel) => `${pageHero('Our founders', 'The Visionaries Behind CID', 'Two co-founders and owners, one shared vision for the media industry.', '', crumbs(rel, [[null, 'Our Founders']]))}
<section class="section"><div class="container"><div class="founder-grid">${founders.map((f) => founderCard(f, rel, 'h2')).join('')}</div></div></section>
<section class="section"><div class="container"><div class="section-head reveal"><div class="eyebrow">Associated brands</div><h2>Connected businesses</h2></div><div class="brand-grid">${brandCards(rel)}</div></div></section>
${finalCTA(rel)}`,
});
for (const f of founders) {
  const story = f.id === 'madly-yummy'
    ? `<p>${esc(f.name)} is a ${esc(f.profession.toLowerCase())}, publishing as <strong>${esc(f.personalBrand)}</strong> on Instagram (${esc(f.links[0].handle)}).</p><p>As Co-Founder &amp; Owner of CID, ${esc(f.name)} brings a creator's understanding of what media professionals need: a professional way to show their work and reach the right opportunities.</p>`
    : `<p>${esc(f.name)} is an ${esc(f.profession.toLowerCase())}. His official business is <strong>${esc(f.business)}</strong>, associated with <strong>${esc(f.businessGroup)}</strong>.</p><p>As Co-Founder &amp; Owner of CID, ${esc(f.name)} brings entrepreneurial experience in building and growing a business alongside content creation.</p>`;
  pages.push({
    path: `founders/${f.slug}.html`, page: 'founders', title: `${f.name} — Co-Founder & Owner`,
    description: `${f.name}, ${f.designation}. ${f.profession}.`,
    jsonld: { '@context': 'https://schema.org', '@type': 'Person', name: f.name, jobTitle: f.designation, description: f.profession, worksFor: { '@type': 'Organization', name: 'CID – Media Talent Network' }, sameAs: f.links.map((l) => l.url) },
    body: (rel) => `<section class="page-hero"><div class="container split">
  <div>${crumbs(rel, [['founders.html', 'Our Founders'], [null, esc(f.name)]])}
    <div class="eyebrow">${esc(f.designation)}</div><h1>${esc(f.name)}</h1><p class="lead">${esc(f.profession)}</p>
    <div class="social-links">${f.links.map((l) => ext(l.url, l.type === 'instagram' ? `${l.label === 'Instagram' ? '' : l.label + ' · '}${l.handle}` : l.label, 'btn btn-outline', l.type === 'instagram' ? 'instagram' : 'globe')).join('')}</div></div>
  <div class="founder-portrait card">${portrait(f, rel)}</div>
</div></section>
<section class="section"><div class="container split">
  <div class="prose reveal"><div class="eyebrow">Founder story</div><h2>Journey &amp; vision</h2>${story}
    <p>${esc(f.name)} co-founded CID with ${esc(founders.find((x) => x.id !== f.id).name)}, sharing a vision for a professional network dedicated to the media industry.</p>
    ${Array.isArray(f.approvedBio) && f.approvedBio.length ? f.approvedBio.map((p) => `<p>${esc(p)}</p>`).join('') : demoNotice('A full biography, approved photographs, videos and dated milestones will be added after review and approval by the founder. Nothing here has been invented.')}</div>
  <div class="stack reveal"><h2>Instagram</h2>
    <div class="ig-embed card" data-ig-embed data-posts="${esc(JSON.stringify(f.instagramPosts))}" data-profile="${esc(f.links[0].url)}" data-handle="${esc(f.links[0].handle)}"></div></div>
</div></section>
<section class="section"><div class="container"><div class="section-head"><div class="eyebrow">Also meet</div></div><div class="founder-grid">${founders.map((x) => founderCard(x, rel)).join('')}</div></div></section>`,
  });
}
pages.push({
  path: 'associated-brands.html', title: 'Associated Brands', description: "Brands associated with CID's founders: Madly Yummy, K-Town Kitchen and Ikku Bhai's Group.",
  body: (rel) => `${pageHero('Associated brands', 'Brands behind the founders.', 'The personal brand and businesses connected to CID\'s co-founders. Links open the official profiles and website.', '', crumbs(rel, [[null, 'Associated Brands']]))}
<section class="section"><div class="container"><div class="brand-grid reveal-stagger">${brandCards(rel)}</div></div></section>${finalCTA(rel)}`,
});

pages.push({
  path: 'join.html', page: 'join', demo: true, title: 'Join CID',
  description: 'Join CID as a media professional or employer. Phase 1 onboarding is a demonstration with synthetic, prefilled data.',
  body: (rel) => `${pageHero('Join CID', 'Join the media talent network.', 'Choose how you want to explore. Onboarding in this prototype is a demonstration: it uses prefilled synthetic data and does not create an account.', '', crumbs(rel, [[null, 'Join']]))}
<section class="section-tight"><div class="container" id="join-app">${pre.joinStatic('')}</div></section>`,
});
pages.push({
  path: 'contact.html', page: 'contact', title: 'Contact CID', description: 'Contact CID for hiring media professionals, building production teams, posting jobs, joining the talent network, collaborations and partnerships.',
  body: (rel) => `${pageHero('Contact', 'Let\'s talk talent.', 'Choose an enquiry type. Your message opens in your own WhatsApp or email app through CID\'s official channels once they are configured — nothing is submitted from this website.', '', crumbs(rel, [[null, 'Contact']]))}
<section class="section-tight"><div class="container" id="contact-app">${pre.contactStatic('')}</div></section>`,
});
pages.push({
  path: 'demo.html', page: 'demo', demo: true, noindex: true, title: 'Demo Centre',
  description: 'Explore the CID prototype by role: guest, media professional, employer, CID recruiter and CID administrator.',
  body: (rel) => `${pageHero('Demo centre', 'Explore CID by role.', 'Switch between demonstration roles to see the platform from every side. All data is synthetic and changes stay in this browser.', '', crumbs(rel, [[null, 'Demo Centre']]))}
<section class="section-tight"><div class="container" id="demo-app">${pre.demoStatic('')}</div></section>`,
});

const legal = (rel, title, html) => `${pageHero('Legal', title, 'Applies to the Phase 1 static prototype of CID – Media Talent Network.', '', crumbs(rel, [[null, title]]))}<section class="section"><div class="container prose">${html}</div></section>`;
pages.push({
  path: 'privacy-policy.html', title: 'Privacy Policy', description: 'Privacy policy for the CID – Media Talent Network Phase 1 prototype.',
  body: (rel) => legal(rel, 'Privacy Policy', `
<p><strong>Status:</strong> draft for the Phase 1 prototype. It must be reviewed by CID's legal advisers before the production platform launches.</p>
<h2>What this website collects</h2>
<p>This website is a static prototype hosted on GitHub Pages. It has no user accounts and no database, and it does not submit forms to any server operated by CID.</p>
<ul><li><strong>Demonstration state.</strong> Choices you make in the demo (saved profiles, demo applications, pipeline moves, synthetic edits, theme) are stored in your browser's <em>localStorage</em> on your device only. Use <a href="${rel}demo.html">Reset demo data</a> or clear your browser storage to remove them.</li>
<li><strong>Offline cache.</strong> If you install the app or browse with a supporting browser, public pages and demo data are cached by a service worker so they work offline. No personal documents are cached.</li>
<li><strong>Local file preview.</strong> The CV demo can preview a file you choose. The file stays in your browser's memory, is never uploaded or saved, and disappears when you leave the page. Please do not use real personal documents.</li></ul>
<h2>Enquiries</h2>
<p>When you contact CID, the message is prepared in your own WhatsApp or email app through CID's official channels, and you decide whether to send it. Those services' own privacy policies apply.</p>
<h2>Third-party content</h2>
<p>Instagram content loads only after you choose to load it. Instagram (Meta) may then set its own cookies. Links to external sites open in a new tab.</p>
<h2>Hosting</h2>
<p>GitHub Pages may record technical information such as IP addresses in server logs. See GitHub's privacy statement.</p>
<h2>Synthetic data</h2>
<p>All professionals, employers, jobs, applications and CVs in the prototype are fictional. Any resemblance to real people or organisations is coincidental.</p>`),
});
pages.push({
  path: 'terms.html', title: 'Terms of Use', description: 'Terms of use for the CID – Media Talent Network Phase 1 prototype.',
  body: (rel) => legal(rel, 'Terms of Use', `
<p><strong>Status:</strong> draft for the Phase 1 prototype, subject to legal review.</p>
<h2>Prototype only</h2>
<p>This website demonstrates the planned CID platform. Recruitment, account, profile, CV and administration features are simulations that run in your browser using synthetic data. They do not create accounts, submit applications, contact employers or make hiring decisions.</p>
<h2>Sample listings</h2>
<p>Jobs, projects, employers and professional profiles shown are fictional samples and are not offers of work or representations of real people.</p>
<h2>Acceptable use</h2>
<ul><li>Do not enter real passwords, identity documents, CVs or confidential information into demo forms.</li><li>Do not attempt to misuse or disrupt the website.</li></ul>
<h2>Brand</h2>
<p>The CID name and logo belong to CID. Founder names, Instagram profiles and associated brands are shown with the founders' authority; third-party trademarks belong to their owners.</p>
<h2>Contact</h2>
<p>Questions: see <a href="${rel}contact.html">Contact</a>.</p>`),
});
pages.push({
  path: 'photo-credits.html', title: 'Photo credits', description: 'Credits and licences for the illustrative photographs used on the CID prototype.',
  body: (rel) => `${pageHero('Credits', 'Photo credits', 'Illustrative photographs on this prototype come from Wikimedia Commons under free licences. They show equipment, studios and scenes; they are not photos of the demonstration professionals or of their work.', '', crumbs(rel, [[null, 'Photo credits']]))}
<section class="section-tight"><div class="container">
  <div class="credits-grid">${Object.entries(credits).map(([k, v]) => `<figure class="card credit-card"><img src="${rel}assets/photos/${k}-sm.jpg" alt="${esc(v.title)}" width="720" height="480" loading="lazy" decoding="async"><figcaption><strong>${esc(v.title)}</strong><span>${esc(v.artist)} · ${v.licenseUrl ? `<a href="${esc(v.licenseUrl)}" rel="noopener noreferrer license" target="_blank">${esc(v.license)}</a>` : esc(v.license)} · <a href="${esc(v.source)}" rel="noopener noreferrer" target="_blank">Source</a></span></figcaption></figure>`).join('')}</div>
  <p class="small muted">Images were resized and compressed for the web. Licences: CC0 and public domain need no attribution; CC BY and CC BY-SA images are credited above with links to their licences.</p>
</div></section>`,
});

pages.push({
  path: 'offline.html', noindex: true, title: 'You are offline', description: 'CID is offline.',
  body: (rel) => `<section class="section"><div class="container gate">${i('wifi-off', 'icon icon-lg')}<h1>You're offline.</h1><p class="lead" style-c>This page hasn't been saved for offline use yet. Pages you have visited, and the main public pages, are still available.</p>
<div class="cluster"><a class="btn btn-primary" href="${rel}index.html">Home</a><a class="btn btn-outline" href="${rel}talent.html">Discover Talent</a><a class="btn btn-outline" href="${rel}jobs.html">Jobs</a></div></div></section>`.replace(' style-c', ''),
});
pages.push({
  path: '404.html', noindex: true, title: 'Page not found', description: 'The page you were looking for could not be found.',
  // GitHub Pages serves 404.html for any unknown path at any depth, so links here must be absolute to the site root.
  body: () => `<section class="section"><div class="container gate"><p class="eyebrow">Error 404</p><h1>This scene didn't make the final cut.</h1><p class="lead" style-c>The page you're looking for doesn't exist or has moved.</p>
<div class="cluster" data-root-links><a class="btn btn-primary" href="index.html">Go home</a><a class="btn btn-outline" href="talent.html">Discover Talent</a><a class="btn btn-outline" href="jobs.html">Jobs &amp; Projects</a></div></div></section>`.replace(' style-c', ''),
});

// DASHBOARDS -----------------------------------------------------------------
const dash = (path, page, title, description) => pages.push({
  path: `dashboard/${path}.html`, page: `dash-${page}`, dashboard: true, demo: true, noindex: true, title, description,
  body: (rel) => `<div id="dash-app">${pre.dashboard(`dash-${page}`, rel)}</div>`,
});
dash('professional', 'professional', 'Professional Dashboard', 'Demonstration dashboard for media professionals.');
dash('profile', 'profile', 'Edit Profile', 'Demonstration profile editor.');
dash('cv', 'cv', 'CV & Résumé', 'Demonstration CV builder and preview.');
dash('portfolio', 'portfolio', 'Portfolio & Best Works', 'Demonstration portfolio management.');
dash('applications', 'applications', 'My Applications', 'Demonstration application tracking.');
dash('employer', 'employer', 'Employer Dashboard', 'Demonstration employer dashboard.');
dash('post-job', 'post-job', 'Post a Job', 'Demonstration job posting.');
dash('candidates', 'candidates', 'Candidates', 'Demonstration candidate management.');
dash('recruitment', 'recruitment', 'Recruitment Pipeline', 'Demonstration recruitment Kanban board.');
dash('admin', 'admin', 'CID Admin Dashboard', 'Demonstration CID administration dashboard.');
dash('talent-management', 'talent-management', 'Talent Management', 'Demonstration talent management.');
dash('workforce', 'workforce', 'Workforce Management', 'Demonstration workforce management.');
dash('settings', 'settings', 'Settings', 'Demonstration settings.');

for (const p of pages) page(p);

// 404 must work from any depth: rewrite its relative links to absolute root-relative ones.
{
  const base = new URL(SITE_URL).pathname; // e.g. /cid/
  const file = join(root, '404.html');
  let html = readFileSync(file, 'utf8');
  html = html.replace(/(href|src)="(?!https?:|#|mailto:|\/)([^"]+)"/g, (m, attr, val) => `${attr}="${base}${val.replace(/^(\.\.\/)+/, '')}"`);
  writeFileSync(file, html);
}

// sitemap.xml & robots.txt (indexable pages only; demo/synthetic detail pages excluded)
const indexable = pages.filter((p) => !p.noindex).map((p) => p.path);
writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map((p) => `  <url><loc>${SITE_URL}${p === 'index.html' ? '' : p}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>${p === 'index.html' ? '1.0' : '0.7'}</priority></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(root, 'robots.txt'), `User-agent: *
Allow: /
Disallow: ${new URL(SITE_URL).pathname}dashboard/
Disallow: ${new URL(SITE_URL).pathname}talent-profile.html
Disallow: ${new URL(SITE_URL).pathname}job-details.html
Disallow: ${new URL(SITE_URL).pathname}portfolio-details.html
Disallow: ${new URL(SITE_URL).pathname}demo.html

Sitemap: ${SITE_URL}sitemap.xml
`);
console.log(`Built ${pages.length} pages for ${SITE_URL}`);
