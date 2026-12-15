// Portfolio & best-works management (demo): add/edit/delete works, choose best works,
// reorder by drag-and-drop or buttons. New works await CID review before going public.
import { h, icon, $, clean, uid, today, fmtDate } from './dom.js';
import { url } from './config.js';
import { portfolioList, talentById, lookups } from './data.js';
import { store } from './demo-store.js';
import { art, statusBadge, modal, field, selectEl, toast, confirmDialog, emptyState, noticeEl, workPhoto } from './ui.js';
import { head, panel, gate } from './dash-core.js';
import { CATEGORY_PORTFOLIO } from './profile.js';

const TYPES = ['Cinematography', 'Showreel', 'Photography', 'Commercial Advertisement', 'Video Editing', 'Before & After', 'Colour Grading', 'Scriptwriting', 'Graphic Design', 'Motion Graphics', 'Short Film', 'Social Media Reels', 'Influencer Campaign', 'Music Production', 'Creative Direction', 'Voice-over', 'Other'];
const MEDIA_ICON = { video: 'film', image: 'image', script: 'file-text', audio: 'headphones', doc: 'file-text' };

export async function init() {
  const app = $('#dash-app');
  const lk = await lookups();
  gate(app, ['professional', 'admin'], () => render(app, lk));
  store.subscribe(() => { if (['professional', 'admin'].includes(store.role()) && !document.querySelector('dialog[open]')) render(app, lk); });
}

