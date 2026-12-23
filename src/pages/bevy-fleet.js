// The vehicles of the Bevy version (OpenCityBevy): a picture and facts for each, and a 3D view that is only loaded when asked for.
// Figures are those in that repository's vehicle data; top speed is turned from m/s into km/h.
import { h, url } from '../common.js';
import { createViewer } from '../viewer.js';

const ALL = 'web, Unity, Bevy', BEVY = 'Bevy';
// id, name, top speed km/h (null: the data has none), seats (null: not stated), versions, what it is for and where it is
export const FLEET = [
  ['Cars', 'The six cars of the web and Unity versions, redrawn as light low-polygon models, and eight more of the Bevy version’s own. The new ones drive in traffic, park at kerbs and can be ordered at the used-car lot. A workshop at the respray shop fits engine, brakes, tyres, suspension, armour, paint, wheels, a spoiler and more.', [
    ['mote_hatch', 'Mote Hatch', 194, 4, ALL, 'The commonest car in traffic.'],
    ['vireo_coupe', 'Vireo Coupé', 274, 4, ALL, 'Common in traffic.'],
    ['halden_suv', 'Halden SUV', 220, 4, ALL, 'In traffic, most often in the suburbs.'],
    ['linden_saloon', 'Linden Saloon', 292, 4, ALL, 'Long saloon, seen most downtown.'],
    ['skarv_gt', 'Skarv GT', 324, 2, ALL, 'Rare two-seat sports car, seen most downtown.'],
    ['tolvan_box', 'Tolvan Box Truck', 94, 2, ALL, 'Box truck in traffic.'],
    ['bobbin_city', 'Bobbin', 162, 2, BEVY, 'Small city car, seen most downtown.'],
    ['harrow_pickup', 'Harrow Pickup', 187, 2, BEVY, 'Pickup with an open bed, common in the suburbs.'],
    ['marlow_cabrio', 'Marlow Tideway', 212, 2, BEVY, 'Open car without a roof.'],
    ['brannock_muscle', 'Brannock 400', 225, 4, BEVY, 'Long bonnet, short tail and wide rear tyres.'],
    ['merrow_sedan', 'Merrow Grand', 221, 4, BEVY, 'Big sedan, seen most downtown.'],
    ['tarn_offroad', 'Tarn Fellrunner', 169, 4, BEVY, 'Off-roader with the spare wheel at the back.'],
    ['carter_van', 'Carter Parcel Van', 132, 2, BEVY, 'Delivery van with an open load space at the back.'],
    ['sirel_sport', 'Sirel S2', 288, 2, BEVY, 'Low sports car with the engine behind the seats. Rare.'],
  ]],
  ['Police, service, work and public transport', 'Vehicles with a job. Three bus lines run through the city; the Hangline, a tram that hangs over Coral Gate Boulevard, and a small ferry on the bay take passengers too.', [
    ['police_saloon', 'Patrol Saloon', 256, 4, BEVY, 'The police car. In the web version the police drive the Halden SUV.'],
    ['ambulance_van', 'Ambulance', 153, 4, BEVY, 'Waits at the hospital for the ambulance run.'],
    ['fire_engine', 'Fire Engine', 112, 4, BEVY, 'Waits for the fire run.'],
    ['dray_box', 'Dray Box Truck', 110, 2, BEVY, 'Vans and trucks in story missions.'],
    ['city_taxi', 'City Taxi', 205, 4, BEVY, 'Drives in the streets, most of them downtown and by the motels and the airfield road, with the roof sign lit while free. The phone can send one too.'],
    ['tow_truck', 'Tow Truck', 117, 2, BEVY, 'Comes for wrecks and for cars left standing in a lane.'],
    ['burdock_tractor', 'Burdock Tractor', 49, 2, BEVY, 'The farm’s tractor at Sorrel End, with a harrow behind for the field work.'],
    ['city_bus', 'City Bus', 86, 4, BEVY, 'Low-floor bus on three lines. The Hangline tram and the ferry have no picture here.'],
  ]],
  ['Motorbikes', 'Two stand by the start, more at kerbs and some in traffic. The Bevy version also has two bicycles, not pictured here. The Unity version has a motorcycle and a bicycle of its own; the web version has neither.', [
    ['basalt_roadster', 'Basalt 650', 198, 2, BEVY, 'A big bike with six gears.'],
    ['pip_commuter', 'Pip 125', 104, 2, BEVY, 'The small commuter bike, with five gears.'],
    ['wisp_scooter', 'Wisp 110', 94, 2, BEVY, 'Scooter with a box on the back.'],
    ['drover_chopper', 'Grelmoor 1100', 166, 2, BEVY, 'Long, heavy cruiser. Rare in traffic.'],
  ]],
  ['Boats', 'On the bay and the lake. F boards from a pontoon or out of the water. The web version has no boats.', [
    ['otter_rowboat', 'Otter Rowing Boat', 9, 3, BEVY, 'Yours from the start at the pontoon; two more on the lake.'],
    ['gannet_jetski', 'Gannet Jet Ski', 104, 2, BEVY, 'At the pontoon and off the beach.'],
    ['reed_airboat', 'Reed Airboat', 76, 3, BEVY, 'Flat boat with a fan, on the lake and in the wetland.'],
    ['skerry_speedboat', 'Skerry Speedboat', 90, 4, BEVY, 'Open speedboat at both pontoons.'],
    ['harbour_rib', 'Harbour RIB', 76, 4, BEVY, 'Rigid inflatable at the second pontoon.'],
    ['tern_sloop', 'Tern Sloop', 15, 4, BEVY, 'Sailing boat; W and S work the sheet. At the pontoon.'],
    ['heron_cruiser', 'Heron Cruiser', 54, 4, BEVY, 'Cabin cruiser at the pontoon; others out in the bay and at Merrow Key.'],
    ['cormorant_trawler', 'Cormorant Trawler', 20, 4, BEVY, 'At the mole; another works the bay.'],
    ['harbour_patrol', 'Harbour Patrol', 76, 4, BEVY, 'Police launch. It comes for you from two stars.'],
  ]],
  ['Aircraft', 'Helicopters stand on pads and roofs, planes on the airfield west of the city. A police helicopter also watches from three stars. In the web version the only aircraft is a police helicopter that cannot be flown.', [
    ['kestrel_heli', 'Kestrel Light Helicopter', 144, 4, BEVY, 'On the bay helipad; anybody may take it.'],
    ['osprey_heli', 'Osprey Patrol Helicopter', 173, 5, BEVY, 'On the hospital and police station pads, locked.'],
    ['plover_plane', 'Plover Light Plane', 137, 4, BEVY, 'On the airfield, watched.'],
    ['swift_stunt', 'Swift Stunt Plane', 194, 2, BEVY, 'On the airfield, locked.'],
    ['courier_twin', 'Courier Twin Cargo Plane', 180, 4, BEVY, 'On the airfield, locked.'],
    ['pelican_seaplane', 'Pelican Seaplane', 151, 4, BEVY, 'At its dock on the quay, watched.'],
    ['drift_ultralight', 'Drift Ultralight', 86, 2, BEVY, 'In a field by the airfield road; anybody may take it.'],
  ]],
  ['Army', 'The Coastal Reserve comes at five stars. Its vehicles also stand at the depot in the south of the city.', [
    ['army_truck', 'Bastion Hauler', 97, 4, BEVY, 'Truck with a canvas roof.'],
    ['army_scout', 'Bastion Outrider', 119, 4, BEVY, 'Armoured car with a gun turret.'],
    ['army_tracked', 'Bastion Crawler', 54, 4, BEVY, 'Tracked vehicle with a cannon.'],
    ['army_heli', 'Bastion Hornet', 187, 2, BEVY, 'Armed helicopter.'],
  ]],
];

