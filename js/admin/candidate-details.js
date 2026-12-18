// Candidate details (admin/candidate-details.html?id=<id>&tab=<tab>).
// Header with actions, a quick panel (reviewer, priority, tags), twelve lazy tabs and a print summary.
// Every change goes through service.js inside attempt(); the header, side panel and the open tab are
// re-rendered afterwards so the page always reflects the store. All records are synthetic.
import { h, icon, params } from '../dom.js';
import { url } from '../config.js';
import {
  svc, adminUrl, detailsUrl, statusBadge, scoreEl, statusSelect, shortlistButton, compareIds, toggleCompare,
  addToListDialog, contactButtons, logDialog, facts, pageHead, readOnlyNote, fmtDay, fmtIST,
} from './common.js';
import { toast, attempt, modal, confirmDialog, promptDialog, field, selectEl, tabSet, ratingInput, avatar, badge, demoBadge, emptyState, noticeEl, stars } from '../ui.js';
import { safeUrl, hostOf, fmtSize } from '../security.js';
import { mediaPreview } from '../file-preview.js';

const TABS = [
  ['overview', 'Overview'], ['personal', 'Personal details'], ['professional', 'Professional details'], ['answers', 'Role answers'],
  ['portfolio', 'Portfolio'], ['cv', 'CV'], ['social', 'Social links'], ['ratings', 'Ratings'], ['notes', 'Notes'],
  ['history', 'Status history'], ['interviews', 'Interviews'], ['communications', 'Communications'],
];
const KIND_ICON = { video: 'video', image: 'image', audio: 'headphones', pdf: 'file-text', link: 'link' };
const KIND_LABEL = { video: 'Video', image: 'Image', audio: 'Audio', pdf: 'PDF', link: 'Link' };
const CV_REVIEW = ['Not reviewed', 'Reviewed', 'Needs another look', 'Strong CV'];
const JOINING_STATUSES = ['selected', 'offer-pending', 'hired'];
const SOCIAL = [
  ['instagram', 'Instagram', 'instagram'], ['youtube', 'YouTube', 'play'], ['linkedin', 'LinkedIn', 'briefcase'], ['behance', 'Behance', 'palette'],
  ['facebook', 'Facebook', 'share'], ['x', 'X (Twitter)', 'share'], ['tiktok', 'TikTok', 'music'], ['vimeo', 'Vimeo', 'video'], ['website', 'Website', 'globe'],
];
const OUTCOME_TONE = {
  'Contacted successfully': 'success', 'Candidate interested': 'success', 'Interview confirmed': 'success', 'Candidate confirmed': 'success',
  'No response': 'warning', Busy: 'warning', 'Switched off': 'warning', 'Follow-up required': 'warning', 'Candidate requested callback': 'warning',
  'Incorrect number': 'danger', 'Candidate not interested': 'danger',
};
const IV_TONE = { Scheduled: 'info', Confirmed: 'info', Completed: 'success', Cancelled: 'danger', Rescheduled: 'warning', 'No-show': 'danger' };

// Page state.
const st = { id: '', tab: 'overview', kind: '', ts: null, view: null, headEl: null, quickEl: null, joinEl: null, printEl: null };
const cur = () => svc.candidate(st.id);

// ------------------------------------------------------------------ small helpers
/** Same-site asset path → absolute URL. External or scheme URLs are never embedded (returns ''). */
const asset = (p) => (typeof p === 'string' && p && !/^[a-z][a-z0-9+.-]*:/i.test(p) && !p.startsWith('//') ? url(p) : '');
const dash = (v) => (Array.isArray(v) ? (v.length ? v.join(', ') : '—') : (v === '' || v === null || v === undefined ? '—' : String(v)));
const tagsEl = (list) => (list?.length ? h('div', { class: 'tags' }, list.map((t) => h('span', { class: 'tag', text: t }))) : '—');
const section = (title, ...children) => h('section', { class: 'cd-section' }, h('h3', { text: title }), ...children);
const locationText = (c) => [c.location?.city, c.location?.district, c.location?.state, c.location?.country].filter(Boolean).join(', ') || '—';
const yesNo = (v) => h('span', { class: `cd-yn ${v ? 'is-yes' : 'is-no'}` }, icon(v ? 'check' : 'x'), v ? 'Yes' : 'No');
const sortedNotes = (c) => [...(c.notes || [])].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.at).localeCompare(String(a.at)));

/** Safe external link: http(s) only, opens in a new tab, never embedded. */
function extLink(href, text) {
  const safe = safeUrl(href);
  if (!safe) return h('span', { class: 'subtle', text: 'Link hidden (not a valid web address)' });
  return h('a', { href: safe, target: '_blank', rel: 'noopener noreferrer', class: 'cd-ext' }, text || hostOf(safe) || safe, icon('external'), h('span', { class: 'sr-only', text: ' (opens in a new tab)' }));
}

async function openExternal(href) {
  const ok = await confirmDialog({
    title: 'Leave the admin portal?',
    text: `This opens ${hostOf(href) || 'an external website'} in a new tab. That site is outside CID's control: check the address before you sign in or enter any information there.`,
    confirmLabel: 'Open link',
  });
  if (ok) window.open(href, '_blank', 'noopener,noreferrer');
}

function workThumb(w, cls = 'cd-thumb') {
  const src = w.kind === 'image' ? asset(w.thumb || w.src) : '';
  return src
    ? h('img', { src, alt: '', class: cls, loading: 'lazy', decoding: 'async' })
    : h('span', { class: `${cls} cd-thumb-icon`, 'aria-hidden': 'true' }, icon(KIND_ICON[w.kind] || 'file-text'));
}

