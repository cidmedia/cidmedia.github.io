// Admin: recruitment campaign. Status and live countdown, dates (IST), manual status controls and public content.
// The browser clock is only an approximation: a production system must enforce dates on the server.
import { h, icon } from '../dom.js';
import { url } from '../config.js';
import { svc, pageHead, facts } from './common.js';
import { field, attempt, confirmDialog, badge, noticeEl, toast } from '../ui.js';
import { campaignStatus, STATUS_LABEL, remaining, fmtIST, toLocalInput, fromLocalInput, thirtyDaysFrom, durationDays } from '../campaign.js';

const TONE = { upcoming: 'info', open: 'success', paused: 'warning', closed: 'danger', shortlisting: 'gold', completed: 'success', archived: 'neutral' };
const DAY = 864e5;
let timer = null;
let statusEl; let datesEl; let controlsEl; let contentEl;

export async function init({ view }) {
  statusEl = h('section', { class: 'card panel cp-status', 'aria-labelledby': 'cp-status-h' });
  datesEl = h('section', { class: 'card panel', 'aria-labelledby': 'cp-dates-h' });
  controlsEl = h('section', { class: 'card panel', 'aria-labelledby': 'cp-controls-h' });
  contentEl = h('section', { class: 'card panel', 'aria-labelledby': 'cp-content-h' });
  view.append(
    pageHead('Campaign', 'Opening and closing dates, status and the public messages for this recruitment campaign.'),
    svc.can('campaigns') ? null : noticeEl('Your demo role cannot change the campaign. Switch to Owner or Super Admin in the top bar to try the controls.', 'warning', 'eye'),
    h('div', { class: 'panel-grid' }, h('div', { class: 'w7 cp-col' }, statusEl, controlsEl), h('div', { class: 'w5 cp-col' }, datesEl)),
    contentEl,
  );
  renderAll();
}

function renderAll() { renderStatus(); renderDates(); renderControls(); renderContent(); }

// ---------------------------------------------------------------- status + countdown
function renderStatus() {
  clearInterval(timer);
  const c = svc.campaign();
  const st = campaignStatus(c);
  const auto = !c.mode || c.mode === 'auto';
  const received = svc.candidates({ includeArchived: true }).filter((x) => x.appliedAt >= c.startAt).length;

  const clock = h('div', { class: 'cp-clock', 'aria-live': 'off' });
  const clockLabel = h('p', { class: 'small muted cp-clock-label' });
  const summary = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  let lastSummary = 0;

  const tick = () => {
    const now = Date.now();
    if (campaignStatus(svc.campaign(), now) !== st) { renderAll(); return; } // crossed a date boundary
    const target = st === 'upcoming' ? c.startAt : (st === 'open' || st === 'paused') ? c.closeAt : null;
    if (!target) { clock.replaceChildren(h('span', { class: 'cp-clock-none', text: st === 'closed' ? 'Closed' : STATUS_LABEL[st] })); clockLabel.textContent = st === 'closed' ? `Closed on ${fmtIST(c.closeAt)}` : 'Manual status set by an admin.'; return; }
    const r = remaining(target, now);
    clockLabel.textContent = st === 'upcoming' ? 'Time until applications open' : st === 'paused' ? 'Time until the scheduled close (applications are paused)' : 'Time until applications close';
    clock.replaceChildren(...[['days', r.days], ['hours', r.hours], ['minutes', r.minutes], ['seconds', r.seconds]].map(([u, v]) =>
      h('span', { class: 'cp-unit' }, h('strong', { class: 'tnum', text: String(v).padStart(2, '0') }), h('span', { text: u }))));
    // Screen-reader summary: at most once a minute.
    if (now - lastSummary >= 6e4) { lastSummary = now; summary.textContent = `${clockLabel.textContent}: ${r.days} days, ${r.hours} hours, ${r.minutes} minutes.`; }
  };

  statusEl.replaceChildren(
    h('div', { class: 'panel-head' }, h('h2', { id: 'cp-status-h', text: 'Current status' }), badge(STATUS_LABEL[st], TONE[st])),
    h('div', { class: 'cp-countdown' }, clockLabel, clock, summary),
    facts([
      ['Campaign', c.name],
      ['Mode', auto ? 'Automatic (follows the dates)' : `Manual override: ${STATUS_LABEL[c.mode] || c.mode}`],
      ['Opens', fmtIST(c.startAt)],
      ['Closes', fmtIST(c.closeAt)],
      ['Duration', `${durationDays(c)} days`],
      ['Applications since opening', String(received)],
    ]),
    noticeEl('The countdown uses this device’s clock, which can be wrong or changed by the user. A production system must enforce the opening and closing times on the server.', 'warning', 'clock'),
  );
  tick();
  timer = setInterval(tick, 1000);
}

