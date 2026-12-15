// Recruitment pipeline (Kanban). Drag-and-drop with a full keyboard alternative:
// focus a card and press ← / → to move it between stages, or use its "Move to" menu.
import { h, icon, $, fmtDate } from './dom.js';
import { url } from './config.js';
import { lookups } from './data.js';
import { store } from './demo-store.js';
import { selectEl, confirmDialog, toast } from './ui.js';
import { head, gate } from './dash-core.js';
import { STAGES, stageLabel, skillMatch } from './recruit-core.js';
import { scope, setStage } from './employer.js';

const ROLES = ['employer', 'recruiter', 'admin'];

export async function init() {
  const app = $('#dash-app');
  const lk = await lookups();
  const live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'assertive' });
  document.body.append(live);
  let jobFilter = '';
  let focusId = null;

  const render = async () => {
    const keep = focusId || document.activeElement?.closest?.('.kcard')?.dataset.id || null;
    focusId = null;
    const { jobs, apps, talent } = await scope(lk);
    const jobSel = selectEl([['', 'All jobs'], ...jobs.map((j) => [j.id, j.title])], jobFilter, { 'aria-label': 'Filter pipeline by job' });
    jobSel.addEventListener('change', () => { jobFilter = jobSel.value; render(); });
    const list = apps.filter((a) => !jobFilter || a.jobId === jobFilter);
    const move = (a, stage, t, j) => {
      if (stage === a.stage) return;
      focusId = a.id;
      setStage(a, stage, j.title, t.name);
      live.textContent = `${t.name} moved to ${stageLabel(stage)}.`;
    };

    const board = h('div', { class: 'kanban', role: 'list', 'aria-label': 'Recruitment pipeline' }, STAGES.map(([stage, label], si) => {
      const cards = list.filter((a) => a.stage === stage);
      const col = h('section', { class: 'kanban-col', role: 'listitem', 'aria-label': `${label}, ${cards.length} candidates`, dataset: { stage } },
        h('header', {}, h('span', { text: label }), h('span', { class: 'badge tnum', text: String(cards.length) })),
        h('ul', {}, cards.map((a) => {
          const t = talent.find((x) => x.id === a.talentId); const j = jobs.find((x) => x.id === a.jobId);
          if (!t || !j) return '';
          const m = skillMatch(t, j.skills);
          const moveSel = selectEl(STAGES, stage, { 'aria-label': `Move ${t.name} to stage` });
          moveSel.addEventListener('change', () => move(a, moveSel.value, t, j));
          const card = h('li', { class: 'kcard', draggable: 'true', tabindex: 0, dataset: { id: a.id }, 'aria-label': `${t.name}, ${j.title}, ${label}. Use left and right arrow keys to move between stages.` },
            h('strong', { text: t.name }),
            h('div', { class: 'kmeta' }, h('span', { text: lk.catName(t.category) }), h('span', { text: `${t.experienceYears} yrs` })),
            h('div', { class: 'small', text: j.title }),
            m.matched.length ? h('div', { class: 'tags' }, m.matched.slice(0, 3).map((s) => h('span', { class: 'tag', text: s }))) : null,
            h('div', { class: 'kmeta' }, h('span', { text: `Applied ${fmtDate(a.appliedAt)}` }), a.interview ? h('span', { text: `Interview ${fmtDate(a.interview.date)}` }) : null),
            h('div', { class: 'klinks' }, t.hasCV ? h('a', { href: url(`talent-profile.html?id=${t.id}#cv`), text: 'Sample CV' }) : null, h('a', { href: url(`talent-profile.html?id=${t.id}#portfolio`), text: 'Portfolio' })),
            h('div', { class: 'kmove' },
              h('button', { class: 'btn btn-xs', type: 'button', disabled: si === 0, 'aria-label': `Move ${t.name} to ${si > 0 ? STAGES[si - 1][1] : ''}`, onclick: () => move(a, STAGES[si - 1][0], t, j) }, icon('chevron-left')),
              moveSel,
              h('button', { class: 'btn btn-xs', type: 'button', disabled: si === STAGES.length - 1, 'aria-label': `Move ${t.name} to ${si < STAGES.length - 1 ? STAGES[si + 1][1] : ''}`, onclick: () => move(a, STAGES[si + 1][0], t, j) }, icon('chevron-right'))));
          card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; card.classList.add('dragging'); });
          card.addEventListener('dragend', () => card.classList.remove('dragging'));
          card.addEventListener('keydown', (e) => {
            if (e.target !== card) return;
            if (e.key === 'ArrowRight' && si < STAGES.length - 1) { e.preventDefault(); move(a, STAGES[si + 1][0], t, j); }
            if (e.key === 'ArrowLeft' && si > 0) { e.preventDefault(); move(a, STAGES[si - 1][0], t, j); }
          });
          return card;
        })));
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('drag-over');
        const a = list.find((x) => x.id === e.dataTransfer.getData('text/plain'));
        if (!a) return;
        move(a, stage, talent.find((x) => x.id === a.talentId), jobs.find((x) => x.id === a.jobId));
      });
      return col;
    }));

    app.replaceChildren(
      head('Recruitment pipeline', 'Drag candidates between stages, or focus a card and use ← / →. Changes stay in this browser and update every dashboard.',
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: async () => {
          if (await confirmDialog({ title: 'Reset pipeline?', text: 'Restores every candidate to their original demo stage.', confirmLabel: 'Reset pipeline', danger: true })) {
            store.update((s) => { Object.values(s.applicationOverrides).forEach((o) => { delete o.stage; delete o.interview; }); });
            toast('Pipeline reset.');
          }
        } }, icon('refresh'), 'Reset pipeline'),
        h('a', { class: 'btn btn-outline', href: url('dashboard/candidates.html') }, icon('list'), 'Table view')),
      h('div', { class: 'toolbar' }, jobSel, h('span', { class: 'small muted', text: `${list.length} candidates` })),
      board);
    const target = focusId || keep;
    if (target) board.querySelector(`.kcard[data-id="${CSS.escape(target)}"]`)?.focus();
    focusId = null;
  };
  gate(app, ROLES, render);
  store.subscribe(() => { if (ROLES.includes(store.role())) render(); });
}