// ------------------------------------------------------------------ page
export async function init({ view }) {
  const p = params();
  st.id = p.get('id') || '';
  st.view = view;
  const c = st.id && cur();
  if (!c) {
    view.replaceChildren(
      pageHead('Candidate details'),
      emptyState({
        iconName: 'search', title: 'Candidate not found',
        text: st.id ? 'No candidate matches this link. The record may have been deleted, or the demo data was reset.' : 'No candidate was selected.',
        action: h('a', { class: 'btn btn-primary', href: adminUrl('candidates.html') }, icon('chevron-left'), 'Back to all candidates'),
      }));
    return;
  }
  document.title = `${c.name} | Candidate details | CID Recruitment`;
  const want = p.get('tab');
  st.tab = TABS.some(([id]) => id === want) ? want : 'overview';

  st.headEl = h('div', { class: 'cd-head-wrap' });
  st.quickEl = h('section', { class: 'card panel cd-quick no-print', 'aria-labelledby': 'cd-quick-h' });
  st.joinEl = h('div', { class: 'cd-join-wrap' });
  st.printEl = h('section', { class: 'cd-print', 'aria-hidden': 'true' });

  st.ts = tabSet(TABS.map(([id, label]) => ({ id, label, render: () => RENDER[id]() })), { label: 'Candidate sections', initial: st.tab });
  // Track the open tab and keep ?tab= in the URL (tabSet has no change callback, so read the selection after its own handlers run).
  const tablist = st.ts.el.querySelector('[role="tablist"]');
  const sync = () => { const t = tablist.querySelector('[aria-selected="true"]'); if (t && t.dataset.tab !== st.tab) { st.tab = t.dataset.tab; syncUrl(); } };
  tablist.addEventListener('click', sync);
  tablist.addEventListener('keydown', () => queueMicrotask(sync));

  view.replaceChildren(
    pageHead(c.name, `${c.ref} · Candidate details · synthetic demonstration record`, navButtons(c)),
    readOnlyNote(),
    st.headEl,
    h('div', { class: 'cd-layout' },
      h('div', { class: 'cd-main card panel no-print' }, st.ts.el),
      h('aside', { class: 'cd-aside', 'aria-label': 'Recruitment details' }, st.quickEl, st.joinEl)),
    st.printEl,
  );
  renderHeader(); renderQuick(); renderJoining(); renderPrint();
}

function syncUrl() {
  try { history.replaceState(null, '', detailsUrl(st.id, st.tab === 'overview' ? undefined : st.tab)); } catch { /* ignore */ }
}
function goTab(id) { st.tab = id; st.ts.select(id); syncUrl(); }

/** Re-render everything that depends on the record, keeping keyboard focus where it was when possible. */
function refresh() {
  if (!cur()) { location.href = adminUrl('candidates.html'); return; }
  const fk = document.activeElement?.closest?.('[data-fk]')?.dataset.fk;
  renderHeader(); renderQuick(); renderJoining(); renderPrint();
  st.ts.invalidate(); st.ts.rerender(st.tab);
  if (fk) st.view.querySelector(`[data-fk="${fk}"]`)?.focus();
}

function navButtons(c) {
  const order = svc.filterCandidates({}).sort(svc.SORTS.newest);
  const i = order.findIndex((x) => x.id === c.id);
  const prev = i > 0 ? order[i - 1] : null;
  const next = i >= 0 && i < order.length - 1 ? order[i + 1] : null;
  const nav = (target, label, ic) => (target
    ? h('a', { class: 'btn btn-sm btn-ghost', href: detailsUrl(target.id), title: `${label}: ${target.name}`, 'aria-label': `${label}: ${target.name}` }, ic === 'chevron-left' ? icon(ic) : null, label, ic === 'chevron-right' ? icon(ic) : null)
    : h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: true, title: i < 0 ? 'Archived records are not part of the active order' : `No ${label.toLowerCase()}` }, ic === 'chevron-left' ? icon(ic) : null, label, ic === 'chevron-right' ? icon(ic) : null));
  return [
    h('a', { class: 'btn btn-sm btn-ghost', href: adminUrl('candidates.html') }, icon('list'), 'All candidates'),
    h('nav', { class: 'cluster cd-nav', 'aria-label': 'Candidate navigation (newest first)' }, nav(prev, 'Previous', 'chevron-left'), nav(next, 'Next', 'chevron-right')),
  ];
}

// ------------------------------------------------------------------ header
function renderHeader() {
  const c = cur();
  const extraRoles = (c.additionalRoleIds || []).map(svc.roleName);
  const inCmp = compareIds().includes(c.id);
  const n = svc.ratedCount(c);
  const total = svc.settings().ratingCriteria.length;

  const status = statusSelect(c, refresh); status.dataset.fk = 'status';
  const shortlist = shortlistButton(c, refresh); shortlist.dataset.fk = 'shortlist';
  const cmpBtn = h('button', { class: `btn btn-sm ${inCmp ? 'btn-outline is-active' : 'btn-ghost'}`, type: 'button', 'aria-pressed': String(inCmp), dataset: { fk: 'compare' } }, icon('git-compare'), inCmp ? 'In comparison' : 'Compare');
  cmpBtn.addEventListener('click', () => { if (toggleCompare(c.id)) { toast(inCmp ? 'Removed from comparison.' : 'Added to comparison.', 'info'); refresh(); } });
  const listBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !svc.can('lists'), dataset: { fk: 'list' } }, icon('layers'), 'Add to list');
  listBtn.addEventListener('click', () => addToListDialog([c.id], refresh));
  const archiveBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', disabled: !svc.can('candidates'), dataset: { fk: 'archive' } }, icon(c.archived ? 'refresh' : 'box'), c.archived ? 'Restore' : 'Archive');
  archiveBtn.addEventListener('click', () => archive(c));
  const delBtn = h('button', { class: 'btn btn-sm btn-danger', type: 'button', disabled: !svc.can('delete'), title: svc.can('delete') ? '' : 'Only the Owner or Super Admin demo roles can delete permanently' }, icon('trash'), 'Delete permanently');
  delBtn.addEventListener('click', () => removeForever(c));
  const printBtn = h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => window.print() }, icon('printer'), 'Print profile');

  st.headEl.replaceChildren(h('section', { class: 'card panel cd-head', 'aria-label': 'Candidate summary' },
    c.archived ? h('div', { class: 'notice warning cd-archived', role: 'note' }, icon('alert'),
      h('div', {}, h('strong', { text: 'Archived candidate. ' }), 'This record is hidden from active lists, the pipeline and reports. Restore it to bring it back.')) : null,
    h('div', { class: 'cd-id' },
      avatar(c.name, 'avatar-xl cd-avatar'),
      h('div', { class: 'cd-id-text' },
        h('p', { class: 'cd-role' }, h('strong', { text: svc.roleName(c.primaryRoleId) }), extraRoles.length ? h('span', { class: 'muted', text: ` · also ${extraRoles.join(', ')}` }) : null),
        h('p', { class: 'xs subtle tnum', text: `Reference ${c.ref}` }),
        h('div', { class: 'cluster cd-badges' },
          statusBadge(c.status),
          demoBadge('Synthetic record'),
          c.simulatedSubmission ? badge('Simulated website application', 'info', 'globe') : null,
          c.shortlisted ? badge(`Shortlisted${c.priority ? ` · ${c.priority} priority` : ''}`, 'gold', 'bookmark') : null,
          c.archived ? badge('Archived', 'warning', 'box') : null)),
      h('div', { class: 'cd-score-box' },
        h('span', { class: 'xs subtle', text: 'Weighted rating' }),
        scoreEl(c),
        h('span', { class: 'xs subtle', text: `${n} of ${total} criteria rated` }))),
    h('div', { class: 'cd-actions no-print', role: 'group', 'aria-label': 'Candidate actions' },
      h('div', { class: 'cluster cd-action-row' },
        h('label', { class: 'cd-status-ctl' }, h('span', { class: 'xs subtle', text: 'Status' }), status),
        shortlist, cmpBtn,
        inCmp ? h('a', { class: 'btn btn-sm btn-ghost', href: adminUrl('compare.html') }, `Open comparison (${compareIds().length})`) : null,
        listBtn),
      h('div', { class: 'cluster cd-action-row' },
        contactButtons(c, { onLogged: refresh }),
        h('a', { class: 'btn btn-sm btn-ghost', href: adminUrl('candidate-form.html', { id: c.id }) }, icon('edit'), 'Edit'),
        archiveBtn, printBtn, delBtn))));
}

