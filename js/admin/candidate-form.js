// Add / edit candidate (admin/candidate-form.html, ?id=<id> to edit).
// Synthetic data only: whatever is typed is stored in this browser (IndexedDB). Real CV files are never
// stored; a local file can be previewed in memory, but the saved record always points to a bundled sample.
import { h, icon, params, uid, today } from '../dom.js';
import { svc, adminUrl, detailsUrl, pageHead, readOnlyNote } from './common.js';
import { toast, attempt, confirmDialog, field, selectEl, noticeEl, emptyState } from '../ui.js';
import { check, setFieldError } from '../validation.js';
import { checkFile, fileExt } from '../security.js';
import { previewFile, revoke } from '../file-preview.js';

// Bundled synthetic sample CVs (assets/sample-cvs/).
const SAMPLE_PDFS = ['c001', 'c002', 'c003', 'c004', 'c007', 'c008', 'c009', 'c010', 'c011', 'c012', 'c013', 'c014', 'c015', 'c016', 'c017', 'c019', 'c020',
  'c021', 'c022', 'c023', 'c024', 'c025', 'c026', 'c027', 'c029', 'c030', 'c032', 'c033', 'c034', 'c035', 'c036', 'c037', 'c038', 'c039', 'c040', 'c041',
  'c042', 'c043', 'c045', 'c046', 'c047', 'c048', 'c049', 'c051', 'c052', 'c053', 'c054', 'c055', 'c056', 'c058', 'c059', 'c060', 'c061', 'c062', 'c063', 'c064'];
const SAMPLE_CVS = [...SAMPLE_PDFS.map((n) => [`assets/sample-cvs/${n}.pdf`, `Synthetic sample CV ${n.toUpperCase()} (PDF)`]), ['assets/sample-cvs/sample-cv.docx', 'Synthetic sample CV (Word DOCX)']];
const COUNTRY_CODES = [['+91', '+91 India'], ['+971', '+971 UAE'], ['+966', '+966 Saudi Arabia'], ['+974', '+974 Qatar'], ['+968', '+968 Oman'], ['+965', '+965 Kuwait'], ['+44', '+44 UK'], ['+1', '+1 USA / Canada'], ['+61', '+61 Australia'], ['+65', '+65 Singapore']];
const SOCIAL = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['behance', 'Behance'], ['website', 'Website']];
const PORTFOLIO_CATEGORIES = ['External portfolio links', 'Showreels', 'Videos', 'Photographs', 'Graphic designs', 'Audio recordings', 'Scripts', 'Social media content', 'Other'];

