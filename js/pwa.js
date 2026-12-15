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

  const installButtons = () => $$('[data-install]');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installButtons().forEach((b) => { b.hidden = false; });
  });
  window.addEventListener('appinstalled', () => { installButtons().forEach((b) => { b.hidden = true; }); toast('CID installed on this device.'); });
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-install]');
    if (!btn) return;
    if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; btn.hidden = true; }
    else toast('On iPhone/iPad: tap Share, then "Add to Home Screen".', 'info');
  });
  // iOS never fires beforeinstallprompt: show the button with instructions there.
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (isIOS && !standalone) installButtons().forEach((b) => { b.hidden = false; });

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