async function archive(c) {
  const to = !c.archived;
  const ok = await confirmDialog({
    title: to ? `Archive ${c.name}?` : `Restore ${c.name}?`,
    text: to ? 'Archived candidates are hidden from lists, the pipeline and reports. You can restore them at any time.' : 'The candidate returns to active lists with their current status.',
    confirmLabel: to ? 'Archive' : 'Restore',
  });
  if (ok && await attempt(() => svc.archiveCandidate(c.id, to), to ? 'Candidate archived.' : 'Candidate restored.')) refresh();
}

async function removeForever(c) {
  const input = h('input', { class: 'input', type: 'text', autocomplete: 'off', spellcheck: 'false' });
  const extra = h('div', { class: 'stack' },
    noticeEl('This permanently removes the candidate with their notes, ratings, list memberships and interviews from this browser’s demo data. It cannot be undone, except by resetting all demo data.', 'warning', 'alert'),
    field(`Type the reference ${c.ref} to confirm`, input));
  const ok = await confirmDialog({ title: `Delete ${c.name} permanently?`, text: 'Consider archiving instead: archived records can be restored.', confirmLabel: 'Delete permanently', danger: true, extra });
  if (!ok) return;
  if (input.value.trim() !== c.ref) { toast('The reference did not match, so nothing was deleted.', 'warning'); return; }
  if (await attempt(() => svc.deleteCandidate(c.id), 'Candidate deleted.')) {
    if (compareIds().includes(c.id)) toggleCompare(c.id);
    location.href = adminUrl('candidates.html');
  }
}

// ------------------------------------------------------------------ quick panel
function renderQuick() {
  const c = cur();
  const s = svc.settings();
  const canEdit = svc.can('candidates');
  const tags = c.tags || [];

  const rev = selectEl([['', 'Unassigned'], ...s.reviewers.map((r) => [r.id, r.name])], c.reviewerId || '', { disabled: !canEdit, dataset: { fk: 'reviewer' } });
  rev.addEventListener('change', async () => {
    if (await attempt(() => svc.assignReviewer(c.id, rev.value || null), 'Reviewer updated.')) refresh(); else rev.value = c.reviewerId || '';
  });
  const pri = selectEl([['', 'No priority'], 'High', 'Normal', 'Low'], c.priority || '', { disabled: !svc.can('status'), dataset: { fk: 'priority' } });
  pri.addEventListener('change', async () => {
    if (await attempt(() => svc.setPriority(c.id, pri.value || null), 'Priority updated.')) refresh(); else pri.value = c.priority || '';
  });

  const saveTags = async (next, msg) => {
    if (await attempt(() => svc.setTags(c.id, next), msg)) { refresh(); document.getElementById('cd-tag-input')?.focus(); }
  };
  const tagInput = h('input', { class: 'input', type: 'text', id: 'cd-tag-input', maxlength: 40, list: 'cd-tag-suggestions', disabled: !canEdit, autocomplete: 'off' });
  const datalist = h('datalist', { id: 'cd-tag-suggestions' }, s.tagSuggestions.filter((t) => !tags.includes(t)).map((t) => h('option', { value: t })));
  const tagForm = h('form', { class: 'cd-tag-form' },
    field('Add a tag', tagInput, { hint: 'Choose a suggestion or type your own (up to 20 tags).' }),
    h('button', { class: 'btn btn-sm btn-outline', type: 'submit', disabled: !canEdit }, icon('plus'), 'Add'), datalist);
  tagForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = tagInput.value.trim();
    if (!v) { tagInput.focus(); return; }
    if (tags.some((t) => t.toLowerCase() === v.toLowerCase())) { toast('That tag is already added.', 'info'); return; }
    saveTags([...tags, v], `Tag “${v}” added.`);
  });

  st.quickEl.replaceChildren(
    h('div', { class: 'panel-head' }, h('h2', { id: 'cd-quick-h', text: 'Recruitment' })),
    field('Reviewer', rev),
    field('Priority', pri),
    h('div', { class: 'cd-tags-box' },
      h('h3', { class: 'cd-sub', text: 'Tags' }),
      tags.length
        ? h('ul', { class: 'cd-tags', 'aria-label': 'Current tags' }, tags.map((t) => h('li', { class: 'cd-tag' }, h('span', { text: t }),
          h('button', { type: 'button', class: 'cd-tag-x', 'aria-label': `Remove tag ${t}`, disabled: !canEdit, onclick: () => saveTags(tags.filter((x) => x !== t), `Tag “${t}” removed.`) }, icon('x')))))
        : h('p', { class: 'small subtle', text: 'No tags yet.' }),
      tagForm),
    facts([
      ['Applied', fmtIST(c.appliedAt)],
      ['Source', c.source || '—'],
      ['Last updated', fmtIST(c.updatedAt)],
      ['Lists', (c.lists || []).map((id) => svc.list(id)?.name).filter(Boolean).join(', ') || '—'],
    ], 'cd-quick-facts'));
}

