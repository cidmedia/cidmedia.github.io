// Shared building blocks for admin pages: candidate chips, status controls, contact actions, pickers.
import { h, icon } from '../dom.js';
import { url } from '../config.js';
import * as svc from '../service.js';
import { badge, avatar, modal, toast, attempt, selectEl, field, stars, confirmDialog } from '../ui.js';
import { fmtDay, fmtIST } from '../campaign.js';

export { svc };
export const adminUrl = (page, params) => url(`admin/${page}${params ? `?${new URLSearchParams(params)}` : ''}`);
export const detailsUrl = (id, tab) => adminUrl('candidate-details.html', tab ? { id, tab } : { id });

export const statusBadge = (statusId) => { const s = svc.status(statusId); return badge(s.label, s.tone); };

/** Name + role + reference, linking to the candidate's details page. */
export function personCell(c, { link = true, sub } = {}) {
  return h('div', { class: 'person' }, avatar(c.name, 'avatar-sm'),
    h('div', { class: 'person-text' },
      link ? h('a', { href: detailsUrl(c.id), class: 'person-name', text: c.name }) : h('strong', { class: 'person-name', text: c.name }),
      h('span', { class: 'xs subtle', text: sub ?? `${svc.roleName(c.primaryRoleId)} · ${c.ref}` })));
}

export const scoreEl = (c) => stars(svc.score(c), { label: 'Average rating' });

/** Status dropdown that changes status immediately (asks for a reason on rejection / hold). */
export function statusSelect(c, onDone) {
  const sel = selectEl(svc.settings().statuses.filter((s) => s.id !== 'archived').map((s) => [s.id, s.label]), c.status, { 'aria-label': `Status for ${c.name}`, class: 'select select-sm' });
  sel.disabled = !svc.can('status');
  sel.addEventListener('change', async () => {
    const to = sel.value;
    let reason = '';
    if (['rejected', 'on-hold', 'withdrawn'].includes(to)) {
      const { promptDialog } = await import('../ui.js');
      reason = await promptDialog({ title: `Mark as ${svc.statusLabel(to)}`, label: 'Reason (optional, internal only)', confirmLabel: 'Save status' });
      if (reason === null) { sel.value = c.status; return; }
    }
    const ok = await attempt(() => svc.setStatus(c.id, to, reason), `${c.name}: ${svc.statusLabel(to)}`);
    if (!ok) { sel.value = c.status; return; }
    onDone?.();
  });
  return sel;
}

/** Shortlist toggle button. */
export function shortlistButton(c, onDone, { small = true } = {}) {
  const on = c.shortlisted;
  const btn = h('button', { class: `btn ${small ? 'btn-sm' : ''} ${on ? 'btn-outline is-active' : 'btn-ghost'}`, type: 'button', 'aria-pressed': String(on), disabled: !svc.can('status') },
    icon('bookmark'), on ? 'Shortlisted' : 'Shortlist');
  btn.addEventListener('click', async () => { if (await attempt(() => svc.setShortlisted(c.id, !on), on ? 'Removed from shortlist.' : 'Added to shortlist.')) onDone?.(); });
  return btn;
}

/** Comparison tray state (sessionStorage, up to four candidate ids). */
const CMP = 'cid-compare';
export const compareIds = () => { try { return JSON.parse(sessionStorage.getItem(CMP) || '[]'); } catch { return []; } };
export function toggleCompare(id) {
  const ids = compareIds();
  const i = ids.indexOf(id);
  if (i >= 0) ids.splice(i, 1);
  else if (ids.length >= 4) { toast('You can compare up to four candidates.', 'warning'); return false; }
  else ids.push(id);
  sessionStorage.setItem(CMP, JSON.stringify(ids));
  document.dispatchEvent(new CustomEvent('cid:compare'));
  return true;
}
export function setCompare(ids) { sessionStorage.setItem(CMP, JSON.stringify(ids.slice(0, 4))); document.dispatchEvent(new CustomEvent('cid:compare')); }

