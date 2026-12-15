// Homepage: cinematic hero effect, featured talent, works gallery, latest jobs, mini team builder.
import { h, icon, $, $$ } from './dom.js';
import { url } from './config.js';
import { talentList, portfolioList, jobList, lookups } from './data.js';
import { talentCard, jobCard, art, lightbox, initTabs, workPhoto } from './ui.js';
import { hireEnquiry } from './forms.js';

export async function init() {
  heroEffects();
  heroSlides();
  countUp();
  filmstrip();
  const tablist = $('[role="tablist"]');
  if (tablist) initTabs(tablist);
  const [talent, works, jobs, lk] = await Promise.all([talentList(), portfolioList(), jobList(), lookups()]);
  const talentName = (id) => talent.find((t) => t.id === id)?.name || 'Demo professional';
  const workByTalent = Object.fromEntries(works.filter((w) => w.featured).map((w) => [w.talentId, w]));

  // Featured professionals carousel
  const track = $('#featured-talent');
  track.replaceChildren(...talent.filter((t) => t.featured).slice(0, 10).map((t) => talentCard(t, { catName: lk.catName, workByTalent, onHire: (p) => hireEnquiry(p, lk.catName(p.category)) })));
  const step = () => (track.firstElementChild?.getBoundingClientRect().width || 300) + 24;
  $('[data-carousel-prev]')?.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  $('[data-carousel-next]')?.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));

  // Featured creative works (bento)
  const types = ['All', 'Cinematography', 'Photography', 'Video Editing', 'Scriptwriting', 'Graphic Design', 'Motion Graphics', 'Short Film', 'Social Media Reels', 'Influencer Campaign', 'Music Production', 'Creative Direction', 'Commercial Advertisement'];
  const filterBar = $('#works-filter');
  const bento = $('#featured-works');
  const shapes = ['b-big', '', 'b-tall', '', 'b-wide', '', '', 'b-wide', ''];
  const renderWorks = (type) => {
    const list = (type === 'All' ? works.filter((w) => w.featured) : works.filter((w) => w.type === type)).slice(0, 9);
    bento.replaceChildren(...(list.length ? list : works.slice(0, 4)).map((w, idx) => h('div', { class: `bento-item ${shapes[idx] || ''}` },
      art(w.palette, w.media[0].icon, { play: w.mediaKind === 'video', photo: workPhoto(w) }),
      h('div', { class: 'bento-cap' }, h('strong', { text: w.title }), h('span', { text: `${w.type} · ${talentName(w.talentId)}` })),
      h('button', { type: 'button', 'aria-label': `Open ${w.title} by ${talentName(w.talentId)}`, onclick: () => lightbox(w, 0, { talentName }) }))));
  };
  types.forEach((type, idx) => {
    const chip = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(idx === 0), text: type });
    chip.addEventListener('click', () => { $$('.chip', filterBar).forEach((c) => c.setAttribute('aria-pressed', 'false')); chip.setAttribute('aria-pressed', 'true'); renderWorks(type); });
    filterBar.append(chip);
  });
  renderWorks('All');

  // Latest jobs (the eight called out in the brief come first)
  const jobGrid = $('#latest-jobs');
  jobGrid.classList.add('category-grid');
  jobGrid.style.setProperty('grid-template-columns', 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))');
  jobGrid.replaceChildren(...jobs.slice(0, 8).map((j) => jobCard(j, lk)));

  // Mini team builder
  const roles = ['director', 'cinematographer', 'cameraman', 'scriptwriter', 'video-editor', 'sound-engineer', 'makeup-artist', 'lighting-technician', 'photographer', 'motion-designer', 'content-creator', 'social-media-manager'];
  const picked = new Set(['director', 'cinematographer', 'scriptwriter', 'video-editor']);
  const picker = $('#home-roles');
  const summary = $('#home-team-summary');
  const renderSummary = () => {
    const list = [...picked];
    const available = (id) => talent.filter((t) => (t.category === id || t.extraCategories.includes(id)) && t.availability.status !== 'busy').length;
    summary.replaceChildren(
      list.length ? h('ul', {}, list.map((id) => h('li', {}, h('span', { text: lk.catName(id) }), h('span', { class: 'muted', text: `${available(id)} available (demo)` })))) : h('p', { class: 'muted', text: 'No roles selected yet.' }),
      h('p', { class: 'small muted', text: `${list.length} role${list.length === 1 ? '' : 's'} selected. Pricing is agreed per project with CID — no rates are shown in this prototype.` }),
      h('div', { class: 'cluster' },
        h('a', { class: `btn btn-primary ${list.length ? '' : 'disabled'}`, href: url(`build-team.html?roles=${list.join(',')}`), 'aria-disabled': String(!list.length) }, icon('users'), 'Open team builder'),
        h('button', { class: 'btn btn-ghost', type: 'button', 'data-enquiry': 'Build a production team', 'data-subject': 'Production team enquiry', 'data-details': `I'd like to build a team with these roles: ${list.map(lk.catName).join(', ')}.` }, 'Enquire')));
  };
  roles.forEach((id) => {
    const chip = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(picked.has(id)) }, icon(lk.cat[id]?.icon || 'user'), lk.catName(id));
    chip.addEventListener('click', () => { picked.has(id) ? picked.delete(id) : picked.add(id); chip.setAttribute('aria-pressed', String(picked.has(id))); renderSummary(); });
    picker.append(chip);
  });
  renderSummary();
}