function renderJoining() {
  const c = cur();
  if (!JOINING_STATUSES.includes(c.status)) { st.joinEl.replaceChildren(); return; }
  const j = c.joining;
  st.joinEl.replaceChildren(h('section', { class: 'card panel cd-joining', 'aria-labelledby': 'cd-join-h' },
    h('div', { class: 'panel-head' }, h('h2', { id: 'cd-join-h' }, icon('handshake'), ' Joining details')),
    j ? facts([
      ['Joining date', j.date ? fmtDay(j.date) : 'Not set'],
      ['Availability', j.availability || '—'],
      ['Confirmed', yesNo(!!j.confirmed)],
      ['Remarks', j.remarks || '—'],
    ]) : h('p', { class: 'small muted', text: 'No joining details recorded yet.' }),
    h('a', { class: 'btn btn-sm btn-ghost no-print', href: adminUrl('selected-candidates.html') }, 'Manage on Selected team', icon('arrow-right'))));
}

// ------------------------------------------------------------------ print summary (hidden on screen)
function renderPrint() {
  const c = cur();
  const crit = c.rating?.criteria || {};
  st.printEl.replaceChildren(
    h('h2', { text: 'Candidate profile (synthetic demonstration record)' }),
    h('p', { class: 'small', text: `Printed ${fmtIST(new Date().toISOString())}. Ratings support, and never replace, human hiring decisions.` }),
    section('Contact and location', facts([
      ['Email (synthetic)', c.email], ['Mobile (synthetic)', `${c.countryCode || ''} ${c.mobile || ''}`.trim()], ['Location', locationText(c)],
      ['Preferred location', dash(c.preferredLocation)], ['Willing to relocate', dash(c.relocate)], ['Languages', dash(c.languages)],
    ])),
    section('Professional', facts([
      ['Designation', dash(c.designation)], ['Experience', `${svc.experienceLabel(c.experienceLevel)} · ${c.years || 0} year(s)`],
      ['Employment status', dash(c.employmentStatus)], ['Education', dash(c.education)], ['Availability', dash(c.availability)],
      ['Notice period', dash(c.noticePeriod)], ['Skills', dash(c.skills)], ['Software', dash(c.software)], ['Equipment', dash(c.equipment)],
      ['Portfolio items', String((c.portfolio || []).length)], ['CV', c.cv ? `${c.cv.name} (${c.cv.reviewStatus || 'Not reviewed'})` : 'No CV'],
    ])),
    c.summary ? section('Summary', h('p', { text: c.summary })) : null,
    section('Ratings', facts(svc.settings().ratingCriteria.map((k) => [k.label, typeof crit[k.id] === 'number' ? `${crit[k.id]} / 5` : 'Not rated']))),
  );
}

// ------------------------------------------------------------------ tabs
const RENDER = {
  overview: tabOverview, personal: tabPersonal, professional: tabProfessional, answers: tabAnswers, portfolio: tabPortfolio, cv: tabCv,
  social: tabSocial, ratings: tabRatings, notes: tabNotes, history: tabHistory, interviews: tabInterviews, communications: tabCommunications,
};

function tabOverview() {
  const c = cur();
  const works = c.portfolio || [];
  const featured = works.find((w) => w.featured) || works[0];
  const note = sortedNotes(c)[0];
  const now = Date.now();
  const nextIv = svc.interviewsFor(c.id).find((iv) => Date.parse(iv.at) >= now && !['Cancelled', 'Completed'].includes(iv.status));
  const linkBtn = (text, tab) => h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: () => goTab(tab) }, text, icon('arrow-right'));

  return h('div', { class: 'cd-tab' },
    section('Summary', h('p', { class: 'cd-prose', text: c.summary || 'No summary provided.' })),
    section('Key facts', facts([
      ['Primary role', svc.roleName(c.primaryRoleId)],
      ['Additional roles', dash((c.additionalRoleIds || []).map(svc.roleName))],
      ['Experience', `${svc.experienceLabel(c.experienceLevel)} · ${c.years || 0} year(s)`],
      ['Location', locationText(c)],
      ['Availability', dash(c.availability)],
      ['Employment preference', dash(c.employmentPreference)],
      ['Languages', dash(c.languages)],
      ['CV', c.cv ? c.cv.reviewStatus || 'Not reviewed' : 'No CV'],
      ['Portfolio', `${works.length} item(s)`],
    ])),
    h('div', { class: 'cd-ov-grid' },
      h('div', { class: 'cd-ov-card' },
        h('h3', { text: 'Featured work' }),
        featured
          ? h('button', { class: 'cd-work cd-work-inline', type: 'button', onclick: () => openWork(featured.id) },
            h('span', { class: 'cd-work-media' }, workThumb(featured)),
            h('span', { class: 'cd-work-body' }, h('strong', { class: 'cd-work-title', text: featured.title }), h('span', { class: 'xs subtle', text: `${KIND_LABEL[featured.kind] || featured.kind} · ${featured.category || ''}` })))
          : h('p', { class: 'small subtle', text: 'No portfolio items.' }),
        works.length ? linkBtn('All portfolio items', 'portfolio') : null),
      h('div', { class: 'cd-ov-card' },
        h('h3', { text: note?.pinned ? 'Pinned note' : 'Latest note' }),
        note ? h('blockquote', { class: 'cd-quote' }, h('p', { text: note.text }), h('footer', { class: 'xs subtle', text: `${note.author} · ${fmtIST(note.at)}` }))
          : h('p', { class: 'small subtle', text: 'No notes yet.' }),
        linkBtn('All notes', 'notes')),
      h('div', { class: 'cd-ov-card' },
        h('h3', { text: 'Next interview' }),
        nextIv ? facts([['When', fmtIST(nextIv.at)], ['Mode', nextIv.mode], ['Interviewer', nextIv.interviewer]])
          : h('p', { class: 'small subtle', text: 'No upcoming interview.' }),
        h('a', { class: 'btn btn-xs btn-ghost', href: adminUrl('interviews.html', { candidate: c.id }) }, nextIv ? 'Manage interviews' : 'Schedule interview', icon('arrow-right')))));
}