/** Dialog to add candidates to an existing or new list. */
export function addToListDialog(ids, onDone) {
  const lists = svc.lists();
  const sel = selectEl([['', 'Choose a list…'], ...lists.map((l) => [l.id, `${l.name} (${l.candidateIds.length})`]), ['__new', '+ Create a new list']], '');
  const nameInput = h('input', { class: 'input', type: 'text', maxlength: 80, placeholder: 'New list name' });
  const nameField = field('New list name', nameInput); nameField.hidden = true;
  sel.addEventListener('change', () => { nameField.hidden = sel.value !== '__new'; });
  const save = h('button', { class: 'btn btn-primary', type: 'button', text: 'Add to list' });
  const m = modal({ title: `Add ${ids.length} candidate${ids.length === 1 ? '' : 's'} to a list`, body: h('div', { class: 'stack' }, field('List', sel), nameField), footer: [save] });
  save.addEventListener('click', async () => {
    let listId = sel.value;
    if (!listId) { sel.focus(); return; }
    const ok = await attempt(async () => {
      if (listId === '__new') { if (!nameInput.value.trim()) throw new Error('Enter a name for the new list.'); listId = (await svc.saveList({ name: nameInput.value.trim() })).id; }
      await svc.addToList(listId, ids);
    }, 'Added to list.');
    if (ok) { m.close(); onDone?.(); }
  });
}

/** Modal to pick candidates (search + checkboxes). Resolves to an array of ids. */
export function pickCandidates({ title = 'Choose candidates', exclude = [], max = Infinity } = {}) {
  return new Promise((resolve) => {
    const chosen = new Set();
    let result = [];
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Search name, role or reference', 'aria-label': 'Search candidates' });
    const listEl = h('ul', { class: 'pick-list' });
    const render = () => {
      const items = svc.filterCandidates({ q: q.value }).filter((c) => !exclude.includes(c.id)).slice(0, 60);
      listEl.replaceChildren(...items.map((c) => {
        const cb = h('input', { type: 'checkbox', id: `pk-${c.id}`, checked: chosen.has(c.id) });
        cb.addEventListener('change', () => { if (cb.checked) { if (chosen.size >= max) { cb.checked = false; toast(`Choose up to ${max}.`, 'warning'); return; } chosen.add(c.id); } else chosen.delete(c.id); });
        return h('li', {}, cb, h('label', { for: `pk-${c.id}` }, personCell(c, { link: false })), statusBadge(c.status));
      }));
    };
    q.addEventListener('input', render);
    const ok = h('button', { class: 'btn btn-primary', type: 'button', text: 'Add selected' });
    const m = modal({ title, body: h('div', { class: 'stack' }, q, listEl), footer: [ok], size: 'modal-lg', onClose: () => resolve(result) });
    ok.addEventListener('click', () => { result = [...chosen]; m.close(); });
    render();
  });
}

// ------------------------------------------------------------------ contact actions
/**
 * Contact buttons for a candidate (phone, WhatsApp, email). Every action opens a preview first.
 * Demonstration records use synthetic numbers and example.com addresses, so opening external apps is
 * disabled for them; the admin can copy the message and log the outcome manually.
 * Opening an app is never recorded as a delivered message.
 */
export function contactButtons(c, { onLogged, small = true, templateId } = {}) {
  const cls = `btn ${small ? 'btn-sm' : ''} btn-ghost`;
  return h('div', { class: 'cluster contact-actions' },
    h('button', { class: cls, type: 'button', onclick: () => contactDialog(c, 'Phone', { onLogged, templateId }) }, icon('smartphone'), 'Call'),
    h('button', { class: cls, type: 'button', onclick: () => contactDialog(c, 'WhatsApp', { onLogged, templateId }) }, icon('whatsapp'), 'WhatsApp'),
    h('button', { class: cls, type: 'button', onclick: () => contactDialog(c, 'Email', { onLogged, templateId }) }, icon('mail'), 'Email'));
}

