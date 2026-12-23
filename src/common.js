// Shared page chrome and small helpers. Every URL is relative to the page (the site lives under a sub-path).
import './style.css';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const url = path => new URL(path, document.baseURI).href;
export async function getJSON(name) {
  const response = await fetch(url(`data/${name}`));
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.json();
}
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  for (const child of children.flat()) if (child != null) node.append(child.nodeType ? child : document.createTextNode(child));
  return node;
}
export const fmt = (n, d = 2) => (n == null || Number.isNaN(n) ? '–' : Number(n).toLocaleString('en', { maximumFractionDigits: d }));
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const REPO = 'https://github.com/kblood/OpenCity';
export const DOCS_REPO = 'https://github.com/kblood/OpenCity-docs';
export const PLAY = 'https://www.dionysus.dk/webxr/OpenCity/';
const PAGES = [
  ['index.html', 'Home', 'home'], ['bevy.html', 'Bevy', 'bevy'], ['roadmap.html', 'Plan', 'roadmap'], ['versions.html', 'Versions', 'versions'], ['animations.html', 'Animations', 'animations'], ['animation-system.html', 'How animation works', 'animation-system'], ['animals.html', 'Animals', 'animals'], ['weapons.html', 'Weapons', 'weapons'],
  ['vehicles.html', 'Vehicles', 'vehicles'], ['transit.html', 'Transport', 'transit'], ['business.html', 'Shops', 'business'], ['people.html', 'People', 'people'], ['radio.html', 'Radio', 'radio'], ['city.html', 'City', 'city'],
  ['docs.html', 'Docs', 'docs'], ['systems.html', 'Systems', 'systems'], ['credits.html', 'Credits', 'credits'],
];

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('oc-site-theme', theme); } catch { /* storage blocked */ }
}

/** Header, footer and the theme switch (dark by default). `active` is the page key. */
export function chrome(active) {
  let saved = 'dark';
  try { saved = localStorage.getItem('oc-site-theme') || 'dark'; } catch { /* storage blocked */ }
  document.documentElement.dataset.theme = saved;
  const header = h('header', { class: 'site' }, h('div', { class: 'wrap' },
    h('a', { class: 'brand', href: 'index.html' }, h('b', {}, 'Open'), 'City'),
    h('nav', { class: 'main', 'aria-label': 'Pages' }, PAGES.map(([href, label, key]) =>
      h('a', { href, ...(key === active ? { 'aria-current': 'page' } : {}) }, label))),
    h('button', { class: 'themebtn', title: 'Switch light and dark theme', 'aria-label': 'Switch theme', onclick: () =>
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') }, '◐')));
  const footer = h('footer', { class: 'site' }, h('div', { class: 'wrap' },
    h('span', {}, 'OpenCity is an original open-world action game. MIT licence.'),
    h('a', { href: REPO }, 'GitHub'), h('a', { href: 'credits.html' }, 'Credits and licences'),
    h('a', { href: 'docs.html#/SITE' }, 'About this site'), h('a', { href: DOCS_REPO }, 'Site source'), h('span', { id: 'buildinfo' })));
  document.body.prepend(header);
  if (!['home', 'bevy', 'roadmap', 'versions', 'unity', 'credits'].includes(active)) header.after(h('div', { class: 'wrap versionline muted small' }, 'Unless it says otherwise, this page is about the web version, which gets maintenance only. The game being developed is the ', h('a', { href: 'bevy.html' }, 'Bevy version'), '; ', h('a', { href: 'unity.html' }, 'Unity'), ' is paused. ', h('a', { href: 'versions.html' }, 'Compare them'), '.'));
  document.body.append(footer);
  getJSON('build.json').then(b => { const info = $('#buildinfo'); info.append(`Built ${b.builtAt}. Docs `, h('a', { href: `${DOCS_REPO}/commit/${b.commit}` }, b.commit || 'dev'), ' on OpenCity ', h('a', { href: `${REPO}/commit/${b.opencity}` }, String(b.opencity).slice(0, 7))); }).catch(() => {});
}

/** Marks the page ready for the screenshot script, and records errors it should fail on. */
export function ready(extra = {}) {
  document.body.dataset.ready = '1';
  window.__siteReady = { ...extra, at: performance.now() };
}
export function fail(error, host = $('main')) {
  console.error(error);
  host?.prepend(h('div', { class: 'err' }, `Could not load this page's data: ${error.message}`));
  document.body.dataset.ready = 'error';
}
