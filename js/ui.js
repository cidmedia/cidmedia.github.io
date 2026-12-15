// Reusable UI components built with safe DOM helpers.
import { h, icon, append, fmtDate, $ } from './dom.js';
import { url } from './config.js';
import { store } from './demo-store.js';
import { workPhoto, categoryPhoto, photoPath } from './photos.js';
export { workPhoto, categoryPhoto };

let PALETTES = [['#3b2a12', '#0b0b0b', 'rgba(243,215,122,0.55)']];
export const setPalettes = (p) => { if (Array.isArray(p) && p.length) PALETTES = p; };

/** Demonstration artwork: a gradient tile, optionally layered over an illustrative photo (see js/photos.js). */
export function art(paletteIndex = 0, iconName = 'film', { label, demo = true, play = false, cls = '', photo = null, large = false } = {}) {
  const [a1, a2, a3] = PALETTES[Math.abs(paletteIndex) % PALETTES.length];
  const pos = (paletteIndex * 37) % 70;
  return h('div', { class: `art ${photo ? 'has-photo' : ''} ${cls}`, style: { '--a1': a1, '--a2': a2, '--a3': a3, '--ax': `${20 + pos}%`, '--ay': `${15 + ((pos * 3) % 50)}%` } },
    photo ? h('img', { class: 'art-photo', src: url(photoPath(photo, !large)), ...(large ? { srcset: `${url(photoPath(photo))} 720w, ${url(photoPath(photo, 'md'))} 1200w, ${url(photoPath(photo, false))} 1600w`, sizes: '(min-width: 1100px) 900px, 100vw' } : {}), alt: '', loading: 'lazy', decoding: 'async', width: large ? 1600 : 720, height: large ? 1066 : 480 }) : null,
    demo ? h('span', { class: 'badge badge-demo', text: 'Demo' }) : null,
    icon(iconName, 'icon art-icon'),
    play ? h('span', { class: 'play', 'aria-hidden': 'true' }, icon('play')) : null,
    label ? h('span', { class: 'art-label', text: label }) : null,
  );
}

export function avatar(person, cls = '') {
  return h('span', { class: `avatar ${cls}`, 'aria-hidden': 'true', text: person.initials || (person.name || '?').slice(0, 2) });
}

export function availability(a) {
  return h('span', { class: `avail ${a.status}` }, h('span', { class: 'dot' }), a.label);
}

export const demoBadge = (text = 'Demo profile') => h('span', { class: 'badge badge-demo', title: 'Synthetic demonstration content' }, text);

const STATUS_TONE = {
  approved: 'success', active: 'success', open: 'success', hired: 'success', selected: 'success', completed: '',
  pending: 'warning', 'under-review': 'info', screening: 'info', new: 'info', shortlisted: 'gold', interview: 'gold', upcoming: 'info',
  rejected: 'danger', suspended: 'danger', closed: '', withdrawn: '', inactive: 'danger', draft: '',
};
export function statusBadge(status, label) {
  const tone = STATUS_TONE[status] ?? '';
  const text = label || String(status).replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return h('span', { class: `badge ${tone ? `badge-${tone}` : ''}` }, h('span', { class: 'dot' }), text);
}

export function emptyState({ iconName = 'search', title, text, action }) {
  return h('div', { class: 'empty', role: 'status' }, icon(iconName), h('h3', { text: title }), text ? h('p', { text }) : null, action || null);
}

export function skeletons(n = 6) {
  return Array.from({ length: n }, () => h('div', { class: 'skeleton', 'aria-hidden': 'true' }));
}

// ---------- toasts ----------
export function toast(message, tone = 'success') {
  let region = $('.toast-region');
  if (!region) { region = h('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' }); document.body.append(region); }
  const iconName = tone === 'error' ? 'x-circle' : tone === 'warning' ? 'alert' : tone === 'info' ? 'info' : 'check-circle';
  const el = h('div', { class: `toast ${tone}` }, icon(iconName), h('div', { text: message }));
  region.append(el);
  setTimeout(() => el.remove(), 4200);
}

