// Site-wide motion layer: 3D card tilt with a light glare, magnetic call-to-action buttons and
// hero depth/scroll effects. Pointer effects run only with a fine pointer (mouse/trackpad);
// everything is skipped when the visitor prefers reduced motion. Styles live in animations.css.

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

// Cards that tilt in 3D toward the pointer.
const TILT = '.card-hover, .category-card, .bento-item, .frame, [data-tilt3d]';

function initTilt() {
  let current = null;
  let raf = 0;
  let pending = null;
  const reset = (el) => {
    el.classList.remove('is-tilting');
    el.style.removeProperty('--rx'); el.style.removeProperty('--ry');
  };
  const apply = () => {
    raf = 0;
    if (!pending) return;
    const { el, x, y } = pending;
    const r = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (x - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (y - r.top) / r.height));
    // Big panels tilt less than small cards.
    const max = r.width > 520 ? 4 : 8;
    el.style.setProperty('--rx', `${((0.5 - py) * max).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((px - 0.5) * max).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest?.(TILT);
    if (el !== current) {
      if (current) reset(current);
      current = el;
      if (el) el.classList.add('is-tilting');
    }
    if (!el) return;
    pending = { el, x: e.clientX, y: e.clientY };
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (current) reset(current); current = null; });
}

// Primary hero buttons lean gently toward the cursor.
function initMagnetic() {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--tx', `${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px`);
      el.style.setProperty('--ty', `${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`);
    });
    el.addEventListener('pointerleave', () => { el.style.removeProperty('--tx'); el.style.removeProperty('--ty'); });
  });
}

// Hero: pointer parallax on the 3D stage and a spotlight that follows the cursor; on scroll the
// hero content drifts up and fades while the photograph zooms, handing over to the next section.
function initHero() {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const stage = hero.querySelector('.hero-stage');
  let raf = 0;
  let sx = 0.5; let sy = 0.5;
  const paint = () => {
    raf = 0;
    hero.style.setProperty('--hx', `${(sx * 100).toFixed(1)}%`);
    hero.style.setProperty('--hy', `${(sy * 100).toFixed(1)}%`);
    if (stage) {
      stage.style.setProperty('--sry', `${((sx - 0.5) * 18).toFixed(2)}deg`);
      stage.style.setProperty('--srx', `${((0.5 - sy) * 12).toFixed(2)}deg`);
    }
  };
  if (fine()) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      sx = (e.clientX - r.left) / r.width; sy = (e.clientY - r.top) / r.height;
      if (!raf) raf = requestAnimationFrame(paint);
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { sx = 0.5; sy = 0.5; if (!raf) raf = requestAnimationFrame(paint); });
  }
  let sraf = 0;
  const onScroll = () => {
    sraf = 0;
    const p = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight || 1)));
    hero.style.setProperty('--hp', p.toFixed(3));
  };
  addEventListener('scroll', () => { if (!sraf) sraf = requestAnimationFrame(onScroll); }, { passive: true });
  onScroll();
}

// Smooth wheel scrolling: mouse-wheel steps glide to a stop instead of jumping. Trackpads,
// touch, keyboard and scrollbar dragging keep native scrolling, and so does any scrollable
// area under the pointer (carousels, dialogs, lists).
function initSmoothWheel() {
  let target = 0; let current = 0; let lastSet = 0; let raf = 0;
  const max = () => document.documentElement.scrollHeight - innerHeight;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const step = () => {
    if (Math.abs(scrollY - lastSet) > 2) { stop(); return; } // something else scrolled: let it win
    current += (target - current) * 0.11;
    if (Math.abs(target - current) < 0.5) current = target;
    window.scrollTo({ top: current, behavior: 'instant' });
    lastSet = scrollY;
    raf = current === target ? 0 : requestAnimationFrame(step);
  };
  const scrollableParent = (el, dy) => {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
      }
    }
    return false;
  };
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    // Pixel-mode deltas below ~40 come from trackpads, which already scroll smoothly.
    if (e.deltaMode === 0 && Math.abs(e.deltaY) < 40) { stop(); return; }
    if (document.querySelector('dialog[open]') || scrollableParent(e.target, e.deltaY)) return;
    e.preventDefault();
    const delta = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (!raf) { current = scrollY; target = scrollY; lastSet = scrollY; }
    target = Math.max(0, Math.min(max(), target + delta * 1.05));
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: false });
  ['keydown', 'pointerdown', 'touchstart'].forEach((t) => addEventListener(t, stop, { passive: true }));
}

// Homepage journey: fixed 3D parallax background. One custom property (--sy) drives every
// layer from CSS; the floor offset loops, section titles drift against the scroll, and the
// background colour shifts as each section takes the screen.
const TINTS = { 'cat-title': 'gold', 'feat-title': 'amber', 'works-title': 'rose', 'strip-title': 'teal', 'jobs-title': 'gold', 'team-title': 'amber', 'how-title': 'royal', 'founders-title': 'rose', 'brands-title': 'gold', 'services-title': 'teal' };
function initJourney() {
  const bg = document.querySelector('.journey-bg');
  if (!bg) return;
  bg.querySelectorAll('.jb-icon').forEach((el) => {
    el.style.left = `${el.dataset.x}%`;
    el.style.top = `${el.dataset.y}vh`;
  });
  document.documentElement.classList.add('has-journey');
  const heads = [...document.querySelectorAll('main .section-head')];
  let raf = 0;
  const paint = () => {
    raf = 0;
    const sy = window.scrollY;
    bg.style.setProperty('--sy', sy.toFixed(1));
    bg.style.setProperty('--floor', ((sy * 0.55) % 90).toFixed(1));
    const vh = innerHeight;
    for (const el of heads) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) continue;
      const off = (r.top + r.height / 2 - vh / 2) / vh; // -0.5 … 0.5 while on screen
      el.style.translate = `0 ${(off * -38).toFixed(1)}px`;
    }
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  paint();
  // The hero covers the background; reveal it once the hero starts leaving.
  const hero = document.querySelector('.hero');
  const sections = [...document.querySelectorAll('main section[aria-labelledby]')].filter((s) => TINTS[s.getAttribute('aria-labelledby')]);
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (entry.target === hero) { bg.dataset.tint = 'gold'; continue; }
      bg.dataset.tint = TINTS[entry.target.getAttribute('aria-labelledby')];
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  sections.forEach((s) => io.observe(s));
  if (hero) io.observe(hero);
}

export function initMotion() {
  if (reduce()) return;
  document.documentElement.classList.add('motion-3d');
  initHero();
  initJourney();
  if (fine()) {
    initTilt(); initMagnetic();
    if (!document.body.hasAttribute('data-dashboard')) initSmoothWheel();
  }
}

/**
 * Re-render a list with motion: where the browser supports same-document View Transitions the
 * cards morph to their new positions (filter, sort); otherwise the new cards rise in, staggered.
 * `update` must synchronously replace the list's children.
 */
export function animateList(container, update, { first = false } = {}) {
  const stagger = () => {
    [...container.children].forEach((el, n) => {
      if (n > 11) return;
      el.style.setProperty('--i', String(n));
      el.classList.remove('card-enter');
      void el.offsetWidth; // restart the animation
      el.classList.add('card-enter');
      // Drop the class afterwards so its fill state never overrides hover/tilt transforms.
      el.addEventListener('animationend', () => el.classList.remove('card-enter'), { once: true });
    });
  };
  if (reduce()) { update(); return; }
  if (first || !document.startViewTransition) { update(); stagger(); return; }
  // Name the cards by id so matching cards morph to their new place; new ones fade in.
  const vtName = (el) => (el.dataset.vt ? `vt-${el.dataset.vt.replace(/[^\w-]/g, '')}` : '');
  const nameAll = () => [...container.children].forEach((el) => { el.style.viewTransitionName = vtName(el); });
  const root = document.documentElement;
  root.classList.add('vt-list'); // keeps the rest of the page still (see animations.css)
  nameAll();
  const vt = document.startViewTransition(() => { update(); nameAll(); });
  vt.finished.finally(() => { root.classList.remove('vt-list'); [...container.children].forEach((el) => { el.style.viewTransitionName = ''; }); });
}
