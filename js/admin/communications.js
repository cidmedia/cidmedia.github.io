// Admin: communications. Manual contact log, follow-ups and message templates.
// Messages are prepared for the admin's own phone, email or WhatsApp. Nothing is sent automatically,
// opening an app is never recorded as delivery, and outcomes are logged by hand.
import { h, icon, debounce } from '../dom.js';
import { svc, pageHead, personCell, pickCandidates, contactDialog, logDialog, fmtDay, fmtIST } from './common.js';
import { selectEl, attempt, tabSet, badge, emptyState, noticeEl, toast, field } from '../ui.js';

const POSITIVE = ['Contacted successfully', 'Candidate interested', 'Interview confirmed', 'Candidate confirmed'];
const NEGATIVE = ['Incorrect number', 'Candidate not interested'];
const METHODS = ['Phone', 'WhatsApp', 'Email'];
const todayIst = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
const outcomeTone = (o) => (POSITIVE.includes(o) ? 'success' : NEGATIVE.includes(o) ? 'danger' : 'warning');

const logFilters = { q: '', method: '', outcome: '', due: false };
let ts;

export async function init({ view }) {
  const canLog = svc.can('communications');
  ts = tabSet([
    { id: 'log', label: 'Log', render: renderLog },
    { id: 'follow', label: 'Follow-ups', render: renderFollowUps },
    { id: 'templates', label: 'Templates', render: renderTemplates },
  ], { label: 'Communications' });
  view.append(
    pageHead('Communications', 'Manual contact log, follow-ups and message templates.', [
      h('button', { class: 'btn btn-primary', type: 'button', disabled: !canLog, onclick: logContact }, icon('edit'), 'Log contact'),
    ]),
    h('div', { class: 'notice warning cm-notice', role: 'note' }, icon('shield'), h('div', {},
      h('p', {}, h('strong', { text: 'Nothing is sent from this system. ' }), 'Messages are prepared for you to send from your own phone, email or WhatsApp. Opening an app is not recorded as delivery: you log what actually happened by hand.'),
      h('p', { text: 'Bulk or unsolicited messaging is deliberately not supported. All candidates are synthetic, so opening external apps is disabled for them.' }))),
    canLog ? null : noticeEl('Your demo role cannot log communications. Switch to Recruiter, Owner or Super Admin in the top bar.', 'warning', 'eye'),
    ts.el,
  );
}

/** Re-render every tab panel after a change (filter state is kept in module variables). */
function refresh() { ['log', 'follow', 'templates'].forEach((id) => ts.rerender(id)); }

async function logContact() {
  const [id] = await pickCandidates({ title: 'Log contact with a candidate', max: 1 });
  const c = id && svc.candidate(id);
  if (c) logDialog(c, { onLogged: refresh });
}

const candidateCell = (id) => { const c = svc.candidate(id); return c ? personCell(c) : h('span', { class: 'small muted', text: 'Candidate no longer available' }); };

function followUpText(m) {
  if (!m.followUp) return '—';
  if (m.followUpDone) return `${fmtDay(m.followUp)} (done)`;
  const t = todayIst();
  return `${fmtDay(m.followUp)} (${m.followUp < t ? 'overdue' : m.followUp === t ? 'due today' : 'upcoming'})`;
}

// ---------------------------------------------------------------- log
function renderLog() {
  const all = svc.communications();
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Search candidate, subject or summary', 'aria-label': 'Search communications', value: logFilters.q });
  const method = selectEl([['', 'All methods'], ...[...new Set(all.map((m) => m.type))].sort()], logFilters.method, { 'aria-label': 'Method' });
  const outcome = selectEl([['', 'All outcomes'], ...[...new Set(all.map((m) => m.outcome))].sort()], logFilters.outcome, { 'aria-label': 'Outcome' });
  const due = h('input', { type: 'checkbox', checked: logFilters.due });
  const count = h('p', { class: 'small muted', role: 'status', 'aria-live': 'polite' });
  const body = h('div');

  const draw = () => {
    const query = logFilters.q.trim().toLowerCase();
    const t = todayIst();
    const rows = svc.communications().filter((m) => {
      if (logFilters.method && m.type !== logFilters.method) return false;
      if (logFilters.outcome && m.outcome !== logFilters.outcome) return false;
      if (logFilters.due && !(m.followUp && !m.followUpDone && m.followUp <= t)) return false;
      if (query) { const c = svc.candidate(m.candidateId); if (![c?.name, c?.ref, m.subject, m.summary, m.admin].join(' ').toLowerCase().includes(query)) return false; }
      return true;
    });
    count.textContent = `${rows.length} of ${all.length} log entries`;
    if (!rows.length) { body.replaceChildren(emptyState({ iconName: 'inbox', title: 'No log entries', text: 'Change the filters, or log a contact.' })); return; }
    body.replaceChildren(h('div', { class: 'table-wrap' }, h('table', { class: 'table cm-table' },
      h('caption', { class: 'sr-only', text: 'Communication log' }),
      h('thead', {}, h('tr', {}, ['When (IST)', 'Candidate', 'Method', 'Subject', 'Outcome', 'Logged by', 'Follow-up'].map((x) => h('th', { scope: 'col', text: x })))),
      h('tbody', {}, rows.map((m) => h('tr', {},
        h('td', { class: 'cm-when', text: fmtIST(m.at) }),
        h('td', {}, candidateCell(m.candidateId)),
        h('td', { text: m.type }),
        h('td', {}, h('span', { text: m.subject || '—' }), m.summary ? h('span', { class: 'xs subtle cm-summary', text: m.summary }) : null),
        h('td', {}, badge(m.outcome || '—', outcomeTone(m.outcome))),
        h('td', { text: m.admin || '—' }),
        h('td', { text: followUpText(m) })))))));
  };
  q.addEventListener('input', debounce(() => { logFilters.q = q.value; draw(); }, 150));
  method.addEventListener('change', () => { logFilters.method = method.value; draw(); });
  outcome.addEventListener('change', () => { logFilters.outcome = outcome.value; draw(); });
  due.addEventListener('change', () => { logFilters.due = due.checked; draw(); });
  draw();
  return h('div', { class: 'stack cm-panel' },
    h('div', { class: 'toolbar' }, h('span', { class: 'input-icon' }, icon('search'), q), method, outcome, h('label', { class: 'check' }, due, 'Follow-up due only')),
    count, body);
}

