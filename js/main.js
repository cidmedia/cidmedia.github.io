// Entry point for every page. Shared behaviour first, then the page's own module.
import { initTheme, initNav, initDemoRibbon, initCompareTray, initDashSide } from './navigation.js';
import { initPWA } from './pwa.js';
import { load } from './data.js';
import { setPalettes, toast } from './ui.js';
import { $$ } from './dom.js';
import { openEnquiry } from './forms.js';
import { initMotion } from './motion.js';

const PAGES = {
  home: () => import('./home.js'),
  talent: () => import('./talent.js'),
  profile: () => import('./profile.js'),
  portfolios: () => import('./portfolio.js'),
  'portfolio-details': () => import('./portfolio.js'),
  jobs: () => import('./jobs.js'),
  'job-details': () => import('./jobs.js'),
  compare: () => import('./compare.js'),
  'build-team': () => import('./team.js'),
  'hire-talent': () => import('./marketing.js'),
  founders: () => import('./marketing.js'),
  marketing: () => import('./marketing.js'),
  join: () => import('./join.js'),
  contact: () => import('./contact.js'),
  demo: () => import('./demo-centre.js'),
  'dash-professional': () => import('./professional.js'),
  'dash-profile': () => import('./professional.js'),
  'dash-cv': () => import('./cv.js'),
  'dash-portfolio': () => import('./portfolio-manage.js'),
  'dash-applications': () => import('./professional.js'),
  'dash-employer': () => import('./employer.js'),
  'dash-post-job': () => import('./employer.js'),
  'dash-candidates': () => import('./employer.js'),
  'dash-recruitment': () => import('./recruitment.js'),
  'dash-admin': () => import('./admin.js'),
  'dash-talent-management': () => import('./admin.js'),
  'dash-workforce': () => import('./workforce.js'),
  'dash-settings': () => import('./demo-centre.js'),
};

function initReveal() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window) || document.body.hasAttribute('data-dashboard')) return;
  document.documentElement.classList.add('js-motion');
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal, .reveal-stagger').forEach((el) => io.observe(el));
  window.__cidReveal = (root) => $$('.reveal, .reveal-stagger', root).forEach((el) => io.observe(el));
}

// Any element with data-enquiry opens the official-channel enquiry dialog.
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-enquiry]');
  if (!trigger) return;
  e.preventDefault();
  openEnquiry({ category: trigger.dataset.enquiry || 'General enquiry', subject: trigger.dataset.subject || 'Enquiry from the CID website', details: trigger.dataset.details || '' });
});

async function start() {
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  initTheme();
  initNav();
  initDemoRibbon();
  initDashSide();
  initPWA();
  initReveal();
  initMotion();
  try { setPalettes((await load('settings')).palettes); } catch { /* defaults */ }
  initCompareTray();
  const page = document.body.dataset.page;
  if (PAGES[page]) {
    try {
      const mod = await PAGES[page]();
      await mod.init?.(page);
      window.__cidReveal?.(document);
    } catch (err) {
      console.error(err);
      toast('Some content could not load. Check your connection and refresh.', 'error');
    }
  }
}

start();