function tabPersonal() {
  const c = cur();
  return h('div', { class: 'cd-tab' },
    noticeEl('These contact details are synthetic (example.com addresses and 00000 numbers). This demonstration must never hold real personal data.', 'info', 'shield'),
    section('Contact details', facts([
      ['First name', dash(c.firstName)], ['Last name', dash(c.lastName)], ['Email', dash(c.email)],
      ['Mobile', c.mobile ? `${c.countryCode || ''} ${c.mobile}`.trim() : '—'],
      ['WhatsApp', c.whatsapp ? `${c.countryCode || ''} ${c.whatsapp}`.trim() : '—'],
    ])),
    section('Location', facts([
      ['City', dash(c.location?.city)], ['District', dash(c.location?.district)], ['State', dash(c.location?.state)], ['Country', dash(c.location?.country)],
      ['Preferred work location', dash(c.preferredLocation)], ['Willing to relocate', dash(c.relocate)],
    ])),
    section('Languages', tagsEl(c.languages)));
}

function tabProfessional() {
  const c = cur();
  const con = c.consents || {};
  return h('div', { class: 'cd-tab' },
    section('Experience', facts([
      ['Designation', dash(c.designation)], ['Experience level', svc.experienceLabel(c.experienceLevel)], ['Years of experience', String(c.years || 0)],
      ['Employment status', dash(c.employmentStatus)], ['Current organisation', dash(c.organization)], ['Employment preference', dash(c.employmentPreference)],
      ['Education', dash(c.education)], ['Certifications', dash(c.certifications)],
      ['Availability', dash(c.availability)], ['Notice period', dash(c.noticePeriod)], ['Expected compensation', dash(c.expectedCompensation)],
    ])),
    section('Skills', tagsEl(c.skills)),
    (c.technicalSkills || []).length ? section('Technical skills', tagsEl(c.technicalSkills)) : null,
    section('Software', tagsEl(c.software)),
    section('Equipment', tagsEl(c.equipment)),
    section('Previous projects', h('p', { class: 'cd-prose', text: c.previousProjects || '—' })),
    section('Application answers', facts([
      ['Why CID', dash(c.why)], ['Why they suit the role', dash(c.suitability)], ['Additional information', dash(c.additionalInfo)], ['Comments', dash(c.comments)],
      ['Heard about CID from', dash(c.heardFrom)], ['Referral', dash(c.referral)],
    ], 'cd-answers')),
    section('Consents', facts([
      ['Information is accurate', yesNo(!!con.accurate)], ['Permission to review work', yesNo(!!con.permission)], ['Accepted privacy notice', yesNo(!!con.privacy)],
      ['Agreed to be contacted', yesNo(!!con.contact)], ['Keep in talent pool', yesNo(!!con.talentPool)],
    ])));
}

function answerValue(q, v) {
  const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
  if (empty) return h('span', { class: 'subtle', text: 'Not answered' });
  if (Array.isArray(v)) return v.join(', ');
  if (q.id === 'followers' || /self-reported/i.test(q.label || '')) {
    const n = Number(v);
    return h('span', {}, Number.isFinite(n) ? n.toLocaleString('en-IN') : String(v), ' ', badge('Self-reported, not verified', 'neutral'));
  }
  if (q.type === 'url' || (typeof v === 'string' && /^https?:\/\//i.test(v))) return extLink(v);
  return String(v);
}
const humanise = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (m) => m.toUpperCase());

function tabAnswers() {
  const c = cur();
  const r = svc.role(c.primaryRoleId);
  const set = r ? svc.questionSets()[r.questionSet] : null;
  const answers = c.roleAnswers || {};
  const qs = set?.questions || [];
  const known = new Set(qs.map((q) => q.id));
  const extra = Object.keys(answers).filter((k) => !known.has(k));
  if (!qs.length && !extra.length) return emptyState({ iconName: 'file-text', title: 'No role answers', text: 'There are no role-specific questions or answers for this candidate.' });
  return h('div', { class: 'cd-tab' },
    qs.length ? section(set.title || `Questions for ${svc.roleName(c.primaryRoleId)}`, facts(qs.map((q) => [q.label, answerValue(q, answers[q.id])]), 'cd-answers')) : null,
    extra.length ? section('Other answers', facts(extra.map((k) => [humanise(k), answerValue({ id: k, label: k }, answers[k])]), 'cd-answers')) : null,
    h('p', { class: 'xs subtle', text: 'Links open in a new tab and are never embedded. Counts and claims are as stated by the candidate.' }));
}

// ---- portfolio
function tabPortfolio() {
  const c = cur();
  const works = c.portfolio || [];
  if (!works.length) return emptyState({ iconName: 'image', title: 'No portfolio items', text: 'This candidate has not added any portfolio work.' });
  const kinds = svc.portfolioKinds(c);
  if (st.kind && !kinds.includes(st.kind)) st.kind = '';
  const grid = h('ul', { class: 'cd-works', 'aria-label': 'Portfolio items' });
  const count = h('p', { class: 'xs subtle', 'aria-live': 'polite' });
  const chips = ['', ...kinds].map((k) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(st.kind === k), dataset: { kind: k } },
    k ? icon(KIND_ICON[k] || 'file-text') : null, k ? KIND_LABEL[k] || k : 'All', h('span', { class: 'tnum subtle', text: String(k ? works.filter((w) => w.kind === k).length : works.length) })));
  const draw = () => {
    chips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === st.kind)));
    const shown = works.filter((w) => !st.kind || w.kind === st.kind);
    count.textContent = `Showing ${shown.length} of ${works.length} item${works.length === 1 ? '' : 's'}`;
    grid.replaceChildren(...shown.map(workCard));
  };
  chips.forEach((b) => b.addEventListener('click', () => { st.kind = b.dataset.kind; draw(); }));
  draw();
  return h('div', { class: 'cd-tab' },
    h('div', { class: 'cluster cd-chips', role: 'group', 'aria-label': 'Filter portfolio by type' }, chips),
    count, grid,
    h('p', { class: 'xs subtle', text: 'Sample media are bundled synthetic files or illustrative stock photographs. External links are never embedded.' }));
}