export function contactDialog(c, type, { templateId, onLogged, extra = {} } = {}) {
  templateId ||= 'shortlisted';
  const tpls = svc.templates();
  const tplSel = selectEl(tpls.map((t) => [t.id, t.name]), templateId, { 'aria-label': 'Message template' });
  const subject = h('input', { class: 'input', type: 'text', maxlength: 200 });
  const body = h('textarea', { class: 'textarea', rows: 9, maxlength: 4000 });
  const fill = () => { const t = tpls.find((x) => x.id === tplSel.value) || tpls[0]; const f = svc.fillTemplate(t, c, extra); subject.value = f.subject; body.value = f.body; };
  tplSel.addEventListener('change', fill); fill();
  const synthetic = c.synthetic !== false;
  const dest = type === 'Email' ? c.email : `${c.countryCode} ${type === 'WhatsApp' ? (c.whatsapp || c.mobile) : c.mobile}`;
  const href = () => {
    const digits = `${c.countryCode}${type === 'WhatsApp' ? (c.whatsapp || c.mobile) : c.mobile}`.replace(/\D/g, '');
    if (type === 'Phone') return `tel:+${digits}`;
    if (type === 'WhatsApp') return `https://wa.me/${digits}?text=${encodeURIComponent(body.value)}`;
    return `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body.value)}`;
  };
  const copy = h('button', { class: 'btn btn-ghost', type: 'button' }, icon('copy'), 'Copy message');
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(type === 'Email' ? `${subject.value}\n\n${body.value}` : body.value); toast('Message copied.'); } catch { toast('Select the text and copy it manually.', 'info'); } });
  const open = h('button', { class: 'btn btn-outline', type: 'button', disabled: synthetic, title: synthetic ? 'Disabled for synthetic demonstration records' : '' }, icon('external'), type === 'Phone' ? 'Open dialler' : type === 'WhatsApp' ? 'Open WhatsApp' : 'Open email app');
  open.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: `Open ${type}?`, text: `This opens your ${type === 'Email' ? 'email app' : type === 'Phone' ? 'phone dialler' : 'WhatsApp'} with the message ready. Nothing is sent automatically, and opening the app is not recorded as delivery.`, confirmLabel: 'Open' }))) return;
    window.open(href(), '_blank', 'noopener');
  });
  const logBtn = h('button', { class: 'btn btn-primary', type: 'button' }, icon('edit'), 'Log outcome');
  logBtn.addEventListener('click', () => { m.close(); logDialog(c, { type, subject: subject.value || (tpls.find((x) => x.id === tplSel.value)?.name ?? ''), onLogged }); });
  const m = modal({
    title: `${type}: ${c.name}`, label: 'Contact candidate', size: 'modal-lg',
    body: h('div', { class: 'stack' },
      h('p', { class: 'small' }, h('strong', { text: type === 'Email' ? 'To: ' : 'Number: ' }), dest),
      synthetic ? h('div', { class: 'notice warning', role: 'note' }, icon('shield'), h('div', { text: 'This is a synthetic demonstration record: its contact details are not real, so opening external apps is disabled. Copy the message to see the workflow, then log the outcome manually.' })) : null,
      field('Template', tplSel),
      type === 'Email' ? field('Subject', subject) : null,
      field('Message (edit before sending)', body, { hint: 'Placeholders such as [Date] and [Time] must be replaced before sending.' })),
    footer: [copy, open, logBtn],
  });
}

/** Manual communication log entry. Outcomes are what the admin reports, never automatic. */
export function logDialog(c, { type = 'Phone', subject = '', onLogged } = {}) {
  const OUT = ['Contacted successfully', 'No response', 'Busy', 'Switched off', 'Incorrect number', 'Candidate interested', 'Candidate not interested', 'Candidate requested callback', 'Interview confirmed', 'Follow-up required', 'Candidate confirmed'];
  const typeSel = selectEl(['Phone', 'WhatsApp', 'Email', 'In person', 'Other'], type);
  const subj = h('input', { class: 'input', type: 'text', maxlength: 200, value: subject });
  const summary = h('textarea', { class: 'textarea', rows: 3, maxlength: 1000 });
  const outcome = selectEl(OUT, 'Contacted successfully');
  const follow = h('input', { class: 'input', type: 'date' });
  const save = h('button', { class: 'btn btn-primary', type: 'button', text: 'Save log' });
  const m = modal({ title: `Log contact with ${c.name}`, body: h('div', { class: 'stack' },
    h('p', { class: 'small muted', text: 'Record what actually happened. The system cannot confirm delivery of calls, emails or WhatsApp messages.' }),
    h('div', { class: 'form-grid' }, field('Method', typeSel), field('Outcome', outcome)), field('Subject', subj), field('Summary', summary), field('Follow-up date (optional)', follow)), footer: [save] });
  save.addEventListener('click', async () => {
    const ok = await attempt(() => svc.logCommunication({ candidateId: c.id, type: typeSel.value, subject: subj.value, summary: summary.value, outcome: outcome.value, followUp: follow.value }), 'Communication logged.');
    if (ok) { m.close(); onLogged?.(); }
  });
}

/** Tiny key/value definition list. rows: [[label, valueNode|string]] */
export function facts(rows, cls = '') {
  return h('dl', { class: `facts ${cls}` }, rows.filter((r) => r && r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', {}, v))));
}

export { fmtDay, fmtIST };
export const pageHead = (title, sub, actions = []) => h('div', { class: 'view-head' }, h('div', {}, h('h1', { text: title }), sub ? h('p', { class: 'muted', text: sub }) : null), h('div', { class: 'cluster view-actions' }, actions));
export const readOnlyNote = () => (svc.can('candidates') || svc.can('ratings') ? document.createComment('') : h('div', { class: 'notice', role: 'note' }, icon('eye'), h('div', { text: 'Read-only demo role: actions that change data are disabled. Switch role in the top bar to try them.' })));
