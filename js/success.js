// Demonstration confirmation page. Shows the reference saved by apply.js in this tab's sessionStorage.
import { h, icon, $ } from './dom.js';
import { url } from './config.js';
import { load } from './store.js';
import { fmtIST } from './campaign.js';

export async function init() {
  const box = $('#success-app');
  let last = null;
  try { last = JSON.parse(sessionStorage.getItem('cid-last-application') || 'null'); } catch { /* ignore */ }
  const { campaigns, roles } = await load('campaigns', 'roles');
  const c = campaigns[0];
  if (!last) {
    box.replaceChildren(
      h('span', { class: 'success-icon' }, icon('info', 'icon icon-lg')),
      h('h1', { text: 'No recent application' }),
      h('p', { class: 'lead', text: 'We could not find an application submitted from this tab.' }),
      h('div', { class: 'cluster' }, h('a', { class: 'btn btn-primary', href: url('apply.html') }, icon('send'), 'Apply now'), h('a', { class: 'btn btn-ghost', href: url('index.html') }, 'Home')));
    return;
  }
  const role = roles.roles.find((r) => r.id === last.roleId);
  box.replaceChildren(
    h('span', { class: 'success-icon' }, icon('check-circle', 'icon icon-lg')),
    h('span', { class: 'badge badge-demo', text: 'Demonstration submission' }),
    h('h1', { text: 'Application Submitted Successfully' }),
    ...c.confirmationMessage.split('\n\n').map((p) => h('p', { class: 'lead', text: p })),
    h('div', { class: 'ref-box' }, h('span', { class: 'xs subtle', text: 'Application reference' }), h('strong', { text: last.ref })),
    h('dl', { class: 'facts summary-list' },
      h('div', {}, h('dt', { text: 'Role' }), h('dd', { text: role?.name || '—' })),
      h('div', {}, h('dt', { text: 'Submitted' }), h('dd', { text: fmtIST(last.at) })),
      h('div', {}, h('dt', { text: 'Best works' }), h('dd', { text: String(last.works) })),
      h('div', {}, h('dt', { text: 'CV' }), h('dd', { text: last.cv ? 'Included' : 'Not included' }))),
    h('div', { class: 'notice warning', role: 'note' }, icon('shield'), h('div', {},
      h('strong', { text: 'This was a simulation. ' }),
      'Nothing was sent to CID and no email or WhatsApp confirmation has been sent. ',
      last.anonymised ? 'Your name, contact details, links and files were replaced with synthetic placeholders before a demonstration record was saved in this browser.' : 'You used the fictional sample candidate, so its sample details were saved as a demonstration record in this browser.')),
    h('div', { class: 'cluster' },
      h('a', { class: 'btn btn-outline', href: url('index.html') }, icon('home'), 'Back to home'),
      h('a', { class: 'btn btn-ghost', href: url('admin/login.html') }, icon('layout'), 'See it in the admin demo')));
}
