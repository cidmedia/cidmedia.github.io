// Public application form: nine steps, no login. Submissions are simulated (see service.submitApplication):
// personal identifiers and files are never stored. Files are previewed in memory only.
import { h, icon, $, params } from './dom.js';
import { url } from './config.js';
import { load } from './store.js';
import { campaignStatus, STATUS_LABEL, fmtIST } from './campaign.js';
import { check, setFieldError } from './validation.js';
import { checkFile, safeUrl, fmtSize, cleanText } from './security.js';
import { previewFile, revoke, kindOf } from './file-preview.js';
import { toast, field, selectEl, noticeEl, confirmDialog } from './ui.js';

const DRAFT_KEY = 'cid-application-draft';
// Only choices (no names, contact details, free text or files) are kept in a draft.
const DRAFT_FIELDS = ['primaryRoleId', 'additionalRoleIds', 'employmentPreference', 'experienceLevel', 'employmentStatus', 'availability', 'languages', 'skills', 'software', 'relocate', 'heardFrom'];
const STEPS = ['Role', 'Personal details', 'Professional details', 'Role questions', 'Best works', 'Social links', 'CV', 'Final questions', 'Review'];

let D; // reference data
let form; // the application being filled in (memory only)
let step = 0;
let regs = [];
let usedSample = false;
let app;
const files = { cv: null, photo: null, works: new Map() }; // File objects + preview URLs, memory only

const get = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), form);
const set = (path, value) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((o, k) => (o[k] ??= {}), form)[last] = value; };

function blank() {
  return {
    primaryRoleId: '', otherRole: '', additionalRoleIds: [], employmentPreference: [],
    firstName: '', lastName: '', email: '', countryCode: '+91', mobile: '', whatsappSame: true, whatsapp: '',
    location: { city: '', district: '', state: '', country: 'India' }, preferredLocation: '', relocate: '', languages: [],
    designation: '', experienceLevel: '', years: '', employmentStatus: '', organization: '', education: '', certifications: '',
    skills: [], software: [], equipment: [], previousProjects: '', summary: '', availability: '', noticePeriod: '', expectedCompensation: '',
    roleAnswers: {}, portfolio: [], social: { instagram: '', youtube: '', linkedin: '', behance: '', facebook: '', x: '', tiktok: '', vimeo: '', website: '' },
    cv: null, why: '', suitability: '', heardFrom: '', referral: '', comments: '',
    consents: { accurate: false, permission: false, privacy: false, contact: false, talentPool: false },
  };
}

export async function init() {
  app = $('#apply-app');
  D = await load('roles', 'questions', 'settings', 'campaigns', 'company');
  const c = D.campaigns[0];
  const st = campaignStatus(c);
  if (st !== 'open') { renderClosed(st, c); return; }
  form = blank();
  restoreDraft();
  const pre = params().get('role');
  if (pre && openRoles().some((r) => r.id === pre)) form.primaryRoleId = pre;
  render();
  addEventListener('beforeunload', (e) => { if (dirty && step < 9) { e.preventDefault(); e.returnValue = ''; } });
}

let dirty = false;
const openRoles = () => D.roles.roles.filter((r) => r.active && !r.archived && r.applicationsOpen).sort((a, b) => a.order - b.order);
const roleById = (id) => D.roles.roles.find((r) => r.id === id);
const S = () => D.settings;

function renderClosed(st, c) {
  app.replaceChildren(h('div', { class: 'success-card card' },
    h('span', { class: 'success-icon' }, icon('clock', 'icon icon-lg')),
    h('p', { class: 'eyebrow', text: STATUS_LABEL[st] }),
    h('h2', { text: st === 'upcoming' ? 'Applications open soon' : st === 'paused' ? 'Applications are paused' : 'Applications are closed' }),
    h('p', { class: 'lead', text: st === 'upcoming' ? `Applications open on ${fmtIST(c.startAt)}.` : st === 'paused' ? 'The recruitment team has paused new applications for now. Please check back later.' : 'Thank you for your interest. New applications are not being accepted right now.' }),
    h('div', { class: 'cluster' }, h('a', { class: 'btn btn-outline', href: url('index.html') }, icon('home'), 'Back to home'), st !== 'upcoming' && st !== 'paused' ? h('a', { class: 'btn btn-ghost', href: url('application-closed.html') }, 'More information') : null)));
}

// ------------------------------------------------------------------ draft (choices only)
function restoreDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!d) return;
    for (const k of DRAFT_FIELDS) if (k in d) form[k] = d[k];
    draftRestored = true;
  } catch { /* ignore */ }
}
let draftRestored = false;
function saveDraft() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.fromEntries(DRAFT_FIELDS.map((k) => [k, form[k]])))); toast('Draft saved in this browser (your choices only, not your contact details, text or files).', 'info'); } catch { toast('Drafts are not available in this browser.', 'warning'); }
}
const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } };

// ------------------------------------------------------------------ binding helpers
function control(type, path, attrs = {}) {
  let el;
  if (type === 'textarea') el = h('textarea', { class: 'textarea', rows: attrs.rows || 4, maxlength: attrs.max || 1000, placeholder: attrs.placeholder || '' });
  else if (type === 'select') el = selectEl([['', attrs.placeholder || 'Select…'], ...attrs.options], get(path));
  else el = h('input', { class: 'input', type, maxlength: attrs.max || 200, placeholder: attrs.placeholder || '', autocomplete: attrs.autocomplete || 'off', inputmode: attrs.inputmode, min: attrs.min, max: type === 'number' ? attrs.maxValue : undefined, step: attrs.step });
  if (type !== 'select') el.value = get(path) ?? '';
  el.addEventListener(type === 'select' ? 'change' : 'input', () => { set(path, type === 'number' ? el.value : el.value); dirty = true; attrs.onChange?.(el.value); });
  return el;
}

/** A labelled field bound to `path`, registered for validation with `rule`. */
function fld(label, type, path, rule = {}, attrs = {}) {
  const el = control(type, path, attrs);
  const wrap = field(label, el, { hint: attrs.hint, required: rule.required });
  regs.push({ path, el, wrap, rule: { label, ...rule } });
  el.addEventListener('blur', () => validateOne(regs.find((r) => r.el === el)));
  if (attrs.cls) wrap.classList.add(attrs.cls);
  return wrap;
}

