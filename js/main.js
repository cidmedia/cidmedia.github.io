// Entry point for every page. Shared behaviour first, then the page's own module.
// Admin pages (body[data-admin]) get the admin shell (demo sign-in check, sidebar, search, notifications) first.
import { initPWA } from './pwa.js';
import { toast } from './ui.js';
import { $$ } from './dom.js';

const PAGES = {
  home: () => import('./home.js'),
  apply: () => import('./apply.js'),
  success: () => import('./success.js'),
  closed: () => import('./closed.js'),
  'admin-login': () => import('./admin/login.js'),
  'admin-dashboard': () => import('./admin/dashboard.js'),
  'admin-candidates': () => import('./admin/candidates.js'),
  'admin-candidate-details': () => import('./admin/candidate-details.js'),
  'admin-candidate-form': () => import('./admin/candidate-form.js'),
  'admin-shortlist': () => import('./admin/shortlist.js'),
  'admin-lists': () => import('./admin/lists.js'),
  'admin-compare': () => import('./admin/compare.js'),
  'admin-pipeline': () => import('./admin/pipeline.js'),
  'admin-interviews': () => import('./admin/interviews.js'),
  'admin-selected': () => import('./admin/selected.js'),
  'admin-roles': () => import('./admin/roles.js'),
  'admin-campaigns': () => import('./admin/campaigns.js'),
  'admin-reports': () => import('./admin/reports.js'),
  'admin-communications': () => import('./admin/communications.js'),
  'admin-activity': () => import('./admin/activity.js'),
  'admin-settings': () => import('./admin/settings.js'),
};

function initReveal() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window) || document.body.hasAttribute('data-admin')) return;
  document.documentElement.classList.add('js-motion');
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal, .reveal-stagger').forEach((el) => io.observe(el));
  window.__cidReveal = (root) => $$('.reveal, .reveal-stagger', root).forEach((el) => io.observe(el));
}

async function start() {
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  initPWA();
  initReveal();
  const page = document.body.dataset.page;
  try {
    let ctx = {};
    if (document.body.hasAttribute('data-admin')) {
      const shell = await import('./admin/shell.js');
      ctx = await shell.initShell(page);
      if (!ctx) return; // redirected to sign-in
    }
    if (PAGES[page]) {
      const mod = await PAGES[page]();
      await mod.init?.(ctx);
      window.__cidReveal?.(document);
    }
  } catch (err) {
    console.error(err);
    toast('Some content could not load. Check your connection and refresh.', 'error');
  }
}

start();
