// Interviews: upcoming list, month calendar (IST, Monday first), past interviews, and a
// schedule / edit form with conflict warnings. Invitations are prepared only, never sent.
import { h, icon, params, plural } from '../dom.js';
import { svc, personCell, contactDialog, facts, pageHead, readOnlyNote, fmtIST, fmtDay } from './common.js';
import { attempt, confirmDialog, modal, field, selectEl, emptyState, badge, noticeEl, ratingInput, stars, toast } from '../ui.js';
import { fmtTime, toLocalInput, fromLocalInput } from '../campaign.js';
import { safeUrl, hostOf, downloadText } from '../security.js';

const STATUSES = ['Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-show', 'Rescheduled'];
const STONE = { Scheduled: 'info', Confirmed: 'gold', Completed: 'success', Cancelled: 'danger', 'No-show': 'danger', Rescheduled: 'warning' };
const CLOSED = ['Completed', 'Cancelled', 'No-show'];
const MODES = ['Online', 'In-person', 'Phone'];
const ACTIVE_STATUSES = ['new', 'review', 'shortlisted', 'contacted', 'interview-scheduled', 'interview-completed', 'selected', 'offer-pending', 'on-hold'];
const IST = 5.5 * 36e5;
const istDay = (iso) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 10);
const todayIst = () => new Date(Date.now() + IST).toISOString().slice(0, 10);
const DOW = [['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday'], ['Sun', 'Sunday']];
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const longDayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export async function init({ view }) {
  const [ty, tm] = todayIst().split('-').map(Number);
  const state = { view: 'upcoming', interviewer: '', year: ty, month: tm - 1 };

  const isUpcoming = (iv) => !CLOSED.includes(iv.status) && istDay(iv.at) >= todayIst();
  const filtered = () => svc.interviews().filter((iv) => !state.interviewer || iv.interviewer === state.interviewer);

  // ---- header & controls
  const scheduleBtn = h('button', { type: 'button', class: 'btn btn-primary btn-sm', disabled: !svc.can('interviews'), onclick: () => openForm() }, icon('plus'), 'Schedule interview');
  const segBtns = [['upcoming', 'Upcoming', 'clock'], ['calendar', 'Calendar', 'calendar'], ['past', 'Past', 'check-circle']].map(([id, label, ic]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(state.view === id), dataset: { view: id } }, icon(ic), h('span', { class: 'iv-seg-label', text: label }));
    b.addEventListener('click', () => { state.view = id; segBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.view === id))); render(); });
    return b;
  });
  const ivSel = selectEl([['', 'All interviewers'], ...svc.settings().reviewers.map((r) => [r.name, r.name])], '', { 'aria-label': 'Filter by interviewer' });
  ivSel.addEventListener('change', () => { state.interviewer = ivSel.value; render(); });
  const count = h('p', { class: 'small muted', 'aria-live': 'polite' });
  const content = h('div', { class: 'iv-content' });
  const roNote = (() => { const n = readOnlyNote(); return n instanceof Element ? n : (svc.can('interviews') ? null : noticeEl('Your demo role can view interviews but cannot schedule or change them.', '', 'eye')); })();

  view.replaceChildren(
    pageHead('Interviews', 'Schedule and track interviews. Times are shown in IST. Synthetic demonstration data.', [scheduleBtn]),
    roNote,
    noticeEl('Invitations and reminders are prepared for you to copy or open in your own app. Nothing is sent automatically.', 'gold', 'send'),
    h('div', { class: 'toolbar iv-toolbar' }, h('div', { class: 'segmented', role: 'group', 'aria-label': 'Interview view' }, segBtns), ivSel),
    count, content);

  // ---- render
  function render() {
    const all = filtered();
    const upcoming = all.filter(isUpcoming);
    const past = all.filter((iv) => !isUpcoming(iv)).reverse();
    segBtns[0].querySelector('.iv-seg-label').textContent = `Upcoming (${upcoming.length})`;
    segBtns[2].querySelector('.iv-seg-label').textContent = `Past (${past.length})`;
    if (state.view === 'calendar') { count.textContent = ''; content.replaceChildren(calendar(all)); return; }
    const list = state.view === 'past' ? past : upcoming;
    count.textContent = `${plural(list.length, state.view === 'past' ? 'past interview' : 'upcoming interview')}${state.interviewer ? ` for ${state.interviewer}` : ''}.`;
    if (!list.length) {
      content.replaceChildren(emptyState({ iconName: 'calendar', title: state.view === 'past' ? 'No past interviews' : 'No upcoming interviews', text: state.view === 'past' ? 'Completed, cancelled and earlier interviews appear here.' : 'Schedule an interview with a shortlisted candidate to see it here.' }));
      return;
    }
    // Group by IST day.
    const byDay = new Map();
    for (const iv of list) { const d = istDay(iv.at); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(iv); }
    content.replaceChildren(h('div', { class: 'iv-days' }, [...byDay].map(([d, items]) => h('section', { class: 'iv-day', 'aria-label': longDayFmt.format(new Date(`${d}T00:00:00Z`)) },
      h('h2', { class: 'iv-day-head' }, longDayFmt.format(new Date(`${d}T00:00:00Z`)), d === todayIst() ? badge('Today', 'gold') : null),
      h('ul', { class: 'iv-list' }, items.map((iv) => h('li', {}, ivCard(iv))))))));
  }

  // ---- interview card
  function ivCard(iv, { onChange = render } = {}) {
    const c = svc.candidate(iv.candidateId);
    const can = svc.can('interviews');
    const clash = svc.conflicts(iv);
    const link = safeUrl(iv.link);
    const where = iv.mode === 'Online'
      ? (link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, hostOf(link) || 'Meeting link', icon('external')) : (iv.link ? 'Link removed (not a safe web address)' : 'Link to be shared'))
      : (iv.location || (iv.mode === 'Phone' ? 'Phone call' : 'Location to be confirmed'));
    const statusSel = selectEl(STATUSES, iv.status, { class: 'select select-sm', 'aria-label': `Interview status for ${c?.name || 'candidate'}`, disabled: !can });
    statusSel.addEventListener('change', async () => {
      const ok = await attempt(() => svc.saveInterview({ id: iv.id, status: statusSel.value }), `Interview marked ${statusSel.value}.`);
      if (!ok) { statusSel.value = iv.status; return; }
      onChange();
      if (statusSel.value === 'Completed') feedbackDialog(svc.interviews().find((x) => x.id === iv.id), onChange);
    });
    const extra = { date: fmtDay(iv.at), time: `${fmtTime(iv.at)} IST`, mode: iv.mode, details: link || iv.location || 'Details to be confirmed' };
    const canContact = svc.can('communications');
    return h('article', { class: `card iv-card ${clash.length ? 'has-conflict' : ''}` },
      h('div', { class: 'iv-card-head' },
        c ? personCell(c) : h('strong', { text: 'Candidate removed' }),
        badge(iv.status, STONE[iv.status] || 'neutral')),
      facts([
        ['Role', svc.roleName(iv.roleId)],
        ['When', fmtIST(iv.at)],
        ['Duration', `${iv.duration || 30} minutes`],
        ['Interviewer', iv.interviewer || 'Not assigned'],
        ['Mode', iv.mode],
        [iv.mode === 'Online' ? 'Link' : 'Location', where],
      ], 'iv-facts'),
      iv.instructions ? h('p', { class: 'small muted iv-instr', text: iv.instructions }) : null,
      clash.length ? conflictNotice(clash) : null,
      iv.status === 'Completed' ? h('div', { class: 'iv-feedback' },
        h('span', { class: 'xs subtle', text: 'Interview rating' }), stars(iv.rating ?? null, { label: 'Interview rating' }),
        iv.feedback ? h('p', { class: 'small', text: iv.feedback }) : h('p', { class: 'small subtle', text: 'No feedback recorded yet.' })) : null,
      h('div', { class: 'iv-actions' },
        h('label', { class: 'iv-status' }, h('span', { class: 'xs subtle', text: 'Status' }), statusSel),
        h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !can, onclick: () => openForm({ iv }) }, icon('edit'), 'Edit / reschedule'),
        iv.status === 'Completed' ? h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !can, onclick: () => feedbackDialog(iv, onChange) }, icon('star'), 'Feedback') : null,
        h('button', { type: 'button', class: 'btn btn-xs btn-ghost', onclick: () => downloadIcs(iv) }, icon('download'), '.ics'),
        c ? h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canContact, onclick: () => contactDialog(c, 'Email', { templateId: 'interview-invitation', extra }) }, icon('mail'), 'Prepare invitation') : null,
        c ? h('button', { type: 'button', class: 'btn btn-xs btn-ghost', disabled: !canContact, onclick: () => contactDialog(c, 'Email', { templateId: 'interview-reminder', extra }) }, icon('bell'), 'Prepare reminder') : null,
        h('button', { type: 'button', class: 'btn btn-xs btn-ghost iv-danger', disabled: !can, onclick: () => removeInterview(iv, onChange) }, icon('trash'), 'Delete')));
  }

  function conflictNotice(clash) {
    return h('div', { class: 'notice warning iv-conflict', role: 'note' }, icon('alert'),
      h('div', {}, h('strong', { text: `Overlaps with ${plural(clash.length, 'other interview')}:` }),
        h('ul', { class: 'iv-conflict-list' }, clash.map((o) => h('li', { text: `${svc.candidate(o.candidateId)?.name || 'Candidate'} · ${fmtIST(o.at)} · ${o.duration || 30} min · ${o.interviewer}` })))));
  }

  function downloadIcs(iv) {
    const c = svc.candidate(iv.candidateId);
    downloadText(svc.interviewIcs(iv), `cid-interview-${(c?.ref || iv.id).toLowerCase()}-demo.ics`, 'text/calendar');
    toast('Calendar file downloaded (synthetic demonstration interview).');
  }

  async function removeInterview(iv, onChange) {
    const c = svc.candidate(iv.candidateId);
    if (!(await confirmDialog({ title: 'Delete this interview?', text: `The interview with ${c?.name || 'this candidate'} on ${fmtIST(iv.at)} will be removed. The candidate’s status is not changed.`, confirmLabel: 'Delete interview', danger: true }))) return;
    if (await attempt(() => svc.deleteInterview(iv.id), 'Interview deleted.')) onChange();
  }

  function feedbackDialog(iv, onChange = render) {
    if (!iv) return;
    let rating = iv.rating ?? null;
    const fb = h('textarea', { class: 'textarea', rows: 5, maxlength: 2000 });
    fb.value = iv.feedback || '';
    const save = h('button', { type: 'button', class: 'btn btn-primary', text: 'Save feedback', disabled: !svc.can('interviews') });
    const m = modal({
      title: `Interview feedback: ${svc.candidate(iv.candidateId)?.name || 'candidate'}`,
      body: h('div', { class: 'stack' },
        h('div', { class: 'field' }, h('span', { class: 'iv-legend', text: 'Interview rating' }), ratingInput(`ivr-${iv.id}`, rating, (v) => { rating = v; }, { label: 'Interview rating, 1 to 5' })),
        field('Feedback (internal)', fb),
        h('p', { class: 'xs subtle', text: 'Ratings support the team’s discussion. Selection decisions are made by people, not by scores.' })),
      footer: [save],
    });
    save.addEventListener('click', async () => {
      if (await attempt(() => svc.saveInterview({ id: iv.id, feedback: fb.value.trim().slice(0, 2000), rating }), 'Feedback saved.')) { m.close(); onChange(); }
    });
  }

  // ---- calendar
  function calendar(all) {
    const { year, month } = state;
    const first = new Date(Date.UTC(year, month, 1));
    const daysIn = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // Monday-first offset
    const byDay = new Map();
    for (const iv of all) { const d = istDay(iv.at); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(iv); }
    const today = todayIst();
    const shift = (n) => { const d = new Date(Date.UTC(state.year, state.month + n, 1)); state.year = d.getUTCFullYear(); state.month = d.getUTCMonth(); render(); content.querySelector(n < 0 ? '.iv-prev' : '.iv-next')?.focus(); };
    const label = monthFmt.format(first);
    const monthCount = [...byDay].filter(([d]) => d.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)).reduce((s, [, v]) => s + v.length, 0);

    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(h('td', { class: 'iv-cal-pad', 'aria-hidden': 'true' }));
    for (let day = 1; day <= daysIn; day++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const events = byDay.get(key) || [];
      const isToday = key === today;
      cells.push(h('td', { class: `iv-cal-day ${isToday ? 'is-today' : ''} ${events.length ? 'has-events' : 'is-empty'}`, 'aria-current': isToday ? 'date' : null },
        h('div', { class: 'iv-cal-num' },
          h('span', { 'aria-hidden': 'true', text: String(day) }),
          h('span', { class: 'sr-only', text: longDayFmt.format(new Date(`${key}T00:00:00Z`)) }),
          h('span', { class: 'iv-cal-long', 'aria-hidden': 'true', text: longDayFmt.format(new Date(`${key}T00:00:00Z`)) }),
          isToday ? h('span', { class: 'iv-today-tag', text: 'Today' }) : null),
        events.length ? h('ul', { class: 'iv-cal-events' }, events.map((iv) => h('li', {},
          h('button', { type: 'button', class: `iv-ev iv-ev-${(STONE[iv.status] || 'neutral')}`, onclick: () => openDetails(iv) },
            h('span', { class: 'iv-ev-time tnum', text: fmtTime(iv.at) }),
            h('span', { class: 'iv-ev-name', text: svc.candidate(iv.candidateId)?.name || 'Candidate' }),
            h('span', { class: 'sr-only', text: `, ${iv.status}` }))))) : null));
    }
    while (cells.length % 7) cells.push(h('td', { class: 'iv-cal-pad', 'aria-hidden': 'true' }));
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(h('tr', {}, cells.slice(i, i + 7)));

    return h('div', { class: 'iv-cal' },
      h('div', { class: 'iv-cal-nav' },
        h('button', { type: 'button', class: 'btn btn-sm btn-ghost iv-prev', 'aria-label': 'Previous month', onclick: () => shift(-1) }, icon('chevron-left'), h('span', { class: 'hide-sm', text: 'Previous' })),
        h('h2', { class: 'iv-cal-title', 'aria-live': 'polite' }, label, h('span', { class: 'small muted', text: ` · ${plural(monthCount, 'interview')}` })),
        h('button', { type: 'button', class: 'btn btn-sm btn-ghost iv-next', 'aria-label': 'Next month', onclick: () => shift(1) }, h('span', { class: 'hide-sm', text: 'Next' }), icon('chevron-right'))),
      h('table', { class: 'iv-cal-grid' },
        h('caption', { class: 'sr-only', text: `Interviews in ${label} (IST)` }),
        h('thead', {}, h('tr', {}, DOW.map(([s, l]) => h('th', { scope: 'col' }, h('abbr', { title: l, text: s }))))),
        h('tbody', {}, rows)),
      h('p', { class: 'xs subtle', text: 'Dates and times in IST. Select an interview to see its details and actions.' }));
  }

  function openDetails(iv) {
    let m;
    const refresh = () => { m?.close(); render(); };
    m = modal({ title: 'Interview', label: fmtIST(iv.at), size: 'modal-lg', body: ivCard(iv, { onChange: refresh }) });
  }

  // ---- schedule / edit form
  function openForm({ iv = null, candidateId = '' } = {}) {
    const can = svc.can('interviews');
    const preId = iv?.candidateId || candidateId;
    const pool = svc.candidates().filter((c) => c.shortlisted || ACTIVE_STATUSES.includes(c.status) || c.id === preId).sort(svc.SORTS.name);
    const candSel = selectEl([['', 'Choose a candidate…'], ...pool.map((c) => [c.id, `${c.name} · ${svc.roleName(c.primaryRoleId)}${c.shortlisted ? ' (shortlisted)' : ''}`])], preId);
    const roleSel = selectEl(svc.roles().map((r) => [r.id, r.name]), iv?.roleId || svc.candidate(preId)?.primaryRoleId || '');
    candSel.addEventListener('change', () => { const c = svc.candidate(candSel.value); if (c) roleSel.value = c.primaryRoleId; changed(); });
    const tomorrow = new Date(Date.now() + IST + 864e5).toISOString().slice(0, 10);
    const when = h('input', { class: 'input', type: 'datetime-local', step: 300, value: iv ? toLocalInput(iv.at) : `${tomorrow}T10:00` });
    const dur = h('input', { class: 'input', type: 'number', min: 15, max: 180, step: 5, value: iv?.duration || 45, inputmode: 'numeric' });
    const reviewers = svc.settings().reviewers.map((r) => r.name);
    const who = selectEl(iv?.interviewer && !reviewers.includes(iv.interviewer) ? [iv.interviewer, ...reviewers] : reviewers, iv?.interviewer || reviewers[0]);
    const mode = selectEl(MODES, iv?.mode || 'Online');
    const link = h('input', { class: 'input', type: 'url', inputmode: 'url', maxlength: 300, placeholder: 'https://example.com/meet/cid-demo', value: iv?.link || '' });
    const loc = h('input', { class: 'input', type: 'text', maxlength: 200, placeholder: 'CID office (address to be confirmed)', value: iv?.location || '' });
    const instr = h('textarea', { class: 'textarea', rows: 3, maxlength: 1000 });
    instr.value = iv?.instructions ?? 'Please keep your portfolio ready to share on screen.';
    const linkField = field('Meeting link', link, { hint: 'https:// links only. Use example.com addresses in this demo.' });
    const locField = field('Location', loc);
    const syncMode = () => { linkField.hidden = mode.value !== 'Online'; locField.hidden = mode.value !== 'In-person'; };
    mode.addEventListener('change', () => { syncMode(); changed(); });
    syncMode();

    const errors = h('div', { class: 'iv-errors', role: 'alert' });
    const conflictBox = h('div', { class: 'iv-form-conflicts', 'aria-live': 'polite' });
    let confirmAnyway = false;
    const save = h('button', { type: 'submit', class: 'btn btn-primary', disabled: !can, text: iv ? 'Save changes' : 'Schedule interview' });
    const cancel = h('button', { type: 'button', class: 'btn btn-ghost', text: 'Cancel' });
    function changed() { if (confirmAnyway) { confirmAnyway = false; conflictBox.replaceChildren(); save.textContent = iv ? 'Save changes' : 'Schedule interview'; } }
    for (const el of [when, dur, who, link, loc, instr, roleSel]) el.addEventListener('input', changed);

    const formId = `ivf-${Math.random().toString(36).slice(2, 7)}`;
    const form = h('form', { class: 'stack', id: formId, novalidate: true },
      errors,
      field('Candidate', candSel, { required: true }),
      h('div', { class: 'form-grid' },
        field('Role', roleSel),
        field('Date and time (IST)', when, { required: true }),
        field('Duration (minutes)', dur, { hint: '15 to 180 minutes.', required: true }),
        field('Interviewer', who),
        field('Mode', mode)),
      linkField, locField,
      field('Instructions for the candidate', instr),
      conflictBox,
      h('p', { class: 'xs subtle', text: 'Saving records the interview only. Prepare the invitation afterwards; nothing is sent automatically.' }));
    save.setAttribute('form', formId);
    const m = modal({ title: iv ? 'Edit or reschedule interview' : 'Schedule an interview', label: 'Synthetic demonstration data', size: 'modal-lg', body: form, footer: [cancel, save] });
    cancel.addEventListener('click', () => m.close());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const problems = [];
      const mark = (el, bad) => (bad ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'));
      const d = Number(dur.value);
      const rawLink = link.value.trim();
      const okLink = safeUrl(rawLink);
      mark(candSel, !candSel.value); if (!candSel.value) problems.push('Choose a candidate.');
      const badWhen = !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when.value);
      mark(when, badWhen); if (badWhen) problems.push('Enter a date and time.');
      const badDur = !Number.isInteger(d) || d < 15 || d > 180;
      mark(dur, badDur); if (badDur) problems.push('Duration must be a whole number from 15 to 180 minutes.');
      const badLink = mode.value === 'Online' && rawLink && (!okLink || !okLink.startsWith('https:'));
      mark(link, badLink); if (badLink) problems.push('The meeting link must be a valid https:// address.');
      errors.replaceChildren(...(problems.length ? [h('div', { class: 'notice warning' }, icon('alert'), h('ul', { class: 'iv-error-list' }, problems.map((p) => h('li', { text: p }))))] : []));
      if (problems.length) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }

      const draft = {
        candidateId: candSel.value, roleId: roleSel.value, at: fromLocalInput(when.value), duration: d, interviewer: who.value, mode: mode.value,
        link: mode.value === 'Online' ? okLink : '', location: mode.value === 'In-person' ? loc.value.trim().slice(0, 200) : '', instructions: instr.value.trim().slice(0, 1000),
      };
      if (iv) {
        draft.id = iv.id;
        // A changed time on an open interview counts as a reschedule.
        if (draft.at !== iv.at && !CLOSED.includes(iv.status)) draft.status = 'Rescheduled';
      }
      const clash = svc.conflicts({ ...draft, id: draft.id });
      if (clash.length && !confirmAnyway) {
        confirmAnyway = true;
        conflictBox.replaceChildren(conflictNotice(clash), h('p', { class: 'small', text: 'Change the time or interviewer, or choose “Save anyway” to keep the overlap.' }));
        save.textContent = 'Save anyway';
        save.focus();
        return;
      }
      const saved = await attempt(() => svc.saveInterview(draft), iv ? 'Interview updated.' : 'Interview scheduled. Prepare the invitation when ready.');
      if (saved) { m.close(); render(); }
    });
    (preId ? when : candSel).focus();
  }

  render();

  // ?candidate=<id> opens the schedule form prefilled.
  const pre = params().get('candidate');
  if (pre) {
    history.replaceState(null, '', location.pathname);
    if (!svc.candidate(pre)) toast('That candidate could not be found.', 'warning');
    else if (!svc.can('interviews')) toast('Your demo role cannot schedule interviews. Switch role in the top bar to try it.', 'warning');
    else openForm({ candidateId: pre });
  }
}
