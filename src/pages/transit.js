import { chrome, $, h, getJSON, fmt, fail, ready, REPO, PLAY } from '../common.js';
import { drawRealMap, attachPanZoom } from '../real-map.js';

chrome('transit');
const app = $('#app');
const GS = 'https://github.com/kblood/GameSystems';
const LODS = [['LOD0', '7,546 + 52 glass', 'everything: interior, glass, mirrors'], ['LOD1', '3,854 + 52', 'simple interior and mirrors, coarser wheels, glass'], ['LOD2', '1,186', 'closed shell, opaque windows that glow warm at night, wheels, lamps, front and rear displays'],
  ['LOD3', '477', 'the same with the fewest segments and flat wheels'], ['Cutaway', '7,434 + 52', 'LOD0 without roof; no longer used for riders']];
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
      fig('img/bus2-riding-hud.jpg', 'View from behind the seated player inside a moving city bus with the bar E Next stop, F Get off at the stop, Mouse Look around', 'Riding (MEDIUM tier, ?world=real): the camera sits in the saloon and is held inside the bus. The prompt and the bar show the ride keys only, with no car prompts.'),
      fig('img/real-bus-ride-gate.jpg', 'The player seated on a moving city bus in the real city, seen by the chase camera', 'A real ride in the real city, from the R7-8b gate: boarded at the stop, seated on the bus, camera following it. The gate checks the bus departs by itself, covers 214 m with the player within a few metres of it, and reaches the next stop.'),
      fig('img/bus-night.jpg', 'A city bus seen from the front three-quarter at night with head lamps and a lit destination display', 'Front three-quarter at night (MEDIUM tier): head lamps, the lit destination display and the saloon light.'),
      fig('img/bus-far.jpg', 'A city bus on the road 150 metres from the camera', 'At 150 m (MEDIUM tier): a bus keeps detail farther than a car and never disappears.')),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'What you can do'), h('ul', {},
        h('li', {}, 'Walk to a stop and wait. A bus that dwells there within about 16 m shows the prompt ', h('b', {}, 'F board'), ' with the line, direction and the $3 fare (flat; metro $4; a transfer window of 40 minutes).'),
        h('li', {}, 'Ride. You sit at the kerb-side window seat of the second row. ', h('b', {}, 'E'), ' skips to the next stop (fast travel), ', h('b', {}, 'F'), ' gets off while the bus is dwelling at a stop, and the mouse looks around. The camera stays inside the bus, and the screen shows these keys and no car prompts (R7-8b gate shots had shown a rider getting on-foot prompts; BUS-2 fixed that).'),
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
        h('tbody', {}, LODS.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))), h('p', { class: 'muted small' }, 'The whole fleet draws in at most 6 calls (four body levels and one shared glass mesh), whatever the number of buses. Measured on a GPU against the old bus, draw calls were equal or lower on every tier and frame times were within noise; a blind A/B of 16 shots (4 tiers, day and night, at the stop and riding) was won by the new bus in all 16.'))),
    h('div', { class: 'panel' }, h('h3', {}, 'Simulation range by quality tier'), h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Tier', 'Simulated within (m)', 'Simulated buses at most', 'Drawn to (m)'].map(t => h('th', {}, t)))),
      h('tbody', {}, TIERS.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))), h('p', { class: 'muted small' }, 'From the transit adapter (src/game/transit/index.js). Fully simulated buses are the cost; timetable-only buses are nearly free.')),
    h('h2', {}, 'Trains, shelters and the shift bus (BUS-2)'),
    h('p', {}, 'BUS-2 replaced three stand-ins. All of it is procedural three.js in the GameSystems kits (MIT), with no external model, texture or font, and the destination displays, network map and adverts are drawn at run time into canvas atlases. The train is a generic stainless light-metro car that copies no operator livery.'),
    h('div', { class: 'shots' },
      fig('img/bus2-train-platform.jpg', 'A metro train with a destination display reading M1 Westgate standing at a platform with a canopy, yellow edge strip and overhead line', 'Legacy city, M1 platform at the Old Quarter by day (HIGH tier): three-car trainset, canopy with a pale soffit and line-colour fascia, overhead line.'),
      fig('img/bus2-train-night.jpg', 'A metro train passing at night with lit windows', 'The same line at night: the saloon lights up.'),
      fig('img/bus2-shelter-night.jpg', 'A bus shelter with a lit panel and a stop pole beside the road at night in the real city', 'A bus shelter at night in the real city (HIGH tier, about 5 m): glass in a thin frame, bench, lit panel, stop pole with route flag and timetable.'),
      fig('img/bus2-shift-bus.jpg', 'The drivable 12 m city bus seen from behind by the chase camera on a street', 'The shift bus: J at a stop starts a bus shift in the same 12 m bus, and you drive it.')),
    h('div', { class: 'cols' },
      h('div', { class: 'panel' }, h('h3', {}, 'Metro trains'), h('ul', {},
        h('li', {}, 'Three 12.4 m cars per train, with open gangways, two bogies a car, a pantograph, pocket sliding doors in the line colour that open on the platform side at a dwell, and a front destination display (for example M1 Eastport).'),
        h('li', {}, 'Slab track with an overhead line and masts, 40 m platforms with a yellow edge strip, canopies with a pale soffit, two benches per platform, back fences and name boards. These are in the city batches, so they add no draw calls.'),
        h('li', {}, 'Triangles per car: 5,604 at LOD0, 3,416, 1,490 and 702 at LOD3. The whole fleet draws in at most 5 calls (measured 2 to 5).'),
        h('li', {}, 'Where: the legacy city only (M1). The real city has no trains.'))),
      h('div', { class: 'panel' }, h('h3', {}, 'Shelters and the shift bus'), h('ul', {},
        h('li', {}, 'A framed three-bay shelter at real-city bus stops: glass with a frit-dot band, a flat roof overhanging the kerb by 0.4 m, a slatted bench, a double-sided lit panel (network map inside, advert outside) and a stop pole with route flag and timetable. About 400 triangles in the city batches, plus one instanced draw for the glass panes within 170 m.'),
        h('li', {}, 'Shelters stand off the walking line, on the verge or at the back of the pavement, so pedestrians no longer stall against their end walls. The legacy pavement is too narrow for one, so legacy stops are now a pole, flag and timetable only.'),
        h('li', {}, 'Where prompts overlap, the closer thing wins: F at a car door enters the car rather than boarding a bus standing nearby, and J at a shop, garage or ATM counter opens the counter rather than starting a bus shift.'),
        h('li', {}, 'The bus shift (J at a stop) now gives you the drivable 12 m city bus instead of a box van. F takes the driver seat, B toggles the driver seat view.'),
        h('li', {}, 'If an AI bus is still dwelling at the stop, the shift bus pulls up 13.5 m behind it (up to three places back) rather than overlapping it.'),
        h('li', {}, 'Legacy buses are now 12 m, legacy platforms 40 m, and no cars park inside a bus-stop zone.')))),
    h('p', { class: 'muted small' }, 'Measured: in the legacy city draw calls fell on every tier (the station view by 94 on HIGH, 44 on MINIMAL). In the real city they do not fall, and the shelter panes add one draw call near a stop. A blind review of eight sheets scored the new stops and stations 3.50 against 2.13 for the old ones (6 wins, 2 ties, no losses); the reviewer noted the lit panel reads as a plain blue square by day.'),
    h('p', {}, h('span', { class: 'pill warn' }, 'gaps'), ' Replays draw nothing for a recorded shift bus (they skip it rather than crash), and there is no animated entry or exit: F just seats the player.'),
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
      h('p', {}, h('span', { class: 'pill warn' }, 'rough'), ' The downtown signal queues still hold cars (and so buses) for much of a short drive; the legacy routes are placeholders; trains run on the legacy city metro line only and the real city has no trains.'),
      h('p', {}, h('a', { class: 'btn', href: `${PLAY}?world=real` }, 'Play in the real city'), ' ', h('a', { class: 'btn', href: 'docs.html#/T1_TRANSIT_NOTES' }, 'Transit notes'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/docs/evidence/bus-1` }, 'BUS-1 evidence'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/docs/evidence/bus-2` }, 'BUS-2 evidence'), ' ', h('a', { class: 'btn', href: `${REPO}/tree/master/src/game/transit` }, 'src/game/transit'))));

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