async function render(app, lk) {
  const pid = lk.settings.demoPersona.professionalId;
  const [t, all] = await Promise.all([talentById(pid), portfolioList({ all: true })]);
  const works = all.filter((w) => w.talentId === pid).sort((a, b) => a.order - b.order);
  const best = works.filter((w) => w.featured);
  const focus = CATEGORY_PORTFOLIO[t.category] || [];

  const setOverride = (id, patch) => store.update((s) => {
    const added = s.portfolioAdded.find((w) => w.id === id);
    if (added) Object.assign(added, patch); else s.portfolioOverrides[id] = { ...(s.portfolioOverrides[id] || {}), ...patch };
  });
  const reorder = (ids) => { ids.forEach((id, i) => setOverride(id, { order: i + 1 })); store.log('Reordered best works'); };

  // Best works with drag-and-drop + keyboard buttons
  const bestList = h('ol', { class: 'reorder-list', 'aria-label': 'Best works order' });
  let dragId = null;
  best.forEach((w, idx) => {
    const li = h('li', { draggable: 'true', dataset: { id: w.id } },
      icon('grip'), art(w.palette, w.media[0].icon, { demo: false, photo: workPhoto(w) }),
      h('div', { class: 'grow', style: { flex: 1, 'min-width': 0 } }, h('strong', { text: `${idx + 1}. ${w.title}` }), h('div', { class: 'small muted', text: w.type })),
      h('button', { class: 'btn btn-xs', type: 'button', 'aria-label': `Move ${w.title} up`, disabled: idx === 0, onclick: () => { const ids = best.map((x) => x.id); [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]]; reorder([...ids, ...works.filter((x) => !x.featured).map((x) => x.id)]); } }, icon('arrow-up')),
      h('button', { class: 'btn btn-xs', type: 'button', 'aria-label': `Move ${w.title} down`, disabled: idx === best.length - 1, onclick: () => { const ids = best.map((x) => x.id); [ids[idx + 1], ids[idx]] = [ids[idx], ids[idx + 1]]; reorder([...ids, ...works.filter((x) => !x.featured).map((x) => x.id)]); } }, icon('arrow-down')));
    li.addEventListener('dragstart', () => { dragId = w.id; li.classList.add('dragging'); });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', (e) => e.preventDefault());
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      if (!dragId || dragId === w.id) return;
      const ids = best.map((x) => x.id).filter((x) => x !== dragId);
      ids.splice(ids.indexOf(w.id), 0, dragId);
      reorder([...ids, ...works.filter((x) => !x.featured).map((x) => x.id)]);
    });
    bestList.append(li);
  });

  const rows = works.map((w) => h('li', {},
    h('span', { style: { width: '64px', 'flex-shrink': 0 } }, art(w.palette, w.media[0].icon, { demo: false, cls: 'art-square', photo: workPhoto(w) })),
    h('div', { class: 'grow' }, h('strong', { text: w.title }), h('span', { class: 'small muted', text: `${w.type} · ${fmtDate(w.date)} · ${w.media.length} ${w.mediaKind} items` })),
    statusBadge(w.status, w.status === 'pending' ? 'Awaiting CID review' : 'Published'),
    h('label', { class: 'check small' }, (() => { const cb = h('input', { type: 'checkbox' }); cb.checked = w.featured; cb.addEventListener('change', () => { setOverride(w.id, { featured: cb.checked }); toast(cb.checked ? 'Added to best works.' : 'Removed from best works.'); }); return cb; })(), 'Best work'),
    h('div', { class: 'actions' },
      h('a', { class: 'btn btn-xs btn-ghost', href: url(`portfolio-details.html?id=${w.id}`), 'aria-label': `View ${w.title}` }, icon('eye')),
      h('button', { class: 'btn btn-xs btn-ghost', type: 'button', 'aria-label': `Edit ${w.title}`, onclick: () => editor(w) }, icon('edit')),
      h('button', { class: 'btn btn-xs btn-danger', type: 'button', 'aria-label': `Delete ${w.title}`, onclick: async () => { if (await confirmDialog({ title: 'Delete this work?', text: `“${w.title}” will be removed from your demo portfolio.`, confirmLabel: 'Delete', danger: true })) { setOverride(w.id, { deleted: true }); toast('Work deleted (demo).'); } } }, icon('trash')))));

  function editor(w) {
    const isNew = !w;
    const d = w ? { ...w } : { title: '', type: TYPES[0], description: '', role: lk.catName(t.category), client: 'Personal project', date: today(), tools: [], skills: [], mediaKind: 'video', count: 4, links: '' };
    const title = h('input', { class: 'input', value: d.title, maxlength: 100, required: true });
    const type = selectEl(TYPES, d.type);
    const desc = h('textarea', { class: 'textarea', maxlength: 800 }); desc.value = d.description;
    const role = h('input', { class: 'input', value: d.role, maxlength: 80 });
    const client = h('input', { class: 'input', value: d.client, maxlength: 80 });
    const date = h('input', { class: 'input', type: 'date', value: d.date });
    const tools = h('input', { class: 'input', value: (d.tools || []).join(', '), maxlength: 300 });
    const skills = h('input', { class: 'input', value: (d.skills || []).join(', '), maxlength: 300 });
    const kind = selectEl([['video', 'Video / showreel'], ['image', 'Images / gallery'], ['script', 'Script / screenplay'], ['audio', 'Audio'], ['doc', 'Document']], d.mediaKind);
    const count = h('input', { class: 'input', type: 'number', min: 1, max: 12, value: w ? w.media.length : d.count });
    const links = h('input', { class: 'input', value: (w?.links || []).join(', '), placeholder: 'https://youtube.com/…, https://vimeo.com/…', maxlength: 400 });
    const err = h('p', { class: 'error small', role: 'alert' });
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, icon('check'), isNew ? 'Add work' : 'Save changes');
    const m = modal({ title: isNew ? 'Add portfolio work' : 'Edit portfolio work', label: 'Demo portfolio', size: 'modal-lg', footer: [save],
      body: h('div', { class: 'stack' }, noticeEl('Media files cannot be uploaded in the static prototype; generated placeholder artwork is used. New and edited works go to CID for review before appearing publicly.', 'info', 'info'),
        h('div', { class: 'form-grid' }, h('div', { class: 'span-all' }, field('Project title', title)), field('Category / type of work', type), field('Your role', role), field('Client or organisation (if approved)', client), field('Project date', date), field('Media type', kind), field('Number of media items', count),
          field('Tools & technologies', tools, { hint: 'Comma-separated' }), field('Skills demonstrated', skills, { hint: 'Comma-separated' }),
          h('div', { class: 'span-all' }, field('External links (YouTube, Vimeo, Instagram, website)', links, { hint: 'https links only' })),
          h('div', { class: 'span-all' }, field('Description', desc))), err) });
    save.addEventListener('click', () => {
      if (!clean(title.value)) { err.textContent = 'Please enter a project title.'; title.setAttribute('aria-invalid', 'true'); title.focus(); return; }
      const linkList = links.value.split(',').map((s) => s.trim()).filter(Boolean);
      if (linkList.some((l) => !/^https:\/\/[^\s]+$/.test(l))) { err.textContent = 'Links must start with https://'; links.focus(); return; }
      const n = Math.min(12, Math.max(1, Number(count.value) || 1));
      const palette = w ? w.palette : works.length % 8;
      const patch = {
        title: clean(title.value, 100), type: type.value, description: clean(desc.value, 800) || 'Demonstration portfolio entry.', role: clean(role.value, 80), client: clean(client.value, 80), date: date.value || today(),
        tools: tools.value.split(',').map((s) => clean(s, 40)).filter(Boolean), skills: skills.value.split(',').map((s) => clean(s, 40)).filter(Boolean),
        mediaKind: kind.value, links: linkList, status: 'pending',
        media: Array.from({ length: n }, (_, k) => ({ kind: kind.value, icon: MEDIA_ICON[kind.value], caption: `${clean(title.value, 100)} — item ${k + 1}`, palette: (palette + k) % 8 })),
      };
      if (isNew) store.update((s) => { s.portfolioAdded.push({ id: uid('w'), demo: true, local: true, talentId: pid, category: t.category, featured: false, order: works.length + 1, palette, ...patch }); });
      else setOverride(w.id, patch);
      store.log(`${isNew ? 'Added' : 'Edited'} portfolio work “${patch.title}”`);
      m.close(); toast(isNew ? 'Work added — awaiting CID review (demo).' : 'Changes saved — awaiting CID review (demo).');
    });
  }

  app.replaceChildren(
    head('Portfolio & best works', `${works.length} works · ${best.length} best works. Employers see best works first, in the order you set.`,
      h('a', { class: 'btn btn-outline', href: url(`talent-profile.html?id=${pid}#best`) }, icon('eye'), 'Preview'),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => editor(null) }, icon('plus'), 'Add work')),
    h('div', { class: 'panel-grid' },
      panel('Best works order', best.length ? h('div', { class: 'stack' }, h('p', { class: 'xs subtle', text: 'Drag to reorder, or use the arrow buttons.' }), bestList) : emptyState({ iconName: 'star', title: 'No best works selected', text: 'Tick “Best work” on any project below.' }), 'w4'),
      panel('All portfolio works', works.length ? h('ul', { class: 'list' }, rows) : emptyState({ iconName: 'image', title: 'No works yet', action: h('button', { class: 'btn btn-primary', type: 'button', onclick: () => editor(null) }, 'Add your first work') }), 'w8'),
      focus.length ? panel(`What ${lk.catName(t.category)} portfolios should include`, h('div', { class: 'tags' }, focus.map((f) => h('span', { class: 'tag', text: f }))), 'w12') : null));
}
