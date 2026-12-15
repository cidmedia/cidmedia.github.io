// Safe DOM helpers. Dynamic text is always assigned with textContent; never innerHTML.
import { ICONS } from './icons.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
// Allows http(s), mailto, tel, in-page and relative .html links, and local blob: previews.
const SAFE_URL = /^(https?:|mailto:|tel:|blob:|data:application\/pdf|#|\?|\.{0,2}\/|[\w-]+(\/[\w-]+)*\.html)/i;

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key === 'style') for (const [p, v] of Object.entries(value)) el.style.setProperty(p, v);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'href' || key === 'src' || key === 'action') {
      const v = String(value);
      el.setAttribute(key, SAFE_URL.test(v) || v.startsWith(location.origin) ? v : '#');
    } else el.setAttribute(key, value === true ? '' : String(value));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Icon from the trusted constant set (no user data is ever interpolated). */
export function icon(name, cls = 'icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = ICONS[name] || ICONS.info; // constant markup only
  return svg;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const clear = (el) => { el.replaceChildren(); return el; };
export const mount = (el, ...children) => { el.replaceChildren(); return append(el, children); };

export function debounce(fn, ms = 220) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export const params = () => new URLSearchParams(location.search);

const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDate = (iso) => (iso ? fmt.format(new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)) : '—');
export const today = () => new Date().toISOString().slice(0, 10);
export const uid = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const clean = (value, max = 500) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