// ---------------------------------------------------------------- dates
function renderDates() {
  const c = svc.campaign();
  const canEdit = svc.can('campaigns');
  const start = h('input', { class: 'input', type: 'datetime-local', value: toLocalInput(c.startAt), required: true, disabled: !canEdit });
  const close = h('input', { class: 'input', type: 'datetime-local', value: toLocalInput(c.closeAt), required: true, disabled: !canEdit });
  const info = h('p', { class: 'small muted', 'aria-live': 'polite' });
  const error = h('div', { role: 'alert' });
  const describe = () => {
    if (!start.value || !close.value) { info.textContent = ''; return; }
    const d = (Date.parse(fromLocalInput(close.value)) - Date.parse(fromLocalInput(start.value))) / DAY;
    info.textContent = d > 0 ? `Duration: ${Math.round(d * 10) / 10} days.` : 'The close date must be after the start date.';
  };
  start.addEventListener('input', describe); close.addEventListener('input', describe); describe();
  const thirty = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !canEdit }, icon('calendar'), 'Set 30-day duration');
  thirty.addEventListener('click', () => { if (!start.value) { start.focus(); return; } close.value = toLocalInput(thirtyDaysFrom(fromLocalInput(start.value))); describe(); });
  const save = h('button', { class: 'btn btn-primary', type: 'submit', disabled: !canEdit, text: 'Save dates' });
  const form = h('form', { class: 'stack', novalidate: true },
    error,
    field('Applications open', start, { hint: 'Date and time in IST.' }),
    field('Applications close', close, { hint: 'Date and time in IST.' }),
    h('p', { class: 'small' }, h('strong', { text: 'Time zone: ' }), 'Asia/Kolkata (IST)'),
    info,
    h('div', { class: 'cluster' }, thirty, save),
    c.mode && c.mode !== 'auto' ? noticeEl(`A manual status (${STATUS_LABEL[c.mode] || c.mode}) is active, so the dates have no effect until you resume automatic mode.`, 'info') : null);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.replaceChildren();
    [start, close].forEach((el) => el.removeAttribute('aria-invalid'));
    if (!start.value || !close.value) { error.replaceChildren(noticeEl('Enter both an opening and a closing date.', 'warning', 'alert')); (start.value ? close : start).focus(); return; }
    const s = fromLocalInput(start.value); const cl = fromLocalInput(close.value);
    if (Date.parse(cl) <= Date.parse(s)) { close.setAttribute('aria-invalid', 'true'); error.replaceChildren(noticeEl('The closing date must be after the opening date.', 'warning', 'alert')); close.focus(); return; }
    if (await attempt(() => svc.updateCampaign({ startAt: s, closeAt: cl }, `Dates set: ${fmtIST(s)} to ${fmtIST(cl)}`), 'Campaign dates saved.')) renderAll();
  });
  datesEl.replaceChildren(h('div', { class: 'panel-head' }, h('h2', { id: 'cp-dates-h', text: 'Dates' })), form);
}