// ---------- modal / drawer (native <dialog>: focus trap, Esc, inert background) ----------
export function modal({ title, body, footer, size = '', drawer = false, onClose, label } = {}) {
  const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close dialog' }, icon('x'));
  const dialog = h('dialog', { class: drawer ? `drawer ${size}` : `modal ${size}`, 'aria-labelledby': titleId },
    h('div', { class: 'modal-head' }, h('div', {}, label ? h('div', { class: 'eyebrow', text: label }) : null, h('h2', { id: titleId, text: title })), closeBtn),
    h('div', { class: 'modal-body' }, body),
    footer ? h('div', { class: 'modal-foot' }, footer) : null,
  );
  const close = () => dialog.close();
  closeBtn.addEventListener('click', close);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
  document.body.append(dialog);
  dialog.showModal();
  return { dialog, close, body: $('.modal-body', dialog), foot: $('.modal-foot', dialog) };
}

export function confirmDialog({ title, text, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const ok = h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, type: 'button', text: confirmLabel });
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancel' });
    const m = modal({ title, body: h('p', { class: 'muted', text }), footer: [cancel, ok], onClose: () => resolve(result) });
    ok.addEventListener('click', () => { result = true; m.close(); });
    cancel.addEventListener('click', () => m.close());
    ok.focus();
  });
}

// ---------- share ----------
export async function share({ title, text, link }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url: link }); return; } catch { /* cancelled */ }
  }
  try { await navigator.clipboard.writeText(link); toast('Link copied to clipboard.'); }
  catch { toast('Copy this link: ' + link, 'info'); }
}

// ---------- cards ----------
export function saveButton(key, id, { label = 'Save', savedLabel = 'Saved', iconName = 'heart', small = true } = {}) {
  const btn = h('button', { class: `btn btn-ghost ${small ? 'btn-sm' : ''}`, type: 'button' });
  const render = () => {
    const on = store.has(key, id);
    btn.replaceChildren(icon(iconName), on ? savedLabel : label);
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('is-active', on);
  };
  btn.addEventListener('click', () => {
    const added = store.toggle(key, id, key === 'compare' ? 4 : Infinity);
    if (key === 'compare' && !added && !store.has(key, id) && store.get().compare.length >= 4) toast('You can compare up to four professionals.', 'warning');
    render();
  });
  // Self-removing listener: once the button has been on the page and is gone, stop updating it.
  const onStore = () => {
    if (!btn.isConnected) { if (btn.dataset.seen) document.removeEventListener('cid:store', onStore); return; }
    btn.dataset.seen = '1';
    render();
  };
  document.addEventListener('cid:store', onStore);
  render();
  return btn;
}