function workCard(w) {
  return h('li', {}, h('button', { type: 'button', class: 'cd-work', onclick: () => openWork(w.id) },
    h('span', { class: 'cd-work-media' }, workThumb(w), w.featured ? h('span', { class: 'badge badge-gold cd-feat' }, icon('star'), 'Featured') : null),
    h('span', { class: 'cd-work-body' },
      h('strong', { class: 'cd-work-title', text: w.title || 'Untitled work' }),
      h('span', { class: 'xs subtle' }, icon(KIND_ICON[w.kind] || 'file-text'), ` ${KIND_LABEL[w.kind] || w.kind}${w.category ? ` · ${w.category}` : ''}`),
      h('span', { class: 'cd-work-flags' },
        typeof w.rating === 'number' ? stars(w.rating, { label: 'Work rating' }) : h('span', { class: 'xs subtle', text: 'Not rated' }),
        w.impressive ? badge('Impressive', 'success', 'sparkles') : null,
        w.flagged ? badge('Flagged for review', 'warning', 'alert') : null))));
}

function openWork(workId) {
  const c = cur();
  const w = (c.portfolio || []).find((x) => x.id === workId);
  if (!w) return;
  const canRate = svc.can('ratings');
  const local = w.kind !== 'link' && asset(w.src);
  let preview;
  if (!local) {
    const safe = safeUrl(w.url || w.src);
    preview = h('div', { class: 'cd-linkcard' }, icon('link', 'icon icon-lg'),
      h('div', { class: 'stack' },
        h('p', { class: 'cd-host', text: safe ? hostOf(safe) || safe : 'Invalid or unsafe link' }),
        h('p', { class: 'small muted', text: 'External links are never embedded in the admin portal. Check the address, then open it in a new tab if you want to review it.' }),
        safe ? h('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: () => openExternal(safe) }, icon('external'), 'Open external link') : null));
  } else {
    preview = mediaPreview({ src: local, kind: w.kind, title: w.title, name: w.fileName, size: w.size, poster: w.kind === 'video' && w.thumb ? asset(w.thumb) : undefined });
  }

  let rating = typeof w.rating === 'number' ? w.rating : null;
  const ri = ratingInput(`wr-${w.id}`, rating, (v) => { rating = v; }, { label: 'Work rating, 1 to 5', disabled: !canRate });
  const imp = h('input', { type: 'checkbox', checked: !!w.impressive, disabled: !canRate });
  const flag = h('input', { type: 'checkbox', checked: !!w.flagged, disabled: !canRate });
  const notes = h('textarea', { class: 'textarea', rows: 3, maxlength: 1000, disabled: !canRate });
  notes.value = w.notes || '';
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canRate }, icon('check'), 'Save review');

  const m = modal({
    title: w.title || 'Portfolio item', label: `${KIND_LABEL[w.kind] || w.kind}${w.category ? ` · ${w.category}` : ''}`, size: 'modal-lg',
    body: h('div', { class: 'stack cd-viewer' },
      w.featured ? badge('Featured work', 'gold', 'star') : null,
      preview,
      w.placeholder ? noticeEl('The original upload was not stored in this prototype. A bundled synthetic sample is shown instead.', 'info', 'shield') : null,
      w.description ? h('p', { class: 'small', text: w.description }) : null,
      facts([['Client', dash(w.client)], ['Contribution', dash(w.contribution)], ['Date', w.date ? fmtDay(w.date) : '—'], ['File', w.fileName ? `${w.fileName}${w.size ? ` · ${fmtSize(w.size)}` : ''}` : '—']]),
      h('fieldset', { class: 'cd-review' },
        h('legend', { text: 'Your review' }),
        canRate ? null : h('p', { class: 'xs subtle', text: 'Your demo role cannot rate work. Switch to a reviewer or owner role to try it.' }),
        h('div', { class: 'field' }, h('span', { class: 'cd-label', text: 'Rating (1–5, or not rated)' }), ri),
        h('div', { class: 'cluster' }, h('label', { class: 'check' }, imp, 'Impressive'), h('label', { class: 'check' }, flag, 'Flag for review')),
        field('Review notes', notes))),
    footer: [save],
  });
  save.addEventListener('click', async () => {
    const ok = await attempt(() => svc.rateWork(c.id, w.id, { rating, impressive: imp.checked, flagged: flag.checked, notes: notes.value.trim() }), 'Work review saved.');
    if (ok) { m.close(); refresh(); }
  });
}

// ---- CV
function tabCv() {
  const c = cur();
  if (!c.cv) return emptyState({ iconName: 'file-text', title: 'No CV', text: 'This candidate did not provide a CV.' });
  const cv = c.cv;
  const src = asset(cv.file);
  const type = (cv.type || '').toLowerCase();
  const canRate = svc.can('ratings');
  const dl = src ? h('a', { class: 'btn btn-outline btn-sm', href: src, download: cv.name || true }, icon('download'), `Download ${type.toUpperCase() || 'file'}`) : null;
  let body;
  if (type === 'pdf' && src) body = h('iframe', { class: 'cd-cv-frame', src, title: `CV preview: ${cv.name || 'PDF'}`, loading: 'lazy', referrerpolicy: 'no-referrer' });
  else body = h('div', { class: 'preview preview-doc cd-cv-doc' }, icon('file-text', 'icon icon-lg'),
    h('p', { class: 'small', text: 'Word documents cannot be previewed safely in the browser. Download the file to review it.' }));

  const sel = selectEl(CV_REVIEW, cv.reviewStatus || 'Not reviewed', { disabled: !canRate });
  const notes = h('textarea', { class: 'textarea', rows: 3, maxlength: 1000, disabled: !canRate });
  notes.value = cv.notes || '';
  const save = h('button', { class: 'btn btn-primary btn-sm', type: 'button', disabled: !canRate }, icon('check'), 'Save CV review');
  save.addEventListener('click', async () => {
    if (await attempt(() => svc.setCvReview(c.id, { reviewStatus: sel.value, notes: notes.value.trim() }), 'CV review saved.')) refresh();
  });

  return h('div', { class: 'cd-tab' },
    h('div', { class: 'cd-cv-head' },
      h('div', {}, h('strong', { text: cv.name || 'CV' }), h('p', { class: 'xs subtle', text: `${type.toUpperCase()}${cv.size ? ` · ${fmtSize(cv.size)}` : ''} · review status: ${cv.reviewStatus || 'Not reviewed'}` })),
      dl),
    cv.placeholder ? noticeEl('The original file was not stored in this prototype. This is a bundled synthetic sample CV.', 'info', 'shield') : null,
    body,
    section('CV review',
      h('div', { class: 'form-grid' }, field('Review status', sel), field('Notes', notes)),
      h('div', { class: 'cluster' }, save, canRate ? null : h('span', { class: 'xs subtle', text: 'Your demo role cannot review CVs.' }))));
}

// ---- social links
function tabSocial() {
  const c = cur();
  const s = c.social || {};
  const rows = SOCIAL.filter(([k]) => s[k]).map(([k, label, ic]) => ({ label, ic, href: s[k] }));
  for (const x of s.extra || []) {
    const href = typeof x === 'string' ? x : x?.url;
    if (href) rows.push({ label: (typeof x === 'object' && x.label) || 'Other link', ic: 'link', href });
  }
  if (!rows.length) return emptyState({ iconName: 'link', title: 'No social links', text: 'This candidate has not shared any social or website links.' });
  return h('div', { class: 'cd-tab' },
    h('ul', { class: 'cd-social' }, rows.map((r) => h('li', {},
      h('span', { class: 'cd-social-icon', 'aria-hidden': 'true' }, icon(r.ic)),
      h('div', { class: 'cd-social-text' }, h('strong', { text: r.label }), extLink(r.href))))),
    h('p', { class: 'xs subtle', text: 'Demonstration links point to the reserved example.com domain. Links open in a new tab and are never embedded.' }));
}

// ---- ratings
function tabRatings() {
  const c = cur();
  const crit = svc.settings().ratingCriteria;
  const canRate = svc.can('ratings');
  const draft = { ...(c.rating?.criteria || {}) };
  const totalW = crit.reduce((s, k) => s + k.weight, 0);
  const live = h('div', { class: 'cd-live', 'aria-live': 'polite' });
  const update = () => {
    let sum = 0; let w = 0; let n = 0;
    for (const k of crit) if (typeof draft[k.id] === 'number') { sum += draft[k.id] * k.weight; w += k.weight; n++; }
    const avg = w ? Math.round((sum / w) * 10) / 10 : null;
    live.replaceChildren(h('span', { class: 'cd-label', text: 'Weighted average' }), stars(avg, { label: 'Weighted average' }), h('span', { class: 'small muted', text: `${n} of ${crit.length} criteria rated` }));
  };
  const rows = crit.map((k) => h('div', { class: 'cd-crit' },
    h('div', { class: 'cd-crit-label' }, h('strong', { text: k.label }), h('span', { class: 'xs subtle', text: `Weight ${k.weight}${totalW === 100 ? '%' : ''}` })),
    ratingInput(`cr-${k.id}`, typeof draft[k.id] === 'number' ? draft[k.id] : null, (v) => { if (v === null) delete draft[k.id]; else draft[k.id] = v; update(); }, { label: `${k.label} rating`, disabled: !canRate })));
  const notes = h('textarea', { class: 'textarea', rows: 3, maxlength: 2000, disabled: !canRate });
  notes.value = c.rating?.notes || '';
  const save = h('button', { class: 'btn btn-primary', type: 'button', disabled: !canRate }, icon('check'), 'Save ratings');
  save.addEventListener('click', async () => {
    if (await attempt(() => svc.saveRating(c.id, draft, notes.value.trim()), 'Ratings saved.')) refresh();
  });
  update();
  return h('div', { class: 'cd-tab' },
    noticeEl('Missing ratings are not counted as zero: the weighted average uses only the criteria you rate. Ratings support, and never replace, human hiring decisions.', 'info', 'scale'),
    canRate ? null : h('p', { class: 'small subtle', text: 'Your demo role cannot change ratings. Switch to a reviewer or owner role to try it.' }),
    live,
    h('div', { class: 'cd-crits' }, rows),
    field('Overall notes', notes),
    h('div', { class: 'cluster' }, save,
      h('span', { class: 'xs subtle', text: c.rating?.date ? `Last saved by ${c.rating.reviewer || 'an admin'} on ${fmtIST(c.rating.date)}` : 'Not rated yet.' })));
}

// ---- notes
function tabNotes() {
  const c = cur();
  const canNote = svc.can('notes');
  const ta = h('textarea', { class: 'textarea', rows: 3, maxlength: 2000, disabled: !canNote });
  const pin = h('input', { type: 'checkbox', disabled: !canNote });
  const form = h('form', { class: 'cd-note-form' },
    field('Add an internal note', ta, { hint: 'Visible to admins only. Do not record sensitive personal information.' }),
    h('div', { class: 'cluster' }, h('label', { class: 'check' }, pin, 'Pin this note'),
      h('button', { class: 'btn btn-primary btn-sm', type: 'submit', disabled: !canNote }, icon('plus'), 'Add note')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    if (await attempt(() => svc.addNote(c.id, text, pin.checked), 'Note added.')) refresh();
  });
  const notes = sortedNotes(c);
  return h('div', { class: 'cd-tab' },
    form,
    notes.length ? h('ul', { class: 'cd-notes', 'aria-label': `${notes.length} note(s)` }, notes.map((n) => h('li', { class: `cd-note ${n.pinned ? 'is-pinned' : ''}` },
      h('div', { class: 'cd-note-meta xs subtle' },
        n.pinned ? badge('Pinned', 'gold', 'bookmark') : null,
        h('span', { text: `${n.author} · ${fmtIST(n.at)}${n.editedAt ? ' · edited' : ''}` })),
      h('p', { class: 'cd-prose', text: n.text }),
      h('div', { class: 'cluster cd-note-actions' },
        h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canNote, onclick: async () => { if (await attempt(() => svc.updateNote(c.id, n.id, { pinned: !n.pinned }), n.pinned ? 'Note unpinned.' : 'Note pinned.')) refresh(); } }, icon('bookmark'), n.pinned ? 'Unpin' : 'Pin'),
        h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canNote, onclick: () => editNote(c, n) }, icon('edit'), 'Edit'),
        h('button', { class: 'btn btn-xs btn-ghost', type: 'button', disabled: !canNote, onclick: () => deleteNote(c, n) }, icon('trash'), 'Delete')))))
      : emptyState({ iconName: 'edit', title: 'No notes yet', text: 'Notes you add appear here, pinned notes first.' }));
}
async function editNote(c, n) {
  const text = await promptDialog({ title: 'Edit note', label: 'Note', value: n.text, multiline: true, required: true, confirmLabel: 'Save note' });
  if (text === null || text === n.text) return;
  if (await attempt(() => svc.updateNote(c.id, n.id, { text: text.slice(0, 2000) }), 'Note updated.')) refresh();
}
async function deleteNote(c, n) {
  if (!(await confirmDialog({ title: 'Delete this note?', text: 'The note is removed from this candidate. This cannot be undone.', confirmLabel: 'Delete note', danger: true }))) return;
  if (await attempt(() => svc.deleteNote(c.id, n.id), 'Note deleted.')) refresh();
}

