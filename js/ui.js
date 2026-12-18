// Reusable UI components built with safe DOM helpers (no innerHTML with data).
import { h, icon, append, $ } from './dom.js';

export function avatar(name = '?', cls = '') {
  const text = String(name).split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
  return h('span', { class: `avatar ${cls}`, 'aria-hidden': 'true', text });
}

/** Badge for a tone: info | gold | warning | success | danger | neutral. */
export function badge(text, tone = '', iconName) {
  return h('span', { class: `badge ${tone && tone !== 'neutral' ? `badge-${tone}` : ''}` }, iconName ? icon(iconName) : h('span', { class: 'dot' }), text);
}

export const demoBadge = (text = 'Synthetic') => h('span', { class: 'badge badge-demo', title: 'Synthetic demonstration record' }, text);

export function emptyState({ iconName = 'search', title, text, action }) {
  return h('div', { class: 'empty', role: 'status' }, icon(iconName), h('h3', { text: title }), text ? h('p', { text }) : null, action || null);
}

export const skeletons = (n = 6, cls = '') => Array.from({ length: n }, () => h('div', { class: `skeleton ${cls}`, 'aria-hidden': 'true' }));

// ---------- toasts ----------
export function toast(message, tone = 'success') {
  let region = $('.toast-region');
  if (!region) { region = h('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' }); document.body.append(region); }
  const iconName = tone === 'error' ? 'x-circle' : tone === 'warning' ? 'alert' : tone === 'info' ? 'info' : 'check-circle';
  const el = h('div', { class: `toast ${tone}` }, icon(iconName), h('div', { text: message }));
  region.append(el);
  setTimeout(() => el.remove(), tone === 'error' ? 6500 : 4200);
}

/** Runs an async action and reports permission or other errors as a toast. Returns the result or undefined. */
export async function attempt(fn, success) {
  try {
    const r = await fn();
    if (success) toast(success);
    return r ?? true;
  } catch (err) {
    toast(err?.message || 'Something went wrong.', err?.name === 'PermissionError' || err?.constructor?.name === 'PermissionError' ? 'warning' : 'error');
    if (!(err?.constructor?.name === 'PermissionError')) console.error(err);
    return undefined;
  }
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

export function confirmDialog({ title, text, confirmLabel = 'Confirm', danger = false, extra }) {
  return new Promise((resolve) => {
    let result = false;
    const ok = h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, type: 'button', text: confirmLabel });
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancel' });
    const m = modal({ title, body: h('div', { class: 'stack' }, h('p', { class: 'muted', text }), extra || null), footer: [cancel, ok], onClose: () => resolve(result) });
    ok.addEventListener('click', () => { result = true; m.close(); });
    cancel.addEventListener('click', () => m.close());
    ok.focus();
  });
}

/** Asks for one line (or paragraph) of text. Resolves to the string, or null when cancelled. */
export function promptDialog({ title, label, value = '', confirmLabel = 'Save', multiline = false, required = false, hint }) {
  return new Promise((resolve) => {
    let result = null;
    const input = multiline ? h('textarea', { class: 'textarea', rows: 4, maxlength: 2000 }) : h('input', { class: 'input', type: 'text', maxlength: 200 });
    input.value = value;
    const ok = h('button', { class: 'btn btn-primary', type: 'submit', text: confirmLabel });
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancel' });
    const form = h('form', { class: 'stack' }, field(label, input, { hint }));
    const m = modal({ title, body: form, footer: [cancel, ok], onClose: () => resolve(result) });
    ok.setAttribute('form', form.id = `pf-${Math.random().toString(36).slice(2, 7)}`);
    form.addEventListener('submit', (e) => { e.preventDefault(); if (required && !input.value.trim()) { input.focus(); return; } result = input.value.trim(); m.close(); });
    cancel.addEventListener('click', () => m.close());
    input.focus();
  });
}

export function field(labelText, control, { hint, id, required = false } = {}) {
  const fid = id || control.id || `f-${Math.random().toString(36).slice(2, 8)}`;
  control.id = fid;
  const hintId = hint ? `${fid}-hint` : null;
  if (hintId) control.setAttribute('aria-describedby', hintId);
  if (required) control.setAttribute('aria-required', 'true');
  return h('div', { class: 'field' }, h('label', { for: fid }, labelText, required ? h('span', { class: 'req', 'aria-hidden': 'true', text: ' *' }) : null), control, hint ? h('span', { class: 'hint', id: hintId, text: hint }) : null);
}

