import { chrome, $, h, getJSON, url, fmt, ready, fail } from '../common.js';
import { createViewer, loadGLB, disposeObject } from '../viewer.js';
import { bevyFleet } from './bevy-fleet.js';

chrome('vehicles');
const app = $('#app');

const DISTRICT_LABEL = { downtown: 'Downtown (Ledger Heights)', suburbs: 'Suburbs', docks: 'Docks', industrial: 'Industrial', park: 'Park', highway: 'Highway' };
const PLANNED = [
  ['Cars', 'Four platforms: P1 compact, P2 midsize, P3 body-on-frame, P4 truck (the Tolvan box truck is the first P4). New car bodies cut into real parts (doors, bonnet, glass panes, lamps, wheels with brakes).', 'A new car body (A8) and new paint, metal and glass materials (M1-E, in progress for 0.3) come first.'],
  ['Motorcycles', 'Sport, cruiser and dirt, with lean, rider poses and their own dynamics.', 'Not in the web version. In Unity and Bevy.'],
  ['Bicycles', 'City, road and BMX, with pedalling poses.', 'Not in the web version. One in Unity, two in Bevy.'],
  ['Boats', 'A planing runabout and a displacement launch, built on the game\'s water.', 'Not in the web version. Nine in Bevy.'],
  ['Helicopters', 'A light utility helicopter with an arcade-to-sim assist. The police helicopter that exists today is a scripted prop with no flight model.', 'Cannot be flown in the web version. Flyable in Bevy.'],
  ['Small planes', 'A light single-prop plane; jets later.', 'Not in the web version. In Bevy.'],
  ['Bus and rail', 'The city bus is in the game (see Public transport). Metro trains run on the legacy city line but cannot be driven; a proper rail line is not built.', 'Bus drivable; trains scenery only.'],
];
function versions() {
  const rows = [
    ['Six cars and trucks', 'yes', 'yes', 'yes'], ['City bus', 'yes', 'no', 'yes'], ['More private cars', 'no', 'no', 'eight'], ['Tow truck', 'no', 'no', 'yes'], ['Tram and ferry', 'no', 'no', 'yes'], ['Police, ambulance, fire and goods vehicles of their own', 'reuse the six cars', 'no', 'yes'],
    ['Motorbikes', 'no', 'one', 'four'], ['Bicycles', 'no', 'one', 'two'], ['Boats', 'no', 'no', 'nine'], ['Aircraft', 'police helicopter, not flyable', 'police helicopter, not flyable', 'seven, flyable'], ['Army vehicles', 'no', 'no', 'four']];
  return h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['', 'Web', 'Unity', 'Bevy'].map(t => h('th', {}, t)))),
    h('tbody', {}, rows.map(([name, ...cells]) => h('tr', {}, h('th', {}, name), cells.map(c => h('td', {}, c)))))));
}
function roadmap(data) {
  const label = Object.fromEntries(data.vehicles.map(v => [v.id, v.label]));
  const mix = data.mix ?? {};
  const row = (name, list) => { const total = list.reduce((n, [, w]) => n + w, 0); return h('tr', {}, h('th', {}, name), h('td', {}, list.map(([id, w]) => `${label[id] ?? id} ${Math.round(w / total * 100)}%`).join(', '))); };
  return [
    h('h2', {}, 'The web version: in the game now'),
    h('p', {}, h('span', { class: 'pill good' }, 'playable'), ` Six cars and trucks you can enter and drive, plus a city bus you can ride and, on a bus shift, drive. ${data.vehicles.map(v => v.label).join(', ')}. The Halden SUV is also the police car and, in cream paint, the ambulance; the Tolvan box truck is also the fire truck. Every one has opening doors, a bonnet and a boot or tailgate where it has them, damage and a physical driving model (specs further down).`),
    h('p', {}, h('span', { class: 'pill' }, 'removed'), ' The Aster Sedan, the earlier default car, has been taken out of the game. The Mote Hatch is the default player car now, and a saved game that had an Aster loads it as a Mote.'),
    mix.traffic ? h('div', { class: 'panel' }, h('h3', {}, 'What the traffic is made of'), h('p', { class: 'muted small' }, 'Share of ambient cars by model, from the game\'s catalog. The default mix is used downtown and in the other districts; these districts have their own.'),
      h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {}, row('Default', mix.traffic), ...Object.entries(mix.district ?? {}).map(([k, v]) => row(DISTRICT_LABEL[k] ?? k, v)), mix.parking ? row('Parked at the kerb', mix.parking) : null)))) : null,
    h('p', {}, h('a', { class: 'btn', href: 'transit.html' }, 'The city bus and routes'), h('span', { class: 'muted small' }, '  Trains: the legacy city has a metro line with three-car trainsets (BUS-2); the real-scale city has no trains yet. The bus shift now gives you the drivable 12 m city bus.')),
    h('div', { class: 'panel' }, h('h3', {}, 'New in the city: the Skarv GT sports coupe (CAR-SPORT)'),
      h('p', {}, h('span', { class: 'pill good' }, 'playable'), ' The Skarv GT is an original mid-engine two-seat sports car, 4.43 m long and 1.19 m high, with a V8 behind the cabin under a glazed engine cover. It has two doors, a front lid over a small luggage tub, a rear deck lid, a fuel flap and a full damage rig. Triangle budgets are 91k, 45k and 8k for its three levels of detail. It is built with the same car kit as the Linden. It is quick: in the player smoke it reaches 50 km/h in about 1.5 s against about 3.1 s for the Vireo coupe. It is 3 percent of traffic city-wide and 6 percent downtown, and it parks at the kerb in the wealthy districts. Pick it in the viewer below.'),
      h('div', { class: 'shots' },
        h('figure', { class: 'card' }, h('img', { src: 'img/skarv-front34.jpg', alt: 'Front three-quarter render of the red Skarv GT sports coupe with a low nose and a side intake', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The Skarv GT, front three-quarter render.')),
        h('figure', { class: 'card' }, h('img', { src: 'img/skarv-chase.jpg', alt: 'Chase camera behind a green Skarv GT driving down a downtown street', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Driving it downtown (HIGH tier).'))),
      h('p', { class: 'muted small' }, h('span', { class: 'pill warn' }, 'limit'), ' The tail light bar reads orange rather than red at night. In a blind review against the Vireo coupe it scored 4.9 against 5.7 out of 10 in the last round, so it is not yet a match for the older car in looks.')),
    h('div', { class: 'panel' }, h('h3', {}, 'New in the city: the Linden luxury saloon (CAR-LUX)'),
      h('p', {}, h('span', { class: 'pill good' }, 'playable'), ' The Linden is a long-wheelbase four-door saloon for the rich districts and the crime bosses, 5.43 m long and 2250 kg, with a soft ride and a quiet engine. It is an original design in the owner-chosen contemporary direction, with no badge or brand mark anywhere, and it is the first car built with the new car kit. It has four hinged doors, bonnet, boot lid and fuel flap, a full damage rig and all four seats. Triangle budgets are 99k, 45k and 8k for its three levels of detail. It is the most common in the downtown and the park districts, seen on the highway and in the suburbs, rare at the docks and absent from industry; it is also 8 in 104 of the parked cars. Pick it in the viewer below.'),
      h('div', { class: 'shots' },
        h('figure', { class: 'card' }, h('img', { src: 'img/linden-front34.jpg', alt: 'Front three-quarter render of the Linden luxury saloon in grey: wide horizontal-blade grille, slim wrap-round headlamps, fifteen-spoke wheels', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'The Linden, front three-quarter render.')),
        h('figure', { class: 'card' }, h('img', { src: 'img/linden-street.jpg', alt: 'A green Linden saloon on a downtown street in the game', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'In the game, downtown, HIGH tier.'))),
      h('p', { class: 'muted small' }, 'Open gap: the police scanner has no voice clip for the Linden name yet, so it skips the car description when the player drives one.')),
    h('div', { class: 'panel' }, h('h3', {}, 'The next car body: P1 sedan (look approved)'),
      h('p', {}, h('span', { class: 'pill good' }, 'look approved'), ' The owner approved the look of the P1 sedan on 2026-12-09, so the method used to build it (a Blender car kit, carkit) is now the way new bodies are made. The model is an engine-neutral glTF export with three levels of detail (about 100k, 45k and 8k triangles), cut panels, hinged doors, bonnet and boot lid, and named lamp and trim slots that the paint and glass materials read. The kit also gained optional boot-lid tail lamps and a lamp set for the far-away impostor.'),
      h('p', { class: 'muted small' }, 'It is not in the game yet: nothing spawns the P1 sedan, and you cannot drive it. Putting it into the city is the next vehicle step, after the Planned table below. Source: docs/M0_SURFACING_NOTES.md.')),
    h('h2', {}, 'Planned for the web version'),
    h('p', { class: 'muted' }, 'From the vehicle system direction (docs/VEHICLE_SYSTEM_DIRECTION_2026-12.md) and the M0 specification notes. This is the web version\'s plan. Apart from the city bus, nothing in this table can be driven there, and it has no named model list beyond the six cars above.'),
    h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Class', 'Plan', 'Status'].map(t => h('th', {}, t)))),
      h('tbody', {}, PLANNED.map(r => h('tr', {}, h('th', {}, r[0]), h('td', {}, r[1]), h('td', {}, h('span', { class: r[2].startsWith('Bus') ? 'pill warn' : 'pill' }, r[2]))))))),
    h('p', { class: 'muted small' }, 'Build order set by the project: a car hero vehicle first, then motorcycle and bicycle, then boat, then helicopter and plane. Damage that changes handling and a garage that stores any number of owned vehicles are requirements of the plan. Done so far: the M0 specification (schemas, validators and a parameter evaluator for eight classes: car, motorcycle, bicycle, boat, helicopter, plane, bus, rail) lives in GameSystems; it describes vehicles, it does not drive any.'),
    h('p', {}, h('a', { class: 'btn', href: 'docs.html#/VEHICLE_SYSTEM_DIRECTION_2026-12' }, 'Vehicle system direction'), ' ', h('a', { class: 'btn', href: 'docs.html#/M0_SPECS_NOTES' }, 'M0 specs notes'), ' ', h('a', { class: 'btn', href: 'docs.html#/milestones/0.3' }, 'Milestone 0.3')),
    h('h2', {}, 'The six cars in detail'),
  ];
}

try {
  const data = await getJSON('vehicles.json');
  const { vehicles, paints } = data;
  app.replaceChildren(
    h('h1', {}, 'Vehicles'),
    h('p', { class: 'lede' }, 'Every vehicle in the three versions of the game: cars, motorbikes, boats and aircraft, with police and army craft.'),
    versions(),
    h('p', {}, h('a', { class: 'btn', href: '#bevy' }, 'All Bevy vehicles'), ' ', h('a', { class: 'btn', href: '#picker' }, 'The six cars in 3D with full specs')),
    ...bevyFleet(),
    h('h2', {}, 'The web version'),
    h('p', {}, `${vehicles.length} original, drivable car models with a tintable paint material, opening doors, hood and tailgate, and a physical driving model. The specs further down come straight from each model's vehicle.json.`),
    h('p', { class: 'muted small' }, 'The viewer loads the lower level of detail the game uses at mid range (LOD1) to keep this page light. The in-game close-up models have up to 155,000 triangles.'),
    ...roadmap(data),
    h('div', { class: 'panel' }, h('h3', {}, 'Paint, glass and crash marks (M1-E)'),
      h('p', {}, 'Cars in the city now draw with a vehicle-materials kit (GameSystems, MIT; all shader and JavaScript, no new texture or model files). It covers paint finishes (solid, metallic, pearl, satin, matte, chrome and wrap, each with a clear coat), metal and chrome, glass that cracks the way laminated, tempered or acrylic glass really breaks, lamp lenses, and crash marks. A per-car wear field holds scrapes, gashes, primer and bare metal, and they follow the dent. Windscreens mirror the sky colour, so at night they go as dark as the sky instead of reading as a white panel. Add ?carMaterials=off to the address to see the cars as before.'),
      h('div', { class: 'shots' },
        h('figure', { class: 'card' }, h('img', { src: 'img/m1e-night-street.jpg', alt: 'Night street, the same car with the new materials on the left and the old ones on the right, where the windscreen and lamps are white', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Night, HIGH, ?world=real. Left: the new materials. Right: before, with a white windscreen and white unlit lamps.')),
        h('figure', { class: 'card' }, h('img', { src: 'img/m1e-crash-day.jpg', alt: 'A parked SUV struck by a car, with the new materials on the left and the old ones on the right', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'A struck parked SUV by day (HIGH). Left: scrapes and dulled clear coat follow the dent. Right: before.')),
        h('figure', { class: 'card' }, h('img', { src: 'img/m1e-lamp-night.jpg', alt: 'A struck headlamp cover at night, new on the left, old on the right', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'A struck headlamp at night (HIGH). Left: the cover goes white round the hit. Right: before, a grey glitter speckle.'))),
      h('p', {}, h('span', { class: 'pill good' }, 'measured'), ' In a blind review of 104 rows (both worlds, four tiers, day and night, before and after a crash) the new materials were preferred in 44, the old in 6 and 54 were equal. Glass and lamps scored 1.80 against 1.12, crash marks 1.20 against 1.08, paint 1.52 against 1.50. The own bar of the work (paint, glass and crash marks at 2 or more on HIGH and MEDIUM) was not met, because night paint and most crash rows score 1 on both sides. It was landed on the relative result. About 90 fewer textures load on every tier. MEDIUM draws the same and frame time is equal; the one cost is LOW, which draws 16 more calls (and 4 percent more triangles) in the car lineup, with the cause not yet found.'),
      h('p', {}, h('span', { class: 'pill warn' }, 'open'), ' The undamaged Vireo coupe paint can read slightly greyer than before in some street views. Broken lamps show a fine blue speckle at night on LOW and MEDIUM in the real city. The Tolvan box truck takes almost no crash marks, because the small car runs under its bar. Tyres and chrome trim still use their model materials.')),

    h('div', { class: 'panel' }, h('h3', {}, 'Levels of detail in the game (L1)'),
      h('p', {}, 'The low-detail stand-ins are gone. Each level of detail is now the same car model with fewer triangles, and far away a car is an octahedral impostor baked from the real model, so it keeps its shape and colour. Switch distances sit far out, hold a margin and cross-fade. On HIGH a car is full detail within 18 m, LOD1 to 70 m, LOD2 to 120 m and an impostor out to the 205 m draw distance; MEDIUM uses 14, 45 and 80 m with an impostor to 135 m; LOW 10, 24 and 42 m to 88 m; MINIMAL 6, 14 and 26 m to 56 m. Parked cars and traffic stay in range farther than before.'),
      h('p', {}, h('span', { class: 'pill good' }, 'fixed'), ' The player\'s own car used to be drawn where it had last been parked or walked while you drove it, so the chase camera showed the driver crouched on the empty road. The batching code settled any moving car; it now settles a car only while its pose is unchanged, and a regression check drives above 35 km/h on every tier and asserts the car is drawn within 1.5 m of where it is.'),
      h('div', { class: 'shots' },
        h('figure', { class: 'card' }, h('img', { src: 'img/playercar-before.jpg', alt: 'Chase camera on the road with the driver sitting on the tarmac and no car under them', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'Before the fix (MEDIUM): the car body is drawn behind where the car is, and the driver crouches on the empty road.')),
        h('figure', { class: 'card' }, h('img', { src: 'img/playercar-fixed.jpg', alt: 'Chase camera behind the player\'s car driving down a street', style: 'width:100%;border-radius:8px', loading: 'lazy' }), h('figcaption', { class: 'muted small' }, 'After the fix (MEDIUM): the car is drawn under the driver. The regression check passes at 69 to 71 km/h on all four tiers.'))),
      h('p', { class: 'muted small' }, 'This page\'s viewer still loads the mid-range level of the models, not the impostors or the full distance chain.')),
    h('div', { class: 'stage' }, h('div', { class: 'picker', id: 'picker' }),
      h('div', {}, h('div', { class: 'viewport', id: 'vp' }, h('div', { class: 'hud' }, h('span', { id: 'vp-title' }), h('span', {}, 'drag to orbit, scroll to zoom')), h('div', { class: 'loading', id: 'loading' }, 'Loading model...')),
        h('div', { class: 'toolbar' }, h('span', { class: 'muted small' }, 'Paint'), h('div', { class: 'swatches', id: 'paints' }), h('button', { id: 'spin', 'aria-pressed': 'false' }, 'Auto-rotate')),
        h('div', { class: 'toolbar', id: 'parts' }), h('div', { id: 'details' }))));

  const picker = $('#picker');
  const buttons = new Map();
  for (const v of vehicles) {
    const b = h('button', { onclick: () => select(v.id) }, v.label, h('small', {}, `${fmt(v.dimensionsM[2])} m long, ${fmt(v.massKg, 0)} kg`));
    buttons.set(v.id, b); picker.append(b);
  }
  const viewer = createViewer($('#vp'), { exposure: 0.95 });
  viewer.controls.autoRotateSpeed = 1.6;
  $('#spin').addEventListener('click', e => { viewer.controls.autoRotate = !viewer.controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', String(viewer.controls.autoRotate)); });
  let paint = paints[0], paintMaterials = [], mixer = null, actions = new Map(), token = 0;
  const swatches = $('#paints');
  paints.forEach((color, i) => swatches.append(h('button', { style: `background:${color}`, title: color, 'aria-label': `Paint ${color}`, 'aria-pressed': String(i === 0), onclick: () => setPaint(color) })));
  function setPaint(color) {
    paint = color;
    for (const m of paintMaterials) m.color.set(color);
    [...swatches.children].forEach((b, i) => b.setAttribute('aria-pressed', String(paints[i] === color)));
    viewer.invalidate();
  }
  const clock = { last: 0 };
  viewer.onFrame = dt => { if (mixer) mixer.update(dt); };

  async function select(id, first = false) {
    const v = vehicles.find(x => x.id === id) ?? vehicles[0];
    const mine = ++token;
    for (const [key, b] of buttons) b.setAttribute('aria-pressed', String(key === v.id));
    if (!first) history.replaceState(null, '', `#${v.id}`);
    $('#vp-title').textContent = v.label; $('#loading').hidden = false;
    $('#details').replaceChildren(detail(v));
    try {
      const gltf = await loadGLB(url(`models/vehicles/${v.model}`));
      if (mine !== token) { disposeObject(gltf.scene); return; }
      mixer = null; actions = new Map(); paintMaterials = [];
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        if (o.name.startsWith('__') || o.material?.name === '__cargo_volume') { o.visible = false; return; }
        for (const m of [].concat(o.material)) if (m.name === 'Paint' || m.name.startsWith('Paint')) { m.color.set(paint); paintMaterials.push(m); }
      });
      if (gltf.animations.length) {
        mixer = new viewer.THREE.AnimationMixer(gltf.scene);
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip); action.setLoop(viewer.THREE.LoopOnce); action.clampWhenFinished = true; actions.set(clip.name, action);
        }
      }
      viewer.setModel(gltf.scene, { framing: 'three-quarter' });
      $('#parts').replaceChildren(...[...actions.keys()].map(name => {
        const b = h('button', { 'aria-pressed': 'false', onclick: () => {
          const a = actions.get(name), open = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', String(open));
          a.paused = false; a.timeScale = open ? 1 : -1; if (!open && a.time === 0) a.time = a.getClip().duration; a.play();
        } }, name.replace('Open_', '').replace(/_/g, ' '));
        return b;
      }));
      if (actions.size) $('#parts').prepend(h('span', { class: 'muted small' }, 'Open'));
    } catch (error) { console.error(error); $('#parts').textContent = `Model failed: ${error.message}`; }
    if (mine === token) { $('#loading').hidden = true; ready({ vehicle: v.id }); }
  }

  function detail(v) {
    const t = v.triangles ?? {};
    const rows = [
      ['Role', v.role], ['Size (W x H x L)', v.dimensionsM.map(x => fmt(x)).join(' x ') + ' m'], ['Wheelbase / wheel radius', `${fmt(v.wheelbaseM)} m / ${fmt(v.wheelRadiusM)} m`],
      ['Mass', `${fmt(v.massKg, 0)} kg`], ['Peak power / torque', `${fmt(v.peakKw, 0)} kW / ${fmt(v.peakTorqueNm, 0)} N·m`], ['Gearbox', `${v.gears} forward gears, redline ${fmt(v.redlineRpm, 0)} rpm`],
      ['Max steering lock', `${fmt(v.maxSteerRad * 57.2958, 0)} degrees`], ['Brakes', `${fmt(v.brakeN, 0)} N`], ['Fuel tank', v.fuel ? `${v.fuel.capacityL} L ${v.fuel.kind}` : '–'],
      ['Cargo', v.cargoLitres ? `${v.cargoLitres} L` : '–'], ['Openable parts', v.parts.join(', ')],
      ['Triangles by LOD', `${fmt(t.lod0, 0)} / ${fmt(t.lod1, 0)} / ${fmt(t.lod2, 0)}`], ['Materials', v.materials ?? '–'],
    ];
    return h('div', { class: 'panel' }, h('h3', {}, v.label), h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {}, rows.map(([k, val]) => h('tr', {}, h('th', {}, k), h('td', {}, val)))))),
      h('p', { class: 'muted small' }, `Licence: ${v.licence}. Source model ${v.source}.`));
  }
  await select(location.hash.slice(1) || vehicles[0].id, true);
} catch (error) { fail(error, app); }
