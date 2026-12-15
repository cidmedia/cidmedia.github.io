// Professional profile page (talent-profile.html?id=…).
import { h, icon, $, params, fmtDate, plural } from './dom.js';
import { url } from './config.js';
import { talentById, talentList, portfolioList, lookups } from './data.js';
import { art, avatar, availability, demoBadge, statusBadge, saveButton, share, lightbox, workCard, talentCard, emptyState, modal, initTabs, noticeEl, categoryPhoto } from './ui.js';
import { hireEnquiry } from './forms.js';
import { cvModel, renderCvDoc, cvPdf, downloadBlob } from './cv-core.js';

/** What each craft's portfolio emphasises. */
export const CATEGORY_PORTFOLIO = {
  cinematographer: ['Showreels', 'Film clips', 'Commercial work', 'Camera & lens expertise'],
  cameraman: ['Showreels', 'Event & live coverage', 'Camera rigs'],
  'video-editor': ['Editing showreels', 'Before-and-after examples', 'Colour grading', 'Motion graphics', 'Editing software'],
  colourist: ['Grade breakdowns', 'Before-and-after examples', 'Colour pipelines'],
  scriptwriter: ['Script samples', 'Screenplays', 'Story concepts', 'Dialogue samples', 'Published works'],
  copywriter: ['Campaign copy', 'Scripts', 'Brand voice'],
  photographer: ['Photo galleries', 'Commercial photography', 'Portraits', 'Product photography', 'Event photography'],
  influencer: ['Reels', 'Content categories', 'Brand collaborations', 'Social media profiles', 'Verified audience metrics (when available)'],
  'content-creator': ['Reels', 'Content categories', 'Brand collaborations', 'Social media profiles'],
  youtuber: ['Episodes', 'Brand integrations', 'Channel overview'],
  'graphic-designer': ['Brand identities', 'Posters', 'Social media creatives', 'Illustrations', 'Campaign designs'],
  'motion-designer': ['Motion reels', 'Logo reveals', 'Explainers'],
};