/** Lightweight canvas spotlight + gold dust (no WebGL dependency; skipped for reduced motion / small screens). */
function heroEffects() {
  const canvas = $('.hero-canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canvas || reduce) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0; let hgt = 0; let particles = []; let running = true; let raf = 0;
  const resize = () => {
    w = canvas.clientWidth; hgt = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = hgt * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = w < 700 ? 28 : 70;
    particles = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * hgt, r: Math.random() * 1.6 + 0.3, s: Math.random() * 0.35 + 0.08, a: Math.random() * 0.6 + 0.2, t: Math.random() * Math.PI * 2 }));
  };
  const draw = (time) => {
    ctx.clearRect(0, 0, w, hgt);
    // Two sweeping spotlight beams
    [[0.2, 1], [0.8, -1]].forEach(([cx, dir]) => {
      const sway = Math.sin(time / 3800 * dir) * 0.08;
      const g = ctx.createLinearGradient(w * cx, 0, w * (cx + sway), hgt);
      g.addColorStop(0, 'rgba(243,215,122,0.16)'); g.addColorStop(1, 'rgba(243,215,122,0)');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(w * cx - 20, 0); ctx.lineTo(w * cx + 20, 0);
      ctx.lineTo(w * (cx + sway) + w * 0.18, hgt); ctx.lineTo(w * (cx + sway) - w * 0.18, hgt); ctx.closePath(); ctx.fill();
    });
    for (const p of particles) {
      p.y -= p.s; p.t += 0.01; p.x += Math.sin(p.t) * 0.15;
      if (p.y < -5) { p.y = hgt + 5; p.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232,196,96,${p.a * (0.6 + 0.4 * Math.sin(p.t * 2))})`; ctx.fill();
    }
    if (running) raf = requestAnimationFrame(draw);
  };
  resize();
  addEventListener('resize', resize, { passive: true });
  // Pause when the hero is off-screen or the tab is hidden.
  new IntersectionObserver(([entry]) => {
    running = entry.isIntersecting && !document.hidden;
    cancelAnimationFrame(raf); if (running) raf = requestAnimationFrame(draw);
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; cancelAnimationFrame(raf); if (running) raf = requestAnimationFrame(draw); });
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animation 1 — cinematic hero: cross-fading photographs with a slow Ken Burns zoom. */
function heroSlides() {
  const slides = $$('.hero-slides img');
  if (slides.length < 2 || reducedMotion()) return;
  let i = 0;
  let timer = null;
  const next = () => {
    slides[i].classList.remove('is-active');
    i = (i + 1) % slides.length;
    const img = slides[i];
    const show = () => img.classList.add('is-active');
    if (!img.dataset.srcset && img.complete) show(); else img.addEventListener('load', show, { once: true });
    hydrate(img);
    hydrate(slides[(i + 1) % slides.length]); // fetch the following slide in the background
  };
  const hydrate = (img) => { if (img.dataset.srcset) { img.srcset = img.dataset.srcset; delete img.dataset.srcset; } };
  const start = () => { if (!timer) timer = setInterval(next, 6500); };
  // Warm the second slide once the page has finished loading.
  const warm = () => setTimeout(() => hydrate(slides[1]), 1500);
  if (document.readyState === 'complete') warm(); else addEventListener('load', warm, { once: true });
  const stop = () => { clearInterval(timer); timer = null; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}

/** Animation 2 — stats count up from zero when the band scrolls into view. */
function countUp() {
  const nums = $('[data-countup]');
  if (!nums.length || reducedMotion() || !('IntersectionObserver' in window)) return;
  const run = (el) => {
    const target = Number(el.dataset.countup) || 0;
    const t0 = performance.now();
    const dur = 1600;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  nums.forEach((el) => { el.textContent = '0'; });
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    run(e.target);
  }), { threshold: 0.6 });
  nums.forEach((el) => io.observe(el));
}

/** Animation 3 — film strip rows slide in opposite directions as the page scrolls. */
function filmstrip() {
  const strip = $('[data-filmstrip]');
  if (!strip) return;
  const section = strip.closest('section');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { section.classList.add('is-visible'); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(section);
  } else section.classList.add('is-visible');
  if (reducedMotion()) return;
  const rows = $$('.filmstrip-row', strip);
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = strip.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const progress = (innerHeight - r.top) / (innerHeight + r.height); // 0 → 1 while on screen
    rows.forEach((row) => {
      const dir = Number(row.dataset.dir) || 1;
      row.style.transform = `translate3d(${(dir * (0.5 - progress) * 32).toFixed(2)}vw, 0, 0)`;
    });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}