// ---------------------------------------------------------------- status controls
function renderControls() {
  const c = svc.campaign();
  const st = campaignStatus(c);
  const canEdit = svc.can('campaigns');
  const nowIso = () => new Date().toISOString();
  const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString();

  const actions = [
    { id: 'open', label: 'Open now', iconName: 'play', when: st !== 'open' && st !== 'paused', text: 'Applications open immediately on the public site and the application form accepts submissions.',
      patch: () => { const now = nowIso(); return { startAt: now, mode: 'auto', ...(Date.parse(c.closeAt) <= Date.now() ? { closeAt: thirtyDaysFrom(now) } : {}) }; } },
    { id: 'pause', label: 'Pause applications', iconName: 'clock', when: st === 'open', text: 'The public site shows “Applications Paused” and the form stops accepting submissions until you resume.', patch: () => ({ mode: 'paused' }) },
    { id: 'resume', label: 'Resume', iconName: 'refresh', when: st === 'paused', text: 'The campaign follows its dates again. If the close date has passed, it shows as closed.', patch: () => ({ mode: 'auto' }) },
    { id: 'close', label: 'Close now', iconName: 'lock', danger: true, when: ['open', 'paused', 'upcoming'].includes(st), text: 'The closing time is set to now. The public site shows the closed message and the form stops accepting submissions.', patch: () => ({ closeAt: nowIso(), mode: 'auto' }) },
    { id: 'shortlist', label: 'Start shortlisting', iconName: 'bookmark', when: ['open', 'paused', 'closed'].includes(st), text: 'The public site shows “Shortlisting in Progress” and the form stops accepting submissions.', patch: () => ({ mode: 'shortlisting' }) },
    { id: 'complete', label: 'Mark completed', iconName: 'check-circle', when: ['closed', 'shortlisting'].includes(st), text: 'The public site shows “Recruitment Completed”. No applications are accepted.', patch: () => ({ mode: 'completed' }) },
    { id: 'archive', label: 'Archive', iconName: 'box', danger: true, when: ['closed', 'shortlisting', 'completed'].includes(st), text: 'The campaign is archived. The public site shows it as archived and accepts no applications.', patch: () => ({ mode: 'archived' }) },
  ];

  const run = async (a) => {
    const ok = await confirmDialog({ title: `${a.label}?`, text: `${a.text} This applies to the public pages in this browser (demonstration).`, confirmLabel: a.label, danger: a.danger });
    if (!ok) return;
    if (await attempt(() => svc.updateCampaign(a.patch(), a.label), `${a.label}: done.`)) renderAll();
  };

  const days = h('input', { class: 'input cp-days', type: 'number', min: 1, max: 60, step: 1, value: 7, inputmode: 'numeric', disabled: !canEdit });
  const canExtend = ['open', 'paused', 'closed', 'upcoming'].includes(st);
  const extend = h('button', { class: 'btn btn-outline', type: 'button', disabled: !canEdit || !canExtend }, icon('plus'), 'Extend');
  extend.addEventListener('click', async () => {
    const n = Number(days.value);
    if (!Number.isInteger(n) || n < 1 || n > 60) { days.setAttribute('aria-invalid', 'true'); toast('Enter a whole number of days from 1 to 60.', 'warning'); days.focus(); return; }
    days.removeAttribute('aria-invalid');
    const next = addDays(c.closeAt, n);
    const stillPast = Date.parse(next) <= Date.now();
    const ok = await confirmDialog({ title: `Extend by ${n} day${n === 1 ? '' : 's'}?`, text: `The closing time moves to ${fmtIST(next)} and the campaign follows its dates again.${stillPast ? ' That time is still in the past, so applications stay closed.' : ' The public countdown updates accordingly.'}`, confirmLabel: 'Extend' });
    if (ok && await attempt(() => svc.updateCampaign({ closeAt: next, mode: 'auto' }, `Extended by ${n} day(s)`), 'Campaign extended.')) renderAll();
  });

  controlsEl.replaceChildren(
    h('div', { class: 'panel-head' }, h('h2', { id: 'cp-controls-h', text: 'Status controls' })),
    h('p', { class: 'small muted', text: `Current status: ${STATUS_LABEL[st]}. Controls that do not apply to this status are disabled.` }),
    h('div', { class: 'cp-actions' }, actions.map((a) => h('button', {
      class: `btn ${a.danger ? 'btn-outline cp-danger' : 'btn-outline'}`, type: 'button', disabled: !canEdit || !a.when, onclick: () => run(a),
    }, icon(a.iconName), a.label))),
    h('div', { class: 'cp-extend' }, field('Extend closing date by (days)', days, { hint: '1 to 60 days, added to the current closing time.' }), extend),
  );
}

