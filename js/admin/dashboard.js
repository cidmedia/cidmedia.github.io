// Admin dashboard: KPIs, campaign countdown, Chart.js charts (with table fallbacks), interviews, recent applications.
import { h, icon } from '../dom.js';
import { svc, adminUrl, detailsUrl, personCell, statusBadge, pageHead, fmtIST } from './common.js';
import { barList, progress, emptyState } from '../ui.js';
import { campaignStatus, remaining, STATUS_LABEL, fmtTime, fmtDay } from '../campaign.js';

const charts = [];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PALETTE = ['#d4af37', '#7dd3fc', '#4ade80', '#f472b6', '#a78bfa', '#fb923c', '#94a3b8', '#facc15', '#22d3ee', '#f87171'];

export async function init({ view }) {
  const render = () => {
    charts.splice(0).forEach((c) => c.destroy());
    const s = svc.dashboardStats();
    view.replaceChildren(
      pageHead('Recruitment dashboard', `Welcome, ${svc.session().name}. Synthetic demonstration data.`, [
        h('a', { class: 'btn btn-sm btn-outline', href: adminUrl('candidates.html') }, icon('users'), 'All candidates'),
        h('a', { class: 'btn btn-sm btn-primary', href: adminUrl('recruitment-pipeline.html') }, icon('columns'), 'Pipeline')]),
      campaignCard(s),
      kpis(s),
      h('div', { class: 'panel-grid' },
        chartPanel('Applications per day', 'w8', 'line', daily(s.daily)),
        chartPanel('By status', 'w4', 'doughnut', rows(Object.entries(s.statusCounts).filter(([, v]) => v).map(([k, v]) => [svc.statusLabel(k), v]))),
        chartPanel('Top roles', 'w6', 'bar', rows(Object.entries(s.roleCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [svc.roleName(k), v])), { horizontal: true }),
        chartPanel('Experience levels', 'w6', 'bar', rows(Object.entries(s.experience))),
        chartPanel('Top locations', 'w6', 'bar', rows(Object.entries(s.locations).sort((a, b) => b[1] - a[1]).slice(0, 8)), { horizontal: true }),
        chartPanel('Portfolio types submitted', 'w6', 'doughnut', rows(Object.entries(s.portfolio).filter(([, v]) => v).map(([k, v]) => [{ video: 'Video', image: 'Images', audio: 'Audio', pdf: 'Scripts / PDF', link: 'Links' }[k] || k, v]))),
        interviewsPanel(s),
        recentPanel(),
        hiringPanel(),
        remindersPanel(),
        activityPanel()));
    drawCharts();
  };
  render();
  // Re-draw charts when the theme changes so axis and label colours follow it.
  new MutationObserver(() => drawCharts()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

const rows = (entries) => entries.map(([label, value]) => ({ label, value }));
function daily(map) {
  const days = Object.keys(map).sort();
  if (!days.length) return [];
  const out = [];
  for (let d = new Date(`${days[0]}T00:00:00Z`); d.toISOString().slice(0, 10) <= days.at(-1); d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    out.push({ label: fmtDay(k).replace(/ \d{4}$/, ''), value: map[k] || 0 });
  }
  return out;
}

// ---- campaign
function campaignCard(s) {
  const c = svc.campaign();
  const st = campaignStatus(c);
  const target = st === 'upcoming' ? c.startAt : c.closeAt;
  const cd = h('strong', { class: 'db-countdown tnum' });
  const tick = () => { const r = remaining(target); cd.textContent = `${r.days}d ${String(r.hours).padStart(2, '0')}h ${String(r.minutes).padStart(2, '0')}m ${String(r.seconds).padStart(2, '0')}s`; };
  const live = st === 'open' || st === 'upcoming';
  if (live) { tick(); const t = setInterval(() => { if (!cd.isConnected) clearInterval(t); else tick(); }, 1000); }
  return h('section', { class: 'card db-campaign', 'aria-label': 'Recruitment campaign' },
    h('div', { class: 'db-campaign-main' },
      h('span', { class: `status-pill status-${st}`, text: STATUS_LABEL[st] }),
      h('h2', { text: c.name }),
      h('p', { class: 'small muted', text: `${fmtIST(c.startAt)} → ${fmtIST(c.closeAt)}` })),
    live ? h('div', { class: 'db-campaign-cd' }, h('span', { class: 'xs subtle', text: st === 'upcoming' ? 'Opens in' : 'Closes in' }), cd) : null,
    h('div', { class: 'db-campaign-stats' },
      h('div', {}, h('strong', { class: 'tnum', text: String(s.total) }), h('span', { class: 'xs subtle', text: 'applications' })),
      h('div', {}, h('strong', { class: 'tnum', text: String(s.thisWeek) }), h('span', { class: 'xs subtle', text: 'this week' }))),
    h('a', { class: 'btn btn-sm btn-ghost', href: adminUrl('campaigns.html') }, icon('settings'), 'Manage campaign'));
}

// ---- KPIs
function kpis(s) {
  const k = (label, value, iconName, href, sub) => h('a', { class: 'kpi', href }, h('span', { class: 'kpi-top' }, label, icon(iconName)), h('span', { class: 'kpi-value', text: String(value) }), sub ? h('span', { class: 'kpi-sub', text: sub }) : null);
  return h('section', { class: 'kpi-grid', 'aria-label': 'Key figures' },
    k('Total applications', s.total, 'inbox', adminUrl('candidates.html'), `${s.today} today · ${s.thisWeek} this week`),
    k('Pending review', s.pendingReview, 'eye', adminUrl('candidates.html', { status: 'new' }), 'New + under review'),
    k('Shortlisted', s.shortlisted, 'bookmark', adminUrl('shortlist.html')),
    k('Upcoming interviews', s.interviews, 'calendar', adminUrl('interviews.html')),
    k('Selected', s.selected, 'award', adminUrl('selected-candidates.html'), `${s.hired} hired`),
    k('Rejected', s.rejected, 'x-circle', adminUrl('candidates.html', { status: 'rejected' })),
    k('On hold', s.onHold, 'clock', adminUrl('candidates.html', { status: 'on-hold' })),
    k('CVs not reviewed', s.unreviewedCvs, 'file-text', adminUrl('candidates.html', { hasCv: 'yes' })),
    k('Portfolio items', s.totalWorks, 'image', adminUrl('candidates.html')));
}

// ---- charts
const pending = [];
function chartPanel(title, w, type, data, opts = {}) {
  const canvas = h('canvas', { role: 'img', 'aria-label': `${title}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}` });
  const box = h('div', { class: `chart-box ${type === 'line' ? 'tall' : ''}` }, canvas);
  const table = h('details', { class: 'chart-data' }, h('summary', { class: 'xs', text: 'Show data' }),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Item' }), h('th', { scope: 'col', class: 'num', text: 'Count' }))),
      h('tbody', {}, data.map((d) => h('tr', {}, h('th', { scope: 'row', text: d.label }), h('td', { class: 'num', text: String(d.value) })))))));
  pending.push({ canvas, box, type, data, opts });
  return h('section', { class: `panel card ${w}` }, h('div', { class: 'panel-head' }, h('h2', { text: title })), data.length ? box : emptyState({ iconName: 'bar-chart', title: 'No data yet' }), data.length ? table : null);
}