export async function init() {
  const app = $('#profile-app');
  const id = params().get('id') || 't001';
  const [t, all, works, lk] = await Promise.all([talentById(id), talentList(), portfolioList(), lookups()]);
  if (!t) {
    app.replaceChildren(h('div', { class: 'container section' }, emptyState({ iconName: 'user', title: 'Profile not found', text: 'This demonstration profile does not exist or has been deactivated.', action: h('a', { class: 'btn btn-primary', href: url('talent.html') }, 'Discover talent') })));
    return;
  }
  document.title = `${t.name} — ${lk.catName(t.category)} (demo profile) | CID`;
  const mine = works.filter((w) => w.talentId === t.id).sort((a, b) => a.order - b.order);
  const best = mine.filter((w) => w.featured);
  const talentName = (tid) => all.find((x) => x.id === tid)?.name || 'Demo professional';
  const role = lk.catName(t.category);
  const link = location.href.split('#')[0];

  const header = h('section', { class: 'profile-head' },
    art(t.palette, 'clapperboard', { demo: false, cls: 'art-wide profile-cover', photo: categoryPhoto(t.category), large: true }),
    h('div', { class: 'container profile-id' },
      h('span', { class: 'avatar avatar-xl', 'aria-hidden': 'true', text: t.initials }),
      h('div', { class: 'profile-name' },
        h('div', { class: 'cluster' }, demoBadge(), t.verification === 'approved' ? h('span', { class: 'badge badge-gold' }, icon('shield-check'), 'Verified (demo)') : statusBadge(t.verification, `Verification: ${t.verification.replace('-', ' ')}`)),
        h('h1', { text: t.name }),
        h('p', { class: 'lead', text: t.headline }),
        h('div', { class: 'tc-meta cluster' },
          h('span', {}, icon('award'), role), h('span', {}, icon('map-pin'), t.location), h('span', {}, icon('briefcase'), `${t.experienceYears} years`),
          h('span', {}, icon('globe'), t.languages.join(', ')), availability(t.availability))),
      h('div', { class: 'profile-actions' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => hireEnquiry(t, role) }, icon('briefcase'), 'Hire Talent'),
        h('button', { class: 'btn btn-outline', type: 'button', onclick: () => hireEnquiry(t, role, 'Business partnership') }, icon('handshake'), 'Request Collaboration'),
        h('div', { class: 'cluster' },
          saveButton('savedTalent', t.id, { label: 'Save', savedLabel: 'Saved' }),
          saveButton('shortlist', t.id, { label: 'Shortlist', savedLabel: 'Shortlisted', iconName: 'bookmark' }),
          saveButton('compare', t.id, { label: 'Compare', savedLabel: 'Comparing', iconName: 'git-compare' }),
          h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => share({ title: t.name, text: `${t.name} — ${role} (demo profile on CID)`, link }) }, icon('share'), 'Share')))));

  const tabs = [['overview', 'Overview'], ['best', `Best works (${best.length})`], ['portfolio', `Portfolio (${mine.length})`], ['experience', 'Experience'], ['cv', 'CV & résumé']];
  const tablist = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Profile sections' },
    tabs.map(([key, label], idx) => h('button', { role: 'tab', id: `tab-${key}`, 'aria-controls': `panel-${key}`, 'aria-selected': String(idx === 0), tabindex: idx === 0 ? 0 : -1, dataset: { tab: key }, text: label })));
  const panel = (key, ...content) => h('section', { role: 'tabpanel', id: `panel-${key}`, 'aria-labelledby': `tab-${key}`, class: 'section-tight', hidden: key !== 'overview' }, ...content);
  const list = (title, items) => items.length ? h('div', { class: 'stack' }, h('h3', { text: title }), h('div', { class: 'tags' }, items.map((x) => h('span', { class: 'tag', text: x })))) : null;
  const focus = CATEGORY_PORTFOLIO[t.category];

  const overview = panel('overview', h('div', { class: 'profile-grid' },
    h('div', { class: 'stack' },
      h('h2', { text: 'About' }), h('p', { text: t.summary }),
      list('Technical skills', t.technicalSkills), list('Creative skills', t.creativeSkills),
      list('Software proficiency', t.software), list('Equipment expertise', t.equipment),
      focus ? list(`${role} portfolio focus`, focus) : null),
    h('aside', { class: 'card stack' },
      h('h3', { text: 'Working preferences' }),
      h('dl', { class: 'detail-grid' },
        h('dt', { text: 'Availability' }), h('dd', {}, availability(t.availability)),
        h('dt', { text: 'Employment' }), h('dd', { text: t.employment.map((e) => lk.settings.employmentTypes[e]).join(', ') }),
        h('dt', { text: 'Work mode' }), h('dd', { text: t.workModes.map((m) => lk.settings.workModes[m]).join(', ') }),
        h('dt', { text: 'Categories' }), h('dd', { text: [t.category, ...t.extraCategories].map(lk.catName).join(', ') }),
        h('dt', { text: 'Member since' }), h('dd', { text: fmtDate(t.createdAt) })),
      noticeEl('Private contact details are never shown publicly. Use Hire Talent or Request Collaboration to contact this professional through CID.', '', 'lock'),
      h('h3', { text: 'Links' }),
      h('p', { class: 'small muted', text: 'Instagram, YouTube, Vimeo and website links appear here when a real professional adds them. Demo profiles have none.' }))));

  const openWork = (w) => lightbox(w, 0, { talentName });
  const bestPanel = panel('best', h('p', { class: 'muted', text: 'The professional chooses and orders these strongest samples from their portfolio dashboard.' }),
    best.length ? h('div', { class: 'results-grid' }, best.map((w) => workCard(w, { onOpen: openWork }))) : emptyState({ iconName: 'star', title: 'No best works selected yet' }));

  const types = [...new Set(mine.map((w) => w.type))];
  const pgrid = h('div', { class: 'results-grid' });
  const renderPortfolio = (type) => pgrid.replaceChildren(...mine.filter((w) => type === 'All' || w.type === type).map((w) => workCard(w, { onOpen: openWork })));
  const portfolioPanel = panel('portfolio',
    h('div', { class: 'cluster', role: 'group', 'aria-label': 'Filter portfolio' }, ['All', ...types].map((type, i) => {
      const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(i === 0), text: type });
      b.addEventListener('click', () => { b.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); renderPortfolio(type); });
      return b;
    })), h('div', { class: 'section-tight' }, pgrid));
  renderPortfolio('All');

  const experience = panel('experience', h('div', { class: 'profile-grid' },
    h('div', { class: 'stack' }, h('h2', { text: 'Work experience' }),
      h('ol', { class: 'timeline' }, t.experience.map((e) => h('li', {}, h('strong', { text: `${e.title} · ${e.org}` }), h('span', { class: 'small muted', text: `${e.from} – ${e.to}` }), h('p', { class: 'small', text: e.summary }))))),
    h('aside', { class: 'card stack' },
      h('h3', { text: 'Education' }), ...t.education.map((e) => h('p', { class: 'small' }, h('strong', { text: e.course }), h('br'), `${e.school} · ${e.year}`)),
      h('h3', { text: 'Certifications' }), t.certifications.length ? h('ul', { class: 'small' }, t.certifications.map((c) => h('li', { text: c }))) : h('p', { class: 'small muted', text: 'None listed.' }),
      h('h3', { text: 'Achievements' }), t.achievements.length ? h('ul', { class: 'small' }, t.achievements.map((c) => h('li', { text: c }))) : h('p', { class: 'small muted', text: 'None listed.' }))));

  const model = cvModel(t, lk.catName);
  const cvPanel = panel('cv', t.hasCV
    ? h('div', { class: 'profile-grid' },
      h('div', { class: 'stack' }, h('h2', { text: 'Résumé summary' }), h('p', { text: t.summary }),
        h('p', { class: 'small muted', text: `CV last updated ${fmtDate(t.cvUpdated)} · ${plural(t.experience.length, 'role')} · ${plural(t.skills.length, 'skill')}` }),
        h('div', { class: 'cluster' },
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => modal({ title: `Sample CV — ${t.name}`, body: renderCvDoc(model), size: 'modal-lg', label: 'Synthetic demonstration CV' }) }, icon('eye'), 'View sample CV'),
          h('button', { class: 'btn btn-outline', type: 'button', onclick: () => downloadBlob(cvPdf(model), `CID-sample-CV-${t.id}.pdf`) }, icon('download'), 'Download sample PDF')),
        noticeEl('This is a synthetic CV generated from demo data. In production, CV access will follow the professional\'s visibility setting (public, registered employers, CID recruiters only, private, or shared by consent) and be enforced by a secure backend.', 'info', 'shield')),
      h('aside', { class: 'card' }, h('h3', { text: 'Skills & qualifications' }), h('div', { class: 'tags' }, t.skills.map((s) => h('span', { class: 'tag', text: s })))))
    : emptyState({ iconName: 'file-text', title: 'CV not shared', text: 'This professional has not made a CV available. You can still request one through CID.' }));

  const related = all.filter((x) => x.id !== t.id && (x.category === t.category || x.city === t.city)).slice(0, 3);
  app.replaceChildren(header, h('div', { class: 'container' }, tablist, overview, bestPanel, portfolioPanel, experience, cvPanel,
    related.length ? h('section', { class: 'section-tight' }, h('h2', { text: 'Similar professionals' }), h('div', { class: 'results-grid' }, related.map((r) => talentCard(r, { catName: lk.catName, onHire: (x) => hireEnquiry(x, lk.catName(x.category)) })))) : null));

  const tabsApi = initTabs(tablist);
  const fromHash = () => { const key = location.hash.slice(1); if (tabs.some(([k]) => k === key)) { tabsApi.select(`tab-${key}`); tablist.scrollIntoView({ block: 'start' }); } };
  fromHash();
  addEventListener('hashchange', fromHash);
}
