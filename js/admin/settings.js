// Admin: settings. Demo permissions, rating weights, tags, reviewers, application form rules, public content,
// data management and production notes. Edits are stored in this browser only (demonstration).
import { h, icon, uid } from '../dom.js';
import { svc, pageHead } from './common.js';
import { field, selectEl, attempt, noticeEl, toast, badge } from '../ui.js';
import { put, load, COLLECTIONS, isMemoryOnly } from '../store.js';
import { downloadText } from '../security.js';
import { resetDemoData } from './shell.js';

const AREAS = [
  ['view', 'View candidates and reports'], ['candidates', 'Edit candidates, tags and reviewers'], ['status', 'Change status and shortlist'],
  ['notes', 'Add notes'], ['ratings', 'Rate candidates and review work'], ['lists', 'Manage candidate lists'], ['interviews', 'Schedule interviews'],
  ['communications', 'Log communications'], ['reports', 'Export reports'], ['roles', 'Manage roles'], ['campaigns', 'Manage the campaign'],
  ['settings', 'Change settings'], ['delete', 'Permanently delete candidates'], ['reset', 'Reset demo data'],
];
const roleCan = (r, area) => r.can.includes('all') || area === 'view' || r.can.includes(area);
const denied = () => new svc.PermissionError(`Your demo role (${svc.session()?.roleLabel || 'signed out'}) cannot change settings. Switch to Owner or Super Admin in the top bar.`);

async function saveSettings(patch, section) {
  const ok = await attempt(async () => {
    if (!svc.can('settings')) throw denied();
    await put('settings', { ...svc.settings(), ...patch });
    await svc.log('Settings updated', section);
  }, `${section} saved.`);
  return ok;
}
async function saveCompany(patch, section) {
  return attempt(async () => {
    if (!svc.can('settings')) throw denied();
    await put('company', { ...svc.company(), ...patch });
    await svc.log('Settings updated', section);
  }, `${section} saved (this browser only).`);
}

const card = (id, title, iconName, ...children) => h('section', { class: 'card panel st-card', 'aria-labelledby': `st-${id}-h`, id: `st-${id}` },
  h('div', { class: 'panel-head' }, h('h2', { id: `st-${id}-h`, class: 'st-title' }, icon(iconName), title)), ...children);
const tableWrap = (caption, head, rows) => h('div', { class: 'table-wrap' }, h('table', { class: 'table st-table' },
  h('caption', { class: 'sr-only', text: caption }), h('thead', {}, h('tr', {}, head)), h('tbody', {}, rows)));

export async function init({ view }) {
  const sections = [
    ['permissions', 'Demo mode & permissions', permissionsSection],
    ['rating', 'Rating criteria', ratingSection],
    ['tags', 'Tags', tagsSection],
    ['reviewers', 'Reviewers', reviewersSection],
    ['form', 'Application form', formSection],
    ['public', 'Public content', publicSection],
    ['data', 'Data management', dataSection],
    ['production', 'Production readiness', productionSection],
  ];
  const holders = Object.fromEntries(sections.map(([id]) => [id, h('div', { class: 'st-holder' })]));
  const draw = (id) => holders[id].replaceChildren(sections.find((s) => s[0] === id)[2](() => draw(id)));
  view.append(
    pageHead('Settings', 'Demonstration settings stored in this browser.'),
    svc.can('settings') ? null : noticeEl('Your demo role can view settings but not change them. Switch to Owner or Super Admin in the top bar.', 'warning', 'eye'),
    h('nav', { class: 'card st-toc', 'aria-label': 'Settings sections' }, h('ul', {}, sections.map(([id, label]) => h('li', {}, h('a', { href: `#st-${id}`, text: label }))))),
    h('div', { class: 'st-grid' }, sections.map(([id]) => holders[id])),
  );
  sections.forEach(([id]) => draw(id));
}

// ---------------------------------------------------------------- a. permissions
function permissionsSection() {
  const s = svc.session();
  const roles = svc.settings().permissionRoles;
  return card('permissions', 'Demo mode & permissions', 'shield',
    h('p', {}, 'Current demo role: ', h('strong', { text: s?.roleLabel || 'Signed out' }), s?.name ? ` (${s.name})` : ''),
    noticeEl('These roles only change what the interface allows. They are not security: everything runs in the browser, anyone can switch role, and the data is synthetic. A real system must enforce permissions on a server with proper authentication.', 'warning', 'lock'),
    tableWrap('Permissions by demo role',
      [h('th', { scope: 'col', text: 'Permission area' }), ...roles.map((r) => h('th', { scope: 'col', class: 'st-center', text: r.label }))],
      AREAS.map(([area, label]) => h('tr', {}, h('th', { scope: 'row', class: 'st-rowhead', text: label }),
        roles.map((r) => h('td', { class: 'st-center' }, roleCan(r, area) ? h('span', { class: 'st-yes', text: 'Yes' }) : [h('span', { 'aria-hidden': 'true', text: '—' }), h('span', { class: 'sr-only', text: 'No' })]))))));
}