function meshFrom(THREE, data, texture) {
  const v = new Float32Array(data.vertices);
  const buffer = new THREE.InterleavedBuffer(v, 8);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(buffer, 3, 3));
  geometry.setAttribute('uv', new THREE.InterleavedBufferAttribute(buffer, 2, 6));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8, metalness: 0, side: THREE.DoubleSide })));
  // the game draws the wheels of cars and army vehicles itself; here they are plain cylinders at the same places
  for (const [at, radius, width] of data.wheels) {
    for (const [r, w, colour] of [[radius, width, '#1b1d20'], [radius * 0.55, width * 1.04, '#9aa0a6']]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9 }));
      wheel.position.set(...at);
      group.add(wheel);
    }
  }
  return group;
}

export function bevyFleet() {
  let viewer = null, token = 0;
  const title = h('span', {}, ''), loading = h('div', { class: 'loading' }, 'Loading model...');
  const view = h('div', { class: 'viewport', id: 'bevy-vp' }, h('div', { class: 'hud' }, title, h('span', {}, 'drag to orbit, scroll to zoom')), loading);
  const holder = h('div', { hidden: true }, view);

  async function open(id, name, card) {
    const mine = ++token;
    // the one viewer moves to the group whose card was pressed
    card.parentElement.before(holder);
    holder.hidden = false;
    title.textContent = name; loading.hidden = false; loading.textContent = 'Loading model...';
    viewer ??= createViewer(view, { exposure: 0.95 });
    view.scrollIntoView({ block: 'nearest' });
    try {
      const { THREE } = viewer;
      const fetched = fetch(url(`models/bevy/${id}.json`)).then(r => { if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`); return r.json(); });
      const [data, texture] = await Promise.all([fetched, new THREE.TextureLoader().loadAsync(url(`models/bevy/${id}.png`))]);
      if (mine !== token) { texture.dispose(); return; }
      texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace; texture.magFilter = THREE.NearestFilter;
      viewer.setModel(meshFrom(THREE, data, texture), { framing: 'three-quarter' });
      loading.hidden = true;
      view.dataset.shown = id;
    } catch (error) { console.error(error); loading.textContent = `Model failed: ${error.message}`; }
  }

  const card = ([id, name, speed, seats, versions, text]) => {
    const facts = [speed ? `${speed} km/h` : null, seats ? `${seats} seats` : null].filter(Boolean).join(', ');
    const el = h('figure', { class: 'card', id: `bevy-${id}` },
      h('img', { src: `img/bevy-v-${id}.png`, alt: `The ${name} as the Bevy version models it`, loading: 'lazy', width: 480, height: 300, style: 'width:100%;height:auto;background:#141b24;border-radius:8px' }),
      h('figcaption', {}, h('strong', {}, name), h('div', { class: 'small' }, text), h('div', { class: 'muted small' }, [facts, `In: ${versions}`].filter(Boolean).join('. '))),
      h('button', { onclick: () => open(id, name, el) }, 'View in 3D'));
    return el;
  };
  return [
    h('h2', { id: 'bevy' }, 'The Bevy version: all vehicles'),
    h('p', {}, 'Pictures are drawn from the game’s own models in one paint colour each; the game paints cars in several. Top speed and seats are the figures in the game’s vehicle data. The models are our own work (MIT).'),
    h('p', {}, 'E behind a standing car opens its boot: what is in it can be taken, and a box from a hideout put in. At your own car, R changes into the clothes it carries. The workshop’s second paint colour also covers the stripes the Brannock comes with.'),
    ...FLEET.flatMap(([group, note, list]) => [h('h3', {}, `${group} (${list.length})`), h('p', { class: 'muted' }, note), h('div', { class: 'shots' }, list.map(card))]),
    holder,
  ];
}