// ---------------------------------------------------------------- follow-ups
function renderFollowUps() {
  const canLog = svc.can('communications');
  const t = todayIst();
  const rows = svc.communications().filter((m) => m.followUp && !m.followUpDone).sort((a, b) => a.followUp.localeCompare(b.followUp));
  const overdue = rows.filter((m) => m.followUp < t).length;
  if (!rows.length) return emptyState({ iconName: 'check-circle', title: 'No open follow-ups', text: 'Follow-up dates added when logging a contact appear here.' });
  return h('div', { class: 'stack cm-panel' },
    h('p', { class: 'small muted', role: 'status', text: `${rows.length} open follow-up${rows.length === 1 ? '' : 's'}${overdue ? `, ${overdue} overdue` : ''}.` }),
    h('ul', { class: 'cm-follow-list' }, rows.map((m) => {
      const c = svc.candidate(m.candidateId);
      const state = m.followUp < t ? 'Overdue' : m.followUp === t ? 'Due today' : 'Upcoming';
      const done = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !canLog }, icon('check'), 'Mark done');
      done.addEventListener('click', async () => { if (await attempt(() => svc.updateCommunication(m.id, { followUpDone: true }), 'Follow-up marked done.')) refresh(); });
      const contact = h('button', { class: 'btn btn-sm btn-outline', type: 'button', disabled: !c }, icon('send'), 'Contact');
      contact.addEventListener('click', () => contactDialog(c, METHODS.includes(m.type) ? m.type : 'Phone', { onLogged: refresh }));
      return h('li', { class: `cm-follow${state === 'Overdue' ? ' is-overdue' : ''}` },
        h('div', { class: 'cm-follow-date' }, h('strong', { text: fmtDay(m.followUp) }), badge(state, state === 'Overdue' ? 'danger' : state === 'Due today' ? 'warning' : 'info', state === 'Overdue' ? 'alert' : 'clock')),
        h('div', { class: 'cm-follow-main' }, candidateCell(m.candidateId), h('p', { class: 'small muted', text: `${m.type} · ${m.subject || 'No subject'} · last outcome: ${m.outcome}` })),
        h('div', { class: 'cluster cm-follow-actions' }, contact, done));
    })));
}

// ---------------------------------------------------------------- templates
function highlighted(text) {
  // Placeholders keep their brackets, so the highlight is not colour-only.
  return String(text || '').split(/(\[[A-Za-z ]+\])/g).filter(Boolean).map((part) => (/^\[[A-Za-z ]+\]$/.test(part) ? h('mark', { class: 'cm-ph', text: part }) : part));
}

function renderTemplates() {
  return h('div', { class: 'stack cm-panel' },
    h('p', { class: 'small muted', text: 'Placeholders in [brackets] are filled from the candidate record when you use a template; [Date], [Time], [Mode] and [Details] must be completed by hand before sending.' }),
    h('div', { class: 'cm-templates' }, svc.templates().map((tpl) => {
      const method = selectEl(METHODS, 'Email', { class: 'select select-sm' });
      const copy = h('button', { class: 'btn btn-sm btn-ghost', type: 'button' }, icon('copy'), 'Copy template');
      copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(`${tpl.subject}\n\n${tpl.body}`); toast('Template copied.'); } catch { toast('Select the text and copy it manually.', 'info'); } });
      const use = h('button', { class: 'btn btn-sm btn-outline', type: 'button' }, icon('user'), 'Use for a candidate');
      use.addEventListener('click', async () => {
        const [id] = await pickCandidates({ title: `Use “${tpl.name}” for a candidate`, max: 1 });
        const c = id && svc.candidate(id);
        if (c) contactDialog(c, method.value, { templateId: tpl.id, onLogged: refresh });
      });
      return h('article', { class: 'card cm-template' },
        h('h3', { class: 'h4', text: tpl.name }),
        h('p', { class: 'small' }, h('strong', { text: 'Subject: ' }), ...highlighted(tpl.subject)),
        h('div', { class: 'cm-body' }, ...highlighted(tpl.body)),
        h('div', { class: 'cm-template-actions' }, field('Method', method), h('div', { class: 'cluster' }, copy, use)));
    })));
}