// ---------------------------------------------------------------- b. rating criteria
function ratingSection(redraw) {
  const canEdit = svc.can('settings');
  const crit = svc.settings().ratingCriteria;
  const total = h('p', { class: 'st-total', role: 'status', 'aria-live': 'polite' });
  const save = h('button', { class: 'btn btn-primary', type: 'submit', text: 'Save weights' });
  const inputs = crit.map((k) => h('input', { class: 'input st-num', type: 'number', min: 0, max: 100, step: 1, inputmode: 'numeric', value: k.weight, disabled: !canEdit, dataset: { id: k.id } }));
  const sum = () => inputs.reduce((s, el) => s + (Number(el.value) || 0), 0);
  const update = () => {
    const t = sum(); const okTotal = t === 100 && inputs.every((el) => Number.isInteger(Number(el.value)) && Number(el.value) >= 0);
    total.replaceChildren('Total: ', h('strong', { class: 'tnum', text: `${t}` }), ' / 100 ', okTotal ? badge('Ready to save', 'success', 'check') : badge('Must total exactly 100', 'warning', 'alert'));
    save.disabled = !canEdit || !okTotal;
  };
  inputs.forEach((el) => el.addEventListener('input', update)); update();
  const form = h('form', { class: 'stack', novalidate: true },
    h('p', { class: 'small muted', text: 'Weights decide how much each criterion counts in a candidate’s average rating. Criteria that have not been rated are left out of the average, never counted as zero. Ratings support people’s decisions; nobody is selected automatically.' }),
    h('div', { class: 'st-weights' }, crit.map((k, i) => field(`${k.label} (%)`, inputs[i]))),
    total, h('div', { class: 'cluster' }, save));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (sum() !== 100) return;
    const next = crit.map((k, i) => ({ ...k, weight: Number(inputs[i].value) }));
    if (await saveSettings({ ratingCriteria: next }, 'Rating criteria')) redraw();
  });
  return card('rating', 'Rating criteria', 'star', form);
}

// ---------------------------------------------------------------- c. tags
function tagsSection(redraw) {
  const canEdit = svc.can('settings');
  let tags = [...svc.settings().tagSuggestions];
  const listEl = h('ul', { class: 'st-chips' });
  const draw = () => listEl.replaceChildren(...(tags.length ? tags.map((t, i) => h('li', { class: 'chip st-chip' }, h('span', { text: t }),
    h('button', { class: 'st-chip-x', type: 'button', disabled: !canEdit, 'aria-label': `Remove tag ${t}`, onclick: () => { tags.splice(i, 1); draw(); } }, icon('x')))) : [h('li', { class: 'small muted', text: 'No suggested tags.' })]));
  const input = h('input', { class: 'input', type: 'text', maxlength: 40, disabled: !canEdit, placeholder: 'For example: Strong Storyteller' });
  const add = h('button', { class: 'btn btn-outline', type: 'submit', disabled: !canEdit }, icon('plus'), 'Add tag');
  const addForm = h('form', { class: 'st-inline' }, field('New tag', input), add);
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim().replace(/\s+/g, ' ');
    if (!v) { input.focus(); return; }
    if (tags.some((t) => t.toLowerCase() === v.toLowerCase())) { toast('That tag already exists.', 'warning'); return; }
    if (tags.length >= 40) { toast('Up to 40 suggested tags.', 'warning'); return; }
    tags.push(v); input.value = ''; draw(); input.focus();
  });
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, text: 'Save tags' });
  save.addEventListener('click', async () => { if (await saveSettings({ tagSuggestions: tags }, 'Tags')) redraw(); });
  draw();
  return card('tags', 'Tags', 'bookmark',
    h('p', { class: 'small muted', text: 'Suggested tags offered when tagging candidates. Removing a suggestion does not remove it from candidates already tagged.' }),
    listEl, addForm, h('div', { class: 'cluster' }, save));
}

