// Marketing & founder pages: consent-gated Instagram embeds (approved post URLs only).
import { h, icon, $$ } from './dom.js';
import { APP } from './config.js';

export function init() {
  $$('[data-ig-embed]').forEach(renderEmbed);
}

function renderEmbed(box) {
  let posts = [];
  try { posts = JSON.parse(box.dataset.posts || '[]'); } catch { posts = []; }
  // Only official instagram.com post/reel URLs are accepted.
  posts = posts.filter((p) => /^https:\/\/www\.instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/?$/.test(p));
  const profile = box.dataset.profile; const handle = box.dataset.handle;
  const profileLink = h('a', { class: 'btn btn-outline', href: profile, target: '_blank', rel: 'noopener noreferrer' }, icon('instagram'), `Open ${handle} on Instagram`, h('span', { class: 'sr-only', text: ' (opens in a new tab)' }));
  if (!posts.length) {
    box.replaceChildren(h('div', { class: 'stack', style: { padding: '1.5rem' } },
      h('p', { class: 'muted', text: `Approved Instagram posts from ${handle} will be embedded here once the founder selects them. CID does not scrape Instagram.` }), profileLink));
    return;
  }
  const load = () => {
    localStorage.setItem(APP.consentKey, 'yes');
    box.replaceChildren(...posts.map((p) => h('iframe', { src: `${p.replace(/\/?$/, '/')}embed`, title: `Instagram post from ${handle}`, loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin', sandbox: 'allow-scripts allow-same-origin allow-popups' })), profileLink);
  };
  if (localStorage.getItem(APP.consentKey) === 'yes') { load(); return; }
  box.replaceChildren(h('div', { class: 'stack', style: { padding: '1.5rem' } },
    h('p', { class: 'muted', text: 'Loading Instagram content lets Instagram (Meta) set cookies and collect usage data.' }),
    h('div', { class: 'cluster' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: load }, 'Load Instagram posts'), profileLink)));
}
