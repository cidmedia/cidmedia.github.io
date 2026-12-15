// Installable PWA: service-worker registration (scope = site root, works in a GitHub Pages
// subdirectory), install prompt, update notification and network status.
import { url } from './config.js';
import { h, icon, $$ } from './dom.js';
import { toast } from './ui.js';

let deferredPrompt = null;

export function initPWA() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Register after the page has loaded so precaching never competes with the first view.
    const ready = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
    ready.then(() => navigator.serviceWorker.register(url('service-worker.js'), { scope: url('') }).then((reg) => {
      const offerUpdate = (worker) => {
        const btn = h('button', { class: 'btn btn-sm btn-primary', type: 'button', text: 'Refresh' });
        btn.addEventListener('click', () => worker.postMessage({ type: 'SKIP_WAITING' }));
        const el = h('div', { class: 'toast', role: 'status' }, icon('refresh'), h('div', {}, 'A new version of CID is available. '), btn);
        const region = document.querySelector('.toast-region');
        if (region) region.append(el);
        else document.body.append(h('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' }, el));
      };
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker); });
      });
    }).catch(() => { /* SW unsupported here; site still works online */ }));
    // Reload once when a new version takes over an already-controlled page (not on the very first install).
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  }

  initInstall();

  const status = () => {
    $$('[data-network]').forEach((el) => {
      el.classList.toggle('offline', !navigator.onLine);
      el.replaceChildren(icon(navigator.onLine ? 'globe' : 'wifi-off'), navigator.onLine ? 'Online' : 'Offline — showing saved pages');
    });
  };
  window.addEventListener('online', () => { status(); toast('Back online.'); });
  window.addEventListener('offline', () => { status(); toast('You are offline. Saved public pages remain available.', 'warning'); });
  status();
}

// ---------- Install: header/footer buttons + a dismissible banner ----------
const DISMISS_KEY = 'cid-install-dismissed';
const DISMISS_DAYS = 14;

function initInstall() {
  const installButtons = () => $$('[data-install]');
  const ua = navigator.userAgent;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) return; // already running as the installed app
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMacSafari = !isIOS && /Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d)/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
  const manualHint = isIOS ? 'Tap the Share button, then choose “Add to Home Screen”.'
    : isMacSafari ? 'In Safari, open the File menu and choose “Add to Dock”.' : '';

  const dismissedRecently = () => {
    try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_DAYS * 864e5; } catch { return false; }
  };
  const dismiss = () => { try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* storage blocked */ } };

  let banner = null;
  const hideBanner = () => {
    if (!banner) return;
    const b = banner;
    banner = null;
    b.classList.remove('is-open');
    setTimeout(() => b.remove(), 400);
  };
  const showBanner = () => {
    if (banner || dismissedRecently() || document.body.dataset.page?.startsWith('dash-')) return;
    if (!deferredPrompt && !manualHint) return;
    const close = h('button', { class: 'icon-btn install-banner-close', type: 'button', 'aria-label': 'Dismiss install suggestion' }, icon('x'));
    const later = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', text: 'Not now' });
    const actions = [later];
    if (deferredPrompt) actions.push(h('button', { class: 'btn btn-sm btn-primary', type: 'button', 'data-install': '' }, icon('download'), 'Install'));
    banner = h('aside', { class: 'install-banner', role: 'dialog', 'aria-label': 'Install the CID app' },
      h('img', { src: url('assets/icons/icon-192.png'), alt: '', width: 48, height: 48, class: 'install-banner-icon' }),
      h('div', { class: 'install-banner-copy' },
        h('strong', { text: 'Install the CID app' }),
        h('span', { text: manualHint || 'Open CID from your home screen or desktop, full screen, with saved pages available offline.' })),
      h('div', { class: 'install-banner-actions' }, ...actions),
      close);
    [close, later].forEach((b) => b.addEventListener('click', () => { dismiss(); hideBanner(); }));
    document.body.append(banner);
    requestAnimationFrame(() => requestAnimationFrame(() => banner?.classList.add('is-open')));
  };
  // Offer the banner once the visitor has engaged a little (a scroll, or ~6 s on the page).
  let offered = false;
  const offerSoon = () => {
    if (offered) return;
    offered = true;
    let done = false;
    const go = () => { if (done) return; done = true; removeEventListener('scroll', go); showBanner(); };
    addEventListener('scroll', go, { passive: true, once: true });
    setTimeout(go, 6000);
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installButtons().forEach((b) => { b.hidden = false; });
    offerSoon();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installButtons().forEach((b) => { b.hidden = true; });
    hideBanner();
    toast('CID installed on this device.');
  });
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-install]');
    if (!btn) return;
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      hideBanner();
      prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome !== 'accepted') dismiss();
      installButtons().forEach((b) => { b.hidden = true; });
    } else if (manualHint) {
      toast(manualHint, 'info');
    } else {
      toast('Use your browser menu and choose “Install app” or “Add to Home screen”.', 'info');
    }
  });
  // iOS and macOS Safari never fire beforeinstallprompt: show the buttons and a how-to banner.
  if (manualHint) { installButtons().forEach((b) => { b.hidden = false; }); offerSoon(); }
}
