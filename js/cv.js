// CV & résumé builder (demo): editors, templates, live preview, print, PDF, simulated
// visibility and a LOCAL-ONLY file preview (never uploaded or stored).
import { h, icon, $, clean, today } from './dom.js';
import { talentById, lookups } from './data.js';
import { store } from './demo-store.js';
import { field, selectEl, noticeEl, toast, confirmDialog } from './ui.js';
import { head, panel, gate } from './dash-core.js';
import { cvModel, renderCvDoc, cvPdf, downloadBlob } from './cv-core.js';

export async function init() {
  const app = $('#dash-app');
  const lk = await lookups();
  gate(app, ['professional', 'admin'], () => render(app, lk));
}

async function render(app, lk) {
  const t = await talentById(lk.settings.demoPersona.professionalId);
  const saved = store.get().cv;
  const m = saved?.model || cvModel(t, lk.catName);
  let template = saved?.template || 'modern';
  let visibility = store.get().settings.cvVisibility;
  const preview = h('div', { class: 'cv-preview', 'aria-live': 'polite' });
  const refresh = () => preview.replaceChildren(renderCvDoc(m, template));
  const persist = () => { m.updated = today(); store.update((s) => { s.cv = { model: m, template }; }); };

  const text = (key, label, max = 160) => { const el = h('input', { class: 'input', value: m[key], maxlength: max }); el.addEventListener('input', () => { m[key] = clean(el.value, max); refresh(); }); return field(label, el); };
  const listField = (key, label) => { const el = h('input', { class: 'input', value: m[key].join(', '), maxlength: 600 }); el.addEventListener('input', () => { m[key] = el.value.split(',').map((s) => clean(s, 60)).filter(Boolean); refresh(); }); return field(label, el, { hint: 'Comma-separated' }); };
  const summary = h('textarea', { class: 'textarea', maxlength: 900 }); summary.value = m.summary;
  summary.addEventListener('input', () => { m.summary = clean(summary.value, 900); refresh(); });

  const repeater = (key, fields, blank) => {
    const box = h('div', { class: 'repeater' });
    const draw = () => box.replaceChildren(...m[key].map((item, idx) => h('div', { class: 'repeater-item' },
      h('div', { class: 'form-grid' }, fields.map(([k, l]) => { const el = h('input', { class: 'input', value: item[k] ?? '', maxlength: k === 'summary' ? 300 : 80 }); el.addEventListener('input', () => { item[k] = clean(el.value, 300); refresh(); }); return h('div', { class: k === 'summary' ? 'span-all' : '' }, field(l, el)); })),
      h('button', { class: 'btn btn-xs btn-danger', type: 'button', onclick: () => { m[key].splice(idx, 1); draw(); refresh(); } }, icon('trash'), 'Remove'))),
    h('button', { class: 'btn btn-sm btn-outline', type: 'button', onclick: () => { m[key].push({ ...blank }); draw(); refresh(); } }, icon('plus'), 'Add entry'));
    draw();
    return box;
  };

  const tplSel = selectEl([['modern', 'Modern (gold accent)'], ['classic', 'Classic'], ['minimal', 'Minimal']], template);
  tplSel.addEventListener('change', () => { template = tplSel.value; refresh(); });
  const visSel = selectEl([['public', 'Public'], ['registered-employers', 'Registered employers'], ['cid-recruiters', 'CID recruiters only'], ['private', 'Private'], ['consent', 'Shared by explicit consent']], visibility);
  visSel.addEventListener('change', () => { visibility = visSel.value; store.update((s) => { s.settings.cvVisibility = visibility; }); toast('Visibility saved (simulated — not enforced in Phase 1).', 'info'); });

  // Local-only file preview
  const fileInput = h('input', { type: 'file', accept: '.pdf,image/png,image/jpeg', class: 'input' });
  const fileOut = h('div', { class: 'stack' });
  let objectUrl = null;
  fileInput.addEventListener('change', () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    fileOut.replaceChildren();
    const file = fileInput.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { fileOut.append(noticeEl('File is larger than 5 MB. Choose a smaller sample file.', 'warning', 'alert')); fileInput.value = ''; return; }
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) { fileOut.append(noticeEl('Only PDF, PNG or JPEG files can be previewed.', 'warning', 'alert')); fileInput.value = ''; return; }
    objectUrl = URL.createObjectURL(file);
    fileOut.append(
      h('p', { class: 'small muted', text: `Previewing “${file.name}” locally. It has not been uploaded or saved and will disappear when you leave this page.` }),
      file.type === 'application/pdf' ? h('iframe', { src: objectUrl, title: 'Local file preview', style: { width: '100%', height: '420px', border: '1px solid var(--border)', 'border-radius': '10px' } }) : h('img', { src: objectUrl, alt: 'Local file preview', style: { 'max-height': '420px', 'border-radius': '10px' } }),
      h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => { URL.revokeObjectURL(objectUrl); objectUrl = null; fileInput.value = ''; fileOut.replaceChildren(); } }, icon('x'), 'Clear preview'));
  });
  addEventListener('pagehide', () => { if (objectUrl) URL.revokeObjectURL(objectUrl); });

  const editor = h('div', { class: 'stack' },
    panel('Template & visibility', h('div', { class: 'form-grid' }, field('Résumé template', tplSel), field('CV visibility (simulated)', visSel, { hint: 'Production will enforce: public, registered employers, CID recruiters only, private, or shared by explicit consent.' })), 'w12'),
    panel('Header', h('div', { class: 'form-grid' }, text('name', 'Name', 80), text('headline', 'Headline'), text('location', 'Location', 80), listField('languages', 'Languages')), 'w12'),
    panel('Professional summary', field('Summary', summary), 'w12'),
    panel('Work experience', repeater('experience', [['title', 'Role'], ['org', 'Organisation'], ['from', 'From'], ['to', 'To'], ['summary', 'Summary']], { title: '', org: '', from: '', to: '', summary: '' }), 'w12'),
    panel('Education', repeater('education', [['course', 'Course'], ['school', 'Institution'], ['year', 'Year']], { course: '', school: '', year: '' }), 'w12'),
    panel('Skills & qualifications', h('div', { class: 'stack' }, listField('skills', 'Skills'), listField('software', 'Software'), listField('equipment', 'Equipment'), listField('certifications', 'Certifications'), listField('links', 'Portfolio links (labels only in demo)')), 'w12'),
    panel('Local file preview (optional)', h('div', { class: 'stack' }, noticeEl('Use a SAMPLE file only. The file stays in your browser\'s memory — it is never uploaded, cached or saved. Production CV storage requires a secure backend with access control.', 'warning', 'shield'), field('Choose a sample PDF or image', fileInput), fileOut), 'w12'));

  app.replaceChildren(
    head('CV & résumé', 'Build a professional CV from your profile, choose a template, and print or download it.',
      h('button', { class: 'btn btn-outline', type: 'button', onclick: () => window.print() }, icon('printer'), 'Print / Save as PDF'),
      h('button', { class: 'btn btn-outline', type: 'button', onclick: () => downloadBlob(cvPdf(m), `CID-sample-CV-${m.id}.pdf`) }, icon('download'), 'Download PDF'),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { persist(); refresh(); toast('CV saved in this browser (demo).'); } }, icon('check'), 'Save CV')),
    h('div', { class: 'cv-layout' }, editor, h('div', { class: 'stack', style: { position: 'sticky', top: 'calc(var(--header-h) + 1rem)' } }, h('div', { class: 'cluster no-print' }, h('strong', { text: 'Live preview' }), h('span', { class: 'badge badge-demo', text: 'Synthetic CV' }),
      h('button', { class: 'btn btn-xs btn-ghost', type: 'button', onclick: async () => { if (await confirmDialog({ title: 'Rebuild CV from profile?', text: 'Replaces your CV edits with the current profile data.', confirmLabel: 'Rebuild' })) { store.update((s) => { s.cv = null; }); render(app, lk); } } }, icon('refresh'), 'Rebuild from profile')), preview)));
  refresh();
}