// ---- status history
function tabHistory() {
  const c = cur();
  const items = [...(c.statusHistory || [])].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (!items.length) return emptyState({ iconName: 'clock', title: 'No status history', text: 'Status changes will be listed here.' });
  return h('div', { class: 'cd-tab' },
    h('ol', { class: 'cd-timeline' }, items.map((x) => h('li', {},
      h('div', { class: 'cluster cd-tl-status' },
        x.from ? statusBadge(x.from) : h('span', { class: 'xs subtle', text: 'Created' }),
        icon('arrow-right'), h('span', { class: 'sr-only', text: 'changed to' }),
        statusBadge(x.to)),
      h('p', { class: 'xs subtle', text: `${x.by || 'Unknown'} · ${fmtIST(x.at)}` }),
      x.reason ? h('p', { class: 'small', text: `Reason: ${x.reason}` }) : null))));
}

// ---- interviews
function tabInterviews() {
  const c = cur();
  const ivs = svc.interviewsFor(c.id).slice().reverse();
  const schedule = h('a', { class: 'btn btn-primary btn-sm', href: adminUrl('interviews.html', { candidate: c.id }) }, icon('calendar'), 'Schedule interview');
  return h('div', { class: 'cd-tab' },
    h('div', { class: 'cluster' }, schedule),
    ivs.length ? h('ul', { class: 'cd-list' }, ivs.map((iv) => h('li', { class: 'cd-item' },
      h('div', { class: 'cd-item-head' },
        h('strong', { text: `${fmtIST(iv.at)} · ${iv.duration || 30} min` }),
        badge(iv.status || 'Scheduled', IV_TONE[iv.status] || 'neutral')),
      facts([
        ['Role', svc.roleName(iv.roleId)], ['Mode', dash(iv.mode)], ['Interviewer', dash(iv.interviewer)],
        ['Location', iv.link ? extLink(iv.link) : dash(iv.location)],
        ['Interview rating', stars(typeof iv.rating === 'number' ? iv.rating : null, { label: 'Interview rating' })],
      ]),
      iv.feedback ? h('p', { class: 'small' }, h('strong', { text: 'Feedback: ' }), iv.feedback) : null)))
      : emptyState({ iconName: 'calendar', title: 'No interviews', text: 'No interviews are scheduled for this candidate yet.' }));
}