// ---------------------------------------------------------------- public content
function renderContent() {
  const c = svc.campaign();
  const canEdit = svc.can('campaigns');
  const input = (value, max = 160) => h('input', { class: 'input', type: 'text', maxlength: max, value: value || '', disabled: !canEdit });
  const area = (value, rows = 5) => { const t = h('textarea', { class: 'textarea', rows, maxlength: 2000, disabled: !canEdit }); t.value = value || ''; return t; };
  const f = {
    name: input(c.name, 120), description: area(c.description, 3), publicTitle: input(c.publicTitle), headline: input(c.headline),
    publicDescription: area(c.publicDescription, 3), confirmationMessage: area(c.confirmationMessage, 7), closedMessage: area(c.closedMessage, 7),
  };
  const paras = (text) => String(text || '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => h('p', { text: p.trim() }));
  const successPrev = h('div', { class: 'cp-preview-body' });
  const closedPrev = h('div', { class: 'cp-preview-body' });
  const refresh = () => { successPrev.replaceChildren(...paras(f.confirmationMessage.value)); closedPrev.replaceChildren(...paras(f.closedMessage.value)); };
  f.confirmationMessage.addEventListener('input', refresh); f.closedMessage.addEventListener('input', refresh); refresh();

  const ext = (path, label) => h('a', { class: 'btn btn-sm btn-ghost', href: url(path), target: '_blank', rel: 'noopener noreferrer' }, icon('external'), label, h('span', { class: 'sr-only', text: ' (opens in a new tab)' }));
  const save = h('button', { class: 'btn btn-primary', type: 'submit', disabled: !canEdit, text: 'Save content' });
  const form = h('form', { class: 'stack', novalidate: true },
    h('div', { class: 'form-grid' }, field('Campaign name (internal)', f.name, { required: true }), field('Public title', f.publicTitle)),
    field('Internal description', f.description),
    field('Headline', f.headline),
    field('Public description', f.publicDescription),
    h('div', { class: 'form-grid' },
      field('Confirmation message (after applying)', f.confirmationMessage, { hint: 'Separate paragraphs with a blank line.' }),
      field('Closed message', f.closedMessage, { hint: 'Shown when applications are not being accepted.' })),
    h('div', { class: 'cluster' }, save));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.name.value.trim()) { f.name.setAttribute('aria-invalid', 'true'); toast('Enter a campaign name.', 'warning'); f.name.focus(); return; }
    f.name.removeAttribute('aria-invalid');
    const patch = Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value.trim()]));
    if (await attempt(() => svc.updateCampaign(patch, 'Public content updated'), 'Campaign content saved.')) renderAll();
  });

  contentEl.replaceChildren(
    h('div', { class: 'panel-head' }, h('h2', { id: 'cp-content-h', text: 'Campaign content' }),
      h('div', { class: 'cluster cp-links' }, ext('index.html', 'Homepage'), ext('application-success.html', 'Success page'), ext('application-closed.html', 'Closed page'))),
    h('div', { class: 'cp-content-grid' },
      form,
      h('div', { class: 'cp-previews' },
        h('h3', { class: 'h4', text: 'Previews' }),
        h('figure', { class: 'cp-preview' }, h('figcaption', {}, icon('check-circle'), 'Application received'), successPrev),
        h('figure', { class: 'cp-preview' }, h('figcaption', {}, icon('lock'), 'Applications closed'), closedPrev),
        h('p', { class: 'xs subtle', text: 'Previews update as you type. The public pages read these messages from this browser’s demo data.' }))),
  );
}
