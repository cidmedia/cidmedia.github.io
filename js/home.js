// Homepage: live campaign status + countdown, role filtering, GSAP intro (respects reduced motion).
import { h, icon, $, $$, debounce } from './dom.js';
import { url } from './config.js';
import { load } from './store.js';
import { campaignStatus, remaining, STATUS_LABEL, fmtIST } from './campaign.js';

let campaign;

export async function init() {
  intro();
  const { campaigns, roles } = await load('campaigns', 'roles');
  campaign = campaigns[0];
  renderRoles(roles);
  applyCampaignState();
  tick();
  setInterval(tick, 1000);
}

function applyCampaignState() {
  const st = campaignStatus(campaign);
  const pill = $('[data-campaign-status]');
  pill.textContent = STATUS_LABEL[st];
  pill.className = `status-pill status-${st}`;
  const closeEl = $('[data-campaign-close]');
  closeEl.textContent = st === 'upcoming' ? `Applications open on ${fmtIST(campaign.startAt)}` : st === 'open' ? `Applications close on ${fmtIST(campaign.closeAt)}` : st === 'paused' ? 'New applications are paused for now.' : `Applications closed on ${fmtIST(campaign.closeAt)}`;
  const open = st === 'open';
  $$('[data-apply-link]').forEach((a) => {
    a.href = open ? url('apply.html') : url(st === 'upcoming' || st === 'paused' ? 'apply.html' : 'application-closed.html');
    if (!open && a.classList.contains('btn-lg')) a.lastChild.textContent = st === 'upcoming' ? 'Opening soon' : st === 'paused' ? 'Applications paused' : 'Recruitment closed';
  });
  $$('.role-card').forEach((c) => c.classList.toggle('is-closed', !open));
  $('[data-countdown]').classList.toggle('is-done', !(st === 'open' || st === 'upcoming'));
}

let lastAnnounced = -1;
function tick() {
  const st = campaignStatus(campaign);
  const target = st === 'upcoming' ? campaign.startAt : campaign.closeAt;
  const r = remaining(target);
  for (const k of ['days', 'hours', 'minutes', 'seconds']) { const el = $(`[data-cd="${k}"]`); if (el) el.textContent = String(r[k]).padStart(2, '0'); }
  $('[data-countdown]')?.setAttribute('aria-label', `${st === 'upcoming' ? 'Time until applications open' : 'Time left to apply'}: ${r.days} days, ${r.hours} hours, ${r.minutes} minutes`);
  // Announce at most once per hour to screen readers.
  if (r.hours !== lastAnnounced) { lastAnnounced = r.hours; const sr = $('[data-countdown-sr]'); if (sr) sr.textContent = `${r.days} days and ${r.hours} hours ${st === 'upcoming' ? 'until applications open' : 'left to apply'}.`; }
  if (r.total === 0 && (st === 'open' || st === 'upcoming')) setTimeout(applyCampaignState, 1100);
  if (st !== campaignStatus(campaign, Date.now() + 1000)) setTimeout(applyCampaignState, 1100);
}

// ---- roles: rebuild from the demo store (so admin role edits show here), then filter
function renderRoles(data) {
  const grid = $('#role-grid');
  const cats = Object.fromEntries(data.categories.map((c) => [c.id, c.name]));
  const list = data.roles.filter((r) => r.active && !r.archived && r.applicationsOpen).sort((a, b) => a.order - b.order);
  grid.replaceChildren(...list.map((r) => h('article', { class: 'card role-card', dataset: { role: r.id, category: r.categoryId } },
    h('span', { class: 'role-icon' }, icon(r.icon || 'sparkles')),
    h('div', { class: 'role-body' }, h('span', { class: 'xs subtle', text: cats[r.categoryId] || '' }), h('h3', { text: r.name }), h('p', { class: 'small muted', text: r.description })),
    h('a', { class: 'btn btn-sm btn-outline role-apply', href: url(`apply.html?role=${encodeURIComponent(r.id)}`) }, 'Apply for This Role', h('span', { class: 'sr-only', text: `: ${r.name}` }), icon('arrow-right')))));
  const search = $('#role-search');
  const count = $('#role-count');
  let cat = '';
  let expanded = false;
  const LIMIT = 12;
  const more = h('button', { class: 'btn btn-outline role-more', type: 'button', 'aria-controls': 'role-grid' });
  more.addEventListener('click', () => {
    expanded = !expanded; apply();
    if (expanded) $$('.role-card', grid)[LIMIT]?.querySelector('a')?.focus();
  });
  grid.after(h('div', { class: 'center role-more-wrap' }, more));
  const apply = () => {
    const q = search.value.trim().toLowerCase();
    const filtered = !!(q || cat);
    let n = 0; let shown = 0;
    $$('.role-card', grid).forEach((card) => {
      const r = list.find((x) => x.id === card.dataset.role);
      const match = (!cat || r.categoryId === cat) && (!q || `${r.name} ${r.description} ${(r.requiredSkills || []).join(' ')}`.toLowerCase().includes(q));
      if (match) n++;
      const show = match && (filtered || expanded || n <= LIMIT);
      card.hidden = !show; if (show) shown++;
    });
    count.textContent = n ? `${n} role${n === 1 ? '' : 's'}${shown < n ? ` · showing ${shown}` : ''}` : 'No roles match. Try another search, or apply under “Other”.';
    more.hidden = filtered || n <= LIMIT;
    more.textContent = expanded ? 'Show fewer roles' : `Show all ${n} roles`;
  };
  search.addEventListener('input', debounce(apply, 120));
  $$('.chip-row .chip').forEach((chip) => chip.addEventListener('click', () => {
    cat = chip.dataset.cat;
    $$('.chip-row .chip').forEach((c) => { const on = c === chip; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', String(on)); });
    apply();
  }));
  apply();
}

// ---- motion
function intro() {
  const gsap = window.gsap;
  if (!gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.from('.hero-anim', { y: 26, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.09, clearProps: 'transform,opacity' });
  gsap.from('.cd-unit', { scale: 0.85, opacity: 0, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.07, delay: 0.5, clearProps: 'transform,opacity' });
  if (window.ScrollTrigger) {
    gsap.registerPlugin(window.ScrollTrigger);
    gsap.to('.hero-inner', { y: -60, opacity: 0.35, ease: 'none', scrollTrigger: { trigger: '.hero-recruit', start: 'top top', end: 'bottom top', scrub: true } });
  }
}
