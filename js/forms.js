// Business enquiries are routed to CID's configured official channels (WhatsApp / email /
// approved external form). This static site never submits or stores enquiries itself, and it
// never shows a "sent" message — the visitor sends from their own app.
import { h, icon, clean } from './dom.js';
import { load } from './data.js';
import { modal, field, selectEl, noticeEl, toast } from './ui.js';

export async function channels() {
  const company = await load('company');
  const c = company.contact || {};
  const digits = String(c.whatsappNumber || '').replace(/[^\d]/g, '');
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email || '');
  const formOk = /^https:\/\//.test(c.enquiryFormUrl || '');
  return {
    whatsapp: digits.length >= 8 ? digits : '',
    email: emailOk ? c.email : '',
    form: formOk ? c.enquiryFormUrl : '',
    any: digits.length >= 8 || emailOk || formOk,
  };
}

export function channelLinks(ch, subject, message) {
  const links = [];
  if (ch.whatsapp) links.push(h('a', { class: 'btn btn-primary', href: `https://wa.me/${ch.whatsapp}?text=${encodeURIComponent(`${subject}\n\n${message}`)}`, target: '_blank', rel: 'noopener noreferrer' }, icon('whatsapp'), 'Continue in WhatsApp'));
  if (ch.email) links.push(h('a', { class: 'btn btn-outline', href: `mailto:${ch.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}` }, icon('mail'), 'Continue in email'));
  if (ch.form) links.push(h('a', { class: 'btn btn-outline', href: ch.form, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), 'Open enquiry form'));
  return links;
}

/** Opens the enquiry dialog prefilled with context (e.g. a demo profile or team summary). */
export async function openEnquiry({ category = 'General enquiry', subject = 'Enquiry for CID', details = '' } = {}) {
  const [ch, settings] = await Promise.all([channels(), load('settings')]);
  const who = h('input', { class: 'input', maxlength: 80, autocomplete: 'organization', placeholder: 'e.g. your company or project name' });
  const cat = selectEl(settings.enquiryCategories, category);
  const msg = h('textarea', { class: 'textarea', maxlength: 1500, required: true });
  msg.value = details;
  const error = h('p', { class: 'error small', role: 'alert' });
  const out = h('div', { class: 'cluster', 'aria-live': 'polite' });

  const body = h('form', { class: 'stack', novalidate: true },
    noticeEl('Nothing is submitted from this website. Choose a channel below and your own WhatsApp or email app opens with the message ready for you to review and send. Please do not include passwords, ID documents or other sensitive details.', 'info', 'shield'),
    h('div', { class: 'form-grid' }, field('Enquiry type', cat), field('Company / project (optional)', who)),
    field('Message', msg, { hint: 'Up to 1,500 characters.' }),
    error, out);

  const prepare = h('button', { class: 'btn btn-primary', type: 'button' }, icon('send'), 'Prepare message');
  const copy = h('button', { class: 'btn btn-ghost', type: 'button' }, icon('copy'), 'Copy text');
  const m = modal({ title: 'Contact CID', label: 'Business enquiry', body, footer: [copy, prepare] });

  const build = () => {
    const text = clean(msg.value, 1500);
    if (text.length < 10) { error.textContent = 'Please write a short message (at least 10 characters).'; msg.setAttribute('aria-invalid', 'true'); msg.focus(); return null; }
    error.textContent = ''; msg.removeAttribute('aria-invalid');
    const org = clean(who.value, 80);
    return { subject: `[${cat.value}] ${subject}`, message: `${org ? `From: ${org}\n` : ''}${text}` };
  };
  prepare.addEventListener('click', () => {
    const payload = build(); if (!payload) return;
    out.replaceChildren();
    if (ch.any) out.append(...channelLinks(ch, payload.subject, payload.message));
    else out.append(noticeEl('CID\'s official WhatsApp number and email address are being confirmed and will appear here once configured. For now, copy your message and keep it ready.', 'warning', 'alert'));
  });
  copy.addEventListener('click', async () => {
    const payload = build(); if (!payload) return;
    try { await navigator.clipboard.writeText(`${payload.subject}\n\n${payload.message}`); toast('Message copied. It has not been sent.', 'info'); }
    catch { toast('Copy is unavailable in this browser.', 'warning'); }
  });
  return m;
}

/** Minimal required-field validation for demo forms. Returns true when valid. */
export function validate(form) {
  let ok = true; let first = null;
  form.querySelectorAll('[required]').forEach((el) => {
    const bad = !String(el.value || '').trim();
    el.setAttribute('aria-invalid', String(bad));
    let err = el.parentElement.querySelector('.error');
    if (bad) {
      ok = false; first ||= el;
      if (!err) { err = h('span', { class: 'error' }); el.parentElement.append(err); }
      err.textContent = 'This field is required.';
    } else if (err) err.remove();
  });
  first?.focus();
  return ok;
}

/** "Hire Talent" / "Request collaboration" — routed through CID, never directly to the professional. */
export function hireEnquiry(t, roleName = '', kind = 'Hire a media professional') {
  return openEnquiry({
    category: kind,
    subject: `${kind === 'Hire a media professional' ? 'Hiring' : 'Collaboration'} enquiry — ${roleName || 'media professional'}`,
    details: `I'm interested in working with ${t.name} (${roleName}, ${t.city || t.location}), seen as a demonstration profile (${t.id}) on the CID website.\n\nProject:\nDates:\nLocation:\n`,
  });
}
