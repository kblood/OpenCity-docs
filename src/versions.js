// Shared helpers for the pages about the other versions of the game.
import { h, getJSON } from './common.js';

export const getPins = () => getJSON('versions.json');
export const short = sha => String(sha).slice(0, 7);
export const commitLink = pin => h('a', { href: `${pin.repo}/commit/${pin.sha}` }, short(pin.sha));
export const describes = (pin, name) => h('p', { class: 'muted small' }, `This page describes ${name} ${pin.branch} at `, commitLink(pin), ` (${pin.date}).`);
export const fig = (src, alt, caption) => h('figure', {}, h('a', { href: src }, h('img', { src, alt, loading: 'lazy' })), h('figcaption', { class: 'muted small' }, caption));
export const table = (head, rows) => h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(t => h('th', {}, t)))),
  h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h(i === 0 ? 'th' : 'td', {}, c)))))));
// A comparison table that stacks into one block per row on a phone, so no column is cut off.
export const compare = (head, rows) => h('div', { class: 'tablewrap compare' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(t => h('th', {}, t)))),
  h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h(i === 0 ? 'th' : 'td', i === 0 ? {} : { 'data-label': head[i] }, c)))))));
export const list = items => h('ul', {}, items.map(item => h('li', {}, item)));
export const code = text => h('pre', {}, h('code', {}, text));
