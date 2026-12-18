// Form validation rules (client-side). Messages are plain sentences shown next to the field.
import { safeUrl } from './security.js';

export const isEmail = (v) => /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i.test(String(v).trim());
/** Indian mobile: 10 digits starting 6–9. Other country codes: 6–14 digits. The 00000 demo range is also accepted. */
export function isPhone(v, code = '+91') {
  const d = String(v).replace(/[\s()-]/g, '');
  if (/^0{5}\d{5}$/.test(d)) return true; // synthetic demonstration numbers
  if (code === '+91') return /^[6-9]\d{9}$/.test(d);
  return /^\d{6,14}$/.test(d);
}
export const isName = (v) => /^[\p{L}][\p{L}\p{M} .'-]{0,59}$/u.test(String(v).trim());
export const isUrl = (v) => !!safeUrl(v);

/**
 * Validates a value against a rule object: { required, type: 'email'|'phone'|'url'|'name'|'number', min, max, maxLength, label }.
 * Returns '' when valid.
 */
export function check(value, rule = {}, ctx = {}) {
  const label = rule.label || 'This field';
  const empty = value === undefined || value === null || (Array.isArray(value) ? value.length === 0 : String(value).trim() === '');
  if (empty) return rule.required ? (Array.isArray(value) || rule.multi ? `Choose at least one option for ${label.toLowerCase()}.` : `${label} is required.`) : '';
  const v = Array.isArray(value) ? value : String(value).trim();
  if (rule.type === 'email' && !isEmail(v)) return 'Enter a valid email address, like name@example.com.';
  if (rule.type === 'phone' && !isPhone(v, ctx.code)) return ctx.code === '+91' || !ctx.code ? 'Enter a 10-digit mobile number.' : 'Enter a valid phone number.';
  if (rule.type === 'url' && !isUrl(v)) return 'Enter a full link starting with https://';
  if (rule.type === 'name' && !isName(v)) return `Enter a valid ${label.toLowerCase()}.`;
  if (rule.type === 'number') {
    const n = Number(v);
    if (!Number.isFinite(n)) return `${label} must be a number.`;
    if (rule.min !== undefined && n < rule.min) return `${label} must be at least ${rule.min}.`;
    if (rule.max !== undefined && n > rule.max) return `${label} must be at most ${rule.max}.`;
  }
  if (rule.maxLength && String(v).length > rule.maxLength) return `${label} must be ${rule.maxLength} characters or fewer.`;
  if (rule.maxItems && Array.isArray(v) && v.length > rule.maxItems) return `Choose up to ${rule.maxItems}.`;
  return '';
}

/** Marks a field invalid/valid accessibly. `field` is the .field wrapper, `control` the input. */
export function setFieldError(field, control, message) {
  let err = field.querySelector('.field-error');
  if (message) {
    if (!err) {
      err = document.createElement('p');
      err.className = 'field-error';
      err.id = `${control.id || 'f'}-err`;
      field.append(err);
    }
    err.textContent = message;
    control.setAttribute('aria-invalid', 'true');
    const ids = new Set((control.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
    ids.add(err.id);
    control.setAttribute('aria-describedby', [...ids].join(' '));
  } else {
    if (err) {
      const ids = (control.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== err.id);
      if (ids.length) control.setAttribute('aria-describedby', ids.join(' ')); else control.removeAttribute('aria-describedby');
      err.remove();
    }
    control.removeAttribute('aria-invalid');
  }
}
