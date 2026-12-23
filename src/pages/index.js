import { chrome, $, h, getJSON, fail, ready, PLAY, REPO } from '../common.js';
import { getPins, status, fig, table, list, buildName, pinnedBuild, commitLink } from '../versions.js';

chrome('home');
const app = $('#app');
const cards = [
  ['bevy.html', 'Bevy version', 'The current game: what is in it, the known limits and how to build it.'],
  ['roadmap.html', 'Plan and builds', 'Milestones 0.5 to 1.0 with what finishes each, and every build so far.'],
  ['versions.html', 'Versions of the game', 'Web, Unity and Bevy side by side: look, status, platforms, what is playable and how to build each.'],
  ['animations.html', 'Animations', 'Play the avatar\'s procedural clips and the cats\' and dogs\' baked clips on live 3D models.'],
  ['animation-system.html', 'How animation works', 'The animator behind every character: state machine, masked layers, additives, IK and tiers, with live blend demos.'],
  ['animals.html', 'Animals', 'The animals of the Bevy version and of the web version, with a live demo of the web cats and dogs.'],
  ['weapons.html', 'Weapons', '25 original weapon models with stats, a usage demo per weapon (draw, aim, fire, reload, swing, throw) and its animation set.'],
  ['vehicles.html', 'Vehicles', 'Cars, boats and aircraft of the Bevy version, and the cars of the web and Unity versions.'],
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
  const [ms, sys, pins, builds, road] = await Promise.all([getJSON('milestones.json'), getJSON('systems.json'), getPins(), getJSON('builds.json'), getJSON('roadmap.json')]);
  const done = m => m.items.filter(i => i.done).length;
  const latest = pinnedBuild(builds, pins.bevy);
  const open = road.milestones.find(m => m.v === road.open);
  // Only the builds that were seen to open on the preview server get a play button.
  const published = ['0.2', '0.3'];
  const state = m => m.version === '0.2' ? 'The last milestone worked on as a release.'
    : published.includes(m.version) ? 'Planned on the main branch and not finished. The preview opens.'
      : 'Planned, nothing ticked off in its list. There is no build to play.';
  app.replaceChildren(
    h('section', { class: 'hero' }, h('h1', {}, 'An open city, ', h('span', {}, 'now in Rust and Bevy')),
      h('p', { class: 'lede' }, 'OpenCity is an original open-world action game. The version being developed is built with the Bevy engine and drawn in a low-resolution pixel style.'),
      h('p', {}, h('b', {}, `Newest owner build: ${buildName(latest)}`), `, ${pins.bevy.date}, commit `, commitLink(pins.bevy), '. There is no download: you build it from source.'),
      h('p', {}, h('a', { class: 'btn primary', href: 'bevy.html' }, 'The Bevy version'), ' ', h('a', { class: 'btn', href: 'bevy.html#build' }, 'Build it from source'), ' ', h('a', { class: 'btn', href: 'roadmap.html' }, 'Plan and build history'), ' ', h('a', { class: 'btn', href: pins.bevy.repo }, 'Source on GitHub'))),
    h('div', { class: 'shots two' },
      h('div', {}, fig('img/bevy-city-park.png', 'The player on a path beside hedges, lawns and trees in a park between buildings', 'A park inside a block, from the Bevy version.')),
      h('div', { class: 'panel' }, h('h3', {}, `New in ${buildName(latest)}`), list(latest.new ?? [latest.news]))),
    h('h2', {}, 'Status of the three versions'),
    status(),
    h('p', { class: 'muted small' }, h('a', { href: 'versions.html' }, 'Compare the three versions')),
    h('h2', {}, 'The plan'),
    h('p', {}, `A version number is 0.<milestone>.<build>, where the build is the number of the owner build; it starts at 0.5 because the web version used 0.2 and had 0.3 and 0.4 planned. The first build with such a number is play-28, as 0.5.28. Milestone ${road.open} is the open one.`),
    table(['Milestone', 'About', 'State'], road.milestones.map(m => [m.v, m.about, m.v === road.open ? 'open' : 'planned'])),
    h('div', { class: 'panel' }, h('h3', {}, `${open.v} is done when`), list(open.done)),
    h('p', {}, h('a', { href: 'roadmap.html' }, 'What finishes the other milestones, and all builds so far')),
    h('h2', {}, 'Explore'),
    h('div', { class: 'grid' }, cards.map(([href, title, text]) => h('a', { class: 'card', href }, h('h3', {}, title), h('p', {}, text)))),
    h('h2', { id: 'web' }, 'The first version: web'),
    h('p', {}, 'The web version runs in a desktop browser on three.js and a library of reusable kits. It is still playable and gets maintenance only. The play buttons open previews on a development server, which can be offline. Most of the other pages on this site show the web version.'),
    h('p', { class: 'btnrow' }, h('a', { class: 'btn', href: `${PLAY}m/0.2/` }, 'Play the web version (0.2)'), ' ', h('a', { class: 'btn', href: 'docs.html#/architecture/overview' }, 'Read its architecture'), ' ', h('a', { class: 'btn', href: REPO }, 'Its source on GitHub')),
    h('div', { class: 'grid' }, ms.milestones.map(m => h('div', { class: 'card' },
      h('h3', {}, `Web milestone ${m.version}`), h('p', { class: 'muted small' }, state(m)),
      h('div', { class: 'bar', style: 'grid-template-columns:1fr 60px;margin:8px 0' }, h('i', {}, h('b', { style: `width:${m.items.length ? (done(m) / m.items.length) * 100 : 0}%` })), h('span', {}, `${done(m)}/${m.items.length}`)),
      h('p', { style: 'margin-top:10px' }, published.includes(m.version) ? [h('a', { class: 'btn', href: `${PLAY}m/${m.version}/` }, `Play ${m.version}`), ' '] : null, h('a', { class: 'btn', href: `docs.html#/milestones/${m.version}` }, 'Full list (in Danish)'))))),
        h('h3', {}, 'Under the hood of the web version'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'Four quality tiers'), h('p', {}, 'MINIMAL, LOW, MEDIUM and HIGH switch at runtime: draw distance, shadows, facade detail and pixel ratio. Systems cost close to nothing when idle.'), h('a', { href: 'docs.html#/architecture/quality-tiers' }, 'Quality tiers')),
      h('div', { class: 'panel' }, h('h3', {}, 'Reusable kits'), h('p', {}, `${sys.extensions.length} GameSystems kits (vehicles, weapons, avatar, water, weather, transit, far-field...) are vendored and pinned by hash; the game is the glue.`), h('a', { href: 'systems.html' }, 'Systems and kits')),
      h('div', { class: 'panel' }, h('h3', {}, 'A GPU test farm'), h('p', {}, 'Every visual change is verified on real GPUs, by driving the game with real input.'), h('a', { href: 'docs.html#/architecture/gpu-farm' }, 'GPU farm')),
      h('div', { class: 'panel' }, h('h3', {}, 'Faster first load (R4-3)'), h('p', {}, 'The first start now does less before the entry button opens: shader programs compile before the first draw, car shaders link in parallel while the loading screen draws only once a second, vehicle models are fetched early, the physics engine streams a 2 MB wasm file instead of a 3.6 MB inline string, and the far city tiles are prepared after the entry button shows. Scratch and cracked-glass shader variants now compile after you enter, which can cost a few short hitches in the first minute.'), h('p', { class: 'muted small' }, h('span', { class: 'pill warn' }, 'unproven'), ' The goal was 40 percent sooner to the entry button, and it is not met. Re-checked on an RTX 5090, a cold first load is 10 to 12 percent faster: the legacy city 14.4 s down to 12.8 s and the real-scale city 16.9 s down to 15.1 s. The first frame is unchanged. Earlier runs on a slower machine showed larger gains (up to about 40 percent on a cold start) because shader compiling dominates there.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Memory'), h('p', {}, 'The memory fix (MEM-1) cut what one game load keeps in the JavaScript heap from about 2.7 to 3 GB to 0.37 to 0.78 GB, and the browser renderer peak on MEDIUM from 4.5 to 5 GB to 1.4 to 1.9 GB. Every character now shares one parsed model, crowd characters have their body shape baked in, and car draw pools start small and grow. Frame time is the same or better on every tier. The release gate (npm run gate) now fails if a tier goes over its memory ceiling.'), h('p', { class: 'muted small' }, 'Not fixed: the real-scale city on MINIMAL still times out at boot (before and after this change). Measured on one machine with an RTX 3080 Ti.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Planned: cover'), h('p', {}, h('span', { class: 'pill' }, 'planned'), ' A cover system (taking cover behind walls and cars, with matching NPC and police behaviour) has a written design only. No game code has changed, and it waits on owner answers.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Performance, honestly'), h('p', {}, 'The L1-perf2 pass cut the CPU cost of car and character rigs (a matrix cache, held rigs, hidden nodes skipped). Against the master it started from it gains 15 percent more renders in 30 s on HIGH, 3 percent on MEDIUM and 18 percent on LOW. Its target, no more than 15 percent below the older 63b5ca2 baseline, was not met: it is still 23 percent below on HIGH and 42 to 43 percent below on MEDIUM and LOW. Most of the gap is GPU and draw-count growth since then (car models, far field, water), not rig cost. A blind A/B found no visible difference.'))));
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  ready();
} catch (error) { fail(error, app); }
