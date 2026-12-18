// Candidate service: every read and write of recruitment data goes through here, so a real API
// can replace this module later without touching the pages. Call `await init()` (or load the
// collections you need) before the synchronous getters.
//
// Mutations check the demo permission role (see `can`). This is a UX simulation only: a static
// site cannot protect data, and the admin portal must never hold real candidate information.
import { load, peek, put, resetDemo } from './store.js';
import { APP } from './config.js';
import { campaignStatus } from './campaign.js';

const ADMIN_COLLECTIONS = ['company', 'roles', 'questions', 'settings', 'templates', 'campaigns', 'candidates', 'lists', 'interviews', 'communications', 'activity', 'notifications'];

export async function init(names = ADMIN_COLLECTIONS) { return load(...names); }
export { load, resetDemo };

const nowIso = () => new Date().toISOString();
const newId = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ------------------------------------------------------------------ demo admin session
export function session() {
  try { const s = JSON.parse(localStorage.getItem(APP.adminKey) || 'null'); return s && s.role ? s : null; } catch { return null; }
}
export function signIn(roleId, name) {
  const role = settings().permissionRoles.find((r) => r.id === roleId) || settings().permissionRoles[0];
  const s = { role: role.id, roleLabel: role.label, name: name || `Demo ${role.label}`, at: nowIso() };
  try { localStorage.setItem(APP.adminKey, JSON.stringify(s)); } catch { /* storage blocked */ }
  return s;
}
export function signOut() { try { localStorage.removeItem(APP.adminKey); } catch { /* ignore */ } }
const actor = () => session()?.name || 'Demo Admin';

/**
 * Demo permission check. Areas: candidates, status, lists, interviews, communications, reports,
 * notes, ratings, delete, roles, campaigns, settings, reset, view.
 */
export function can(area) {
  const s = session();
  if (!s) return false;
  const role = settings().permissionRoles.find((r) => r.id === s.role);
  if (!role) return false;
  if (role.can.includes('all')) return true;
  if (area === 'view') return true;
  return role.can.includes(area);
}
export class PermissionError extends Error {}
function guard(area) {
  if (!can(area)) throw new PermissionError(`Your demo role (${session()?.roleLabel || 'signed out'}) cannot do this. Switch role in the top bar to try it.`);
}

// ------------------------------------------------------------------ reference data
export const company = () => peek('company');
export const settings = () => peek('settings');
export const templates = () => peek('templates');
export const questionSets = () => peek('questions');
export const roles = ({ includeArchived = false } = {}) => peek('roles').roles.filter((r) => includeArchived || !r.archived).sort((a, b) => a.order - b.order);
export const categories = () => peek('roles').categories.slice().sort((a, b) => a.order - b.order);
export const role = (id) => peek('roles').roles.find((r) => r.id === id);
export const roleName = (id) => role(id)?.name || (id ? 'Unknown role' : '—');
export const categoryName = (id) => peek('roles').categories.find((c) => c.id === id)?.name || '—';
export const status = (id) => settings().statuses.find((s) => s.id === id) || { id, label: id, tone: 'neutral' };
export const statusLabel = (id) => status(id).label;
export const reviewer = (id) => settings().reviewers.find((r) => r.id === id);
export const experienceLabel = (id) => settings().experienceLevels.find((l) => l.id === id)?.label || '—';

// ------------------------------------------------------------------ campaign
export const campaign = () => peek('campaigns')[0];
export const campaignState = () => campaignStatus(campaign());
export async function updateCampaign(patch, description = 'Campaign updated') {
  guard('campaigns');
  const list = peek('campaigns').map((c, i) => (i === 0 ? { ...c, ...patch, updatedAt: nowIso() } : c));
  await put('campaigns', list);
  await log('Campaign updated', list[0].name, description);
  return list[0];
}

