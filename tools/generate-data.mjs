// Generates the synthetic recruitment campaign for the CID prototype.
// Every person, contact detail, CV and record produced here is fictional and labelled as demonstration data.
// Emails use the reserved example.com domain; phone numbers use the 00000 range, which is not a valid Indian mobile prefix.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
const write = (f, v) => writeFileSync(join(root, 'data', f), JSON.stringify(v));
const { roles } = read('roles.json');
const settings = read('settings.json');
const questions = read('role-questions.json');
const roleById = Object.fromEntries(roles.map((r) => [r.id, r]));

// ---- deterministic randomness
let seed = 20261219;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const some = (a, min = 1, max = 3) => { const n = Math.min(a.length, min + Math.floor(rnd() * (max - min + 1))); return [...a].sort(() => rnd() - 0.5).slice(0, n); };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

// ---- campaign window, anchored to the build date so the demo countdown is always live
const DAY = 864e5;
const now = new Date();
const istMidnight = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 5.5 * 36e5);
const start = istMidnight(new Date(now.getTime() - 9 * DAY));
const close = new Date(start.getTime() + 30 * DAY - 60e3); // 30 days, closing 23:59 IST
const iso = (d) => new Date(d).toISOString();
const dayIso = (d) => new Date(d).toISOString().slice(0, 10);

const campaigns = [{
  id: 'cmp-launch', name: 'CID Founding Team Recruitment', description: 'Recruitment campaign to build the CID founding team before the official company launch.',
  startAt: iso(start), closeAt: iso(close), timezone: 'Asia/Kolkata', mode: 'auto', // auto | paused | closed | shortlisting | completed | archived
  headline: 'Your Talent. Our Vision. Extraordinary Possibilities.', publicTitle: 'Join the Future of Media with CID.',
  publicDescription: 'We are building a passionate team of creative professionals. Showcase your skills, experience and best works to become part of the CID journey.',
  banner: 'assets/photos/set-night.jpg',
  confirmationMessage: 'Thank you for your interest in joining CID. We have received your application and our recruitment team will review your profile, CV and submitted works.\n\nIf you are shortlisted, we will contact you soon through your registered email address, phone number or WhatsApp.\n\nWe appreciate your interest and wish you all the best!',
  closedMessage: 'Thank you for the overwhelming interest in joining CID.\n\nOur recruitment team is currently reviewing the applications. Shortlisted candidates will be contacted directly through their registered contact details.\n\nStay connected with CID for future updates.',
  createdAt: iso(start.getTime() - 5 * DAY), synthetic: true,
}];

// ---- people (fictional)
const FIRST = ['Aarav', 'Ananya', 'Rahul', 'Fathima', 'Nikhil', 'Sneha', 'Arjun', 'Diya', 'Vishnu', 'Meera', 'Adil', 'Lakshmi', 'Joel', 'Nithya', 'Hrithik', 'Aisha', 'Kiran', 'Gayathri', 'Rohan', 'Parvathy', 'Sameer', 'Anjali', 'Tom', 'Riya', 'Irfan', 'Devika', 'Abhay', 'Neha', 'Akhil', 'Sana', 'Varun', 'Keerthana', 'Nihal', 'Aparna', 'Basil', 'Shreya', 'Manu', 'Hiba', 'Siddharth', 'Amala'];
const LAST = ['Menon', 'Nair', 'Pillai', 'Thomas', 'Varghese', 'Rahman', 'Kurian', 'Joseph', 'Krishnan', 'Das', 'Mathew', 'Babu', 'Shenoy', 'Iqbal', 'George', 'Raj', 'Paul', 'Suresh', 'Kumar', 'Ali', 'Jacob', 'Mohan', 'Unni', 'Sebastian', 'Chandran'];
const PLACES = [
  ['Kochi', 'Ernakulam', 'Kerala'], ['Thiruvananthapuram', 'Thiruvananthapuram', 'Kerala'], ['Kozhikode', 'Kozhikode', 'Kerala'], ['Thrissur', 'Thrissur', 'Kerala'],
  ['Kollam', 'Kollam', 'Kerala'], ['Kannur', 'Kannur', 'Kerala'], ['Malappuram', 'Malappuram', 'Kerala'], ['Alappuzha', 'Alappuzha', 'Kerala'], ['Kottayam', 'Kottayam', 'Kerala'],
  ['Palakkad', 'Palakkad', 'Kerala'], ['Bengaluru', 'Bengaluru Urban', 'Karnataka'], ['Chennai', 'Chennai', 'Tamil Nadu'], ['Mangaluru', 'Dakshina Kannada', 'Karnataka'], ['Coimbatore', 'Coimbatore', 'Tamil Nadu'],
];
const EDU = ['BA Visual Communication', 'BSc Multimedia', 'Diploma in Film Making', 'BA Journalism and Mass Communication', 'BFA Applied Art', 'MA Mass Communication', 'BCom', 'BTech', 'Diploma in Sound Engineering', 'BSc Animation', 'Plus Two', 'MBA Marketing'];
const ORGS = ['Freelance', 'Studio Lumen (fictional)', 'Coastline Media (fictional)', 'Northwind Productions (fictional)', 'Pixel Harbour (fictional)', 'Bluefin Creative (fictional)', 'Saffron Frames (fictional)', ''];