function drawCharts() {
  charts.splice(0).forEach((c) => c.destroy());
  const Chart = window.Chart;
  const css = getComputedStyle(document.documentElement);
  const text = css.getPropertyValue('--text-muted').trim() || '#aaa';
  const grid = css.getPropertyValue('--border').trim() || 'rgba(255,255,255,0.1)';
  for (const p of pending) {
    if (!p.canvas.isConnected) continue;
    if (!Chart) { p.box.replaceChildren(barList(p.data)); continue; }
    const isPie = p.type === 'doughnut';
    charts.push(new Chart(p.canvas, {
      type: p.type,
      data: { labels: p.data.map((d) => d.label), datasets: [{ data: p.data.map((d) => d.value), label: 'Candidates', backgroundColor: isPie ? PALETTE : p.type === 'line' ? 'rgba(212,175,55,0.18)' : '#d4af37', borderColor: isPie ? 'transparent' : '#d4af37', borderWidth: isPie ? 0 : 2, fill: p.type === 'line', tension: 0.35, pointRadius: p.type === 'line' ? 2.5 : 0, borderRadius: p.type === 'bar' ? 6 : 0, maxBarThickness: 28 }] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: reduce ? false : { duration: 600 }, indexAxis: p.opts.horizontal ? 'y' : 'x',
        plugins: { legend: { display: isPie, position: 'bottom', labels: { color: text, boxWidth: 12, font: { size: 11 } } }, tooltip: { intersect: false } },
        scales: isPie ? {} : { x: { ticks: { color: text, maxRotation: 0, autoSkip: true, font: { size: 11 } }, grid: { color: grid } }, y: { beginAtZero: true, ticks: { color: text, precision: 0, font: { size: 11 } }, grid: { color: grid } } },
      },
    }));
  }
}

