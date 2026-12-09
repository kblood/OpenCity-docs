import { chrome, $, h, getJSON, fmt, fail, ready, REPO, PLAY } from '../common.js';
import { drawRealMap, attachPanZoom } from '../real-map.js';

chrome('transit');
const app = $('#app');
const GS = 'https://github.com/kblood/GameSystems';
const LODS = [['LOD0', '7,546 + 52 glass', 'everything: interior, glass, mirrors'], ['LOD1', '3,854 + 52', 'simple interior and mirrors, coarser wheels, glass'], ['LOD2', '1,186', 'closed shell, opaque windows that glow warm at night, wheels, lamps, front and rear displays'],
  ['LOD3', '477', 'the same with the fewest segments and flat wheels'], ['Rider cutaway', '7,434 + 52', 'LOD0 without roof and ceiling, so the chase camera looks down into the saloon']];
const TIERS = [['HIGH', 260, 14, 255], ['MEDIUM', 220, 10, 215], ['LOW', 160, 6, 155], ['MINIMAL', 110, 4, 105]];
const fig = (src, alt, caption) => h('figure', { class: 'card' }, h('img', { src, alt, style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, caption));

try {
  const [real, tr] = await Promise.all([getJSON('realcity.json'), getJSON('transit.json')]);
  app.replaceChildren(
    h('h1', {}, 'Public transport'),
    h('p', { class: 'lede' }, 'The city has buses with timetables, stops, fares and a bus you can ride. The system itself (timetables, headways, queues, fares, the vehicle cycle) is the GameSystems transit kit; the game adds the adapter that puts buses on the lane graph, the stops in the street, the passenger interaction and the bus model.'),
    h('h2', {}, 'Riding a bus'),
    h('p', {}, 'Since R7-8b the release gate rides a bus for real in both cities. The bus is summoned to the stop (a test hook that saves the timetable wait), boarded with F, and the check waits for the bus to leave on its own, needs 40 m of travel with the player seated and the camera following, then rides on to the next stop. Legacy: left after 14 s, 72.5 m, next stop reached. Real: left after 14 s, 214 m, next stop reached.'),
    h('div', { class: 'shots' },
      fig('img/bus-stop.jpg', 'The player standing at a bus stop pole beside a dwelling city bus, with the prompt F board R2 North-South Arterial to Southfield, 3 dollars', 'At a stop (HIGH tier, 14:00, ?world=real). The prompt names the line, the last stop of the leg and the fare.'),
      fig('img/bus-riding.jpg', 'Chase camera looking down into the saloon of a bus at night while the player rides', 'Riding, at night (HIGH tier): the rider gets the roof-less cutaway mesh and a camera lift, so the saloon, seats and rails are visible.'),
      fig('img/real-bus-ride-gate.jpg', 'The player seated on a moving city bus in the real city, seen by the chase camera', 'A real ride in the real city, from the R7-8b gate: boarded at the stop, seated on the bus, camera following it. The gate checks the bus departs by itself, covers 214 m with the player within a few metres of it, and reaches the next stop.'),
      fig('img/bus-night.jpg', 'A city bus seen from the front three-quarter at night with head lamps and a lit destination display', 'Front three-quarter at night (MEDIUM tier): head lamps, the lit destination display and the saloon light.'),
      fig('img/bus-far.jpg', 'A city bus on the road 150 metres from the camera', 'At 150 m (MEDIUM tier): a bus keeps detail farther than a car and never disappears.')),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'What you can do'), h('ul', {},
        h('li', {}, 'Walk to a stop and wait. A bus that dwells there within about 16 m shows the prompt ', h('b', {}, 'F board'), ' with the line, direction and the $3 fare (flat; metro $4; a transfer window of 40 minutes).'),
        h('li', {}, 'Ride. You sit at the kerb-side window seat of the second row. ', h('b', {}, 'E'), ' skips to the next stop (fast travel), ', h('b', {}, 'F'), ' gets off while the bus is dwelling at a stop.'),
        h('li', {}, 'Watch from outside: doors slide open over about a second at stops, wheels turn with the distance covered, brake lamps follow real deceleration, the front, side and rear displays show the line and the last stop of the leg (for example R2 Southfield).'))),
      h('div', { class: 'panel' }, h('h3', {}, 'How buses live in the city'), h('ul', {},
        h('li', {}, 'A bus near the player is a real traffic car (role "bus"): the same car-following, lane-change and signal rules as every other car, told where to stop.'),
        h('li', {}, 'Far buses are only a position on a timetable, and are drawn from it, so a bus does not pop when it becomes a simulated one.'),
        h('li', {}, 'Where there is a layby at a terminal, a dwelling bus pulls 3.2 m out of the travel lane so it does not block traffic.'),
        h('li', {}, 'Everything is cheap when idle and capped per tier (table below).')))),
    h('h2', {}, 'The bus model (BUS-1)'),
    h('p', {}, 'The first bus was a flat box with a black band, disc wheels, no doors, glazing or lamps. It was replaced by a 12 m low-floor city bus built from procedural three.js geometry in the GameSystems vehicle-render kit (', h('a', { href: `${GS}/tree/main/extensions/vehicle-render` }, 'vehicle-render'), ', MIT). No external model, texture or font is used, so there is nothing to credit beyond the code, and the design is generic: no manufacturer shape, badge or livery.'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'What it has'), h('ul', {}, [
        '12.0 x 2.55 x 3.1 m, wheelbase 5.9 m, two kerb-side double doors (front and middle) with plug-sliding leaves',
        'Window band with pillars, tinted glass, a black display band, roof pods, rubbing strip, skirt, bumpers and mirrors',
        'Wheels with tyres, rims and hubs in arches; head lamps, daytime strip, tail and brake lamps, amber side markers',
        'Interior: floor, seats, yellow stanchions and rails, stop buttons, driver cab, ceiling and LED strips',
        'A destination display drawn at run time into a canvas atlas, so it needs no font file',
      ].map(t => h('li', {}, t)))),
      h('div', { class: 'panel' }, h('h3', {}, 'Levels of detail'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Level', 'Triangles', 'Keeps'].map(t => h('th', {}, t)))),
        h('tbody', {}, LODS.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))), h('p', { class: 'muted small' }, 'The whole fleet draws in at most 6 calls (four body levels, one shared glass mesh, one cutaway), whatever the number of buses. Measured on a GPU against the old bus, draw calls were equal or lower on every tier and frame times were within noise; a blind A/B of 16 shots (4 tiers, day and night, at the stop and riding) was won by the new bus in all 16.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'Simulation range by quality tier'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Tier', 'Simulated within (m)', 'Simulated buses at most', 'Drawn to (m)'].map(t => h('th', {}, t)))),
      h('tbody', {}, TIERS.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))), h('p', { class: 'muted small' }, 'From the transit adapter (src/game/transit/index.js). Fully simulated buses are the cost; timetable-only buses are nearly free.')),
    h('h2', {}, 'Routes and stops'),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'Real city (?world=real)'), h('p', { class: 'muted small' }, `Routes and ${tr.real.stops} stops are generated from the lane graph, so a stop never lands on a neighbouring street. Stops sit every 305 to 395 m. Headways are in seconds and come from the route data (day, peak, night).`),
        h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Line', 'Name', 'Stops (both ways)', 'Headway day / peak / night s'].map(t => h('th', {}, t)))),
          h('tbody', {}, tr.real.lines.map(l => h('tr', {}, h('td', {}, h('b', {}, l.id)), h('td', {}, l.name + (l.loop ? ' (loop)' : '')), h('td', {}, l.stops), h('td', {}, `${l.service.day} / ${l.service.peak} / ${l.service.night}`))))))),
      h('div', { class: 'panel' }, h('h3', {}, 'Legacy city (default)'), h('p', { class: 'muted small' }, `${tr.legacy.stops} stops on the compact grid, placeholder routes from the early transit lane.`),
        h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Line', 'Name', 'Mode', 'Stops'].map(t => h('th', {}, t)))),
          h('tbody', {}, tr.legacy.lines.map(l => h('tr', {}, h('td', {}, h('b', {}, l.id)), h('td', {}, l.name), h('td', {}, l.mode), h('td', {}, l.stops)))))))),
    h('div', { class: 'toolbar', id: 'tlayers' }),
    h('div', { class: 'mapwrap' }, h('canvas', { id: 'tmap', style: 'height:min(70vh,640px)', 'aria-label': 'Map of the real city with bus routes and stops' })),
    h('p', { class: 'muted small' }, 'Real-city map generated from the game\'s own route data: R1 follows the east-west arterial, R2 the north-south arterial, D1 circles downtown. Drag to pan, scroll or pinch to zoom.'),
    h('div', { class: 'panel' }, h('h3', {}, 'Status, honestly'),
      h('p', {}, h('span', { class: 'pill good' }, 'works'), ' Buses on timetables in both cities, boarding, riding, skipping stops, getting off, fares through the wallet, the new 12 m bus on all four tiers and at all four detail levels. In the real city the bus was ridden from the stop to the next stop and off again on every tier, day and night, in the verification runs.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'rough'), ' The downtown signal queues still hold cars (and so buses) for much of a short drive; the legacy routes are placeholders; the metro line in the legacy city runs placeholder trains and the real city has no trains at all.'),
      h('p', {}, h('span', { class: 'pill' }, 'in development'), ' Trains and improved stop shelters are being built in separate lanes and are not on master, so they are not documented here.'),
      h('p', {}, h('a', { class: 'btn', href: `${PLAY}?world=real` }, 'Play in the real city'), ' ', h('a', { class: 'btn', href: 'docs.html#/T1_TRANSIT_NOTES' }, 'Transit notes'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/docs/evidence/bus-1` }, 'BUS-1 evidence'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/src/game/transit` }, 'src/game/transit'))));

  const layers = { blocks: true, districts: false, roads: true, buildings: true, routes: true, stops: true, stations: false, anchors: false, labels: false };
  const names = { buildings: 'Buildings', routes: 'Routes', stops: 'Stops' };
  const canvas = $('#tmap'), view = { cx: 120, cz: 0, scale: 0.5 };
  const redraw = () => drawRealMap(canvas, real, layers, view, { stopNames: view.scale > 0.9 });
  for (const key of Object.keys(names)) $('#tlayers').append(h('button', { 'aria-pressed': 'true', onclick: e => { layers[key] = !layers[key]; e.currentTarget.setAttribute('aria-pressed', String(layers[key])); redraw(); } }, names[key]));
  const fit = () => { view.scale = Math.min(canvas.clientWidth / 1500, canvas.clientHeight / 1320); view.cx = 120; view.cz = 0; };
  fit(); redraw(); new ResizeObserver(() => { fit(); redraw(); }).observe(canvas); attachPanZoom(canvas, view, redraw);
  window.__transitMap = { view, redraw };
  ready({ stops: real.transit.stops.length });
} catch (error) { fail(error, app); }