/** Checkbox group bound to an array at `path`. */
function checks(legend, path, options, rule = {}, { columns = false, hint } = {}) {
  const values = new Set(get(path) || []);
  const fs = h('fieldset', { class: `field check-group ${columns ? 'cols' : ''}` }, h('legend', {}, legend, rule.required ? h('span', { class: 'req', 'aria-hidden': 'true', text: ' *' }) : null));
  if (hint) fs.append(h('span', { class: 'hint', text: hint }));
  const box = h('div', { class: 'check-options' });
  for (const opt of options) {
    const [v, l] = Array.isArray(opt) ? opt : [opt, opt];
    const id = `${path.replace(/\W/g, '-')}-${String(v).replace(/\W/g, '-')}`;
    const cb = h('input', { type: 'checkbox', id, value: v, checked: values.has(v) });
    cb.addEventListener('change', () => {
      if (cb.checked) { if (rule.maxItems && values.size >= rule.maxItems) { cb.checked = false; toast(`Choose up to ${rule.maxItems}.`, 'warning'); return; } values.add(v); } else values.delete(v);
      set(path, [...values]); dirty = true;
    });
    box.append(h('label', { class: 'check', for: id }, cb, h('span', { text: l })));
  }
  fs.append(box);
  regs.push({ path, el: box.querySelector('input'), wrap: fs, rule: { label: legend, multi: true, ...rule } });
  return fs;
}

/** Tag-style input for a list of short strings, with suggestions. */
function tagInput(label, path, suggestions = [], rule = {}, hint) {
  const listId = `dl-${path}`;
  const input = h('input', { class: 'input', type: 'text', maxlength: 60, list: listId, placeholder: 'Type and press Enter' });
  const tags = h('ul', { class: 'tag-list', 'aria-label': `${label} added` });
  const render = () => tags.replaceChildren(...(get(path) || []).map((t) => h('li', { class: 'chip is-active' }, t, h('button', { type: 'button', class: 'chip-x', 'aria-label': `Remove ${t}`, onclick: () => { set(path, get(path).filter((x) => x !== t)); render(); } }, icon('x')))));
  const add = () => {
    const v = cleanText(input.value, 60);
    if (!v) return;
    const cur = get(path) || [];
    if (cur.length >= (rule.maxItems || 20)) { toast(`Add up to ${rule.maxItems || 20}.`, 'warning'); return; }
    if (!cur.some((x) => x.toLowerCase() === v.toLowerCase())) set(path, [...cur, v]);
    input.value = ''; dirty = true; render();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } });
  input.addEventListener('change', () => { if (suggestions.includes(input.value)) add(); });
  const addBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: add }, icon('plus'), 'Add');
  const wrap = field(label, input, { hint: hint || 'Press Enter after each one.', required: rule.required });
  wrap.append(h('div', { class: 'tag-row' }, addBtn), tags, h('datalist', { id: listId }, suggestions.map((s) => h('option', { value: s }))));
  regs.push({ path, el: input, wrap, rule: { label, multi: true, ...rule } });
  render();
  return wrap;
}

function validateOne(r) {
  if (!r) return '';
  let v = get(r.path);
  const ctx = { code: form.countryCode };
  let msg = r.custom ? r.custom() : check(v, r.rule, ctx);
  setFieldError(r.wrap, r.el, msg);
  return msg;
}

function validateStep() {
  const errors = regs.map((r) => ({ r, msg: validateOne(r) })).filter((x) => x.msg);
  const summary = $('#form-errors');
  if (errors.length) {
    summary.replaceChildren(h('h2', { class: 'h4', text: `Please fix ${errors.length} ${errors.length === 1 ? 'problem' : 'problems'} before continuing` }),
      h('ul', {}, errors.map(({ r, msg }) => h('li', {}, h('a', { href: `#${r.el.id || ''}`, onclick: (e) => { e.preventDefault(); r.el.focus(); }, text: msg })))));
    summary.hidden = false;
    summary.focus();
    return false;
  }
  summary.hidden = true;
  return true;
}