// ---- communications
function tabCommunications() {
  const c = cur();
  const items = svc.communicationsFor(c.id);
  const logBtn = h('button', { class: 'btn btn-sm btn-primary', type: 'button', disabled: !svc.can('communications') }, icon('edit'), 'Log contact');
  logBtn.addEventListener('click', () => logDialog(c, { onLogged: refresh }));
  return h('div', { class: 'cd-tab' },
    noticeEl('Opening the phone dialler, WhatsApp or an email app is not delivery. Outcomes below are what admins recorded manually.', 'info', 'info'),
    h('div', { class: 'cluster' }, contactButtons(c, { onLogged: refresh }), logBtn),
    items.length ? h('ul', { class: 'cd-list' }, items.map((m) => h('li', { class: 'cd-item' },
      h('div', { class: 'cd-item-head' },
        h('strong', { text: `${m.type} · ${fmtIST(m.at)}` }),
        badge(m.outcome || 'No outcome recorded', OUTCOME_TONE[m.outcome] || 'neutral')),
      m.subject ? h('p', { class: 'small' }, h('strong', { text: m.subject })) : null,
      m.summary ? h('p', { class: 'small', text: m.summary }) : null,
      h('p', { class: 'xs subtle', text: `Logged by ${m.admin || 'an admin'}${m.followUp ? ` · follow-up ${fmtDay(m.followUp)}${m.followUpDone ? ' (done)' : ''}` : ''}` }))))
      : emptyState({ iconName: 'send', title: 'No communications logged', text: 'Contact attempts you log appear here.' }));
}
