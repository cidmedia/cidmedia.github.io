// Contact page: enquiry categories routed to configured official channels only.
import { h, icon, $ } from './dom.js';
import { load } from './data.js';
import { channels } from './forms.js';
import { noticeEl } from './ui.js';

const ICON = { 'Hire a media professional': 'user-check', 'Build a production team': 'users', 'Post a job requirement': 'briefcase', 'Join the CID talent network': 'user-plus', 'Influencer collaboration': 'sparkles', 'Celebrity collaboration': 'star', 'Media production': 'clapperboard', 'Business partnership': 'handshake', 'General enquiry': 'mail' };

export async function init() {
  const app = $('#contact-app');
  const [settings, ch, company] = await Promise.all([load('settings'), channels(), load('company')]);
  const direct = [];
  if (ch.whatsapp) direct.push(h('a', { class: 'btn btn-primary', href: `https://wa.me/${ch.whatsapp}`, target: '_blank', rel: 'noopener noreferrer' }, icon('whatsapp'), 'WhatsApp CID'));
  if (ch.email) direct.push(h('a', { class: 'btn btn-outline', href: `mailto:${ch.email}` }, icon('mail'), ch.email));
  if (ch.form) direct.push(h('a', { class: 'btn btn-outline', href: ch.form, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Enquiry form'));
  app.replaceChildren(
    h('div', { class: 'split', style: { 'align-items': 'start' } },
      h('div', { class: 'stack' }, h('h2', { text: 'What would you like to discuss?' }),
        h('div', { class: 'feature-grid', style: { 'grid-template-columns': 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))' } },
          settings.enquiryCategories.map((c) => h('button', { class: 'card card-hover', type: 'button', style: { 'text-align': 'left', cursor: 'pointer' }, dataset: { enquiry: c, subject: c } }, h('span', { class: 'si' }, icon(ICON[c] || 'mail')), h('h3', { text: c }), h('span', { class: 'small muted', text: 'Prepare a message' }))))),
      h('aside', { class: 'card stack' }, h('h2', { text: 'Official channels' }),
        direct.length ? h('div', { class: 'stack' }, ...direct) : noticeEl('CID\'s official WhatsApp number and email address are being confirmed. They will appear here as soon as they are configured in data/company.json. Until then, you can prepare and copy a message.', 'warning', 'alert'),
        company.contact.officeAddress ? h('p', { text: company.contact.officeAddress }) : null,
        h('p', { class: 'small muted', text: 'This website never submits forms or stores your message. Please do not share passwords, ID documents or CVs through enquiry channels.' }))));
}