// ------------------------------------------------------------------ layout
function render() {
  regs = [];
  const stepper = h('ol', { class: 'stepper', 'aria-label': 'Application progress' }, STEPS.map((s, i) => {
    const li = h('li', { class: i < step ? 'done' : '', 'aria-current': i === step ? 'step' : null });
    if (i < step) li.append(h('button', { type: 'button', class: 'step-link', onclick: () => go(i) }, s, h('span', { class: 'sr-only', text: ' (completed, edit)' })));
    else li.append(s);
    return li;
  }));
  const body = h('div', { class: 'form-step' }, STEP_RENDER[step]());
  const nav = h('div', { class: 'form-nav' },
    step > 0 ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go(step - 1) }, icon('chevron-left'), 'Back') : h('span'),
    h('div', { class: 'cluster' },
      step < 8 ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: saveDraft }, icon('bookmark'), 'Save draft') : null,
      step < 8 ? h('button', { class: 'btn btn-primary', type: 'submit' }, step === 7 ? 'Review application' : 'Continue', icon('chevron-right'))
        : h('button', { class: 'btn btn-primary btn-lg', type: 'submit' }, icon('send'), 'Submit Application')));
  const formEl = h('form', { class: 'apply-form card', novalidate: true, 'aria-labelledby': 'step-title' },
    h('div', { class: 'apply-top' },
      h('p', { class: 'xs subtle', text: `Step ${step + 1} of ${STEPS.length}` }),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': STEPS.length, 'aria-valuenow': step + 1, 'aria-label': 'Form progress' }, h('span', { style: { width: `${((step + 1) / STEPS.length) * 100}%` } }))),
    h('h2', { id: 'step-title', class: 'step-title', tabindex: -1, text: STEPS[step] }),
    h('div', { id: 'form-errors', class: 'error-summary', role: 'alert', tabindex: -1, hidden: true }),
    body, nav);
  formEl.addEventListener('submit', onSubmit);
  const aside = step === 0 ? h('div', { class: 'apply-aside stack' },
    noticeEl('This is an interactive prototype. Your application is simulated: nothing is sent to CID, and your personal details and files are not stored.', 'warning', 'shield'),
    draftRestored ? noticeEl(h('span', {}, 'We restored your saved choices. ', h('button', { class: 'link-btn', type: 'button', onclick: () => { clearDraft(); form = blank(); draftRestored = false; render(); } }, 'Start fresh')), '', 'refresh') : null,
    h('div', { class: 'card sample-card' }, h('h3', { class: 'h4', text: 'Just exploring?' }), h('p', { class: 'small muted', text: 'Fill the whole form with a fictional sample candidate (with sample CV and works) to see how it works.' }),
      h('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: fillSample }, icon('sparkles'), 'Use sample candidate'))) : null;
  app.replaceChildren(stepper, h('div', { class: `apply-layout ${aside ? 'has-aside' : ''}` }, formEl, aside));
  // Keep the current step visible in the horizontally scrolling stepper (narrow screens).
  const cur = stepper.querySelector('[aria-current="step"]');
  if (cur) { const a = stepper.getBoundingClientRect(); const b = cur.getBoundingClientRect(); stepper.scrollLeft += b.left - a.left - (a.width - b.width) / 2; }
}

function go(i) {
  step = i;
  render();
  $('#step-title')?.focus();
  $('#apply-app')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

async function onSubmit(e) {
  e.preventDefault();
  if (step < 8) {
    if (!validateStep()) return;
    if (step === 1) await duplicateCheck();
    go(step + 1);
    return;
  }
  await submit();
}

// ------------------------------------------------------------------ steps
const roleOptions = () => {
  const groups = D.roles.categories.slice().sort((a, b) => a.order - b.order).map((c) => [c, openRoles().filter((r) => r.categoryId === c.id)]).filter(([, rs]) => rs.length);
  return groups;
};

function roleSelect() {
  const sel = h('select', { class: 'select', id: 'primaryRole' });
  sel.append(h('option', { value: '', text: 'Select your primary role…' }));
  for (const [c, rs] of roleOptions()) sel.append(h('optgroup', { label: c.name }, rs.map((r) => h('option', { value: r.id, text: r.name, selected: r.id === form.primaryRoleId }))));
  return sel;
}

const STEP_RENDER = [
  // 1. Role
  () => {
    const sel = roleSelect();
    const wrap = field('Primary role', sel, { required: true, hint: 'The role you most want to be considered for.' });
    const other = fld('Describe the role', 'text', 'otherRole', { required: false, maxLength: 80 }, { max: 80, placeholder: 'For example: food stylist' });
    other.hidden = form.primaryRoleId !== 'other';
    const roleInfo = h('div', { class: 'role-info', 'aria-live': 'polite' });
    const showInfo = () => { const r = roleById(form.primaryRoleId); roleInfo.replaceChildren(r ? h('div', { class: 'notice' }, icon(r.icon || 'info'), h('div', {}, h('strong', { text: r.name }), h('p', { class: 'small', text: r.description }), r.portfolioTypes?.length ? h('p', { class: 'xs subtle', text: `Useful works to include: ${r.portfolioTypes.join(', ')}` }) : null)) : ''); };
    sel.addEventListener('change', () => { form.primaryRoleId = sel.value; form.additionalRoleIds = form.additionalRoleIds.filter((x) => x !== sel.value); other.hidden = sel.value !== 'other'; regs.find((r) => r.path === 'otherRole').rule.required = sel.value === 'other'; form.roleAnswers = {}; dirty = true; showInfo(); });
    regs.push({ path: 'primaryRoleId', el: sel, wrap, rule: { label: 'Primary role', required: true } });
    regs.find((r) => r.path === 'otherRole').rule.required = form.primaryRoleId === 'other';
    showInfo();
    const extra = h('details', { class: 'more-roles', open: form.additionalRoleIds.length > 0 }, h('summary', {}, 'Interested in other roles too? ', h('span', { class: 'xs subtle', text: '(optional, up to 5)' })),
      checks('Additional roles', 'additionalRoleIds', openRoles().filter((r) => r.id !== 'other').map((r) => [r.id, r.name]), { maxItems: 5 }, { columns: true }));
    return h('div', { class: 'stack' }, wrap, other, roleInfo, extra,
      checks('Employment preference', 'employmentPreference', S().employmentPreferences, { required: true }, { hint: 'Choose all that suit you.' }));
  },
  // 2. Personal
  () => {
    const code = selectEl([['+91', 'India (+91)'], ['+971', 'UAE (+971)'], ['+966', 'Saudi Arabia (+966)'], ['+974', 'Qatar (+974)'], ['+968', 'Oman (+968)'], ['+965', 'Kuwait (+965)'], ['+973', 'Bahrain (+973)'], ['+44', 'UK (+44)'], ['+1', 'USA / Canada (+1)']], form.countryCode, { 'aria-label': 'Country code' });
    code.addEventListener('change', () => { form.countryCode = code.value; });
    const mobile = fld('Mobile number', 'tel', 'mobile', { required: true, type: 'phone' }, { inputmode: 'tel', autocomplete: 'tel-national', max: 20, hint: 'Used only to contact you if you are shortlisted.' });
    mobile.querySelector('input').before(code);
    mobile.classList.add('phone-field');
    const wa = fld('WhatsApp number', 'tel', 'whatsapp', { type: 'phone' }, { inputmode: 'tel', max: 20 });
    wa.hidden = form.whatsappSame;
    const same = h('input', { type: 'checkbox', id: 'wa-same', checked: form.whatsappSame });
    same.addEventListener('change', () => { form.whatsappSame = same.checked; wa.hidden = same.checked; if (same.checked) form.whatsapp = ''; });
    // photo (optional, preview only)
    const photoIn = h('input', { type: 'file', class: 'input', accept: S().fileRules.photo.accept.map((x) => `.${x}`).join(','), id: 'photo' });
    const photoPrev = h('div', { class: 'photo-preview' });
    const showPhoto = () => { photoPrev.replaceChildren(files.photo ? h('div', { class: 'file-chip' }, h('img', { src: files.photo.url, alt: 'Your photo preview', width: 64, height: 64 }), h('span', { class: 'small', text: files.photo.file.name }), h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => { revoke(files.photo.url); files.photo = null; showPhoto(); } }, icon('trash'), 'Remove')) : ''); };
    photoIn.addEventListener('change', () => {
      const f = photoIn.files[0]; photoIn.value = '';
      if (!f) return;
      const err = checkFile(f, S().fileRules.photo, S().fileRules.blocked);
      if (err) { toast(err, 'error'); return; }
      if (files.photo) revoke(files.photo.url);
      files.photo = { file: f, url: previewFile(f).url }; showPhoto();
    });
    showPhoto();
    return h('div', { class: 'stack' },
      h('div', { class: 'form-grid' },
        fld('First name', 'text', 'firstName', { required: true, type: 'name' }, { autocomplete: 'given-name', max: 60 }),
        fld('Last name', 'text', 'lastName', { required: true, type: 'name' }, { autocomplete: 'family-name', max: 60 })),
      fld('Email address', 'email', 'email', { required: true, type: 'email' }, { autocomplete: 'email', max: 120, inputmode: 'email' }),
      mobile,
      h('label', { class: 'check', for: 'wa-same' }, same, h('span', { text: 'My WhatsApp number is the same as my mobile number' })), wa,
      h('div', { class: 'form-grid' },
        fld('City / town', 'text', 'location.city', { required: true, maxLength: 80 }, { autocomplete: 'address-level2', max: 80 }),
        fld('District', 'text', 'location.district', { maxLength: 80 }, { max: 80 }),
        fld('State', 'text', 'location.state', { required: true, maxLength: 80 }, { autocomplete: 'address-level1', max: 80, placeholder: 'For example: Kerala' }),
        fld('Country', 'text', 'location.country', { required: true, maxLength: 60 }, { autocomplete: 'country-name', max: 60 })),
      h('div', { class: 'form-grid' },
        fld('Preferred work location', 'text', 'preferredLocation', { maxLength: 80 }, { max: 80, placeholder: 'For example: Kochi, remote, anywhere' }),
        fld('Willing to relocate?', 'select', 'relocate', {}, { options: ['Yes', 'No', 'Maybe'].map((x) => [x, x]) })),
      checks('Languages you can work in', 'languages', S().languages, { required: true }, { columns: true }),
      h('div', { class: 'field' }, h('label', { for: 'photo', text: 'Profile photo (optional)' }), photoIn, h('span', { class: 'hint', text: `JPG, PNG or WebP, up to ${S().fileRules.photo.maxMB} MB. Previewed on this device only.` }), photoPrev),
      h('p', { class: 'xs subtle', text: 'We never ask for Aadhaar, passport, bank details, religion, caste or similar information.' }));
  },
  // 3. Professional
  () => h('div', { class: 'stack' },
    h('div', { class: 'form-grid' },
      fld('Current designation', 'text', 'designation', { maxLength: 80 }, { max: 80, placeholder: 'For example: Freelance video editor' }),
      fld('Experience level', 'select', 'experienceLevel', { required: true }, { options: S().experienceLevels.map((l) => [l.id, l.label]) }),
      fld('Years of experience', 'number', 'years', { type: 'number', min: 0, max: 50 }, { min: 0, maxValue: 50, step: 0.5, inputmode: 'decimal' }),
      fld('Current status', 'select', 'employmentStatus', { required: true }, { options: S().employmentStatuses.map((x) => [x, x]) }),
      fld('Current or last organisation', 'text', 'organization', { maxLength: 100 }, { max: 100 }),
      fld('Highest education', 'text', 'education', { required: true, maxLength: 120 }, { max: 120, placeholder: 'For example: BA Visual Communication' })),
    fld('Certifications', 'text', 'certifications', { maxLength: 200 }, { max: 200 }),
    tagInput('Key skills', 'skills', [...new Set([...(roleById(form.primaryRoleId)?.requiredSkills || []), ...S().skillSuggestions])], { required: true, maxItems: 15 }),
    tagInput('Software you use', 'software', ['Adobe Premiere Pro', 'DaVinci Resolve', 'Final Cut Pro', 'After Effects', 'Photoshop', 'Lightroom', 'Illustrator', 'Figma', 'Blender', 'Logic Pro', 'Pro Tools', 'Canva'], { maxItems: 15 }, 'Optional.'),
    tagInput('Equipment you own or use', 'equipment', [], { maxItems: 15 }, 'Optional, for example cameras, lights, microphones.'),
    fld('Previous projects', 'textarea', 'previousProjects', { maxLength: 1000 }, { max: 1000, rows: 3 }),
    fld('Professional summary', 'textarea', 'summary', { required: true, maxLength: 1000 }, { max: 1000, rows: 4, hint: 'A few sentences about your experience and strengths (up to 1000 characters).' }),
    h('div', { class: 'form-grid' },
      fld('Availability', 'select', 'availability', { required: true }, { options: S().availability.map((x) => [x, x]) }),
      fld('Notice period', 'text', 'noticePeriod', { maxLength: 40 }, { max: 40, placeholder: 'If employed' }),
      fld('Expected compensation (optional)', 'text', 'expectedCompensation', { maxLength: 60 }, { max: 60, placeholder: 'For example: negotiable' }))),
  // 4. Role questions
  () => {
    const r = roleById(form.primaryRoleId);
    const set_ = D.questions[r?.questionSet || 'general'] || D.questions.general;
    const items = set_.questions.map((q) => {
      const path = `roleAnswers.${q.id}`;
      if (q.type === 'checkboxes') return checks(q.label, path, q.options, { required: q.required });
      if (q.type === 'select') return fld(q.label, 'select', path, { required: q.required }, { options: q.options.map((x) => [x, x]) });
      if (q.type === 'url') return fld(q.label, 'url', path, { required: q.required, type: 'url' }, { max: 300, placeholder: q.placeholder || 'https://', inputmode: 'url' });
      if (q.type === 'number') return fld(q.label, 'number', path, { required: q.required, type: 'number', min: q.min ?? 0 }, { min: q.min ?? 0, inputmode: 'numeric', hint: q.platform ? 'Self-reported and optional. We do not verify follower counts.' : undefined });
      return fld(q.label, q.type === 'textarea' ? 'textarea' : 'text', path, { required: q.required, maxLength: q.max || 600 }, { max: q.max || 600, placeholder: q.placeholder || '', rows: 3 });
    });
    return h('div', { class: 'stack' }, h('p', { class: 'muted', text: `${set_.title} – questions for ${r?.name || 'your role'}.` }), ...items);
  },
  // 5. Best works
  () => renderWorks(),
  // 6. Social links
  () => {
    const L = [['instagram', 'Instagram', 'instagram'], ['youtube', 'YouTube', 'play'], ['linkedin', 'LinkedIn', 'briefcase'], ['behance', 'Behance', 'palette'], ['vimeo', 'Vimeo', 'video'], ['facebook', 'Facebook', 'users'], ['x', 'X (Twitter)', 'share'], ['tiktok', 'TikTok', 'music'], ['website', 'Personal website', 'globe']];
    return h('div', { class: 'stack' }, h('p', { class: 'muted', text: 'All optional. Add the full link (https://…) to the profiles that show your work.' }),
      h('div', { class: 'form-grid' }, L.map(([k, l]) => fld(l, 'url', `social.${k}`, { type: 'url' }, { max: 300, placeholder: 'https://', inputmode: 'url' }))));
  },
  // 7. CV
  () => renderCv(),
  // 8. Final questions + consent
  () => {
    const consent = (key, text, required = true) => {
      const id = `consent-${key}`;
      const cb = h('input', { type: 'checkbox', id, checked: form.consents[key] });
      cb.addEventListener('change', () => { form.consents[key] = cb.checked; });
      const wrap = h('div', { class: 'field consent' }, h('label', { class: 'check', for: id }, cb, h('span', {}, text, required ? h('span', { class: 'req', 'aria-hidden': 'true', text: ' *' }) : h('span', { class: 'xs subtle', text: ' (optional)' }))));
      if (required) regs.push({ path: `consents.${key}`, el: cb, wrap, rule: {}, custom: () => (form.consents[key] ? '' : 'Please tick this box to continue.') });
      return wrap;
    };
    return h('div', { class: 'stack' },
      fld('Why do you want to join CID?', 'textarea', 'why', { required: true, maxLength: 800 }, { max: 800, rows: 3 }),
      fld('Why are you suitable for this role?', 'textarea', 'suitability', { required: true, maxLength: 800 }, { max: 800, rows: 3 }),
      h('div', { class: 'form-grid' },
        fld('How did you hear about CID recruitment?', 'select', 'heardFrom', { required: true }, { options: S().heardFrom.map((x) => [x, x]) }),
        fld('Referral name (optional)', 'text', 'referral', { maxLength: 80 }, { max: 80 })),
      fld('Anything else you would like us to know?', 'textarea', 'comments', { maxLength: 800 }, { max: 800, rows: 3 }),
      h('fieldset', { class: 'consents' }, h('legend', { text: 'Declarations' }),
        consent('accurate', 'I confirm that the information I have provided is accurate.'),
        consent('permission', 'I give CID permission to review my application, CV and submitted works.'),
        consent('privacy', h('span', {}, 'I have read the ', h('a', { href: url('privacy-policy.html'), target: '_blank', rel: 'noopener', text: 'privacy policy' }), '.')),
        consent('contact', 'I agree that CID may contact me by phone, email or WhatsApp about this application.'),
        consent('talentPool', 'Keep my application for future opportunities at CID.', false)));
  },
  // 9. Review
  () => renderReview(),
];

// ------------------------------------------------------------------ best works
const WORK_KINDS = [['image', 'Image or photograph', 'image'], ['video', 'Video file', 'video'], ['audio', 'Audio recording', 'audio'], ['document', 'Script or document (PDF)', 'document'], ['link', 'Link (YouTube, Vimeo, Behance, Drive…)', null]];
const WORK_CATEGORIES = ['Showreels', 'Videos', 'Photographs', 'Scripts', 'Graphic designs', 'Animations', 'Audio recordings', 'Social media content', 'Presentations', 'Advertisements', 'Short films', 'Documentaries', 'Music productions', 'Other'];

function renderWorks() {
  const max = S().fileRules.maxPortfolioEntries;
  const listEl = h('div', { class: 'works-list' });
  const add = h('button', { class: 'btn btn-outline', type: 'button' }, icon('plus'), 'Add a work');
  const count = h('p', { class: 'small muted', 'aria-live': 'polite' });
  const refresh = () => {
    listEl.replaceChildren(...form.portfolio.map((w, i) => workEditor(w, i, refresh)));
    count.textContent = `${form.portfolio.length} of ${max} works added.`;
    add.disabled = form.portfolio.length >= max;
  };
  add.addEventListener('click', () => { form.portfolio.push({ key: `w${Date.now()}`, kind: 'link', title: '', category: '', description: '', url: '', date: '', client: '', contribution: '', featured: form.portfolio.length === 0 }); dirty = true; refresh(); listEl.lastElementChild?.querySelector('select')?.focus(); });
  if (!form.portfolio.length) form.portfolio.push({ key: 'w0', kind: 'link', title: '', category: '', description: '', url: '', date: '', client: '', contribution: '', featured: true });
  refresh();
  const anchor = h('div', { class: 'works-anchor', id: 'works-anchor', tabindex: -1 });
  regs.push({ path: 'portfolio', el: anchor, wrap: h('div'), rule: {}, custom: () => (form.portfolio.some((w) => w.title && (w.kind === 'link' ? safeUrl(w.url) : files.works.has(w.key))) ? '' : 'Add at least one work with a title and a file or link.') });
  return h('div', { class: 'stack' }, anchor,
    h('p', { class: 'muted', text: `Show us your strongest work: up to ${max} items. For large videos, a YouTube, Vimeo or Google Drive link works best.` }),
    noticeEl('Files are previewed on this device only. In this prototype they are never uploaded or saved.', '', 'shield'),
    listEl, h('div', { class: 'cluster' }, add, count));
}

function workEditor(w, i, refresh) {
  const n = i + 1;
  const kindSel = selectEl(WORK_KINDS.map(([v, l]) => [v, l]), w.kind, { id: `wk-${w.key}` });
  const title = h('input', { class: 'input', type: 'text', maxlength: 120, value: w.title, id: `wt-${w.key}` });
  const cat = selectEl([['', 'Choose…'], ...WORK_CATEGORIES.map((c) => [c, c])], w.category, { id: `wc-${w.key}` });
  const desc = h('textarea', { class: 'textarea', rows: 2, maxlength: 500, id: `wd-${w.key}` }); desc.value = w.description;
  const link = h('input', { class: 'input', type: 'url', maxlength: 300, placeholder: 'https://', value: w.url, id: `wl-${w.key}`, inputmode: 'url' });
  const date = h('input', { class: 'input', type: 'month', value: w.date, id: `wdt-${w.key}` });
  const client = h('input', { class: 'input', type: 'text', maxlength: 100, value: w.client, id: `wcl-${w.key}` });
  const role = h('input', { class: 'input', type: 'text', maxlength: 100, value: w.contribution, id: `wr-${w.key}`, placeholder: 'For example: editor, DOP, writer' });
  const featured = h('input', { type: 'checkbox', id: `wf-${w.key}`, checked: w.featured });
  const fileIn = h('input', { class: 'input', type: 'file', id: `wfile-${w.key}` });
  const prev = h('div', { class: 'work-preview' });
  const linkField = field('Link to the work', link, { hint: 'Full address starting with https://' });
  const fileField = field('File', fileIn);
  const setKind = () => {
    const rule = S().fileRules[w.kind];
    linkField.hidden = w.kind !== 'link'; fileField.hidden = w.kind === 'link';
    if (rule) { fileIn.accept = rule.accept.map((x) => `.${x}`).join(','); fileField.querySelector('.hint')?.remove(); fileField.append(h('span', { class: 'hint', text: `${rule.accept.map((x) => x.toUpperCase()).join(', ')} up to ${rule.maxMB} MB.` })); }
    showPrev();
  };
  const showPrev = () => {
    const f = files.works.get(w.key);
    if (w.kind === 'link') { const u = safeUrl(w.url); prev.replaceChildren(u ? h('p', { class: 'small' }, icon('link'), ' ', h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: u })) : ''); return; }
    prev.replaceChildren(f ? h('div', { class: 'stack' }, f.el, h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => { revoke(f.url); files.works.delete(w.key); showPrev(); } }, icon('trash'), 'Remove file')) : '');
  };
  kindSel.addEventListener('change', () => { w.kind = kindSel.value; const f = files.works.get(w.key); if (f) { revoke(f.url); files.works.delete(w.key); } setKind(); });
  title.addEventListener('input', () => { w.title = title.value; dirty = true; });
  cat.addEventListener('change', () => { w.category = cat.value; });
  desc.addEventListener('input', () => { w.description = desc.value; });
  link.addEventListener('input', () => { w.url = link.value; });
  link.addEventListener('blur', () => { setFieldError(linkField, link, link.value && !safeUrl(link.value) ? 'Enter a full link starting with https://' : ''); showPrev(); });
  date.addEventListener('change', () => { w.date = date.value; });
  client.addEventListener('input', () => { w.client = client.value; });
  role.addEventListener('input', () => { w.contribution = role.value; });
  featured.addEventListener('change', () => { form.portfolio.forEach((x) => { x.featured = false; }); w.featured = featured.checked; refresh(); });
  fileIn.addEventListener('change', () => {
    const f = fileIn.files[0]; fileIn.value = '';
    if (!f) return;
    const err = checkFile(f, S().fileRules[w.kind], S().fileRules.blocked);
    if (err) { setFieldError(fileField, fileIn, err); return; }
    setFieldError(fileField, fileIn, '');
    const old = files.works.get(w.key); if (old) revoke(old.url);
    const p = previewFile(f);
    files.works.set(w.key, { file: f, url: p.url, el: p.el });
    if (!w.title) { w.title = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 120); title.value = w.title; }
    showPrev();
  });
  const move = (d) => { const j = i + d; if (j < 0 || j >= form.portfolio.length) return; [form.portfolio[i], form.portfolio[j]] = [form.portfolio[j], form.portfolio[i]]; refresh(); };
  const remove = async () => {
    if (w.title && !(await confirmDialog({ title: 'Remove this work?', text: `“${w.title}” will be removed from your application.`, confirmLabel: 'Remove', danger: true }))) return;
    const f = files.works.get(w.key); if (f) revoke(f.url); files.works.delete(w.key);
    form.portfolio.splice(i, 1); refresh();
  };
  setKind();
  return h('fieldset', { class: 'work-item card' },
    h('legend', { class: 'sr-only', text: `Work ${n}` }),
    h('div', { class: 'work-head' }, h('strong', { text: `Work ${n}` }), w.featured ? h('span', { class: 'badge badge-gold', text: 'Featured' }) : null,
      h('div', { class: 'cluster' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Move work ${n} up`, disabled: i === 0, onclick: () => move(-1) }, icon('arrow-up')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Move work ${n} down`, disabled: i === form.portfolio.length - 1, onclick: () => move(1) }, icon('arrow-down')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove work ${n}`, onclick: remove }, icon('trash')))),
    h('div', { class: 'form-grid' }, field('Type', kindSel), field('Title', title, { required: true }), field('Category', cat), field('Date (month)', date)),
    linkField, fileField, prev,
    field('Short description', desc),
    h('div', { class: 'form-grid' }, field('Client or project (optional)', client), field('Your contribution', role)),
    h('label', { class: 'check', for: featured.id }, featured, h('span', { text: 'Mark as my featured work' })));
}

// ------------------------------------------------------------------ CV
function renderCv() {
  const rule = S().fileRules.cv;
  const required = roleById(form.primaryRoleId)?.cvRequired !== false;
  const input = h('input', { class: 'input', type: 'file', id: 'cv-file', accept: rule.accept.map((x) => `.${x}`).join(',') });
  const prev = h('div', { class: 'cv-preview' });
  const wrap = field('Your CV', input, { required, hint: `PDF preferred. DOC and DOCX are accepted, up to ${rule.maxMB} MB. Macro-enabled documents are not accepted.` });
  const show = () => {
    const f = files.cv;
    prev.replaceChildren(f ? h('div', { class: 'stack' },
      h('div', { class: 'file-chip' }, icon('file-text'), h('span', {}, h('strong', { text: f.file.name }), ' · ', fmtSize(f.file.size)),
        h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => input.click() }, icon('refresh'), 'Replace'),
        h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => { revoke(f.url); files.cv = null; form.cv = null; show(); } }, icon('trash'), 'Remove')),
      f.el) : h('p', { class: 'small muted', text: 'No CV selected yet.' }));
  };
  input.addEventListener('change', () => {
    const f = input.files[0]; input.value = '';
    if (!f) return;
    const err = checkFile(f, rule, S().fileRules.blocked);
    if (err) { setFieldError(wrap, input, err); return; }
    setFieldError(wrap, input, '');
    if (files.cv) revoke(files.cv.url);
    const p = previewFile(f);
    files.cv = { file: f, url: p.url, el: p.el };
    form.cv = { name: f.name, size: f.size };
    show();
  });
  regs.push({ path: 'cv', el: input, wrap, rule: {}, custom: () => (required && !files.cv ? 'Please choose your CV file.' : '') });
  show();
  return h('div', { class: 'stack' }, wrap, prev, noticeEl('Your CV is previewed on this device only and is never uploaded or saved in this prototype.', '', 'shield'));
}

// ------------------------------------------------------------------ review
function renderReview() {
  const r = roleById(form.primaryRoleId);
  const sec = (title, idx, rows) => h('section', { class: 'review-sec card' },
    h('div', { class: 'review-head' }, h('h3', { class: 'h4', text: title }), h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => go(idx) }, icon('edit'), 'Edit', h('span', { class: 'sr-only', text: ` ${title}` }))),
    h('dl', { class: 'facts' }, rows.filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: Array.isArray(v) ? v.join(', ') : String(v) })))));
  const set_ = D.questions[r?.questionSet || 'general'] || D.questions.general;
  return h('div', { class: 'stack' },
    h('p', { class: 'muted', text: 'Check everything below. You can go back to any section to make changes.' }),
    sec('Role', 0, [['Primary role', r?.name + (form.otherRole ? ` (${form.otherRole})` : '')], ['Additional roles', form.additionalRoleIds.map((id) => roleById(id)?.name)], ['Employment preference', form.employmentPreference]]),
    sec('Personal details', 1, [['Name', `${form.firstName} ${form.lastName}`], ['Email', form.email], ['Mobile', `${form.countryCode} ${form.mobile}`], ['WhatsApp', form.whatsappSame ? 'Same as mobile' : form.whatsapp], ['Location', [form.location.city, form.location.district, form.location.state, form.location.country].filter(Boolean).join(', ')], ['Preferred location', form.preferredLocation], ['Relocate', form.relocate], ['Languages', form.languages], ['Photo', files.photo ? files.photo.file.name : 'Not added']]),
    sec('Professional details', 2, [['Designation', form.designation], ['Experience', S().experienceLevels.find((l) => l.id === form.experienceLevel)?.label], ['Years', form.years], ['Status', form.employmentStatus], ['Organisation', form.organization], ['Education', form.education], ['Certifications', form.certifications], ['Skills', form.skills], ['Software', form.software], ['Equipment', form.equipment], ['Summary', form.summary], ['Availability', form.availability], ['Notice period', form.noticePeriod], ['Expected compensation', form.expectedCompensation]]),
    sec('Role questions', 3, set_.questions.map((q) => [q.label, form.roleAnswers[q.id]])),
    sec('Best works', 4, form.portfolio.filter((w) => w.title).map((w, i) => [`Work ${i + 1}${w.featured ? ' (featured)' : ''}`, `${w.title} · ${w.kind === 'link' ? safeUrl(w.url) || 'no link' : files.works.get(w.key)?.file.name || 'no file'}`])),
    sec('Social links', 5, Object.entries(form.social).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v])),
    sec('CV', 6, [['File', files.cv ? `${files.cv.file.name} (${fmtSize(files.cv.file.size)})` : 'Not added']]),
    sec('Final questions', 7, [['Why CID', form.why], ['Suitability', form.suitability], ['Heard from', form.heardFrom], ['Referral', form.referral], ['Comments', form.comments], ['Future opportunities', form.consents.talentPool ? 'Yes' : 'No']]),
    noticeEl('Submitting creates a simulated application in this browser only. Your personal details and files are replaced with synthetic placeholders and nothing is sent to CID.', 'warning', 'shield'));
}

// ------------------------------------------------------------------ duplicate check + submit
async function duplicateCheck() {
  try {
    const { candidates } = await load('candidates');
    const e = form.email.trim().toLowerCase();
    const dup = candidates.find((c) => c.email.toLowerCase() === e && c.primaryRoleId === form.primaryRoleId);
    if (dup) toast('An application with this email for the same role already exists in this demo. You can still continue; the recruitment team will see it flagged.', 'warning');
  } catch { /* offline: skip */ }
}

async function submit() {
  if (!navigator.onLine) { toast('You are offline. Applications cannot be submitted until you are back online.', 'error'); return; }
  const { campaigns } = await load('campaigns');
  if (campaignStatus(campaigns[0]) !== 'open') { toast('Applications have just closed. Your application was not submitted.', 'error'); setTimeout(() => location.assign(url('application-closed.html')), 1500); return; }
  for (const i of [0, 1, 2, 3, 4, 6, 7]) { // re-validate every step before submitting
    step = i; regs = []; STEP_RENDER[i]();
    const bad = regs.find((r) => (r.custom ? r.custom() : check(get(r.path), { label: r.rule.label, ...r.rule }, { code: form.countryCode })));
    if (bad) { go(i); setTimeout(validateStep, 50); toast('Some details need attention before you submit.', 'warning'); return; }
  }
  step = 8;
  const btn = $('.form-nav .btn-primary');
  if (btn) { btn.disabled = true; btn.replaceChildren(h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Submitting…'); }
  const payload = {
    ...form,
    whatsapp: form.whatsappSame ? form.mobile : form.whatsapp,
    years: Number(form.years) || 0,
    social: Object.fromEntries(Object.entries(form.social).map(([k, v]) => [k, safeUrl(v)])),
    portfolio: form.portfolio.filter((w) => w.title).map((w) => {
      const f = files.works.get(w.key);
      const kind = w.kind === 'document' ? 'pdf' : w.kind;
      return { kind, category: w.category || 'Other', title: cleanText(w.title, 120), description: cleanText(w.description, 500), url: w.kind === 'link' ? safeUrl(w.url) : '', fileName: f?.file.name || '', size: f?.file.size || 0, featured: !!w.featured, date: w.date, client: cleanText(w.client, 100), contribution: cleanText(w.contribution, 100) };
    }),
  };
  delete payload.whatsappSame;
  try {
    const { submitApplication } = await import('./service.js');
    const c = await submitApplication(payload, { samplePersona: usedSample && form.email === SAMPLE.email });
    sessionStorage.setItem('cid-last-application', JSON.stringify({ ref: c.ref, roleId: c.primaryRoleId, at: c.appliedAt, works: payload.portfolio.length, cv: !!form.cv, anonymised: c.anonymised }));
    clearDraft();
    dirty = false;
    files.works.forEach((f) => revoke(f.url)); if (files.cv) revoke(files.cv.url); if (files.photo) revoke(files.photo.url);
    location.assign(url('application-success.html'));
  } catch (err) {
    console.error(err);
    toast('Your application could not be saved. Please try again.', 'error');
    if (btn) { btn.disabled = false; btn.replaceChildren(icon('send'), 'Submit Application'); }
  }
}

// ------------------------------------------------------------------ sample persona (fictional)
const SAMPLE = {
  firstName: 'Sample', lastName: 'Candidate', email: 'sample.candidate@example.com', countryCode: '+91', mobile: '00000 12345', whatsappSame: true, whatsapp: '',
  location: { city: 'Kochi', district: 'Ernakulam', state: 'Kerala', country: 'India' }, preferredLocation: 'Kochi', relocate: 'Maybe', languages: ['Malayalam', 'English'],
  designation: 'Freelance video editor', experienceLevel: '3-5', years: '4', employmentStatus: 'Freelancer', organization: 'Freelance', education: 'BA Visual Communication', certifications: '',
  skills: ['Video editing', 'Colour grading', 'Storytelling'], software: ['Adobe Premiere Pro', 'DaVinci Resolve'], equipment: [], previousProjects: 'Brand films for local restaurants and a weekly food vlog (fictional).',
  summary: 'Fictional sample candidate used to demonstrate the CID application form. Edits short-form and long-form content with a focus on food and lifestyle.',
  availability: 'Within 1 month', noticePeriod: '', expectedCompensation: 'Negotiable', why: 'Sample answer: I want to grow with a new media company.', suitability: 'Sample answer: my reels show fast-paced, story-driven editing.',
  heardFrom: 'Instagram', referral: '', comments: '', consents: { accurate: true, permission: true, privacy: true, contact: true, talentPool: true },
  social: { instagram: 'https://example.com/instagram/sample.candidate', youtube: 'https://example.com/youtube/sample.candidate', linkedin: '', behance: '', facebook: '', x: '', tiktok: '', vimeo: '', website: '' },
};

async function fileFrom(path, name, type) {
  const res = await fetch(url(path));
  return new File([await res.blob()], name, { type });
}

async function fillSample() {
  const roleId = form.primaryRoleId && roleById(form.primaryRoleId) ? form.primaryRoleId : 'video-editor';
  const r = roleById(roleId);
  Object.assign(form, structuredClone(SAMPLE), { primaryRoleId: roleId, additionalRoleIds: ['reel-editor'].filter((x) => x !== roleId && roleById(x)), employmentPreference: ['Full-time', 'Freelance'] });
  const qs = (D.questions[r.questionSet] || D.questions.general).questions;
  form.roleAnswers = Object.fromEntries(qs.map((q) => [q.id, q.type === 'checkboxes' ? q.options.slice(0, 2) : q.type === 'select' ? q.options[Math.min(2, q.options.length - 1)] : q.type === 'url' ? 'https://example.com/sample-showreel' : q.type === 'number' ? '1000' : 'Sample answer for demonstration.']));
  try {
    const [vid, img, cv] = await Promise.all([
      fileFrom('assets/sample-portfolios/editing-reel.mp4', 'sample-editing-reel.mp4', 'video/mp4'),
      fileFrom('assets/photos/edit-suite-md.jpg', 'sample-edit-suite.jpg', 'image/jpeg'),
      fileFrom('assets/sample-cvs/c001.pdf', 'Sample-Candidate-CV.pdf', 'application/pdf')]);
    files.works.forEach((f) => revoke(f.url)); files.works.clear();
    form.portfolio = [
      { key: 's1', kind: 'video', title: 'Sample editing reel', category: 'Showreels', description: 'Synthetic sample reel.', url: '', date: '', client: 'Personal project', contribution: 'Editor', featured: true },
      { key: 's2', kind: 'image', title: 'Sample edit suite still', category: 'Photographs', description: 'Illustrative stock photograph.', url: '', date: '', client: '', contribution: 'Photographer', featured: false },
      { key: 's3', kind: 'link', title: 'Sample online portfolio', category: 'Other', description: '', url: 'https://example.com/portfolio/sample-candidate', date: '', client: '', contribution: 'Editor', featured: false }];
    for (const [k, f] of [['s1', vid], ['s2', img]]) { const p = previewFile(f); files.works.set(k, { file: f, url: p.url, el: p.el }); }
    if (files.cv) revoke(files.cv.url);
    const p = previewFile(cv); files.cv = { file: cv, url: p.url, el: p.el }; form.cv = { name: cv.name, size: cv.size };
  } catch { toast('Sample files could not be loaded; the text fields were filled.', 'warning'); }
  usedSample = true; dirty = true;
  toast('Sample candidate loaded. Step through the form or jump to Review.', 'info');
  go(8);
}

export { kindOf };