export function talentCard(t, { catName, onHire, workByTalent } = {}) {
  const work = workByTalent?.[t.id];
  const profileUrl = url(`talent-profile.html?id=${encodeURIComponent(t.id)}`);
  return h('article', { class: 'card card-hover talent-card' },
    art(t.palette, 'sparkles', { demo: false, cls: 'tc-cover', photo: categoryPhoto(t.category) }),
    h('div', { class: 'tc-flags' }, t.demo !== false ? demoBadge('Demo') : null, t.verification === 'approved' ? h('span', { class: 'badge badge-gold', title: 'Verified in demo' }, icon('shield-check'), 'Verified') : null),
    h('div', { class: 'tc-body' },
      h('div', { class: 'tc-head' }, avatar(t), h('div', {},
        h('h3', {}, h('a', { href: profileUrl, text: t.name })),
        h('div', { class: 'tc-title', text: catName ? catName(t.category) : t.category }))),
      h('div', { class: 'tc-meta' },
        h('span', {}, icon('map-pin'), t.city || t.location),
        h('span', {}, icon('briefcase'), `${t.experienceYears} yrs exp.`),
        availability(t.availability)),
      h('div', { class: 'tags' }, t.skills.slice(0, 3).map((s) => h('span', { class: 'tag', text: s })), h('span', { class: 'tag', text: t.employment.map((e) => e.replace('-', ' ')).join(' · ') })),
      work ? h('div', { class: 'tc-work' }, art(work.palette, work.media?.[0]?.icon || 'film', { demo: false, photo: workPhoto(work) }), h('span', {}, 'Featured: ', h('strong', { text: work.title }))) : null,
      h('div', { class: 'tc-actions' },
        h('a', { class: 'btn btn-sm btn-outline', href: profileUrl }, 'View Profile'),
        t.hasCV ? h('a', { class: 'btn btn-sm btn-ghost', href: `${profileUrl}#cv` }, icon('file-text'), 'CV') : null,
        saveButton('shortlist', t.id, { label: 'Shortlist', savedLabel: 'Shortlisted', iconName: 'bookmark' }),
        saveButton('compare', t.id, { label: 'Compare', savedLabel: 'Comparing', iconName: 'git-compare' }),
        h('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => onHire?.(t) }, 'Hire Talent'),
      ),
    ),
  );
}

export function jobCard(j, { catName, empName, settings } = {}) {
  const jobUrl = url(`job-details.html?id=${encodeURIComponent(j.id)}`);
  const emp = empName ? empName(j.employerId) : '';
  return h('article', { class: 'card card-hover job-card', dataset: { vt: j.id } },
    h('div', { class: 'jc-top' },
      h('div', { class: 'cluster' }, h('span', { class: 'logo-tile', 'aria-hidden': 'true', text: emp.split(' ').map((w) => w[0]).join('').slice(0, 2) }),
        h('div', {}, h('h3', {}, h('a', { href: jobUrl, text: j.title })), h('div', { class: 'employer', text: emp }))),
      j.local ? h('span', { class: 'badge badge-gold', text: 'Your demo post' }) : demoBadge('Sample')),
    h('div', { class: 'jc-meta' },
      h('span', {}, icon('briefcase'), settings?.employmentTypes?.[j.employmentType] || j.employmentType),
      h('span', {}, icon('map-pin'), j.location),
      h('span', {}, icon('award'), `${j.experience.min}–${j.experience.max} yrs`),
      h('span', {}, icon('clock'), `Apply by ${fmtDate(j.deadline)}`)),
    h('div', { class: 'tags' }, j.skills.slice(0, 4).map((s) => h('span', { class: 'tag', text: s }))),
    h('div', { class: 'jc-foot' },
      h('span', { class: 'xs subtle', text: `${catName ? catName(j.category) : ''} · Posted ${fmtDate(j.postedAt)}` }),
      h('div', { class: 'cluster' }, saveButton('savedJobs', j.id, { iconName: 'bookmark' }), h('a', { class: 'btn btn-sm btn-primary', href: `${jobUrl}#apply` }, 'Apply'))),
  );
}

export function workCard(w, { onOpen, talentName } = {}) {
  return h('article', { class: 'card card-hover work-card' },
    h('button', { class: 'wc-open', type: 'button', 'aria-label': `Open ${w.title}`, onclick: () => onOpen?.(w) },
      art(w.palette, w.media?.[0]?.icon || 'film', { play: w.mediaKind === 'video', photo: workPhoto(w) })),
    h('div', { class: 'wc-body' },
      h('span', { class: 'xs subtle', text: `${w.type}${w.featured ? ' · Best work' : ''}` }),
      h('h3', {}, h('a', { href: url(`portfolio-details.html?id=${encodeURIComponent(w.id)}`), text: w.title })),
      talentName ? h('span', { class: 'small muted', text: `by ${talentName(w.talentId)}` }) : null),
  );
}

/** Accessible lightbox for a work's demonstration media items. */
export function lightbox(work, start = 0, { talentName } = {}) {
  let index = start;
  const stage = h('div', { class: 'lightbox-stage' });
  const thumbs = h('div', { class: 'thumbs', role: 'group', 'aria-label': 'Media items' });
  const caption = h('p', { class: 'small muted', 'aria-live': 'polite' });
  const prev = h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'Previous item' }, icon('chevron-left'), 'Prev');
  const next = h('button', { class: 'btn btn-sm', type: 'button', 'aria-label': 'Next item' }, 'Next', icon('chevron-right'));
  const render = () => {
    const item = work.media[index];
    stage.replaceChildren(art(item.palette, item.icon, { play: item.kind === 'video', label: item.caption, photo: workPhoto(work, index), large: true }));
    caption.textContent = `${index + 1} of ${work.media.length} · ${item.kind === 'video' ? 'Video preview placeholder — production media will stream from secure storage.' : item.kind === 'audio' ? 'Audio sample placeholder.' : item.kind === 'script' ? 'Script page placeholder.' : 'Image placeholder.'} Illustrative photo — see Photo credits.`;
    [...thumbs.children].forEach((b, i) => b.setAttribute('aria-current', String(i === index)));
  };
  work.media.forEach((item, i) => thumbs.append(h('button', { type: 'button', 'aria-label': `Show item ${i + 1}`, onclick: () => { index = i; render(); } }, art(item.palette, item.icon, { demo: false, photo: workPhoto(work, i) }))));
  prev.addEventListener('click', () => { index = (index - 1 + work.media.length) % work.media.length; render(); });
  next.addEventListener('click', () => { index = (index + 1) % work.media.length; render(); });
  const body = h('div', { class: 'stack' }, stage, h('div', { class: 'lightbox-nav' }, prev, caption, next), thumbs,
    h('p', { text: work.description }),
    h('div', { class: 'cluster' }, h('span', { class: 'badge badge-demo', text: 'Demonstration media' }), talentName ? h('span', { class: 'small muted', text: `by ${talentName(work.talentId)}` }) : null,
      h('a', { class: 'btn btn-sm btn-outline', href: url(`portfolio-details.html?id=${encodeURIComponent(work.id)}`) }, 'Full details', icon('arrow-right'))));
  const m = modal({ title: work.title, label: work.type, body, size: 'modal-lg' });
  m.dialog.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') prev.click(); if (e.key === 'ArrowRight') next.click(); });
  render();
  return m;
}

