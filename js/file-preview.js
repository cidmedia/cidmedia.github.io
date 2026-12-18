// Temporary in-memory previews of files chosen in the browser. Nothing is uploaded or stored:
// object URLs live only for this page and are revoked when replaced, removed or the page closes.
import { h, icon } from './dom.js';
import { fileExt, fmtSize } from './security.js';

const live = new Set();
addEventListener('pagehide', () => { live.forEach((u) => URL.revokeObjectURL(u)); live.clear(); });

export function objectUrl(file) {
  const u = URL.createObjectURL(file);
  live.add(u);
  return u;
}
export function revoke(u) { if (u && live.has(u)) { URL.revokeObjectURL(u); live.delete(u); } }

/** Kind of a file by extension: image | video | audio | pdf | doc | other. */
export function kindOf(nameOrExt) {
  const e = nameOrExt.includes('.') ? fileExt(nameOrExt) : nameOrExt;
  if (['jpg', 'jpeg', 'png', 'webp'].includes(e)) return 'image';
  if (['mp4', 'webm', 'mov'].includes(e)) return 'video';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg'].includes(e)) return 'audio';
  if (e === 'pdf') return 'pdf';
  if (['doc', 'docx'].includes(e)) return 'doc';
  return 'other';
}

/**
 * Preview element for a media source (an object URL or a same-site asset URL).
 * Word documents are never rendered in the page: a safe download link is offered instead.
 */
export function mediaPreview({ src, kind, title = 'Preview', name = '', size = 0, poster }) {
  const meta = h('p', { class: 'xs subtle preview-meta' }, name ? `${name}${size ? ` · ${fmtSize(size)}` : ''}` : '');
  if (kind === 'image') return h('figure', { class: 'preview preview-image' }, h('img', { src, alt: title, loading: 'lazy', decoding: 'async' }), meta);
  if (kind === 'video') return h('figure', { class: 'preview preview-video' }, h('video', { src, controls: true, preload: 'metadata', playsinline: true, poster }), meta);
  if (kind === 'audio') return h('figure', { class: 'preview preview-audio' }, icon('headphones', 'icon icon-lg'), h('audio', { src, controls: true, preload: 'metadata' }), meta);
  if (kind === 'pdf') return h('figure', { class: 'preview preview-pdf' }, h('iframe', { src, title, loading: 'lazy', referrerpolicy: 'no-referrer' }), meta);
  return h('div', { class: 'preview preview-doc' }, icon('file-text', 'icon icon-lg'),
    h('p', { class: 'small', text: kind === 'doc' ? 'Word documents cannot be previewed safely in the browser. Download the file to review it.' : 'This file type cannot be previewed.' }),
    meta);
}

/** Preview for a just-selected File. Returns { el, url } — call revoke(url) when the file is removed. */
export function previewFile(file) {
  const kind = kindOf(file.name);
  const u = kind === 'doc' || kind === 'other' ? null : objectUrl(file);
  return { el: mediaPreview({ src: u, kind, title: file.name, name: file.name, size: file.size }), url: u, kind };
}