const DIST = [['cameraman', 6], ['video-editor', 6], ['scriptwriter', 4], ['anchor', 4], ['director', 2], ['graphic-designer', 4], ['content-creator', 5], ['photographer', 3], ['cinematographer', 3], ['reel-editor', 2], ['influencer', 3], ['motion-graphics-designer', 2], ['voice-over-artist', 2], ['sound-engineer', 2], ['social-media-manager', 2], ['videographer', 2], ['presenter', 2], ['copywriter', 2], ['drone-operator', 1], ['makeup-artist', 1], ['colourist', 1], ['creative-director', 1], ['music-producer', 1], ['host', 1], ['animator', 1], ['other', 1]];
const primaryRoles = DIST.flatMap(([id, n]) => Array(n).fill(id)).sort(() => rnd() - 0.5);

const STATUS_PLAN = [['new', 14], ['review', 12], ['shortlisted', 9], ['contacted', 4], ['interview-scheduled', 6], ['interview-completed', 3], ['selected', 4], ['offer-pending', 1], ['hired', 2], ['on-hold', 3], ['rejected', 5], ['withdrawn', 1]];
const statuses = STATUS_PLAN.flatMap(([s, n]) => Array(n).fill(s)).sort(() => rnd() - 0.5);
const PATH = ['new', 'review', 'shortlisted', 'contacted', 'interview-scheduled', 'interview-completed', 'selected', 'offer-pending', 'hired'];
const stage = (s) => PATH.indexOf(s);
const reviewers = settings.reviewers;

const SAMPLE = {
  photos: { camera: ['studio-camera', 'crane-shoot', 'set-night', 'lens-closeup', 'camera-lens'], photography: ['kerala-food', 'kerala-curry', 'backwaters', 'wedding-stage', 'runway'], design: ['design-tablet', 'pen-tablet', 'laptop'], influencer: ['ring-light', 'smartphone', 'kerala-food'], general: ['clapperboard', 'tv-studio', 'control-room'], presenting: ['news-set', 'stage-mic'], audio: ['mixing-desk', 'microphone'], direction: ['clapper-board-2', 'set-night'], editing: ['edit-suite', 'console-dark'], writing: ['typewriter'] },
  video: { camera: 'cinematography-reel', direction: 'cinematography-reel', editing: 'editing-reel', presenting: 'presenter-reel', influencer: 'presenter-reel' },
};

const answersFor = (set) => {
  const out = {};
  for (const q of questions[set].questions) {
    if (q.type === 'checkboxes') out[q.id] = some(q.options, 1, 3);
    else if (q.type === 'select') out[q.id] = pick(q.options.slice(1));
    else if (q.type === 'url') out[q.id] = `https://example.com/demo/${q.id.toLowerCase()}`;
    else if (q.type === 'number') out[q.id] = int(1, 90) * 1000;
    else if (q.type === 'textarea') out[q.id] = pick(['Worked on short films, branded videos and event coverage over the last few years.', 'Regular work for digital channels, with a focus on food and lifestyle content.', 'Freelance projects for local brands, plus personal projects that I shoot and edit myself.', 'Assisted on two feature productions and handled weekly content for a regional channel.']);
    else out[q.id] = pick(['Sony FX3, Canon R6, DJI Ronin RS3', 'Blackmagic Pocket 6K, Sigma Art primes', 'Shure SM7B, Zoom H6, Focusrite interface', 'Adobe suite, DaVinci Resolve']);
  }
  return out;
};