// ------------------------------------------------------------------ roles (admin)
async function saveRoles(next) { await put('roles', { ...peek('roles'), roles: next }); }
export async function saveRole(data) {
  guard('roles');
  const all = peek('roles').roles;
  const existing = data.id && all.find((r) => r.id === data.id);
  let saved;
  if (existing) { saved = { ...existing, ...data }; await saveRoles(all.map((r) => (r.id === data.id ? saved : r))); }
  else {
    const base = String(data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'role';
    let id = base; let n = 2; while (all.some((r) => r.id === id)) id = `${base}-${n++}`;
    saved = { requiredSkills: [], portfolioTypes: [], questionSet: 'general', hiringTarget: 0, active: true, applicationsOpen: true, archived: false, cvRequired: true, icon: 'sparkles', description: '', ...data, id, order: Math.max(0, ...all.map((r) => r.order)) + 1 };
    await saveRoles([...all, saved]);
  }
  await log(existing ? 'Role updated' : 'Role created', saved.name, '');
  return saved;
}
export async function setRoleArchived(id, archived) {
  guard('roles');
  await saveRoles(peek('roles').roles.map((r) => (r.id === id ? { ...r, archived, active: archived ? false : r.active } : r)));
  await log(archived ? 'Role archived' : 'Role restored', roleName(id), '');
}
export async function moveRole(id, dir) {
  guard('roles');
  const list = roles({ includeArchived: true });
  const i = list.findIndex((r) => r.id === id); const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i].order, list[j].order] = [list[j].order, list[i].order];
  await saveRoles(peek('roles').roles.map((r) => list.find((x) => x.id === r.id) || r));
}
/** Public-facing roles: active, not archived, accepting applications. */
export const openRoles = () => roles().filter((r) => r.active && r.applicationsOpen);

// ------------------------------------------------------------------ candidates
export const candidates = ({ includeArchived = false } = {}) => peek('candidates').filter((c) => includeArchived || !c.archived);
export const candidate = (id) => peek('candidates').find((c) => c.id === id);
export const fullName = (c) => c?.name || [c?.firstName, c?.lastName].filter(Boolean).join(' ');
export const initials = (c) => fullName(c).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

async function saveCandidates(list) { await put('candidates', list); }
async function patch(id, fn) {
  const list = peek('candidates');
  const i = list.findIndex((c) => c.id === id);
  if (i < 0) throw new Error('Candidate not found');
  const next = { ...list[i], ...fn(list[i]), updatedAt: nowIso() };
  const copy = list.slice(); copy[i] = next;
  await saveCandidates(copy);
  return next;
}

/**
 * Weighted average score (0–5) from the criteria that have been rated. Missing criteria are
 * excluded, never treated as zero. Returns null when nothing has been rated.
 */
export function score(c) {
  const crit = c?.rating?.criteria;
  if (!crit) return null;
  let sum = 0; let w = 0;
  for (const k of settings().ratingCriteria) if (typeof crit[k.id] === 'number') { sum += crit[k.id] * k.weight; w += k.weight; }
  return w ? Math.round((sum / w) * 10) / 10 : null;
}
export const ratedCount = (c) => Object.keys(c?.rating?.criteria || {}).length;

/** Portfolio types present for a candidate: video, image, audio, pdf, link. */
export const portfolioKinds = (c) => [...new Set((c.portfolio || []).map((w) => w.kind))];

/**
 * Filters candidates. Every key is optional:
 * q, roleId, categoryId, status, experience, location, availability, minScore, portfolioKind,
 * hasCv ('yes'|'no'), shortlisted (true), from, to (YYYY-MM-DD), source, tag, reviewerId, listId,
 * includeArchived, archivedOnly.
 */