// ---------------------------------------------------------------- d. reviewers
function reviewersSection(redraw) {
  const canEdit = svc.can('settings');
  const roles = svc.settings().permissionRoles;
  let rows = svc.settings().reviewers.map((r) => ({ ...r }));
  const body = h('div', { class: 'st-reviewers' });
  const draw = () => body.replaceChildren(...(rows.length ? rows.map((r, i) => {
    const name = h('input', { class: 'input', type: 'text', maxlength: 80, value: r.name, disabled: !canEdit });
    name.addEventListener('input', () => { r.name = name.value; });
    const role = selectEl(roles.map((x) => [x.id, x.label]), r.role, { disabled: !canEdit });
    role.addEventListener('change', () => { r.role = role.value; });
    return h('div', { class: 'st-reviewer' }, field(`Reviewer ${i + 1} name`, name), field('Role', role),
      h('button', { class: 'btn btn-sm btn-ghost st-remove', type: 'button', disabled: !canEdit, 'aria-label': `Remove reviewer ${r.name || i + 1}`, onclick: () => { rows.splice(i, 1); draw(); } }, icon('trash'), 'Remove'));
  }) : [h('p', { class: 'small muted', text: 'No reviewers. Add one below.' })]));
  const add = h('button', { class: 'btn btn-outline', type: 'button', disabled: !canEdit }, icon('user-plus'), 'Add reviewer');
  add.addEventListener('click', () => { rows.push({ id: uid('r'), name: '', role: 'reviewer' }); draw(); body.querySelector('.st-reviewer:last-child input')?.focus(); });
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, text: 'Save reviewers' });
  save.addEventListener('click', async () => {
    const clean = rows.map((r) => ({ ...r, name: r.name.trim() }));
    if (clean.some((r) => !r.name)) { toast('Every reviewer needs a name.', 'warning'); [...body.querySelectorAll('input')].find((el) => !el.value.trim())?.focus(); return; }
    if (await saveSettings({ reviewers: clean }, 'Reviewers')) redraw();
  });
  draw();
  return card('reviewers', 'Reviewers', 'users',
    h('p', { class: 'small muted', text: 'People who can be assigned to review candidates. Use demo names only. Candidates assigned to a removed reviewer show as unassigned.' }),
    body, h('div', { class: 'cluster' }, add, save));
}

// ---------------------------------------------------------------- e. application form
function formSection(redraw) {
  const canEdit = svc.can('settings');
  const st = svc.settings();
  const rules = st.fileRules || {};
  const policy = st.duplicatePolicy || 'flag';
  const radio = (value, label, hint) => h('label', { class: 'st-radio' }, h('input', { type: 'radio', name: 'st-dup', value, checked: policy === value, disabled: !canEdit }), h('span', {}, h('strong', { text: label }), h('span', { class: 'xs subtle', text: hint })));
  const dup = h('fieldset', { class: 'st-fieldset' }, h('legend', { text: 'Duplicate applications (same email or mobile)' }),
    radio('flag', 'Flag for review', 'Accept the application and mark it as a possible duplicate. (Implemented in this demo.)'),
    radio('block', 'Block', 'Reject a second application. (Not implemented in this demo: saving this choice still flags.)'));
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, text: 'Save policy' });
  save.addEventListener('click', async () => { const v = dup.querySelector('input:checked')?.value || 'flag'; if (await saveSettings({ duplicatePolicy: v }, 'Application form')) redraw(); });
  const kinds = Object.entries(rules).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v));
  const KIND = { cv: 'CV', image: 'Images', document: 'Documents', audio: 'Audio', video: 'Video', photo: 'Profile photo' };
  return card('form', 'Application form', 'file-text',
    dup, h('div', { class: 'cluster' }, save),
    h('h3', { class: 'h4', text: 'File limits (read-only)' }),
    tableWrap('File upload limits', ['File type', 'Maximum size', 'Accepted formats', 'Required'].map((x) => h('th', { scope: 'col', text: x })),
      kinds.map(([k, v]) => h('tr', {}, h('th', { scope: 'row', class: 'st-rowhead', text: KIND[k] || k }), h('td', { class: 'tnum', text: `${v.maxMB} MB` }), h('td', { text: (v.accept || []).map((e) => e.toUpperCase()).join(', ') }), h('td', { text: v.required ? 'Yes' : 'No' })))),
    h('p', { class: 'small' }, h('strong', { text: 'Portfolio entries per application: ' }), String(rules.maxPortfolioEntries ?? '—')),
    h('h3', { class: 'h4', text: 'Blocked file extensions' }),
    h('ul', { class: 'tags st-blocked' }, (rules.blocked || []).map((e) => h('li', { class: 'tag', text: `.${e}` }))),
    noticeEl('These checks run in the browser only. A production system must re-check file types and sizes on the server and scan every upload for malware.', 'info', 'shield'));
}