const candidates = [];
const interviews = [];
const comms = [];
const activity = [];
const pdfs = [];
let refN = 0;

for (let i = 0; i < 64; i++) {
  const first = FIRST[i % FIRST.length];
  const last = LAST[(i * 7 + 3) % LAST.length];
  const name = `${first} ${last}`;
  const roleId = primaryRoles[i];
  const role = roleById[roleId];
  const set = role.questionSet;
  const status = statuses[i];
  const levelIdx = int(0, 5);
  const level = settings.experienceLevels[levelIdx];
  const years = level.id === 'fresher' ? 0 : level.id === 'lt1' ? 0.5 : int(level.min, Math.min(level.max, 14));
  const place = pick(PLACES);
  const appliedAt = new Date(start.getTime() + Math.pow(rnd(), 0.7) * (now.getTime() - start.getTime() - 36e5));
  const id = `c${String(i + 1).padStart(3, '0')}`;
  const ref = `CID-${appliedAt.getUTCFullYear()}-${String(++refN).padStart(6, '0')}`;
  const handle = `${first}.${last}`.toLowerCase();
  const sameCat = roles.filter((r) => r.categoryId === role.categoryId && r.id !== roleId && r.id !== 'other');
  const additional = rnd() < 0.55 ? some(sameCat, 1, 2).map((r) => r.id) : [];
  const skills = [...role.requiredSkills.slice(0, int(1, 3)), ...some(settings.skillSuggestions, 1, 3)].filter((v, k, a) => a.indexOf(v) === k);

  // status history along the hiring path
  const history = [{ from: null, to: 'new', by: 'Applicant (website)', at: iso(appliedAt), reason: 'Application submitted' }];
  let t = appliedAt.getTime();
  const step = (to, reason) => { t = Math.min(now.getTime() - 6e5, t + int(4, 40) * 36e5); history.push({ from: history.at(-1).to, to, by: pick(reviewers).name, at: iso(t), reason }); };
  const target = stage(status);
  if (target > 0) for (let s = 1; s <= target; s++) step(PATH[s], s === 2 ? 'Strong portfolio' : '');
  if (['on-hold', 'rejected', 'withdrawn'].includes(status)) { step('review', ''); if (rnd() < 0.5) step('shortlisted', ''); step(status, status === 'rejected' ? 'Portfolio not a fit for this role' : status === 'withdrawn' ? 'Candidate withdrew' : 'Waiting for hiring targets'); }

  // ratings: missing criteria are left out, never counted as zero
  const rated = status !== 'new' && status !== 'withdrawn';
  const criteria = {};
  if (rated) for (const c of settings.ratingCriteria) {
    if (c.id === 'interview' && stage(status) < 5 && !['rejected', 'on-hold'].includes(status)) continue;
    if (rnd() < 0.85) criteria[c.id] = Math.max(1, Math.min(5, Math.round((status === 'rejected' ? 2.3 : stage(status) >= 2 ? 3.9 : 3.1) + (rnd() - 0.5) * 2)));
  }
  const rating = rated ? { criteria, notes: pick(['Solid fundamentals, good eye for framing.', 'Portfolio shows range. Ask about turnaround times.', 'Good communication in written answers.', 'Needs a second look at recent work.']), reviewer: pick(reviewers).name, date: iso(t), complete: Object.keys(criteria).length >= 7 } : null;

  // portfolio
  const portfolio = [];
  const photos = SAMPLE.photos[set] || SAMPLE.photos.general;
  const n = int(2, 5);
  for (let k = 0; k < n; k++) {
    const kindPool = set === 'writing' ? ['pdf', 'pdf', 'link'] : set === 'audio' ? ['audio', 'audio', 'link'] : SAMPLE.video[set] ? ['video', 'image', 'image', 'link'] : ['image', 'image', 'link'];
    const kind = k === 0 ? kindPool[0] : pick(kindPool);
    const base = { id: `${id}-w${k + 1}`, featured: k === 0, rating: rated && rnd() < 0.6 ? int(2, 5) : null, impressive: rated && rnd() < 0.2, notes: '', flagged: false, contribution: pick(['Director of photography', 'Editor', 'Writer', 'Lead creator', 'Camera operator', 'Designer', 'Presenter', 'Sound recordist']), date: dayIso(appliedAt.getTime() - int(30, 700) * DAY), client: rnd() < 0.5 ? pick(['Spice Route Café (fictional)', 'Malabar Threads (fictional)', 'Kayal Tourism (fictional)', 'Personal project']) : '' };
    if (kind === 'video') portfolio.push({ ...base, kind, category: k === 0 ? 'Showreels' : 'Videos', title: `${role.name} showreel ${k + 1}`, description: 'Synthetic sample reel used to demonstrate video review.', src: `assets/sample-portfolios/${SAMPLE.video[set]}.mp4`, fileName: `${SAMPLE.video[set]}.mp4`, size: 250000 });
    else if (kind === 'audio') portfolio.push({ ...base, kind, category: 'Audio recordings', title: `Voice and audio sample ${k + 1}`, description: 'Synthetic voice-over sample generated for the prototype.', src: 'assets/sample-portfolios/voice-over-sample.mp3', fileName: 'voice-over-sample.mp3', size: 69549 });
    else if (kind === 'pdf') { const s = pick(['monsoon-diaries', 'the-last-ferry', 'spice-market', 'night-shift']); portfolio.push({ ...base, kind, category: 'Scripts', title: s.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') + ' (script)', description: 'Synthetic sample script used to demonstrate document review.', src: `assets/sample-scripts/${s}.pdf`, fileName: `${s}.pdf`, size: 4000 }); }
    else if (kind === 'image') { const p = pick(photos); portfolio.push({ ...base, kind, category: set === 'design' ? 'Graphic designs' : 'Photographs', title: `${p.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')} – frame ${k + 1}`, description: 'Illustrative stock photograph standing in for candidate work (see photo credits).', src: `assets/photos/${p}-md.jpg`, thumb: `assets/photos/${p}-sm.jpg`, fileName: `${p}.jpg`, size: 180000 }); }
    else portfolio.push({ ...base, kind: 'link', category: 'External portfolio links', title: `Online portfolio ${k + 1}`, description: 'Demonstration link on the reserved example.com domain.', url: `https://example.com/portfolio/${handle}/${k + 1}`, fileName: '', size: 0 });
  }
  if (rnd() < 0.15 && portfolio.some((w) => w.kind === 'link')) portfolio.find((w) => w.kind === 'link').flagged = true;

  // CV: PDF for most, DOCX for a few, none for some manual entries
  let cv = null;
  const source = i % 11 === 5 ? 'Added manually' : pick(['Website', 'Website', 'Website', 'Instagram', 'Referral', 'WhatsApp']);
  if (!(source === 'Added manually' && i % 2)) {
    const docx = i % 13 === 4;
    const file = docx ? 'assets/sample-cvs/sample-cv.docx' : `assets/sample-cvs/${id}.pdf`;
    cv = { file, name: `${first}-${last}-CV.${docx ? 'docx' : 'pdf'}`, type: docx ? 'docx' : 'pdf', size: docx ? 1800 : 3000, reviewStatus: rated ? pick(['Reviewed', 'Reviewed', 'Needs another look']) : 'Not reviewed', notes: '' };
    if (!docx) pdfs.push({ id, name, role: role.name, years, place, skills, edu: pick(EDU), level: level.label, email: `${handle}@example.com` });
  }

  const shortlisted = settings.shortlistStatuses.includes(status) || (status !== 'new' && history.some((h) => h.to === 'shortlisted') && !['rejected', 'withdrawn'].includes(status));
  const c = {
    id, ref, synthetic: true, firstName: first, lastName: last, name, photo: null,
    email: `${handle}@example.com`, countryCode: '+91', mobile: `00000 ${String(10001 + i).slice(-5)}`, whatsapp: rnd() < 0.7 ? `00000 ${String(10001 + i).slice(-5)}` : '',
    location: { city: place[0], district: place[1], state: place[2], country: 'India' }, preferredLocation: pick(['Kochi', 'Anywhere in Kerala', 'Remote', 'Bengaluru', 'Open']), relocate: pick(['Yes', 'No', 'Maybe']),
    languages: some(['Malayalam', 'English', 'Hindi', 'Tamil', 'Arabic'], 1, 3).sort((a) => (a === 'Malayalam' ? -1 : 1)),
    primaryRoleId: roleId, otherRole: roleId === 'other' ? 'Food stylist' : '', additionalRoleIds: additional, employmentPreference: some(settings.employmentPreferences.slice(0, 6), 1, 2),
    designation: years ? `${role.name}` : 'Student / Fresher', experienceLevel: level.id, years, employmentStatus: pick(settings.employmentStatuses), organization: years ? pick(ORGS) : '', education: pick(EDU), certifications: rnd() < 0.3 ? pick(['Adobe Certified Professional', 'DGCA Remote Pilot Certificate', 'Blackmagic Design DaVinci Resolve Certified User']) : '',
    skills, technicalSkills: some(settings.skillSuggestions.slice(0, 11), 1, 3), software: some(['Adobe Premiere Pro', 'DaVinci Resolve', 'Photoshop', 'After Effects', 'Final Cut Pro', 'Lightroom', 'Figma', 'Logic Pro'], 1, 3), equipment: set === 'camera' || set === 'photography' ? some(['Sony FX3', 'Canon R5', 'DJI Ronin', 'Aputure 300d', 'Sigma primes'], 1, 3) : [],
    previousProjects: pick(['Brand films for local restaurants', 'Weekly food vlog for a regional channel', 'Two short films and a music video', 'Wedding films across Kerala', 'Explainer videos for a startup']), summary: `${years ? `${role.name} with ${years >= 1 ? `${years} years` : 'under a year'} of experience` : `Aspiring ${role.name.toLowerCase()}`} based in ${place[0]}. ${pick(['Loves fast-turnaround digital content.', 'Focused on clean, cinematic storytelling.', 'Comfortable working in small, versatile crews.', 'Keen to grow with a new media company.'])}`,
    availability: pick(settings.availability), noticePeriod: rnd() < 0.4 ? pick(['15 days', '30 days', '60 days']) : '', expectedCompensation: rnd() < 0.4 ? pick(['Negotiable', 'As per industry standards', 'Open to discuss']) : '', additionalInfo: '',
    roleAnswers: answersFor(set),
    social: { instagram: `https://example.com/instagram/${handle}`, youtube: rnd() < 0.4 ? `https://example.com/youtube/${handle}` : '', linkedin: rnd() < 0.5 ? `https://example.com/linkedin/${handle}` : '', behance: set === 'design' ? `https://example.com/behance/${handle}` : '', facebook: '', x: '', tiktok: '', vimeo: '', website: rnd() < 0.3 ? `https://example.com/${handle}` : '', extra: [] },
    cv, portfolio,
    why: pick(['I want to be part of a new media company from the start.', 'CID works across food, lifestyle and entertainment, which matches my work.', 'I admire the founders\u2019 content and want to build something with them.']),
    suitability: pick(['My portfolio shows the range this role needs.', 'I have shot and edited content for brands with tight deadlines.', 'I bring both creative ideas and hands-on execution.']),
    heardFrom: pick(settings.heardFrom), referral: rnd() < 0.15 ? 'Referred by a friend (demo)' : '', comments: '',
    consents: { accurate: true, permission: true, privacy: true, contact: true, talentPool: rnd() < 0.6 },
    appliedAt: iso(appliedAt), updatedAt: history.at(-1).at, source, status, statusHistory: history, shortlisted,
    reviewerId: status === 'new' ? null : pick(reviewers).id, priority: shortlisted ? pick(['High', 'Normal', 'Normal', 'Low']) : null,
    rating, tags: [], notes: [], lists: [], archived: false, joining: null,
  };
  if (rated && rnd() < 0.6) c.tags = some(settings.tagSuggestions, 1, 2);
  if (years === 0) c.tags = [...new Set([...c.tags, 'Fresher'])];
  if (rated) c.notes.push({ id: `${id}-n1`, text: pick(['Strong first impression from the portfolio.', 'Check availability for weekend shoots.', 'Founders asked to see this profile.', 'Good fit for food content productions.']), author: pick(reviewers).name, at: history.at(-1).at, pinned: rnd() < 0.3 });
  if (status === 'hired' || status === 'selected' || status === 'offer-pending') c.joining = { availability: c.availability, date: dayIso(now.getTime() + int(14, 45) * DAY), remarks: status === 'hired' ? 'Confirmed for the founding team (demo).' : '', confirmed: status === 'hired' };
  candidates.push(c);

  // interviews
  if (stage(status) >= 4 && !['withdrawn'].includes(status)) {
    const upcoming = status === 'interview-scheduled';
    const when = upcoming ? new Date(istMidnight(new Date(now.getTime() + int(1, 9) * DAY)).getTime() + int(10, 17) * 36e5) : new Date(new Date(history.find((h) => h.to === 'interview-scheduled').at).getTime() + 2 * DAY);
    interviews.push({
      id: `iv-${id}`, candidateId: id, roleId, at: iso(when), duration: pick([30, 45, 60]), interviewer: pick(reviewers).name, mode: pick(['Online', 'In-person', 'Phone']),
      link: '', location: '', instructions: 'Please keep your portfolio ready to share on screen.', status: upcoming ? pick(['Scheduled', 'Confirmed']) : 'Completed',
      feedback: upcoming ? '' : pick(['Clear communicator with a strong reel.', 'Good technical depth; wants to grow into directing.', 'Confident on camera, quick with direction.']), rating: upcoming ? null : int(3, 5), synthetic: true,
    });
    const iv = interviews.at(-1);
    if (iv.mode === 'Online') iv.link = 'https://example.com/meet/cid-demo'; else if (iv.mode === 'In-person') iv.location = 'CID office (address to be confirmed)';
  }

  // communication logs (manual records, never confirmed delivery)
  if (stage(status) >= 3 || status === 'on-hold' || status === 'rejected') {
    comms.push({ id: `cm-${id}-1`, candidateId: id, type: pick(['Phone', 'WhatsApp', 'Email']), at: history.find((h) => h.to !== 'new')?.at || iso(appliedAt), admin: pick(reviewers).name, subject: status === 'rejected' ? 'Application update' : 'Shortlisting notification', summary: status === 'rejected' ? 'Shared the outcome politely.' : 'Discussed the role and next steps.', outcome: pick(['Contacted successfully', 'Contacted successfully', 'No response', 'Follow-up required', 'Candidate confirmed']), followUp: rnd() < 0.35 ? dayIso(now.getTime() + int(1, 6) * DAY) : '', followUpDone: false, notes: '', synthetic: true });
  }
}

// duplicate demonstration: c064 reuses c012's email, with a different primary role
const dupSrc = candidates[11];
const dup = candidates[63];
dup.email = dupSrc.email; dup.firstName = dupSrc.firstName; dup.lastName = dupSrc.lastName; dup.name = dupSrc.name; dup.mobile = dupSrc.mobile;
if (dup.cv && dup.cv.type === 'pdf') { const p = pdfs.find((x) => x.id === dup.id); if (p) { p.name = dup.name; p.email = dup.email; } dup.cv.name = `${dup.firstName}-${dup.lastName}-CV.pdf`; }
dup.tags = [...new Set([...dup.tags, 'Requires Follow-up'])];
dup.notes.push({ id: 'c064-dup', text: 'Possible duplicate: same email as an earlier application for a different role. Kept both, as policy allows multiple roles.', author: 'Demo Recruiter A', at: dup.appliedAt, pinned: true });
// two archived records
candidates[20].archived = true; candidates[41].archived = true;

// ---- custom lists
const by = (fn) => candidates.filter((c) => !c.archived && fn(c)).map((c) => c.id);
const lists = [
  ['Best Cameramen', 'Standout camera applicants', '#d4af37', (c) => ['cameraman', 'cinematographer', 'camera-operator'].includes(c.primaryRoleId) && c.rating && c.status !== 'rejected'],
  ['Top Video Editors', 'Strongest editing portfolios', '#7dd3fc', (c) => ['video-editor', 'reel-editor', 'colourist'].includes(c.primaryRoleId) && c.status !== 'rejected' && c.status !== 'new'],
  ['Malayalam Anchors', 'Presenters comfortable in Malayalam', '#f472b6', (c) => ['anchor', 'presenter'].includes(c.primaryRoleId) && c.languages.includes('Malayalam')],
  ['Experienced Scriptwriters', 'Writers with three or more years', '#a78bfa', (c) => ['scriptwriter', 'copywriter'].includes(c.primaryRoleId) && c.years >= 3],
  ['Fresh Talent', 'Freshers worth a closer look', '#4ade80', (c) => c.years === 0 && c.status !== 'rejected'],
  ['Immediate Joiners', 'Available immediately', '#fbbf24', (c) => c.availability === 'Immediately' && c.status !== 'rejected'],
  ['Final Interview Candidates', 'Shortlisted for final round', '#fb923c', (c) => ['interview-scheduled', 'interview-completed'].includes(c.status)],
  ["Founder's Review", 'Profiles for the founders to see', '#e879f9', (c) => c.tags.includes('Founder Review') || ['selected', 'offer-pending'].includes(c.status)],
  ['Final Selected Team', 'Selected and hired candidates', '#22c55e', (c) => ['selected', 'offer-pending', 'hired'].includes(c.status)],
  ['Future Talent Pool', 'Consented to future opportunities', '#94a3b8', (c) => c.consents.talentPool && ['on-hold', 'rejected'].includes(c.status)],
].map(([name, description, color, fn], k) => ({ id: `l${k + 1}`, name, description, color, candidateIds: by(fn), archived: false, createdAt: iso(start.getTime() + k * 36e5), createdBy: pick(reviewers).name, synthetic: true }));
for (const l of lists) for (const id of l.candidateIds) candidates.find((c) => c.id === id).lists.push(l.id);

// ---- activity (derived from the records above, newest first)
for (const c of candidates) for (const h of c.statusHistory.slice(1)) activity.push({ id: `a-${c.id}-${h.at}`, action: h.to === 'shortlisted' ? 'Shortlisted' : 'Status changed', record: `${c.name} (${c.ref})`, candidateId: c.id, admin: h.by, at: h.at, description: `${h.from ? settings.statuses.find((s) => s.id === h.from).label : ''} → ${settings.statuses.find((s) => s.id === h.to).label}`, synthetic: true });
for (const iv of interviews) activity.push({ id: `a-${iv.id}`, action: 'Interview scheduled', record: candidates.find((c) => c.id === iv.candidateId).name, candidateId: iv.candidateId, admin: iv.interviewer, at: iso(new Date(iv.at).getTime() - 2 * DAY), description: `${iv.mode} interview`, synthetic: true });
activity.sort((a, b) => b.at.localeCompare(a.at));

write('campaigns.json', campaigns);
write('candidates.json', candidates);
write('candidate-lists.json', lists);
write('interviews.json', interviews);
write('communications.json', comms);
write('activity.json', activity.filter((a) => a.at <= iso(now)).slice(0, 120));

// ---- synthetic documents
function pdf(lines) {
  // Minimal single-page PDF with Helvetica text. lines: [{ t, x, y, s, b }]
  const esc = (s) => s.replace(/[\\()]/g, (m) => `\\${m}`).replace(/[^\x20-\x7e]/g, '-');
  const content = lines.map((l) => `BT /${l.b ? 'F2' : 'F1'} ${l.s || 11} Tf ${l.c || '0.1 0.1 0.12'} rg ${l.x} ${l.y} Td (${esc(l.t)}) Tj ET`).join('\n') + '\n0.83 0.69 0.22 RG 2 w 56 742 m 539 742 l S';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`];
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, k) => { offs.push(Buffer.byteLength(out)); out += `${k + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}
const wrap = (text, n = 88) => text.split(' ').reduce((acc, w) => { const lastLine = acc.at(-1); if ((lastLine + ' ' + w).trim().length > n) acc.push(w); else acc[acc.length - 1] = (lastLine + ' ' + w).trim(); return acc; }, ['']);
mkdirSync(join(root, 'assets/sample-cvs'), { recursive: true });
mkdirSync(join(root, 'assets/sample-scripts'), { recursive: true });
for (const p of pdfs) {
  let y = 800; const L = [];
  const add = (t, o = {}) => { L.push({ t, x: o.x || 56, y, s: o.s, b: o.b, c: o.c }); y -= o.gap || 16; };
  add('SYNTHETIC DEMONSTRATION CV - CID RECRUITMENT PROTOTYPE - NOT A REAL PERSON', { s: 8, c: '0.66 0.52 0.12', gap: 26 });
  add(p.name, { s: 22, b: true, gap: 20 });
  add(`${p.role}  |  ${p.place[0]}, ${p.place[2]}  |  ${p.email}`, { s: 10, gap: 34 });
  add('PROFILE', { s: 10, b: true, c: '0.66 0.52 0.12' });
  for (const w of wrap(`${p.role} with ${p.years ? `${p.years} year(s)` : 'no formal'} experience (${p.level}). Comfortable with fast-turnaround digital content, small crews and clear communication with clients and teams.`)) add(w, { s: 10, gap: 14 });
  y -= 14; add('EXPERIENCE', { s: 10, b: true, c: '0.66 0.52 0.12' });
  add(p.years ? `${p.role} - Freelance and studio projects (fictional)` : 'Personal and college projects', { s: 10, b: true, gap: 14 });
  for (const w of wrap('Planned and delivered content for brands and channels. Worked with directors, editors and presenters from brief to final delivery. All projects listed here are fictional.')) add(w, { s: 10, gap: 14 });
  y -= 14; add('SKILLS', { s: 10, b: true, c: '0.66 0.52 0.12' });
  add(p.skills.join('  |  '), { s: 10, gap: 28 });
  add('EDUCATION', { s: 10, b: true, c: '0.66 0.52 0.12' });
  add(p.edu, { s: 10, gap: 40 });
  add('This document was generated for the CID recruitment prototype. It contains no real personal information.', { s: 8, c: '0.45 0.45 0.5' });
  writeFileSync(join(root, 'assets/sample-cvs', `${p.id}.pdf`), pdf(L));
}
for (const [slug, title, logline] of [['monsoon-diaries', 'Monsoon Diaries', 'A food vlogger finds an old family recipe during the first rains.'], ['the-last-ferry', 'The Last Ferry', 'Two strangers share the final ferry ride across the backwaters.'], ['spice-market', 'Spice Market', 'A 60-second promo following one morning at a spice market.'], ['night-shift', 'Night Shift', 'A short drama about a TV newsroom on election night.']]) {
  let y = 800; const L = [];
  const add = (t, o = {}) => { L.push({ t, x: o.x || 56, y, s: o.s || 11, b: o.b, c: o.c }); y -= o.gap || 16; };
  add('SYNTHETIC SAMPLE SCRIPT - CID RECRUITMENT PROTOTYPE', { s: 8, c: '0.66 0.52 0.12', gap: 30 });
  add(title.toUpperCase(), { s: 20, b: true, gap: 22 }); add(logline, { s: 10, gap: 34 });
  add('1. EXT. MARKET STREET - MORNING', { b: true, gap: 20 });
  for (const w of wrap('Rain drips from tarpaulin roofs. Vendors arrange baskets of pepper and cardamom. A camera glides past, catching steam rising from a tea stall.', 80)) add(w, { gap: 15 });
  y -= 10; add('ANNA', { x: 250, b: true }); add('(to camera)', { x: 235, s: 10 }); add('Every monsoon, this street smells like home.', { x: 160, gap: 26 });
  add('2. INT. KITCHEN - CONTINUOUS', { b: true, gap: 20 });
  for (const w of wrap('A small kitchen lit by a single window. Hands grind spices on a stone. The sound of rain fills the room.', 80)) add(w, { gap: 15 });
  y -= 30; add('Fictional sample written for demonstration purposes only.', { s: 8, c: '0.45 0.45 0.5' });
  writeFileSync(join(root, 'assets/sample-scripts', `${slug}.pdf`), pdf(L));
}

// Minimal DOCX (stored zip) so the admin portal can demonstrate safe handling of non-previewable CVs.
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function zip(files) {
  const parts = []; const central = []; let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text); const comp = deflateRawSync(data); const nameB = Buffer.from(name); const crc = crc32(data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6); local.writeUInt16LE(8, 8); local.writeUInt32LE(0, 10); local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameB.length, 26); local.writeUInt16LE(0, 28);
    parts.push(local, nameB, comp);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0, 8); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(0, 12); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nameB.length, 28); cen.writeUInt32LE(offset, 42);
    central.push(cen, nameB); offset += 30 + nameB.length + comp.length;
  }
  const cenBuf = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cenBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cenBuf, end]);
}
const para = (t, b) => `<w:p><w:r>${b ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
writeFileSync(join(root, 'assets/sample-cvs/sample-cv.docx'), zip([
  ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
  ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
  ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${para('SYNTHETIC DEMONSTRATION CV - CID RECRUITMENT PROTOTYPE', true)}${para('Sample Candidate', true)}${para('This Word document stands in for CVs submitted as DOC or DOCX. Browsers cannot preview Word files natively, so the admin portal offers a safe download instead of an embedded preview.')}${para('Contains no real personal information.')}</w:body></w:document>`],
]));

console.log(`Generated: ${candidates.length} candidates, ${interviews.length} interviews, ${lists.length} lists, ${comms.length} communication logs, ${pdfs.length} CV PDFs; campaign ${dayIso(start)} → ${dayIso(close)}.`);
