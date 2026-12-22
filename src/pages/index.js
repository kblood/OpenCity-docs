import { chrome, $, h, getJSON, fail, ready, PLAY, REPO } from '../common.js';

chrome('home');
const app = $('#app');
const cards = [
  ['versions.html', 'Versions of the game', 'Web, Unity and Bevy side by side: look, status, platforms, what is playable and how to build each.'],
  ['animations.html', 'Animations', 'Play the avatar\'s procedural clips and the cats\' and dogs\' baked clips on live 3D models.'],
  ['animation-system.html', 'How animation works', 'The animator behind every character: state machine, masked layers, additives, IK and tiers, with live blend demos.'],
  ['animals.html', 'Animals', 'Cats and dogs driven by the fauna code of the game: flee, wander, trust and the clip each state plays.'],
  ['weapons.html', 'Weapons', '25 original weapon models with stats, a usage demo per weapon (draw, aim, fire, reload, swing, throw) and its animation set.'],
  ['vehicles.html', 'Vehicles', 'Six drivable cars and trucks with specs, paint choices and opening doors, hood and tailgate.'],
  ['transit.html', 'Public transport', 'The new 12 m city bus, stops, fares and routes, with the real-city network drawn on a map.'],
  ['people.html', 'People you can talk to', 'Press 7 to talk: choices, answers by mood and situation, rumours on the map, and the synthetic voice pack.'],
  ['business.html', 'Shops and robbery', 'How a shop hold-up plays today: aim, alarm, filling the bag, the cooldown, and what each business pays.'],
  ['radio.html', 'Radio', 'A working car radio: tune the dial, hear the real programme, crossfades and breaks, with the licence of every track.'],
  ['city.html', 'City design', 'A top-down map from the game\'s own generator, plus the real-scale plan compared with today.'],
  ['docs.html', 'Documentation', 'Searchable design notes, research reports, milestone lists and architecture overviews.'],
  ['systems.html', 'Systems and kits', 'The GameSystems kits OpenCity is built on, and the Creature Kit labs.'],
  ['credits.html', 'Credits and licences', 'Every asset group with author, source and licence. Commercial-safe only.'],
];
try {
  const [ms, sys] = await Promise.all([getJSON('milestones.json'), getJSON('systems.json')]);
  const done = m => m.items.filter(i => i.done).length;
  app.replaceChildren(
    h('section', { class: 'hero' }, h('h1', {}, 'An open city, built ', h('span', {}, 'in the browser')),
      h('p', { class: 'lede' }, 'OpenCity is an original open-world action game in development: a seeded city (and an optional 1.22 km real-scale city) with on-foot combat, ambient pedestrians, traffic, buses, police, radio, shops, water and weather, running on three.js and a library of reusable kits. Nothing in it is copied from an existing game. This site shows what exists, live, and documents how it is designed.'),
      h('p', {}, h('a', { class: 'btn primary', href: `${PLAY}m/0.2/` }, 'Play the 0.2 build'), ' ', h('a', { class: 'btn', href: 'docs.html#/architecture/overview' }, 'Read the architecture'), ' ', h('a', { class: 'btn', href: REPO }, 'Source on GitHub'), ' ', h('a', { class: 'btn', href: 'versions.html' }, 'Web, Unity and Bevy versions'))),
    h('h2', {}, 'Explore'),
    h('div', { class: 'grid' }, cards.map(([href, title, text]) => h('a', { class: 'card', href }, h('h3', {}, title), h('p', {}, text)))),
    h('h2', {}, 'Milestones and playable builds'),
    h('p', { class: 'muted' }, `Features ship in numbered milestones; fixes land on the oldest milestone that has the bug and flow forward. Master currently integrates milestone ${ms.master}. The lists below are the repository's docs/milestones files, ticked where a lane has landed.`),
    h('div', { class: 'grid' }, ms.milestones.map(m => h('div', { class: 'card' },
      h('h3', {}, `Milestone ${m.version}`), h('p', { class: 'muted small' }, m.title.replace(/^\d+\.\d+\s*[—-]\s*/, '')),
      h('div', { class: 'bar', style: 'grid-template-columns:1fr 60px;margin:8px 0' }, h('i', {}, h('b', { style: `width:${m.items.length ? (done(m) / m.items.length) * 100 : 0}%` })), h('span', {}, `${done(m)}/${m.items.length}`)),
      h('div', { class: 'timeline' }, m.items.slice(0, 8).map(i => h('div', { class: `check${i.done ? ' done' : ''}` }, h('span', { class: 'box' }, i.done ? '✓' : ''), h('span', {}, i.text)))),
      m.items.length > 8 ? h('p', { class: 'muted small' }, `...and ${m.items.length - 8} more`) : null,
      h('p', { style: 'margin-top:10px' }, h('a', { class: 'btn', href: `${PLAY}m/${m.version}/` }, `Play ${m.version}`), ' ', h('a', { class: 'btn', href: `docs.html#/milestones/${m.version}` }, 'Full list'))))),
    h('p', { class: 'muted small' }, 'Build links point to the public preview server; a milestone that has not been published there yet will not open.'),
    h('h2', {}, 'What is under the hood'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'Four quality tiers'), h('p', {}, 'MINIMAL, LOW, MEDIUM and HIGH switch at runtime: draw distance, shadows, facade detail and pixel ratio. Systems cost close to nothing when idle.'), h('a', { href: 'docs.html#/architecture/quality-tiers' }, 'Quality tiers')),
      h('div', { class: 'panel' }, h('h3', {}, 'Reusable kits'), h('p', {}, `${sys.extensions.length} GameSystems kits (vehicles, weapons, avatar, water, weather, transit, far-field...) are vendored and pinned by hash; the game is the glue.`), h('a', { href: 'systems.html' }, 'Systems and kits')),
      h('div', { class: 'panel' }, h('h3', {}, 'A GPU test farm'), h('p', {}, 'Every visual change is verified on real GPUs, spread over the machines on the LAN, by driving the game with real input. Jobs also run the Unity player (OpenCityUnity) and a Lenovo integrated-GPU runner serves as a LOW reference.'), h('a', { href: 'docs.html#/architecture/gpu-farm' }, 'GPU farm')),
      h('div', { class: 'panel' }, h('h3', {}, 'Faster first load (R4-3)'), h('p', {}, 'The first start now does less before the entry button opens: shader programs compile before the first draw, car shaders link in parallel while the loading screen draws only once a second, vehicle models are fetched early, the physics engine streams a 2 MB wasm file instead of a 3.6 MB inline string, and the far city tiles are prepared after the entry button shows. Scratch and cracked-glass shader variants now compile after you enter, which can cost a few short hitches in the first minute.'), h('p', { class: 'muted small' }, h('span', { class: 'pill warn' }, 'unproven'), ' The goal was 40 percent sooner to the entry button, and it is not met. Re-checked on an RTX 5090, a cold first load is 10 to 12 percent faster: the legacy city 14.4 s down to 12.8 s and the real-scale city 16.9 s down to 15.1 s. The first frame is unchanged. Earlier runs on a slower machine showed larger gains (up to about 40 percent on a cold start) because shader compiling dominates there.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Memory'), h('p', {}, 'The memory fix (MEM-1) cut what one game load keeps in the JavaScript heap from about 2.7 to 3 GB to 0.37 to 0.78 GB, and the browser renderer peak on MEDIUM from 4.5 to 5 GB to 1.4 to 1.9 GB. Every character now shares one parsed model, crowd characters have their body shape baked in, and car draw pools start small and grow. Frame time is the same or better on every tier. The release gate (npm run gate) now fails if a tier goes over its memory ceiling.'), h('p', { class: 'muted small' }, 'Not fixed: the real-scale city on MINIMAL still times out at boot (before and after this change). Measured on one machine with an RTX 3080 Ti.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Planned: cover'), h('p', {}, h('span', { class: 'pill' }, 'planned'), ' A cover system (taking cover behind walls and cars, with matching NPC and police behaviour) has a written design only. No game code has changed, and it waits on owner answers.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Performance, honestly'), h('p', {}, 'The L1-perf2 pass cut the CPU cost of car and character rigs (a matrix cache, held rigs, hidden nodes skipped). Against the master it started from it gains 15 percent more renders in 30 s on HIGH, 3 percent on MEDIUM and 18 percent on LOW. Its target, no more than 15 percent below the older 63b5ca2 baseline, was not met: it is still 23 percent below on HIGH and 42 to 43 percent below on MEDIUM and LOW. Most of the gap is GPU and draw-count growth since then (car models, far field, water), not rig cost. A blind A/B found no visible difference.'))));
  ready();
} catch (error) { fail(error, app); }
