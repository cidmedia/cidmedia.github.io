// Closed page: reflects the current campaign status and closing message (admin edits included).
import { h, $ } from './dom.js';
import { url } from './config.js';
import { load } from './store.js';
import { campaignStatus, STATUS_LABEL } from './campaign.js';

export async function init() {
  const { campaigns } = await load('campaigns');
  const c = campaigns[0];
  const st = campaignStatus(c);
  const label = $('[data-closed-status]');
  if (label) label.textContent = STATUS_LABEL[st];
  const box = $('#closed-app');
  box.querySelectorAll('p.lead').forEach((p) => p.remove());
  const h1 = box.querySelector('h1');
  if (st === 'open') {
    h1.textContent = 'Applications are open';
    h1.after(h('p', { class: 'lead', text: 'Good news: the recruitment campaign is accepting applications.' }), h('p', {}, h('a', { class: 'btn btn-primary', href: url('apply.html'), text: 'Apply now' })));
    return;
  }
  h1.after(...c.closedMessage.split('\n\n').map((t) => h('p', { class: 'lead', text: t })));
}