// ---- side panels
function interviewsPanel(s) {
  const list = s.upcomingInterviews.slice(0, 6);
  return h('section', { class: 'panel card w6' },
    h('div', { class: 'panel-head' }, h('h2', { text: 'Upcoming interviews' }), h('a', { class: 'btn btn-xs btn-ghost', href: adminUrl('interviews.html') }, 'All', icon('arrow-right'))),
    list.length ? h('ul', { class: 'db-list' }, list.map((iv) => {
      const c = svc.candidate(iv.candidateId);
      return h('li', {}, h('div', { class: 'db-date' }, h('strong', { text: fmtDay(iv.at).replace(/ \d{4}$/, '') }), h('span', { class: 'xs subtle', text: fmtTime(iv.at) })),
        c ? personCell(c, { sub: `${iv.mode} · ${iv.interviewer}` }) : h('span', { text: 'Candidate removed' }), h('span', { class: 'badge', text: iv.status }));
    })) : emptyState({ iconName: 'calendar', title: 'No upcoming interviews' }));
}

function recentPanel() {
  const list = svc.candidates().slice().sort(svc.SORTS.newest).slice(0, 6);
  return h('section', { class: 'panel card w6' },
    h('div', { class: 'panel-head' }, h('h2', { text: 'Recent applications' }), h('a', { class: 'btn btn-xs btn-ghost', href: adminUrl('candidates.html') }, 'All', icon('arrow-right'))),
    h('ul', { class: 'db-list' }, list.map((c) => h('li', {}, personCell(c), statusBadge(c.status), h('span', { class: 'xs subtle nowrap', text: fmtDay(c.appliedAt) })))));
}

function hiringPanel() {
  const rowsH = svc.hiringProgress().filter((r) => r.target > 0);
  return h('section', { class: 'panel card w6' },
    h('div', { class: 'panel-head' }, h('h2', { text: 'Hiring targets' }), h('a', { class: 'btn btn-xs btn-ghost', href: adminUrl('selected-candidates.html') }, 'Final team', icon('arrow-right'))),
    rowsH.length ? h('ul', { class: 'db-targets' }, rowsH.map((r) => h('li', {},
      h('div', { class: 'db-target-head' }, h('span', { text: r.role.name }), h('span', { class: 'small tnum', text: `${r.selected} / ${r.target} selected` })),
      progress(r.selected, r.target, `${r.role.name}: ${r.selected} of ${r.target} selected`)))) : emptyState({ iconName: 'target', title: 'No hiring targets set', text: 'Set targets on the Roles page.' }),
    h('p', { class: 'xs subtle', text: 'Selections are decided by the recruitment team, never automatically from ratings.' }));
}

function remindersPanel() {
  const rem = svc.reminders();
  return h('section', { class: 'panel card w6' },
    h('div', { class: 'panel-head' }, h('h2', { text: 'Reminders' })),
    rem.length ? h('ul', { class: 'db-list compact' }, rem.map((r) => h('li', {}, icon(r.kind === 'interview' ? 'calendar' : r.kind === 'follow-up' ? 'bell' : r.kind === 'rating' ? 'star' : 'clock'), r.candidateId ? h('a', { href: detailsUrl(r.candidateId), text: r.text }) : h('span', { text: r.text }))))
      : emptyState({ iconName: 'check-circle', title: 'Nothing due' }));
}

function activityPanel() {
  const list = svc.activity().slice(0, 8);
  return h('section', { class: 'panel card w12' },
    h('div', { class: 'panel-head' }, h('h2', { text: 'Recent activity' }), h('a', { class: 'btn btn-xs btn-ghost', href: adminUrl('activity.html') }, 'Activity log', icon('arrow-right'))),
    h('ul', { class: 'db-list compact' }, list.map((a) => h('li', {}, icon('list'), h('span', {}, h('strong', { text: a.action }), ' · ', a.candidateId ? h('a', { href: detailsUrl(a.candidateId), text: a.record }) : a.record, a.description ? ` · ${a.description}` : ''), h('span', { class: 'xs subtle nowrap', text: `${a.admin} · ${fmtDay(a.at)}` })))));
}