// ---------------------------------------------------------------- f. public content
function publicSection(redraw) {
  const canEdit = svc.can('settings');
  const co = svc.company();
  let faqs = (co.faqs || []).map((x) => ({ ...x }));
  const faqEl = h('ol', { class: 'st-faqs' });
  const drawFaqs = () => faqEl.replaceChildren(...faqs.map((fq, i) => {
    const q = h('input', { class: 'input', type: 'text', maxlength: 200, value: fq.q || '', disabled: !canEdit });
    q.addEventListener('input', () => { fq.q = q.value; });
    const a = h('textarea', { class: 'textarea', rows: 3, maxlength: 1200, disabled: !canEdit }); a.value = fq.a || '';
    a.addEventListener('input', () => { fq.a = a.value; });
    const draft = h('input', { type: 'checkbox', checked: Boolean(fq.draft), disabled: !canEdit });
    draft.addEventListener('change', () => { fq.draft = draft.checked; });
    const move = (d) => { const j = i + d; [faqs[i], faqs[j]] = [faqs[j], faqs[i]]; drawFaqs(); faqEl.children[j]?.querySelector(`[data-move="${d}"]:not([disabled])`)?.focus(); };
    return h('li', { class: 'st-faq' },
      field(`Question ${i + 1}`, q), field('Answer', a),
      h('div', { class: 'st-faq-foot' },
        h('label', { class: 'check' }, draft, 'Draft – to be confirmed'),
        h('div', { class: 'cluster st-faq-actions' },
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canEdit || i === 0, dataset: { move: '-1' }, 'aria-label': `Move question ${i + 1} up`, onclick: () => move(-1) }, icon('arrow-up')),
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canEdit || i === faqs.length - 1, dataset: { move: '1' }, 'aria-label': `Move question ${i + 1} down`, onclick: () => move(1) }, icon('arrow-down')),
          h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canEdit, 'aria-label': `Remove question ${i + 1}`, onclick: () => { faqs.splice(i, 1); drawFaqs(); } }, icon('trash'), 'Remove'))));
  }));
  drawFaqs();
  const addFaq = h('button', { class: 'btn btn-outline', type: 'button', disabled: !canEdit }, icon('plus'), 'Add question');
  addFaq.addEventListener('click', () => { faqs.push({ q: '', a: '', draft: true }); drawFaqs(); faqEl.lastElementChild?.querySelector('input')?.focus(); });
  const saveFaq = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, text: 'Save FAQs' });
  saveFaq.addEventListener('click', async () => {
    const clean = faqs.map((x) => ({ ...x, q: x.q.trim(), a: x.a.trim() }));
    if (clean.some((x) => !x.q || !x.a)) { toast('Every question needs a question and an answer (or remove it).', 'warning'); return; }
    if (await saveCompany({ faqs: clean }, 'FAQs')) redraw();
  });

  // Official contact details
  const contact = co.contact || {};
  const email = h('input', { class: 'input', type: 'email', maxlength: 120, value: contact.email || '', disabled: !canEdit, autocomplete: 'off' });
  const phone = h('input', { class: 'input', type: 'tel', maxlength: 24, value: contact.phone || '', disabled: !canEdit, autocomplete: 'off' });
  const wa = h('input', { class: 'input', type: 'tel', maxlength: 24, value: contact.whatsappNumber || '', disabled: !canEdit, autocomplete: 'off' });
  const saveContact = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, text: 'Save contact details' });
  saveContact.addEventListener('click', async () => {
    const e = email.value.trim();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { email.setAttribute('aria-invalid', 'true'); toast('Enter a valid email address or leave it empty.', 'warning'); email.focus(); return; }
    const badPhone = [phone, wa].find((el) => el.value.trim() && !/^\+?[\d\s()-]{6,20}$/.test(el.value.trim()));
    if (badPhone) { badPhone.setAttribute('aria-invalid', 'true'); toast('Phone numbers may contain digits, spaces, brackets, dashes and a leading +.', 'warning'); badPhone.focus(); return; }
    [email, phone, wa].forEach((el) => el.removeAttribute('aria-invalid'));
    if (await saveCompany({ contact: { ...contact, email: e, phone: phone.value.trim(), whatsappNumber: wa.value.trim() } }, 'Official contact details')) redraw();
  });

  // Launch announcement
  const la = co.launchAnnouncement || { enabled: false, title: '', text: '' };
  const laOn = h('input', { type: 'checkbox', checked: Boolean(la.enabled), disabled: !canEdit });
  const laTitle = h('input', { class: 'input', type: 'text', maxlength: 120, value: la.title || '', disabled: !canEdit });
  const laText = h('textarea', { class: 'textarea', rows: 3, maxlength: 600, disabled: !canEdit }); laText.value = la.text || '';
  const saveLa = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canEdit, text: 'Save announcement' });
  saveLa.addEventListener('click', async () => {
    if (laOn.checked && !laTitle.value.trim()) { toast('Add a title before showing the announcement.', 'warning'); laTitle.focus(); return; }
    if (await saveCompany({ launchAnnouncement: { ...la, enabled: laOn.checked, title: laTitle.value.trim(), text: laText.value.trim() } }, 'Launch announcement')) redraw();
  });

  return card('public', 'Public content', 'globe',
    noticeEl('The public homepage is pre-rendered at build time from data/company.json, so these edits are a demonstration stored in this browser. To publish them, update data/company.json and rebuild the site.', 'info'),
    h('h3', { class: 'h4', text: 'Frequently asked questions' }),
    faqEl, h('div', { class: 'cluster' }, addFaq, saveFaq),
    h('h3', { class: 'h4', text: 'Official contact details' }),
    noticeEl('Hidden on the public site until configured — do not invent contact details. Leave a field empty until the real, confirmed detail is available.', 'warning', 'alert'),
    h('div', { class: 'form-grid' }, field('Email', email), field('Phone', phone, { hint: 'Include the country code, e.g. +91.' }), field('WhatsApp number', wa, { hint: 'Include the country code.' })),
    h('div', { class: 'cluster' }, saveContact),
    h('h3', { class: 'h4', text: 'Launch announcement' }),
    h('label', { class: 'check' }, laOn, 'Show the launch announcement on the homepage'),
    h('div', { class: 'form-grid' }, field('Title', laTitle), field('Text', laText)),
    h('div', { class: 'cluster' }, saveLa));
}

