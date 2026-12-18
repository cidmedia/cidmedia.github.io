// Admin demonstration sign-in. There is deliberately no password: a static site cannot protect data,
// so this only chooses a demo permission role to explore the interface with synthetic records.
import { h, icon, $, params } from '../dom.js';
import { url } from '../config.js';
import * as svc from '../service.js';
import { noticeEl } from '../ui.js';

const DESCRIPTIONS = {
  owner: 'Everything, including permanent deletion, campaign and role setup, and resetting demo data.',
  'super-admin': 'Everything the Owner can do.',
  recruiter: 'Manage candidates, statuses, lists, interviews, communications and reports.',
  reviewer: 'Review profiles, add notes and ratings. Cannot change statuses.',
  'read-only': 'View everything. Every action that changes data is disabled.',
};

export async function init() {
  await svc.init(['settings']);
  const app = $('#login-app');
  const current = svc.session();
  const form = h('form', { class: 'stack' });
  const fs = h('fieldset', { class: 'role-cards' }, h('legend', { text: 'Choose a demo permission role' }));
  svc.settings().permissionRoles.forEach((r, i) => {
    const id = `role-${r.id}`;
    fs.append(h('label', { class: 'role-option', for: id },
      h('input', { type: 'radio', name: 'role', id, value: r.id, checked: current ? current.role === r.id : i === 0 }),
      h('span', {}, h('strong', { text: r.label }), h('span', { class: 'xs subtle', text: DESCRIPTIONS[r.id] || '' }))));
  });
  form.append(
    noticeEl(h('span', {}, h('strong', { text: 'Demonstration mode, not a secure login. ' }), 'There is no password because this static prototype cannot protect data. Every candidate shown is synthetic. A production system needs server-side authentication.'), 'warning', 'shield'),
    fs,
    h('button', { class: 'btn btn-primary btn-lg btn-block', type: 'submit' }, icon('log-in'), 'Enter admin demo'),
    h('a', { class: 'btn btn-ghost btn-block', href: url('index.html') }, 'Back to the public site'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    svc.signIn(new FormData(form).get('role'));
    const next = params().get('next');
    const safe = next && /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(next) ? next : 'dashboard.html';
    location.assign(url(`admin/${safe}`));
  });
  app.replaceChildren(form);
}