export function filterCandidates(f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return peek('candidates').filter((c) => {
    if (f.archivedOnly) { if (!c.archived) return false; } else if (!f.includeArchived && c.archived) return false;
    if (q) {
      const hay = [c.name, c.email, c.mobile, c.ref, c.location?.city, c.location?.district, roleName(c.primaryRoleId), ...(c.skills || []), ...(c.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.roleId && c.primaryRoleId !== f.roleId && !(c.additionalRoleIds || []).includes(f.roleId)) return false;
    if (f.categoryId && role(c.primaryRoleId)?.categoryId !== f.categoryId) return false;
    if (f.status && c.status !== f.status) return false;
    if (f.experience && c.experienceLevel !== f.experience) return false;
    if (f.location && ![c.location?.city, c.location?.district, c.location?.state].some((x) => (x || '').toLowerCase().includes(f.location.toLowerCase()))) return false;
    if (f.availability && c.availability !== f.availability) return false;
    if (f.minScore) { const s = score(c); if (s === null || s < Number(f.minScore)) return false; }
    if (f.portfolioKind && !portfolioKinds(c).includes(f.portfolioKind)) return false;
    if (f.hasCv === 'yes' && !c.cv) return false;
    if (f.hasCv === 'no' && c.cv) return false;
    if (f.shortlisted && !c.shortlisted) return false;
    if (f.from && istDay(c.appliedAt) < f.from) return false;
    if (f.to && istDay(c.appliedAt) > f.to) return false;
    if (f.source && c.source !== f.source) return false;
    if (f.tag && !(c.tags || []).includes(f.tag)) return false;
    if (f.reviewerId && c.reviewerId !== f.reviewerId) return false;
    if (f.listId && !(c.lists || []).includes(f.listId)) return false;
    return true;
  });
}

/** YYYY-MM-DD of an ISO instant in Asia/Kolkata. */
export const istDay = (iso) => new Date(Date.parse(iso) + 5.5 * 36e5).toISOString().slice(0, 10);

export const SORTS = {
  newest: (a, b) => b.appliedAt.localeCompare(a.appliedAt),
  oldest: (a, b) => a.appliedAt.localeCompare(b.appliedAt),
  name: (a, b) => a.name.localeCompare(b.name),
  score: (a, b) => (score(b) ?? -1) - (score(a) ?? -1),
  experience: (a, b) => (b.years || 0) - (a.years || 0),
  updated: (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''),
};

/** Possible duplicates by email or mobile (excluding `exceptId`). */
export function findDuplicates({ email, mobile }, exceptId) {
  const e = (email || '').trim().toLowerCase();
  const m = (mobile || '').replace(/\D/g, '');
  return peek('candidates').filter((c) => c.id !== exceptId && ((e && c.email.toLowerCase() === e) || (m && m.length >= 6 && c.mobile.replace(/\D/g, '') === m)));
}

function nextRef() {
  const year = new Date().getFullYear();
  const max = Math.max(0, ...peek('candidates').map((c) => Number((c.ref || '').split('-')[2]) || 0));
  return `CID-${year}-${String(max + 1).padStart(6, '0')}`;
}

function blankCandidate() {
  return {
    synthetic: true, photo: null, countryCode: '+91', whatsapp: '', location: { city: '', district: '', state: '', country: 'India' }, preferredLocation: '', relocate: '',
    languages: [], additionalRoleIds: [], otherRole: '', employmentPreference: [], designation: '', experienceLevel: 'fresher', years: 0, employmentStatus: '', organization: '', education: '', certifications: '',
    skills: [], technicalSkills: [], software: [], equipment: [], previousProjects: '', summary: '', availability: '', noticePeriod: '', expectedCompensation: '', additionalInfo: '',
    roleAnswers: {}, social: { instagram: '', youtube: '', linkedin: '', behance: '', facebook: '', x: '', tiktok: '', vimeo: '', website: '', extra: [] }, cv: null, portfolio: [],
    why: '', suitability: '', heardFrom: '', referral: '', comments: '', consents: { accurate: true, permission: true, privacy: true, contact: true, talentPool: false },
    status: 'new', shortlisted: false, reviewerId: null, priority: null, rating: null, tags: [], notes: [], lists: [], archived: false, joining: null,
  };
}

/** Admin: create a candidate manually. */
export async function createCandidate(data, { source = 'Added manually' } = {}) {
  guard('candidates');
  const c = { ...blankCandidate(), ...data, id: newId('c'), ref: nextRef(), source: data.source || source, appliedAt: nowIso(), updatedAt: nowIso() };
  c.name = fullName({ firstName: c.firstName, lastName: c.lastName });
  c.statusHistory = [{ from: null, to: c.status || 'new', by: actor(), at: c.appliedAt, reason: 'Added manually' }];
  await saveCandidates([c, ...peek('candidates')]);
  await log('Candidate added', `${c.name} (${c.ref})`, `Added manually as ${roleName(c.primaryRoleId)}`, c.id);
  return c;
}

/** Admin: edit candidate fields. */
export async function updateCandidate(id, fields, description = 'Profile updated') {
  guard('candidates');
  const c = await patch(id, () => {
    const next = { ...fields };
    if ('firstName' in fields || 'lastName' in fields) next.name = fullName({ firstName: fields.firstName ?? candidate(id).firstName, lastName: fields.lastName ?? candidate(id).lastName });
    return next;
  });
  await log('Candidate updated', `${c.name} (${c.ref})`, description, id);
  return c;
}

/**
 * Public application (simulated). Personal identifiers are replaced with synthetic placeholders before
 * anything is stored, unless the applicant used the bundled sample persona — real personal data never
 * reaches IndexedDB. Uploaded files are not stored either; only their names and sizes are kept, and
 * file contents are replaced with bundled synthetic samples.
 */
export async function submitApplication(form, { samplePersona = false } = {}) {
  await load('candidates', 'activity', 'notifications', 'settings', 'roles');
  const ref = nextRef();
  const n = Number(ref.split('-')[2]);
  const anonymise = !samplePersona;
  const first = anonymise ? 'Demo' : form.firstName;
  const last = anonymise ? `Applicant ${String(n).slice(-3)}` : form.lastName;
  const c = {
    ...blankCandidate(), ...form,
    id: newId('c'), ref, synthetic: true, simulatedSubmission: true, anonymised: anonymise,
    firstName: first, lastName: last, name: `${first} ${last}`,
    email: anonymise ? `applicant${n}@example.com` : form.email,
    mobile: anonymise ? `00000 ${String(n).padStart(5, '0').slice(-5)}` : form.mobile,
    whatsapp: anonymise ? '' : form.whatsapp, photo: null, dateOfBirth: undefined,
    social: anonymise ? Object.fromEntries(Object.entries(form.social || {}).map(([k, v]) => [k, k === 'extra' ? [] : (v ? `https://example.com/${k}/demo-applicant-${n}` : '')])) : form.social,
    cv: form.cv ? { file: 'assets/sample-cvs/sample-cv.docx', ...(form.cv.name?.toLowerCase().endsWith('.pdf') ? { file: 'assets/sample-cvs/c001.pdf' } : {}), name: anonymise ? `Demo-Applicant-${n}-CV.${form.cv.name.split('.').pop()}` : form.cv.name, type: form.cv.name.split('.').pop().toLowerCase(), size: form.cv.size, reviewStatus: 'Not reviewed', notes: '', placeholder: true } : null,
    portfolio: (form.portfolio || []).map((w, i) => ({ ...w, id: `${ref}-w${i + 1}`, ...(w.kind === 'link' ? { url: anonymise ? `https://example.com/portfolio/demo-applicant-${n}/${i + 1}` : w.url } : { src: SAMPLE_BY_KIND[w.kind] || SAMPLE_BY_KIND.image, thumb: w.kind === 'image' ? 'assets/photos/clapperboard-sm.jpg' : undefined, placeholder: true }), rating: null, impressive: false, notes: '', flagged: false })),
    source: 'Website', status: 'new', appliedAt: nowIso(), updatedAt: nowIso(),
    statusHistory: [{ from: null, to: 'new', by: 'Applicant (website)', at: nowIso(), reason: 'Application submitted (simulated)' }],
  };
  delete c.dateOfBirth;
  await put('candidates', [c, ...peek('candidates')]);
  await log('Application received', `${c.name} (${c.ref})`, `Simulated website application for ${roleName(c.primaryRoleId)}`, c.id, 'Applicant (website)');
  await notify(`New application: ${c.name} for ${roleName(c.primaryRoleId)}`, c.id);
  return c;
}
const SAMPLE_BY_KIND = { image: 'assets/photos/clapperboard-md.jpg', video: 'assets/sample-portfolios/editing-reel.mp4', audio: 'assets/sample-portfolios/voice-over-sample.mp3', pdf: 'assets/sample-scripts/spice-market.pdf', document: 'assets/sample-scripts/spice-market.pdf' };

/** Changes a candidate's recruitment status and records it in the status history. */
export async function setStatus(id, to, reason = '') {
  guard('status');
  const before = candidate(id);
  if (!before || before.status === to) return before;
  const c = await patch(id, (x) => ({
    status: to,
    shortlisted: settings().shortlistStatuses.includes(to) ? true : (['rejected', 'withdrawn'].includes(to) ? false : x.shortlisted),
    statusHistory: [...(x.statusHistory || []), { from: x.status, to, by: actor(), at: nowIso(), reason }],
  }));
  await log(to === 'shortlisted' ? 'Shortlisted' : 'Status changed', `${c.name} (${c.ref})`, `${statusLabel(before.status)} → ${statusLabel(to)}${reason ? ` (${reason})` : ''}`, id);
  return c;
}

export async function bulkStatus(ids, to, reason = '') { for (const id of ids) await setStatus(id, to, reason); }

export async function setShortlisted(id, on, { priority } = {}) {
  guard('status');
  const c = await patch(id, (x) => ({ shortlisted: on, priority: on ? (priority || x.priority || 'Normal') : null }));
  if (on && (c.status === 'new' || c.status === 'review')) await setStatus(id, 'shortlisted', 'Added to shortlist');
  else await log(on ? 'Shortlisted' : 'Removed from shortlist', `${c.name} (${c.ref})`, '', id);
  return candidate(id);
}
export async function setPriority(id, priority) { guard('status'); return patch(id, () => ({ priority })); }
export async function assignReviewer(id, reviewerId) {
  guard('candidates');
  const c = await patch(id, () => ({ reviewerId }));
  await log('Reviewer assigned', `${c.name} (${c.ref})`, reviewer(reviewerId)?.name || 'Unassigned', id);
  return c;
}

export async function archiveCandidate(id, archived = true) {
  guard('candidates');
  const c = await patch(id, () => ({ archived }));
  await log(archived ? 'Candidate archived' : 'Candidate restored', `${c.name} (${c.ref})`, '', id);
  return c;
}
/** Permanent deletion (Owner / Super Admin only). */
export async function deleteCandidate(id) {
  guard('delete');
  const c = candidate(id);
  await saveCandidates(peek('candidates').filter((x) => x.id !== id));
  await put('lists', peek('lists').map((l) => ({ ...l, candidateIds: l.candidateIds.filter((x) => x !== id) })));
  await put('interviews', peek('interviews').filter((iv) => iv.candidateId !== id));
  await put('communications', peek('communications').filter((m) => m.candidateId !== id));
  await log('Candidate deleted', `${c?.name} (${c?.ref})`, 'Permanently deleted');
}

// ---- notes, ratings, tags
export async function addNote(id, text, pinned = false) {
  guard('notes');
  const note = { id: newId('n'), text: String(text).slice(0, 2000), author: actor(), at: nowIso(), pinned };
  const c = await patch(id, (x) => ({ notes: [note, ...(x.notes || [])] }));
  await log('Note added', `${c.name} (${c.ref})`, '', id);
  return note;
}
export async function updateNote(id, noteId, fields) { guard('notes'); return patch(id, (x) => ({ notes: x.notes.map((n) => (n.id === noteId ? { ...n, ...fields, editedAt: nowIso() } : n)) })); }
export async function deleteNote(id, noteId) { guard('notes'); return patch(id, (x) => ({ notes: x.notes.filter((n) => n.id !== noteId) })); }

/** Saves criteria ratings (1–5; omit a criterion to leave it unrated). */
export async function saveRating(id, criteria, notes = '') {
  guard('ratings');
  const clean = Object.fromEntries(Object.entries(criteria).filter(([, v]) => typeof v === 'number' && v >= 1 && v <= 5));
  const c = await patch(id, () => ({ rating: { criteria: clean, notes, reviewer: actor(), date: nowIso(), complete: Object.keys(clean).length >= settings().ratingCriteria.length } }));
  await log('Rating saved', `${c.name} (${c.ref})`, score(c) === null ? 'No criteria rated' : `Average ${score(c)} / 5 from ${Object.keys(clean).length} criteria`, id);
  return c;
}
export async function rateWork(id, workId, fields) {
  guard('ratings');
  return patch(id, (x) => ({ portfolio: x.portfolio.map((w) => (w.id === workId ? { ...w, ...fields } : w)) }));
}
export async function setCvReview(id, fields) { guard('ratings'); return patch(id, (x) => ({ cv: x.cv ? { ...x.cv, ...fields } : x.cv })); }
export async function setTags(id, tags) { guard('candidates'); return patch(id, () => ({ tags: [...new Set(tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 20) })); }
export async function setJoining(id, joining) { guard('status'); return patch(id, () => ({ joining })); }

// ------------------------------------------------------------------ lists
export const lists = ({ includeArchived = false } = {}) => peek('lists').filter((l) => includeArchived || !l.archived);
export const list = (id) => peek('lists').find((l) => l.id === id);
async function syncListMembership(nextLists) {
  await put('lists', nextLists);
  const byCandidate = {};
  for (const l of nextLists) for (const cid of l.candidateIds) (byCandidate[cid] ||= []).push(l.id);
  await saveCandidates(peek('candidates').map((c) => ({ ...c, lists: byCandidate[c.id] || [] })));
}
export async function saveList(data) {
  guard('lists');
  const all = peek('lists');
  if (data.id && all.some((l) => l.id === data.id)) { await syncListMembership(all.map((l) => (l.id === data.id ? { ...l, ...data } : l))); await log('List updated', data.name, ''); return list(data.id); }
  const l = { candidateIds: [], archived: false, color: '#d4af37', description: '', ...data, id: newId('l'), createdAt: nowIso(), createdBy: actor() };
  await syncListMembership([...all, l]);
  await log('List created', l.name, '');
  return l;
}
export async function addToList(listId, ids) {
  guard('lists');
  await syncListMembership(peek('lists').map((l) => (l.id === listId ? { ...l, candidateIds: [...new Set([...l.candidateIds, ...ids])] } : l)));
  await log('Added to list', list(listId)?.name, `${ids.length} candidate(s)`);
}
export async function removeFromList(listId, ids) {
  guard('lists');
  await syncListMembership(peek('lists').map((l) => (l.id === listId ? { ...l, candidateIds: l.candidateIds.filter((x) => !ids.includes(x)) } : l)));
}
export async function archiveList(id, archived = true) { guard('lists'); await syncListMembership(peek('lists').map((l) => (l.id === id ? { ...l, archived } : l))); await log(archived ? 'List archived' : 'List restored', list(id)?.name, ''); }
export async function deleteList(id) { guard('lists'); const name = list(id)?.name; await syncListMembership(peek('lists').filter((l) => l.id !== id)); await log('List deleted', name, ''); }

// ------------------------------------------------------------------ interviews
export const interviews = () => peek('interviews').slice().sort((a, b) => a.at.localeCompare(b.at));
export const interviewsFor = (candidateId) => interviews().filter((iv) => iv.candidateId === candidateId);
/** Interviews that overlap `iv` for the same interviewer or the same candidate. */
export function conflicts(iv) {
  const s = Date.parse(iv.at); const e = s + (iv.duration || 30) * 6e4;
  return peek('interviews').filter((o) => o.id !== iv.id && !['Cancelled', 'Completed'].includes(o.status) && (o.interviewer === iv.interviewer || o.candidateId === iv.candidateId) && (() => { const os = Date.parse(o.at); const oe = os + (o.duration || 30) * 6e4; return s < oe && os < e; })());
}
export async function saveInterview(data) {
  guard('interviews');
  const all = peek('interviews');
  const existing = data.id && all.find((x) => x.id === data.id);
  const iv = existing ? { ...existing, ...data } : { status: 'Scheduled', feedback: '', rating: null, synthetic: true, ...data, id: newId('iv') };
  await put('interviews', existing ? all.map((x) => (x.id === iv.id ? iv : x)) : [...all, iv]);
  const c = candidate(iv.candidateId);
  if (!existing && c && !['interview-scheduled', 'interview-completed', 'selected', 'offer-pending', 'hired'].includes(c.status)) await setStatus(c.id, 'interview-scheduled', 'Interview scheduled');
  if (data.status === 'Completed' && c?.status === 'interview-scheduled') await setStatus(c.id, 'interview-completed', 'Interview completed');
  await log(existing ? 'Interview updated' : 'Interview scheduled', c ? `${c.name} (${c.ref})` : '', `${iv.mode} · ${new Date(iv.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST${data.status ? ` · ${data.status}` : ''}`, iv.candidateId);
  return iv;
}
export async function deleteInterview(id) { guard('interviews'); await put('interviews', peek('interviews').filter((x) => x.id !== id)); }

/** .ics calendar file text for an interview (times in UTC). */
export function interviewIcs(iv) {
  const c = candidate(iv.candidateId);
  const fmt = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s) => String(s || '').replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\r?\n/g, '\\n');
  const s = Date.parse(iv.at);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CID Recruitment Prototype//EN', 'BEGIN:VEVENT', `UID:${iv.id}@cid-recruitment-demo`, `DTSTAMP:${fmt(Date.now())}`, `DTSTART:${fmt(s)}`, `DTEND:${fmt(s + (iv.duration || 30) * 6e4)}`,
    `SUMMARY:${esc(`CID interview (demo): ${c?.name || ''} – ${roleName(iv.roleId)}`)}`, `DESCRIPTION:${esc(`${iv.mode} interview. ${iv.instructions || ''} Synthetic demonstration record.`)}`, `LOCATION:${esc(iv.link || iv.location || iv.mode)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

// ------------------------------------------------------------------ communications (manual logs only)
export const communications = () => peek('communications').slice().sort((a, b) => b.at.localeCompare(a.at));
export const communicationsFor = (candidateId) => communications().filter((m) => m.candidateId === candidateId);
/**
 * Records a contact attempt entered by an admin. Opening a phone, email or WhatsApp app is never
 * recorded as delivery: outcomes are always what the admin reports.
 */
export async function logCommunication(data) {
  guard('communications');
  const entry = { followUp: '', followUpDone: false, notes: '', synthetic: true, ...data, id: newId('cm'), at: data.at || nowIso(), admin: actor() };
  await put('communications', [entry, ...peek('communications')]);
  const c = candidate(entry.candidateId);
  await log('Communication logged', c ? `${c.name} (${c.ref})` : '', `${entry.type}: ${entry.outcome}`, entry.candidateId);
  return entry;
}
export async function updateCommunication(id, fields) { guard('communications'); await put('communications', peek('communications').map((m) => (m.id === id ? { ...m, ...fields } : m))); }

/** Fills a template's placeholders for a candidate. Extra values: { date, time, mode, details }. */
export function fillTemplate(tpl, c, extra = {}) {
  const map = { '[Candidate Name]': c ? fullName(c) : '', '[Role]': c ? roleName(c.primaryRoleId) : '', '[Reference]': c?.ref || '', '[Date]': extra.date || '[Date]', '[Time]': extra.time || '[Time]', '[Mode]': extra.mode || '[Mode]', '[Details]': extra.details || '[Details]' };
  const fill = (s) => String(s || '').replace(/\[(Candidate Name|Role|Reference|Date|Time|Mode|Details)\]/g, (m) => map[m] ?? m);
  return { subject: fill(tpl.subject), body: fill(tpl.body) };
}

// ------------------------------------------------------------------ activity & notifications
export const activity = () => peek('activity');
export async function log(action, record = '', description = '', candidateId = null, by = actor()) {
  try {
    const entry = { id: newId('a'), action, record, description, candidateId, admin: by, at: nowIso() };
    await put('activity', [entry, ...peek('activity')].slice(0, 1000));
  } catch { /* activity not loaded on this page */ }
}
export const notifications = () => { try { return peek('notifications'); } catch { return []; } };
export async function notify(text, candidateId = null) {
  try { await put('notifications', [{ id: newId('nt'), text, candidateId, at: nowIso(), read: false }, ...peek('notifications')].slice(0, 50)); } catch { /* not loaded */ }
}
export async function markNotificationsRead() { await put('notifications', notifications().map((n) => ({ ...n, read: true }))); }

/** Derived reminders: today's interviews, overdue follow-ups, unrated shortlisted candidates, campaign closing. */
export function reminders(now = Date.now()) {
  const out = [];
  const todayIst = new Date(now + 5.5 * 36e5).toISOString().slice(0, 10);
  for (const iv of peek('interviews')) if (!['Cancelled', 'Completed'].includes(iv.status) && new Date(Date.parse(iv.at) + 5.5 * 36e5).toISOString().slice(0, 10) === todayIst) out.push({ kind: 'interview', text: `Interview today: ${fullName(candidate(iv.candidateId))}`, candidateId: iv.candidateId });
  for (const m of peek('communications')) if (m.followUp && !m.followUpDone && m.followUp <= todayIst) out.push({ kind: 'follow-up', text: `Follow-up due: ${fullName(candidate(m.candidateId))}`, candidateId: m.candidateId });
  const unrated = candidates().filter((c) => c.shortlisted && score(c) === null).length;
  if (unrated) out.push({ kind: 'rating', text: `${unrated} shortlisted candidate(s) without a rating` });
  const left = Date.parse(campaign().closeAt) - now;
  if (campaignState() === 'open' && left < 3 * 864e5) out.push({ kind: 'campaign', text: 'Recruitment closes within 3 days' });
  return out;
}

// ------------------------------------------------------------------ dashboard
export function dashboardStats(now = Date.now()) {
  const all = candidates();
  const by = (fn) => all.filter(fn).length;
  const todayIst = new Date(now + 5.5 * 36e5).toISOString().slice(0, 10);
  const weekAgo = new Date(now - 7 * 864e5).toISOString();
  const statusCounts = Object.fromEntries(settings().statuses.map((s) => [s.id, by((c) => c.status === s.id)]));
  const roleCounts = {};
  for (const c of all) roleCounts[c.primaryRoleId] = (roleCounts[c.primaryRoleId] || 0) + 1;
  const daily = {};
  for (const c of all) { const d = new Date(Date.parse(c.appliedAt) + 5.5 * 36e5).toISOString().slice(0, 10); daily[d] = (daily[d] || 0) + 1; }
  const locations = {};
  for (const c of all) { const k = c.location?.district || c.location?.city || 'Unknown'; locations[k] = (locations[k] || 0) + 1; }
  const experience = Object.fromEntries(settings().experienceLevels.map((l) => [l.label, by((c) => c.experienceLevel === l.id)]));
  const portfolio = { video: 0, image: 0, audio: 0, pdf: 0, link: 0 };
  for (const c of all) for (const k of portfolioKinds(c)) portfolio[k] = (portfolio[k] || 0) + 1;
  const sources = {};
  for (const c of all) sources[c.source] = (sources[c.source] || 0) + 1;
  const upcoming = peek('interviews').filter((iv) => Date.parse(iv.at) >= now && !['Cancelled', 'Completed'].includes(iv.status));
  return {
    total: all.length,
    today: by((c) => new Date(Date.parse(c.appliedAt) + 5.5 * 36e5).toISOString().slice(0, 10) === todayIst),
    thisWeek: by((c) => c.appliedAt >= weekAgo),
    statusCounts, roleCounts, daily, locations, experience, portfolio, sources,
    shortlisted: by((c) => c.shortlisted),
    interviews: upcoming.length,
    selected: by((c) => ['selected', 'offer-pending', 'hired'].includes(c.status)),
    hired: statusCounts.hired || 0,
    rejected: statusCounts.rejected || 0,
    onHold: statusCounts['on-hold'] || 0,
    pendingReview: (statusCounts.new || 0) + (statusCounts.review || 0),
    unreviewedCvs: by((c) => c.cv && c.cv.reviewStatus === 'Not reviewed'),
    totalWorks: all.reduce((s, c) => s + (c.portfolio || []).length, 0),
    upcomingInterviews: upcoming.sort((a, b) => a.at.localeCompare(b.at)),
  };
}

/** Hiring progress per role: { role, target, selected, hired, remaining }. */
export function hiringProgress() {
  const all = candidates();
  return roles().filter((r) => r.hiringTarget > 0 || all.some((c) => c.primaryRoleId === r.id && ['selected', 'offer-pending', 'hired'].includes(c.status))).map((r) => {
    const selected = all.filter((c) => c.primaryRoleId === r.id && ['selected', 'offer-pending', 'hired'].includes(c.status)).length;
    const hired = all.filter((c) => c.primaryRoleId === r.id && c.status === 'hired').length;
    return { role: r, target: r.hiringTarget, selected, hired, remaining: Math.max(0, r.hiringTarget - selected) };
  });
}

// ------------------------------------------------------------------ export
export const EXPORT_COLUMNS = [
  ['ref', 'Reference', (c) => c.ref], ['name', 'Name', (c) => c.name], ['role', 'Primary role', (c) => roleName(c.primaryRoleId)],
  ['additional', 'Additional roles', (c) => (c.additionalRoleIds || []).map(roleName)], ['email', 'Email', (c) => c.email], ['mobile', 'Mobile', (c) => `${c.countryCode} ${c.mobile}`],
  ['location', 'Location', (c) => [c.location?.city, c.location?.state].filter(Boolean).join(', ')], ['experience', 'Experience', (c) => experienceLabel(c.experienceLevel)],
  ['years', 'Years', (c) => c.years], ['skills', 'Skills', (c) => c.skills], ['status', 'Status', (c) => statusLabel(c.status)], ['score', 'Average rating', (c) => score(c) ?? 'Not rated'],
  ['shortlisted', 'Shortlisted', (c) => (c.shortlisted ? 'Yes' : 'No')], ['availability', 'Availability', (c) => c.availability], ['source', 'Source', (c) => c.source],
  ['applied', 'Applied (IST)', (c) => new Date(c.appliedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })], ['tags', 'Tags', (c) => c.tags], ['cv', 'CV', (c) => (c.cv ? c.cv.name : 'None')],
  ['works', 'Portfolio items', (c) => (c.portfolio || []).length], ['reviewer', 'Reviewer', (c) => reviewer(c.reviewerId)?.name || ''], ['synthetic', 'Synthetic record', () => 'Yes'],
];
/** Rows (header first) for CSV/Excel export. Values are made safe by security.js at write time. */
export function exportRows(list, columnIds = EXPORT_COLUMNS.map((c) => c[0])) {
  const cols = EXPORT_COLUMNS.filter((c) => columnIds.includes(c[0]));
  return [cols.map((c) => c[1]), ...list.map((c) => cols.map((col) => col[2](c)))];
}
export async function logExport(what, count) { await log('Data exported', what, `${count} record(s)`); }