// ---------------------------------------------------------------- g. data management
function dataSection() {
  const reset = h('button', { class: 'btn btn-danger', type: 'button', disabled: !svc.can('reset') }, icon('refresh'), 'Reset demo data');
  reset.addEventListener('click', resetDemoData);
  const backup = h('button', { class: 'btn btn-outline', type: 'button', disabled: !svc.can('reports') }, icon('download'), 'Export all demo data (JSON)');
  backup.addEventListener('click', () => attempt(async () => {
    if (!svc.can('reports')) throw new svc.PermissionError('Your demo role cannot export data. Switch role in the top bar to try it.');
    const data = await load(...Object.keys(COLLECTIONS));
    const payload = { note: 'CID recruitment prototype — synthetic demonstration data only.', exportedAt: new Date().toISOString(), collections: data };
    downloadText(JSON.stringify(payload, null, 2), `cid-demo-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    const n = (data.candidates || []).length;
    await svc.logExport('Full demo data backup (JSON)', n);
  }, 'Backup downloaded.'));
  return card('data', 'Data management', 'layers',
    h('p', {}, h('strong', { text: 'Storage: ' }), isMemoryOnly() ? 'Memory only (changes are lost on reload)' : 'IndexedDB in this browser'),
    h('p', { class: 'small muted', text: 'All demo data lives only in this browser. Resetting restores the bundled synthetic records and clears every change, including simulated applications.' }),
    h('div', { class: 'cluster' }, reset, backup),
    svc.can('reset') ? null : h('p', { class: 'xs subtle', text: 'Only the Owner or Super Admin demo role can reset demo data.' }));
}

// ---------------------------------------------------------------- h. production notes
function productionSection() {
  const items = [
    'Server-side authentication and role-based access control (the demo roles here are not security).',
    'Encrypted storage for candidate data, CVs and portfolio files, with access logging.',
    'Server-side validation and malware scanning of every uploaded file.',
    'Opening and closing dates enforced by the server clock, not the browser.',
    'A tamper-resistant audit log of every view, change and export.',
    'A data retention and deletion policy, with candidate consent and requests for deletion handled.',
  ];
  return card('production', 'Production readiness', 'shield-check',
    h('p', { class: 'small muted', text: 'This prototype is a static demonstration. Before handling real candidates, a production system needs:' }),
    h('ul', { class: 'st-list' }, items.map((t) => h('li', { text: t }))));
}