export function field(labelText, control, { hint, id } = {}) {
  const fid = id || control.id || `f-${Math.random().toString(36).slice(2, 8)}`;
  control.id = fid;
  return h('div', { class: 'field' }, h('label', { for: fid, text: labelText }), control, hint ? h('span', { class: 'hint', text: hint }) : null);
}

export function selectEl(options, value, attrs = {}) {
  const sel = h('select', { class: 'select', ...attrs });
  for (const opt of options) {
    const [v, l] = Array.isArray(opt) ? opt : [opt, opt];
    const o = h('option', { value: v, text: l });
    if (String(v) === String(value)) o.selected = true;
    sel.append(o);
  }
  return sel;
}

export function noticeEl(text, tone = '', iconName = 'info') {
  return h('div', { class: `notice ${tone}` }, icon(iconName), append(h('div'), [text]));
}

export function barChart(rows) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return h('div', { class: 'chart-bars', role: 'img', 'aria-label': rows.map((r) => `${r.label}: ${r.value}`).join(', ') },
    rows.map((r) => h('div', { class: 'chart-bar' }, h('span', { text: r.label }), h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: `${(r.value / max) * 100}%` } })), h('strong', { class: 'tnum', text: String(r.value) }))));
}

export function donut(rows) {
  const colors = ['#d4af37', '#7dd3fc', '#4ade80', '#f87171', '#c0c0c0', '#fbbf24', '#c084fc'];
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 42 42'); svg.setAttribute('class', 'donut'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', rows.map((r) => `${r.label}: ${r.value}`).join(', '));
  let offset = 25;
  rows.forEach((r, i) => {
    const c = document.createElementNS(NS, 'circle');
    const pct = (r.value / total) * 100;
    Object.entries({ cx: 21, cy: 21, r: 15.915, fill: 'transparent', stroke: colors[i % colors.length], 'stroke-width': 5, 'stroke-dasharray': `${pct} ${100 - pct}`, 'stroke-dashoffset': offset }).forEach(([k, v]) => c.setAttribute(k, v));
    svg.append(c); offset -= pct;
  });
  const legend = h('ul', { class: 'legend' }, rows.map((r, i) => h('li', {}, h('span', { class: 'sw', style: { background: colors[i % colors.length] } }), `${r.label} `, h('strong', { class: 'tnum', text: String(r.value) }))));
  return h('div', { class: 'cluster' }, svg, legend);
}

/** ARIA tabs with arrow-key navigation. Works on existing markup or generated tabs. */
export function initTabs(tablist, onChange) {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const select = (tab, focus = true) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
    onChange?.(tab);
  };
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => select(tab, false));
    tab.addEventListener('keydown', (e) => {
      const map = { ArrowRight: idx + 1, ArrowLeft: idx - 1, Home: 0, End: tabs.length - 1 };
      if (e.key in map) { e.preventDefault(); select(tabs[(map[e.key] + tabs.length) % tabs.length]); }
    });
  });
  return { select: (id) => { const t = tabs.find((x) => x.id === id || x.dataset.tab === id); if (t) select(t, false); } };
}

export function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
