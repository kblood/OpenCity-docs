import { chrome, $, h, getJSON, fail, ready, REPO } from '../common.js';

chrome('credits');
const app = $('#app');
try {
  const data = await getJSON('credits.json');
  const total = data.groups.reduce((n, g) => n + g.rows.length, 0);
  const licences = {};
  for (const g of data.groups) for (const [k, v] of Object.entries(g.licences)) licences[k] = (licences[k] ?? 0) + v;
  app.replaceChildren(
    h('h1', {}, 'Credits and licences'),
    h('p', { class: 'lede' }, 'Generated from the asset licence records in the repository. OpenCity ships only commercially usable assets: CC0 and MIT or Apache-2.0, never non-commercial or no-derivatives terms.'),
    h('div', { class: 'panel' }, h('h3', {}, 'Licence totals'), Object.entries(licences).sort((a, b) => b[1] - a[1]).map(([k, v]) => h('span', { class: 'pill good' }, `${k}: ${v}`)),
      h('p', { class: 'muted small' }, data.code), h('p', { class: 'muted small' }, `${total} individually recorded files on this page; the character kit alone records ${data.avatarAssets.count} MakeHuman source assets (${Object.entries(data.avatarAssets.licences).map(([k, v]) => `${k}: ${v}`).join(', ')}). Full text in `, h('a', { href: `${REPO}/blob/master/LICENSE-NOTES.md` }, 'LICENSE-NOTES.md'), '.')),
    data.groups.map(g => h('details', { open: g.rows.length < 1 }, h('summary', {}, h('b', {}, g.title), ` (${g.rows.length || 'summary only'})`),
      h('p', {}, g.summary), g.url ? h('p', { class: 'small' }, h('a', { href: g.url }, g.url)) : null,
      Object.entries(g.licences).map(([k, v]) => h('span', { class: 'pill' }, `${k}: ${v}`)),
      g.rows.length ? h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['File', 'Kind', 'Licence', 'Author', 'Source'].map(t => h('th', {}, t)))),
        h('tbody', {}, g.rows.map(r => h('tr', {}, h('td', {}, h('code', {}, r.file)), h('td', {}, r.kind ?? ''), h('td', {}, r.licence ?? ''), h('td', {}, r.author ?? ''), h('td', {}, r.source ?? '')))))) : null)));
  ready();
} catch (error) { fail(error, app); }