const splitList = (v) => [...new Set(String(v || '').split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 30);
const slug = (s) => String(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Candidate';

export async function init({ view }) {
  const id = params().get('id') || '';
  const existing = id ? svc.candidate(id) : null;
  if (id && !existing) {
    view.replaceChildren(pageHead('Edit candidate'), emptyState({
      iconName: 'search', title: 'Candidate not found', text: 'This record may have been deleted, or the demo data was reset.',
      action: h('a', { class: 'btn btn-primary', href: adminUrl('candidates.html') }, icon('chevron-left'), 'Back to all candidates'),
    }));
    return;
  }
  const editing = !!existing;
  const c = existing || {};
  const s = svc.settings();
  const canEdit = svc.can('candidates');
  const canStatus = svc.can('status');
  if (editing) document.title = `Edit ${c.name} | CID Recruitment`;

  let dirty = false; // unsaved changes (beforeunload warning)
  let dupAcknowledged = false; // admin chose to continue despite a possible duplicate
  // Registry of controls so validation, the error summary and save can find them.
  const F = {};
  const wrap = {};
  const fld = (key, label, control, opts = {}) => {
    control.id = control.id || `cf-${key}`;
    if (!control.name) control.name = key;
    F[key] = control;
    wrap[key] = field(label, control, opts);
    return wrap[key];
  };
  const input = (value, attrs = {}) => { const el = h('input', { class: 'input', type: 'text', ...attrs }); el.value = value ?? ''; return el; };
  const textarea = (value, attrs = {}) => { const el = h('textarea', { class: 'textarea', rows: 3, ...attrs }); el.value = value ?? ''; return el; };
  const checks = (name, legend, options, selected = [], hint) => {
    const boxes = options.map(([v, l]) => h('input', { type: 'checkbox', name, value: v, checked: selected.includes(v) }));
    const fs = h('fieldset', { class: 'check-group cf-checks' }, h('legend', { text: legend }), hint ? h('p', { class: 'xs subtle', text: hint }) : null,
      h('div', { class: 'check-options' }, boxes.map((b, i) => h('label', { class: 'check' }, b, options[i][1]))));
    return { el: fs, values: () => boxes.filter((b) => b.checked).map((b) => b.value), boxes };
  };
  const sectionEl = (sid, title, intro, ...children) => h('section', { class: 'card panel cf-section', 'aria-labelledby': `cf-h-${sid}` },
    h('h2', { id: `cf-h-${sid}`, text: title }), intro ? h('p', { class: 'small muted', text: intro }) : null, ...children);

  // ---- personal
  const codeSel = selectEl(COUNTRY_CODES, c.countryCode || s.phoneDefaultCode || '+91', { 'aria-label': 'Country code', class: 'select cf-code' });
  F.countryCode = codeSel;
  const mobile = input(c.mobile, { type: 'tel', autocomplete: 'off', inputmode: 'tel', maxlength: 20 });
  const personal = sectionEl('personal', 'Personal details', null,
    h('div', { class: 'form-grid' },
      fld('firstName', 'First name', input(c.firstName, { maxlength: 60, autocomplete: 'off' }), { required: true }),
      fld('lastName', 'Last name', input(c.lastName, { maxlength: 60, autocomplete: 'off' }), { required: true }),
      fld('email', 'Email', input(c.email, { type: 'email', maxlength: 120, autocomplete: 'off', placeholder: 'name@example.com' }), { required: true, hint: 'Use an example.com address for demonstration records.' }),
      fld('mobile', 'Mobile', mobile, { required: true, hint: 'Synthetic numbers such as 00000 12345 are accepted.' }),
      fld('whatsapp', 'WhatsApp (optional)', input(c.whatsapp, { type: 'tel', autocomplete: 'off', inputmode: 'tel', maxlength: 20 }), { hint: 'Leave blank if it is the same as the mobile number.' })));
  // Put the country code select next to the mobile input inside its field.
  wrap.mobile.insertBefore(codeSel, mobile);
  wrap.mobile.classList.add('phone-field');

  // ---- location
  const relocate = selectEl([['', 'Not specified'], 'Yes', 'Maybe', 'No'], c.relocate || '');
  const locationSec = sectionEl('location', 'Location', null,
    h('div', { class: 'form-grid' },
      fld('city', 'City', input(c.location?.city, { maxlength: 60 }), { required: true }),
      fld('district', 'District', input(c.location?.district, { maxlength: 60 })),
      fld('state', 'State', input(c.location?.state, { maxlength: 60 })),
      fld('country', 'Country', input(c.location?.country || 'India', { maxlength: 60 })),
      fld('preferredLocation', 'Preferred work location', input(c.preferredLocation, { maxlength: 80, placeholder: 'For example: Kochi, Remote, Open' })),
      fld('relocate', 'Willing to relocate', relocate)));

  // ---- role
  const allRoles = svc.roles({ includeArchived: true }).filter((r) => !r.archived || r.id === c.primaryRoleId || (c.additionalRoleIds || []).includes(r.id));
  const roleSel = h('select', { class: 'select' }, h('option', { value: '', text: 'Choose a role…' }),
    svc.categories().map((cat) => {
      const rs = allRoles.filter((r) => r.categoryId === cat.id);
      return rs.length ? h('optgroup', { label: cat.name }, rs.map((r) => h('option', { value: r.id, text: r.archived ? `${r.name} (archived)` : r.name, selected: r.id === c.primaryRoleId }))) : null;
    }),
    allRoles.filter((r) => !svc.categories().some((cat) => cat.id === r.categoryId)).map((r) => h('option', { value: r.id, text: r.name, selected: r.id === c.primaryRoleId })));
  const extraRoles = checks('additionalRoleIds', 'Additional roles (optional)', allRoles.map((r) => [r.id, r.name]), c.additionalRoleIds || [], 'The primary role is ignored here if also ticked.');
  const empPref = checks('employmentPreference', 'Employment preference', s.employmentPreferences.map((x) => [x, x]), c.employmentPreference || []);
  const roleSection = sectionEl('role', 'Role', null,
    fld('primaryRoleId', 'Primary role', roleSel, { required: true }),
    h('details', { class: 'cf-more', open: (c.additionalRoleIds || []).length > 0 }, h('summary', { text: 'Additional roles' }), extraRoles.el),
    empPref.el);

  // ---- professional
  const listHint = 'Separate items with commas.';
  const skillsDl = h('datalist', { id: 'cf-skill-suggestions' }, s.skillSuggestions.map((x) => h('option', { value: x })));
  const professional = sectionEl('professional', 'Professional details', null,
    h('div', { class: 'form-grid' },
      fld('designation', 'Designation', input(c.designation, { maxlength: 80 })),
      fld('experienceLevel', 'Experience level', selectEl(s.experienceLevels.map((l) => [l.id, l.label]), c.experienceLevel || 'fresher')),
      fld('years', 'Years of experience', input(c.years ?? 0, { type: 'number', min: 0, max: 50, step: 1, inputmode: 'numeric' })),
      fld('employmentStatus', 'Employment status', selectEl([['', 'Not specified'], ...s.employmentStatuses], c.employmentStatus || '')),
      fld('organization', 'Current organisation', input(c.organization, { maxlength: 100 })),
      fld('education', 'Education', input(c.education, { maxlength: 120 })),
      fld('certifications', 'Certifications', input(c.certifications, { maxlength: 200 })),
      fld('availability', 'Availability', selectEl([['', 'Not specified'], ...s.availability], c.availability || '')),
      fld('noticePeriod', 'Notice period', input(c.noticePeriod, { maxlength: 40, placeholder: 'For example: 30 days' }))),
    fld('skills', 'Skills', input((c.skills || []).join(', '), { maxlength: 600 }), { hint: `${listHint} Suggestions include ${s.skillSuggestions.slice(0, 4).join(', ')}.` }),
    fld('software', 'Software', input((c.software || []).join(', '), { maxlength: 600 }), { hint: listHint }),
    fld('equipment', 'Equipment', input((c.equipment || []).join(', '), { maxlength: 600 }), { hint: listHint }),
    fld('summary', 'Profile summary', textarea(c.summary, { rows: 4, maxlength: 1200 }), { hint: 'Up to 1,200 characters.' }),
    skillsDl);

  // ---- social links
  const social = sectionEl('social', 'Social links', 'Optional. Each link must start with https://.',
    h('div', { class: 'form-grid' }, SOCIAL.map(([k, label]) => fld(`social_${k}`, label, input(c.social?.[k], { type: 'url', maxlength: 300, placeholder: 'https://example.com/…', inputmode: 'url' })))));

  // ---- recruitment
  const sources = s.sources.includes(c.source) || !c.source ? s.sources : [...s.sources, c.source];
  const statusOpts = s.statuses.filter((x) => x.id !== 'archived').map((x) => [x.id, x.label]);
  const statusCtl = selectEl(statusOpts, c.status || 'new', { disabled: editing && !canStatus });
  const recruitment = sectionEl('recruitment', 'Recruitment', null,
    h('div', { class: 'form-grid' },
      fld('source', 'Source', selectEl(sources, c.source || 'Added manually')),
      fld('status', 'Status', statusCtl, { hint: editing ? 'Changing the status here adds an entry to the status history.' : '' }),
      fld('reviewerId', 'Reviewer', selectEl([['', 'Unassigned'], ...s.reviewers.map((r) => [r.id, r.name])], c.reviewerId || '')),
      fld('tags', 'Tags', input((c.tags || []).join(', '), { maxlength: 400, list: 'cf-tag-suggestions' }), { hint: `${listHint} For example: ${s.tagSuggestions.slice(0, 3).join(', ')}.` })),
    h('datalist', { id: 'cf-tag-suggestions' }, s.tagSuggestions.map((x) => h('option', { value: x }))));

  // ---- portfolio links (kind 'link' only; uploaded media are not part of the manual form)
  const keptWorks = (c.portfolio || []).filter((w) => w.kind !== 'link');
  const linkRows = [];
  const linkList = h('ol', { class: 'cf-links' });
  const linkCount = h('p', { class: 'xs subtle', 'aria-live': 'polite' });
  const renumber = () => {
    linkRows.forEach((r, i) => { r.legend.textContent = `Link ${i + 1}`; r.remove.setAttribute('aria-label', `Remove link ${i + 1}`); });
    linkCount.textContent = `${linkRows.length} link${linkRows.length === 1 ? '' : 's'}${keptWorks.length ? ` · ${keptWorks.length} uploaded sample item(s) kept unchanged` : ''}`;
  };
  const addLinkRow = (w = {}, focus = false) => {
    const key = uid('pl');
    const title = input(w.title, { maxlength: 120 });
    const urlIn = input(w.url, { type: 'url', maxlength: 300, placeholder: 'https://', inputmode: 'url' });
    const cat = selectEl(PORTFOLIO_CATEGORIES.includes(w.category) || !w.category ? PORTFOLIO_CATEGORIES : [...PORTFOLIO_CATEGORIES, w.category], w.category || 'External portfolio links');
    const legend = h('legend');
    const remove = h('button', { class: 'btn btn-xs btn-ghost', type: 'button' }, icon('trash'), 'Remove');
    const row = { key, w, title, urlIn, cat, legend, remove, wraps: {} };
    row.wraps.title = field('Title', title, { required: true, id: `${key}-t` });
    row.wraps.url = field('Link', urlIn, { required: true, id: `${key}-u` });
    const li = h('li', {}, h('fieldset', { class: 'cf-link' }, legend,
      h('div', { class: 'cf-link-grid' }, row.wraps.title, row.wraps.url, field('Category', cat, { id: `${key}-c` })), remove));
    remove.addEventListener('click', () => {
      const i = linkRows.indexOf(row);
      linkRows.splice(i, 1); li.remove(); renumber(); dirty = true;
      (linkRows[i]?.title || linkRows[i - 1]?.title || addLinkBtn).focus();
    });
    row.li = li;
    linkRows.push(row); linkList.append(li); renumber();
    if (focus) title.focus();
  };
  const addLinkBtn = h('button', { class: 'btn btn-sm btn-outline', type: 'button' }, icon('plus'), 'Add portfolio link');
  addLinkBtn.addEventListener('click', () => {
    if (linkRows.length + keptWorks.length >= (s.fileRules?.maxPortfolioEntries || 10)) { toast(`Up to ${s.fileRules?.maxPortfolioEntries || 10} portfolio items.`, 'warning'); return; }
    addLinkRow({}, true); dirty = true;
  });
  (c.portfolio || []).filter((w) => w.kind === 'link').forEach((w) => addLinkRow(w));
  const portfolio = sectionEl('portfolio', 'Portfolio links', 'Links are stored as text and shown as safe external links, never embedded.', linkCount, linkList, addLinkBtn);

  // ---- CV
  const cvSel = selectEl([['', 'No CV'], ...SAMPLE_CVS], c.cv?.file || '');
  const cvFile = h('input', { type: 'file', class: 'input', accept: '.pdf,.doc,.docx' });
  const cvPreview = h('div', { class: 'cf-cv-preview', 'aria-live': 'polite' });
  let previewUrl = null;
  cvFile.addEventListener('change', () => {
    revoke(previewUrl); previewUrl = null; cvPreview.replaceChildren();
    const file = cvFile.files?.[0];
    if (!file) return;
    const err = checkFile(file, s.fileRules?.cv || { maxMB: 10, accept: ['pdf', 'doc', 'docx'] }, s.fileRules?.blocked || []);
    if (err) { setFieldError(wrap.cvFile, cvFile, err); return; }
    setFieldError(wrap.cvFile, cvFile, '');
    const p = previewFile(file);
    previewUrl = p.url;
    cvPreview.replaceChildren(noticeEl('Preview only: this file stays in memory on this page and is not saved. The record keeps the synthetic sample CV chosen above.', 'warning', 'shield'), p.el);
    if (!cvSel.value) cvSel.value = fileExt(file.name) === 'pdf' ? SAMPLE_CVS[0][0] : 'assets/sample-cvs/sample-cv.docx';
  });
  const cvSection = sectionEl('cv', 'CV', 'Real files are not stored in this prototype. Choose one of the bundled synthetic sample CVs to attach to the record.',
    fld('cv', 'CV to attach', cvSel),
    fld('cvFile', 'Preview a local file (optional, not saved)', cvFile, { hint: 'PDF, DOC or DOCX, up to 10 MB. Nothing is uploaded or stored; Word files cannot be previewed.' }),
    cvPreview);

  // ---- form shell
  const summaryEl = h('div', { class: 'error-summary', tabindex: -1, role: 'alert', hidden: true });
  const dupEl = h('div', { class: 'cf-dup', hidden: true });
  const saveBtn = h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check'), editing ? 'Save changes' : 'Add candidate');
  const cancelBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
  const fs = h('fieldset', { class: 'cf-fieldset', disabled: !canEdit },
    h('legend', { class: 'sr-only', text: editing ? `Edit ${c.name}` : 'New candidate' }),
    personal, locationSec, roleSection, professional, social, recruitment, portfolio, cvSection);
  const form = h('form', { class: 'cf-form', novalidate: true },
    summaryEl, dupEl, fs,
    h('div', { class: 'cf-bar' }, h('p', { class: 'xs subtle', text: 'Fields marked * are required.' }), h('div', { class: 'cluster' }, cancelBtn, h('span', {}, saveBtn))));
  if (!canEdit) saveBtn.disabled = true;

  view.replaceChildren(
    pageHead(editing ? `Edit ${c.name}` : 'Add candidate', editing ? `${c.ref} · synthetic demonstration record` : 'Create a synthetic candidate record manually.',
      [h('a', { class: 'btn btn-sm btn-ghost', href: editing ? detailsUrl(c.id) : adminUrl('candidates.html') }, icon('chevron-left'), editing ? 'Back to profile' : 'All candidates')]),
    h('div', { class: 'notice warning cf-notice', role: 'note' }, icon('shield'),
      h('div', {}, h('strong', { text: 'Enter synthetic data only. ' }), 'This demo stores what you type in this browser (IndexedDB). Never enter a real person’s details.')),
    canEdit ? null : (readOnlyNote() || noticeEl('Your demo role cannot add or edit candidates, so this form is read-only. Switch role in the top bar to try it.', '', 'eye')),
    form);

  // ---- dirty tracking
  form.addEventListener('input', () => { dirty = true; });
  form.addEventListener('change', () => { dirty = true; });
  const onBeforeUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onBeforeUnload);
  const leave = (href) => { dirty = false; removeEventListener('beforeunload', onBeforeUnload); location.href = href; };
  cancelBtn.addEventListener('click', async () => {
    if (dirty && !(await confirmDialog({ title: 'Discard changes?', text: 'Your unsaved changes will be lost.', confirmLabel: 'Discard changes', danger: true }))) return;
    leave(editing ? detailsUrl(c.id) : adminUrl('candidates.html'));
  });
  // Changing the email or mobile needs a fresh duplicate check.
  [F.email, F.mobile].forEach((el) => el.addEventListener('input', () => { dupAcknowledged = false; dupEl.hidden = true; }));

  // ---- validation
  const RULES = {
    firstName: { required: true, type: 'name', label: 'First name' },
    lastName: { required: true, type: 'name', label: 'Last name' },
    email: { required: true, type: 'email', label: 'Email' },
    mobile: { required: true, type: 'phone', label: 'Mobile' },
    whatsapp: { type: 'phone', label: 'WhatsApp' },
    city: { required: true, maxLength: 60, label: 'City' },
    primaryRoleId: { required: true, label: 'Primary role' },
    years: { type: 'number', min: 0, max: 50, label: 'Years of experience' },
    summary: { maxLength: 1200, label: 'Profile summary' },
    ...Object.fromEntries(SOCIAL.map(([k, label]) => [`social_${k}`, { type: 'url', label }])),
  };
  const validate = () => {
    const errors = [];
    const ctx = { code: F.countryCode.value };
    for (const [key, rule] of Object.entries(RULES)) {
      let msg = check(F[key].value, rule, ctx);
      if (!msg && rule.type === 'url' && F[key].value.trim() && !/^https:\/\//i.test(F[key].value.trim())) msg = 'Enter a full link starting with https://';
      setFieldError(wrap[key], F[key], msg);
      if (msg) errors.push([F[key], `${rule.label}: ${msg}`]);
    }
    linkRows.forEach((r, i) => {
      const tMsg = check(r.title.value, { required: true, maxLength: 120, label: 'Title' });
      let uMsg = check(r.urlIn.value, { required: true, type: 'url', label: 'Link' });
      if (!uMsg && !/^https:\/\//i.test(r.urlIn.value.trim())) uMsg = 'Enter a full link starting with https://';
      setFieldError(r.wraps.title, r.title, tMsg);
      setFieldError(r.wraps.url, r.urlIn, uMsg);
      if (tMsg) errors.push([r.title, `Portfolio link ${i + 1} title: ${tMsg}`]);
      if (uMsg) errors.push([r.urlIn, `Portfolio link ${i + 1}: ${uMsg}`]);
    });
    return errors;
  };
  const showSummary = (errors) => {
    if (!errors.length) { summaryEl.hidden = true; summaryEl.replaceChildren(); return; }
    summaryEl.replaceChildren(
      h('h2', { text: `There ${errors.length === 1 ? 'is 1 problem' : `are ${errors.length} problems`} with the form` }),
      h('ul', {}, errors.map(([ctl, msg]) => h('li', {}, h('a', { href: `#${ctl.id}`, text: msg, onclick: (e) => { e.preventDefault(); ctl.focus(); ctl.scrollIntoView?.({ block: 'center' }); } })))));
    summaryEl.hidden = false;
    summaryEl.focus();
  };

  // ---- duplicate check (policy "flag": warn, link to the record, allow continuing)
  const duplicateCheck = () => {
    if (dupAcknowledged) return true;
    const dups = svc.findDuplicates({ email: F.email.value, mobile: F.mobile.value }, editing ? c.id : undefined);
    if (!dups.length) { dupEl.hidden = true; return true; }
    const block = s.duplicatePolicy === 'block';
    const go = h('button', { class: 'btn btn-sm btn-outline', type: 'button' }, 'Save anyway');
    go.addEventListener('click', () => { dupAcknowledged = true; form.requestSubmit(saveBtn); });
    dupEl.replaceChildren(h('div', { class: 'notice warning', role: 'alert' }, icon('alert'),
      h('div', { class: 'stack' },
        h('p', {}, h('strong', { text: 'Possible duplicate. ' }), `${dups.length === 1 ? 'A candidate' : `${dups.length} candidates`} already use this email or mobile number:`),
        h('ul', { class: 'cf-dup-list' }, dups.slice(0, 5).map((d) => h('li', {}, h('a', { href: detailsUrl(d.id), target: '_blank', rel: 'noopener' }, `${d.name} (${d.ref})`, h('span', { class: 'sr-only', text: ' (opens in a new tab)' })), ` · ${svc.roleName(d.primaryRoleId)} · ${svc.statusLabel(d.status)}`))),
        block ? h('p', { class: 'small', text: 'Duplicate records are not allowed by the current settings.' }) : h('div', { class: 'cluster' }, h('span', { class: 'small', text: 'Duplicates are flagged, not blocked. Continue only if this is a different person.' }), go))));
    dupEl.hidden = false;
    dupEl.querySelector('[role="alert"]')?.focus?.();
    (block ? F.email : go).focus();
    return false;
  };

  // ---- collect data
  const collect = () => {
    const primaryRoleId = F.primaryRoleId.value;
    const linkWorks = linkRows.map((r, i) => ({
      featured: false, rating: null, impressive: false, notes: '', flagged: false, contribution: '', client: '', description: '', fileName: '', size: 0, date: today(),
      ...r.w,
      id: r.w.id || `${c.ref || 'new'}-${uid('l')}`, kind: 'link', title: r.title.value.trim(), url: r.urlIn.value.trim(), category: r.cat.value,
      ...(i === 0 && !keptWorks.some((w) => w.featured) && !linkRows.some((x) => x.w.featured) ? { featured: true } : {}),
    }));
    const first = F.firstName.value.trim();
    const last = F.lastName.value.trim();
    let cv = null;
    if (cvSel.value) {
      if (c.cv && c.cv.file === cvSel.value) cv = c.cv;
      else {
        const type = cvSel.value.endsWith('.pdf') ? 'pdf' : 'docx';
        cv = { file: cvSel.value, name: `${slug(first)}-${slug(last)}-CV.${type}`, type, size: 0, reviewStatus: 'Not reviewed', notes: '', placeholder: true };
      }
    }
    return {
      firstName: first, lastName: last,
      email: F.email.value.trim(), countryCode: F.countryCode.value, mobile: F.mobile.value.trim(), whatsapp: F.whatsapp.value.trim(),
      location: { ...(c.location || {}), city: F.city.value.trim(), district: F.district.value.trim(), state: F.state.value.trim(), country: F.country.value.trim() },
      preferredLocation: F.preferredLocation.value.trim(), relocate: F.relocate.value,
      primaryRoleId, additionalRoleIds: extraRoles.values().filter((r) => r !== primaryRoleId), employmentPreference: empPref.values(),
      designation: F.designation.value.trim(), experienceLevel: F.experienceLevel.value, years: Math.max(0, Math.min(50, Math.round(Number(F.years.value) || 0))),
      employmentStatus: F.employmentStatus.value, organization: F.organization.value.trim(), education: F.education.value.trim(), certifications: F.certifications.value.trim(),
      skills: splitList(F.skills.value), software: splitList(F.software.value), equipment: splitList(F.equipment.value),
      summary: F.summary.value.trim(), availability: F.availability.value, noticePeriod: F.noticePeriod.value.trim(),
      social: { ...(c.social || { facebook: '', x: '', tiktok: '', vimeo: '', extra: [] }), ...Object.fromEntries(SOCIAL.map(([k]) => [k, F[`social_${k}`].value.trim()])) },
      source: F.source.value, reviewerId: F.reviewerId.value || null, tags: splitList(F.tags.value).slice(0, 20),
      portfolio: [...keptWorks, ...linkWorks], cv,
      synthetic: true,
    };
  };

  // ---- submit
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    const errors = validate();
    showSummary(errors);
    if (errors.length) return;
    if (!duplicateCheck()) return;
    const data = collect();
    const nextStatus = F.status.value;
    saveBtn.disabled = true;
    const saved = await attempt(async () => {
      if (!editing) return svc.createCandidate({ ...data, status: nextStatus }, { source: data.source });
      const updated = await svc.updateCandidate(c.id, data, 'Profile edited in the candidate form');
      if (nextStatus !== c.status && canStatus) await svc.setStatus(c.id, nextStatus, 'Changed in the candidate form');
      return updated;
    }, editing ? 'Candidate updated.' : 'Candidate added.');
    saveBtn.disabled = false;
    if (saved) leave(detailsUrl(saved.id || c.id));
  });
}
