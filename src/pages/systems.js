import { chrome, $, h, getJSON, fail, ready, REPO } from '../common.js';

chrome('systems');
const app = $('#app');
const GS = 'https://github.com/kblood/GameSystems';
const kitLinks = [
  ['Creature Kit lab (Universe Atlas)', 'https://www.dionysus.dk/webxr/IWSDK/universe-atlas/creature-lab.html', 'Interactive procedural creature builder: pick a species, tune the body, preview and export.'],
  ['Animal lab (Universe Atlas)', 'https://www.dionysus.dk/webxr/IWSDK/universe-atlas/animal-lab/', 'The animal showcase: baked animals walking, idling and reacting.'],
  ['creature-kit on GitHub', 'https://github.com/kblood/creature-kit', 'MIT. The code that bakes the cats and dogs OpenCity ships.'],
  ['GameSystems on GitHub', GS, 'MIT. The reusable kits ("extensions") OpenCity vendors.'],
  ['CharacterCreator on GitHub', 'https://github.com/kblood/CharacterCreator', 'The avatar generator (MIT snapshot vendored).'],
  ['OpenCity on GitHub', REPO, 'This game.'],
];
try {
  const data = await getJSON('systems.json');
  const short = c => c?.slice(0, 7);
  app.replaceChildren(
    h('h1', {}, 'Systems and kits'),
    h('p', { class: 'lede' }, 'OpenCity is built from reusable, engine-independent kits that live in GameSystems and are copied into this repository by a sync tool that records the exact commit and a sha256 of every file. Game-specific glue stays in the game; anything reusable is promoted upstream.'),
    h('div', { class: 'panel' }, h('h3', {}, 'Pinned sources'), h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {}, Object.entries(data.sources).map(([name, s]) =>
      h('tr', {}, h('th', {}, name), h('td', {}, h('a', { href: s.repo.replace(/\.git$/, '') }, s.repo.replace('https://github.com/', ''))), h('td', {}, h('code', {}, short(s.commit))), h('td', { class: 'muted' }, s.licence ?? 'MIT')))))),
      h('p', { class: 'muted small' }, 'Pinned in vendor.lock.json; restored with `node tools/fetch-vendor.mjs`. Details: ', h('a', { href: 'docs.html#/architecture/systems-and-kits' }, 'Systems and kits architecture'), '.')),
    h('h2', {}, 'Creature Kit and the Universe Atlas'),
    h('p', {}, 'The cats and dogs in OpenCity come from the Creature Kit, a procedural animal generator built from measured breed references (no third-party meshes). Its labs live in the Universe Atlas project:'),
    h('div', { class: 'grid' }, kitLinks.map(([title, href, text]) => h('a', { class: 'card', href }, h('h3', {}, title), h('p', {}, text)))),
    h('h2', {}, `Vendored GameSystems kits (${data.extensions.length})`),
    h('p', { class: 'muted' }, 'Each is a folder in src/vendor/extensions, never edited in this repository. Descriptions are the first lines of each kit\'s own README or header comment.'),
    h('div', { class: 'toolbar' }, h('input', { type: 'search', id: 'filter', placeholder: 'Filter kits...' })),
    h('div', { class: 'grid', id: 'kits' }, data.extensions.map(k => card(k, `${GS}/tree/main/extensions/${k.name}`))),
    h('h2', {}, 'Systems that live in the game for now'),
    h('p', { class: 'muted' }, 'src/systems: reusable by design, kept here until promoted to GameSystems.'),
    h('div', { class: 'grid' }, data.own.map(k => card(k, `${REPO}/tree/master/src/systems/${k.name}`))),
    h('h2', {}, 'Game modules'),
    h('p', {}, 'src/game holds the glue: ', data.gameModules.map(m => h('a', { class: 'pill', href: `${REPO}/tree/master/src/game/${m}` }, m))));
  function card(k, href) {
    return h('a', { class: 'card', href, 'data-name': `${k.name} ${k.description}`.toLowerCase() }, h('h3', {}, k.name), h('p', {}, k.description || 'No description in its header.'), h('p', { class: 'small' }, `${k.files} modules`));
  }
  $('#filter').addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    for (const c of $('#kits').children) c.hidden = q && !c.dataset.name.includes(q);
  });
  ready();
} catch (error) { fail(error, app); }