export function selectEl(options, value, attrs = {}) {
  const sel = h('select', { class: 'select', ...attrs });
  for (const opt of options) {
    const [v, l] = Array.isArray(opt) ? opt : [opt, opt];
    const o = h('option', { value: v, text: l });
    if (String(v) === String(value ?? '')) o.selected = true;
    sel.append(o);
  }
  return sel;
}

export function noticeEl(text, tone = '', iconName = 'info') {
  return h('div', { class: `notice ${tone}`, role: 'note' }, icon(iconName), append(h('div'), [text]));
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

/** Builds a tab strip + panels: tabs = [{ id, label, render: () => Node }]. Panels render lazily. */
export function tabSet(tabs, { label = 'Sections', initial } = {}) {
  const base = `t${Math.random().toString(36).slice(2, 6)}`;
  const list = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label });
  const panels = h('div', { class: 'tab-panels' });
  const rendered = new Set();
  for (const t of tabs) {
    list.append(h('button', { class: 'tab', type: 'button', role: 'tab', id: `${base}-${t.id}`, 'aria-controls': `${base}-${t.id}-p`, 'aria-selected': 'false', tabindex: -1, dataset: { tab: t.id } }, t.label));
    panels.append(h('div', { role: 'tabpanel', id: `${base}-${t.id}-p`, 'aria-labelledby': `${base}-${t.id}`, hidden: true, tabindex: 0 }));
  }
  const ctl = initTabs(list, (tab) => {
    const t = tabs.find((x) => x.id === tab.dataset.tab);
    const panel = document.getElementById(`${base}-${t.id}-p`);
    if (!rendered.has(t.id)) { rendered.add(t.id); panel.replaceChildren(t.render()); }
  });
  const rerender = (id) => { const t = tabs.find((x) => x.id === id); const panel = document.getElementById(`${base}-${id}-p`); if (t && panel) panel.replaceChildren(t.render()); };
  queueMicrotask(() => ctl.select(initial || tabs[0].id));
  return { el: h('div', { class: 'tabset' }, list, panels), select: ctl.select, rerender, invalidate: () => rendered.clear() };
}

/** 1–5 star display (read-only). `value` null → "Not rated". */
export function stars(value, { max = 5, label } = {}) {
  if (value === null || value === undefined) return h('span', { class: 'stars is-empty small subtle', text: 'Not rated' });
  const wrap = h('span', { class: 'stars', role: 'img', 'aria-label': `${label ? `${label}: ` : ''}${value} out of ${max}` });
  for (let i = 1; i <= max; i++) wrap.append(icon('star', `icon ${value >= i - 0.25 ? 'on' : value >= i - 0.75 ? 'half' : ''}`));
  wrap.append(h('span', { class: 'stars-num tnum', text: Number(value).toFixed(1) }));
  return wrap;
}

/** Accessible 1–5 rating input (radio group) with a "Not rated" option. onChange(value|null). */
export function ratingInput(name, value, onChange, { label = 'Rating', disabled = false } = {}) {
  const group = h('div', { class: 'rating-input', role: 'radiogroup', 'aria-label': label });
  const opts = [[null, 'Not rated'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']];
  for (const [v, l] of opts) {
    const id = `${name}-${v ?? 'none'}`;
    const input = h('input', { type: 'radio', name, id, value: v ?? '', disabled });
    if ((value ?? null) === v) input.checked = true;
    input.addEventListener('change', () => onChange(v));
    group.append(h('span', { class: 'ri-opt' }, input, h('label', { for: id, title: v ? `${v} out of 5` : 'Not rated' }, v ? l : '–')));
  }
  return group;
}

/** Simple horizontal bar list (used when Chart.js is unavailable, and for print). */
export function barList(rows, { max } = {}) {
  const top = max || Math.max(1, ...rows.map((r) => r.value));
  return h('div', { class: 'chart-bars', role: 'list' },
    rows.map((r) => h('div', { class: 'chart-bar', role: 'listitem' }, h('span', { text: r.label }), h('div', { class: 'track' }, h('div', { class: 'fill', style: { width: `${(r.value / top) * 100}%` } })), h('strong', { class: 'tnum', text: String(r.value) }))));
}

/** Progress bar with an accessible label. */
export function progress(value, max, label) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': value, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-label': label }, h('span', { style: { width: `${pct}%` } }));
}
