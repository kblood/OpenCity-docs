import { chrome, $, h, getJSON, url, fmt, ready, fail } from '../common.js';
import { createViewer } from '../viewer.js';
import { fitDistance } from '../camera-fit.js';
// The game's own animal code: the GameSystems fauna simulation (states, fear, trust), the clip chooser and the creature-kit loader.
import { createFaunaSystem } from '@repo/src/vendor/extensions/fauna/index.js';
import { clipFor, footNoise, vocalCaption } from '@repo/src/game/animals/logic.js';
import { createAnimalModels } from '@repo/src/game/animals/models.js';

chrome('animals');
const app = $('#app');

const STATES = [
  ['rest / wander', 'Routine inside its zone: idle, sit or lie for a few seconds, then walk to a sampled point.'],
  ['curious', 'A pet walks up to a still or crouched person and waits within reach.'],
  ['alert', 'Stops and watches whatever scared it a little (cue "alert", clip idle-alert).'],
  ['backoff', 'Retreats from the threat at a walk, and warns (hiss, bark) when crowded (walk-fear).'],
  ['flee', 'Bolts away on the run clip; ends in hide once it is calm and far enough.'],
  ['hide', 'Rests, wary (idle-fear) until the fear has settled.'],
  ['pet / eat', 'After a successful context action: a petted animal calms, a fed one eats (eat clip).'],
  ['follow', 'A fed dog follows the person for a while; a leashed dog walks beside its walker.'],
  ['hurt', 'Knocked down by a car, bullet or blow, then flees limping. Never killed here.'],
];

try {
  const data = await getJSON('animals.json');
  const modelled = data.species.filter(s => s.model);
  app.replaceChildren(
    h('h1', {}, 'Animals'),
    h('p', { class: 'lede' }, `The city's animals are the game's own fauna code: the GameSystems fauna simulation decides what each animal does, and the game picks the baked creature-kit clip that shows it. ${data.species.length} species are defined; cats and dogs have 3D models, pigeons and gulls are drawn as instanced birds, and the rest exist as data only.`),
    h('h2', {}, 'Try the behaviours'),
    h('p', { class: 'muted' }, 'A cat or dog on a small lawn, with a person (the blue marker) you can send toward it. The animal is simulated by the same createFaunaSystem the game runs; what you see is its state, its body-language cue and the clip the game would play.'),
    h('div', { class: 'toolbar' }, h('label', {}, 'Species ', h('select', { id: 'species' }, modelled.map(s => h('option', { value: s.id }, s.id)))),
      h('label', {}, 'Individual ', h('select', { id: 'indiv' })),
      h('label', {}, 'Time ', h('input', { id: 'tspeed', type: 'range', min: '0.25', max: '3', step: '0.05', value: '1' }), h('span', { id: 'tspeedv' }, '1.00x')),
      h('button', { id: 'a-reset' }, 'Reset')),
    h('div', { class: 'toolbar', role: 'group', 'aria-label': 'Person actions' }, h('span', { class: 'muted small' }, 'Person'),
      h('button', { id: 'a-walk' }, 'Walk toward'), h('button', { id: 'a-run' }, 'Run toward'), h('button', { id: 'a-still' }, 'Stand still'),
      h('button', { id: 'a-kneel' }, 'Kneel'), h('button', { id: 'a-back' }, 'Back off'), h('span', { class: 'muted small' }, 'World'),
      h('button', { id: 'a-shot' }, 'Gunshot'), h('button', { id: 'a-car' }, 'Car passes'),
      h('span', { class: 'muted small' }, 'Interact'), h('button', { id: 'a-pet' }, 'Pet'), h('button', { id: 'a-feed' }, 'Offer a treat')),
    h('div', { class: 'stage' }, h('div', { class: 'panel', id: 'readout', style: 'margin-top:0' }),
      h('div', {}, h('div', { class: 'viewport', id: 'vp' }, h('div', { class: 'hud' }, h('span', { id: 'vp-title' }), h('span', { id: 'vp-time' })), h('div', { class: 'loading', id: 'loading' }, 'Loading model...')),
        h('div', { class: 'panel', id: 'events' }, h('b', {}, 'Events '), h('span', { class: 'muted small' }, 'what the fauna system emitted')))),
    h('h2', {}, 'States and the clip each shows'),
    h('div', { class: 'cols' }, STATES.map(([n, d]) => h('div', { class: 'panel' }, h('h3', { style: 'margin:0 0 4px' }, n), h('p', { class: 'muted small', style: 'margin:0' }, d)))),
    h('p', { class: 'muted small' }, 'Clip chooser (src/game/animals/logic.js clipFor): the gait picks the clip family, the body-language cue picks the variant.'),
    clipTable(data),
    h('h2', {}, 'Species'),
    h('p', { class: 'muted' }, 'Every species the fauna core defines, with the numbers it runs on (metres and seconds). "In game" means the build spawns it; the others are data the core supports (farm and woodland animals await their zones).'),
    speciesTable(data),
    h('h2', {}, 'Where they live'),
    zonesBlock(data),
    h('h2', {}, 'How they are built'),
    buildBlock(data));

  await startSandbox(data);
  ready({ species: data.species.length });
} catch (error) { fail(error, app); }

function clipTable(data) {
  const gaits = ['idle', 'walk', 'run', 'sit', 'lie', 'eat'];
  return h('div', { class: 'tablewrap' }, h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, 'cue \\ gait'), gaits.map(g => h('th', {}, g)))),
    h('tbody', {}, data.cues.map(cue => h('tr', {}, h('th', {}, cue), gaits.map(g => h('td', {}, data.clipTable[cue][g])))))));
}

function speciesTable(data) {
  const cols = ['class', 'in game', 'walk', 'run', 'fly', 'aware (m)', 'flees at (m)', 'tame', 'sounds (warn / calm)', 'habitats'];
  return h('div', { class: 'tablewrap' }, h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, 'species'), cols.map(c => h('th', {}, c)))),
    h('tbody', {}, data.species.map(s => h('tr', {}, h('th', {}, s.id), h('td', {}, s.class),
      h('td', {}, s.model ? '3D model' : s.id === 'pigeon' ? 'instanced bird' : 'data only'),
      h('td', {}, fmt(s.speeds.walk)), h('td', {}, fmt(s.speeds.run)), h('td', {}, s.speeds.fly ? fmt(s.speeds.fly) : '-'),
      h('td', {}, fmt(s.awareness, 0)), h('td', {}, fmt(s.fleeDistance, 0)), h('td', {}, s.tameable ? (s.follows ? 'yes, follows' : 'yes') : 'no'),
      h('td', {}, `${s.warn} / ${s.calm}`), h('td', {}, s.habitats.length ? s.habitats.map(x => x.kind).join(', ') : '-'))))));
}

function zonesBlock(data) {
  const kinds = Object.keys(data.habitats);
  const blurb = {
    yard: 'The open lawn in front of each Alderbank house.', sidewalk: 'The 2.45 m band round every island.',
    plaza: 'The downtown plaza.', park: 'Mallowmere Park islands, round the pond where there is one.', alley: 'Gaps between downtown buildings where they are wide enough.',
  };
  return h('div', {},
    h('p', { class: 'muted' }, 'The city generator tags rectangular zones by habitat; the fauna population planner fills them from the habitat table below, restricted to species the game has bodies for. The counts are the zones the real city generator produces (expanded layout).'),
    h('div', { class: 'tablewrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['habitat', 'zones in the city', 'where', 'species (weight)'].map(c => h('th', {}, c)))),
      h('tbody', {}, kinds.map(k => h('tr', {}, h('th', {}, k), h('td', {}, String(data.zoneCounts[k] ?? 0)), h('td', {}, blurb[k] ?? ''),
        h('td', {}, data.habitats[k].map(([sp, w]) => `${sp} (${w})${data.species.find(x => x.id === sp)?.inGame ? '' : '*'}`).join(', '))))))),
    h('p', { class: 'muted small' }, '* In the table but not spawned yet: the game only loads cat and dog bodies, and pigeons come from the separate bird flocks (pigeon flocks on the plaza, sidewalks and park; gull flocks over the harbour quay and the pond). Perched cats sit on doorsteps and garden walls.'),
    h('p', { class: 'muted small' }, `Population per quality tier (animals alive near the player): ${['minimal', 'low', 'mid', 'high'].map(t => `${t}: ${data.budgets[t].pet} pets, ${data.budgets[t].urban} urban`).join('; ')}.`));
}

function buildBlock(data) {
  const a = data.individuals;
  return h('div', { class: 'panel' },
    h('p', {}, `Cats and dogs are made by creature-kit, a procedural creature composer: a real-species body plan (${a[0].species} for cats, and breed morphometrics for dogs) becomes a skinned, vertex-coloured mesh with 32 bones. The game ships ${a.length} baked individuals (${a.filter(x => x.kind === 'cat').length} cats, ${a.filter(x => x.kind === 'dog').length} dogs), each one GLB of about 1.1 to 1.4 MB.`),
    h('ul', {}, h('li', {}, 'Three levels of detail per animal (8000, 3000 and 1000 triangles), stored with the glTF MSFT_lod extension and picked by distance and quality tier.'),
      h('li', {}, 'Eleven baked clips: idle, idle-happy, idle-alert, idle-fear, walk, walk-happy, walk-fear, run, sit, lie and eat. The walk and run speeds are measured, so the game plays them at the ground speed the simulation gives.'),
      h('li', {}, 'One shared vertex-colour material for the whole population, so the animals link a single shader program.'),
      h('li', {}, 'Every individual is generated, not scanned: licence CC0-1.0, code MIT. Each GLB carries its reference (for example "domestic cat morphometrics") in the manifest.')),
    h('p', {}, 'Try the generator: ', h('a', { href: 'https://www.dionysus.dk/webxr/IWSDK/universe-atlas/creature-lab.html' }, 'Creature Kit lab'), ', ',
      h('a', { href: 'https://www.dionysus.dk/webxr/IWSDK/universe-atlas/animal-lab/' }, 'animal lab'), ', ', h('a', { href: 'https://github.com/kblood/creature-kit' }, 'creature-kit on GitHub'), '.'),
    h('p', { class: 'muted small' }, 'Source in the game: src/game/animals/ (index.js the renderer glue, logic.js clip choice and tier tables, zones.js habitats from the city plan, sites.js bird flocks and perches, models.js the GLB loader).'));
}

async function startSandbox(data) {
  const THREE_ = null; void THREE_;
  const viewer = createViewer($('#vp'), { floor: false, exposure: 1.05, fov: 40 });
  const { THREE, scene, camera, controls } = viewer;
  scene.background = new THREE.Color('#aab9a0');
  const field = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6f8658', roughness: 1 }));
  scene.add(field);
  const border = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(20, 0.02, 20)), new THREE.LineBasicMaterial({ color: '#e8f5c8' }));
  border.position.y = 0.02; scene.add(border);
  const person = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#e0b48a', roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.8, 4, 10), new THREE.MeshStandardMaterial({ color: '#2f8fd0', roughness: 0.6 }));
  body.position.y = 0.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), skin); head.position.y = 1.6;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.5, 10), new THREE.MeshStandardMaterial({ color: '#2a3a52', roughness: 0.8 })); legs.position.y = 0.25;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), new THREE.MeshStandardMaterial({ color: '#ffd25a' }));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.6, 0.2); person.add(body, head, legs, nose); scene.add(person);
  const carMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 4.4), new THREE.MeshStandardMaterial({ color: '#b8453d', roughness: 0.5 }));
  carMesh.position.y = 0.7; carMesh.visible = false; scene.add(carMesh);
  controls.maxPolarAngle = Math.PI * 0.47;
  camera.position.set(5.5, 2.2, 1.5); controls.target.set(0, 0.6, 1); controls.update();

  const models = createAnimalModels({ baseURL: url('models/animals/'), prepare: async () => {} });
  const manifest = await models.loadManifest();
  const log = [];
  const events = $('#events');
  const emit = (type, detail) => {
    let text = type.replace('fauna:', '');
    if (type === 'fauna:vocal') text = vocalCaption(detail.species, detail.sound);
    else if (type === 'fauna:flee') text = 'flees';
    else if (detail && 'ok' in detail) text += detail.ok ? ' accepted' : ` refused (${detail.reason})`;
    if (type === 'fauna:spawn' || type === 'fauna:despawn') return;
    log.unshift(`${sim.t.toFixed(1)}s ${text}`); log.length = Math.min(log.length, 6);
    events.replaceChildren(h('b', {}, 'Events '), h('span', { class: 'muted small' }, 'what the fauna system emitted'), h('ul', { class: 'small', style: 'margin:6px 0 0; padding-left:18px' }, log.map(l => h('li', {}, l))));
  };

  const sim = { t: 0, system: null, agent: null, view: null, entry: null, mode: 'still', crouch: false, car: null, rate: 1, token: 0 };
  const px = { x: 0, z: 5, vx: 0, vz: 0 };
  const speciesSel = $('#species'), indivSel = $('#indiv');

  function fillIndividuals() {
    indivSel.replaceChildren(...manifest.individuals.filter(i => i.kind === speciesSel.value).map(i => h('option', { value: i.id }, i.label.replace(/^(Cat|Dog) \((.*)\)$/, '$2'))));
  }

  async function reset() {
    const mine = ++sim.token;
    $('#loading').hidden = false;
    if (sim.view) { sim.view.mixer.stopAllAction(); scene.remove(sim.view.root); sim.view = null; }
    sim.system?.dispose();
    const model = await models.load(indivSel.value);
    if (mine !== sim.token) return;
    const entry = model.entry;
    const system = createFaunaSystem({ seed: 11, quality: 'high', ground: () => 0, emit });
    system.addZone({ id: 'lawn', kind: 'yard', shape: 'rect', min: [-10, -10], max: [10, 10] });
    sim.t = 0; log.length = 0;
    const agent = system.spawn({ species: speciesSel.value, position: [0, 0, -3], zone: 'lawn', seed: 5, heading: Math.PI,
      clipSpeeds: { walk: entry.clips.walk.speed, run: entry.clips.run.speed } });
    const view = models.instance(model);
    view.lods.forEach((m, i) => { m.visible = i === 0; });
    scene.add(view.root);
    Object.assign(sim, { system, agent, view, entry, clip: null });
    Object.assign(px, { x: 0, z: 5, vx: 0, vz: 0 });
    sim.mode = 'still'; sim.crouch = false; sim.car = null; carMesh.visible = false;
    setClip(clipFor(agent), 0);
    $('#vp-title').textContent = `${entry.label}`;
    $('#loading').hidden = true;
    events.replaceChildren(h('b', {}, 'Events '), h('span', { class: 'muted small' }, 'nothing yet: send the person toward it'));
  }

  function setClip(name, fade = 0.25) {
    const { actions } = sim.view;
    const next = actions[name] ?? actions.idle;
    if (sim.clip === name) return;
    const previous = sim.clip && actions[sim.clip];
    next.reset().setEffectiveWeight(1).play();
    if (previous && previous !== next && fade > 0) previous.crossFadeTo(next, fade, false); else if (previous && previous !== next) previous.stop();
    sim.clip = name;
  }

  const show = (id, label, value) => h('tr', {}, h('th', {}, label), h('td', { id }, value));
  function readout() {
    const a = sim.agent; if (!a) return;
    const d = Math.hypot(a.x - px.x, a.z - px.z);
    const rows = [['state', a.state], ['gait', `${a.gait}${a.gait === 'walk' || a.gait === 'run' ? `  (${fmt(a.speed, 1)} m/s)` : ''}`], ['body-language cue', a.cue], ['clip played', sim.clip],
      ['fear', fmt(a.fear)], ['trust', fmt(a.trust)], ['person mode', sim.crouch ? 'kneeling' : sim.mode], ['distance to person', `${fmt(d, 1)} m`], ['fed / petted', `${a.fed} / ${a.petted}`]];
    const host = $('#readout');
    if (!host.firstChild) host.append(h('h3', { style: 'margin:0 0 6px' }, 'Live state'), h('table', { class: 'kv' }, h('tbody', {}, rows.map(([l, v], i) => show(`ro${i}`, l, v)))));
    rows.forEach(([, v], i) => { const c = $(`#ro${i}`); if (c && c.textContent !== String(v)) c.textContent = v; });
  }

  viewer.onFrame = dt => {
    if (!sim.agent || !sim.view) return;
    let left = Math.min(dt, 0.1) * sim.rate;
    while (left > 1e-6) {
      const step = Math.min(left, 1 / 30); left -= step; sim.t += step;
      // the person
      const a = sim.agent, dx = a.x - px.x, dz = a.z - px.z, d = Math.hypot(dx, dz) || 1;
      let v = 0;
      if (sim.mode === 'walk') v = 1.4; else if (sim.mode === 'run') v = 5.2; else if (sim.mode === 'back') v = -1.6;
      if (sim.crouch) v = 0;
      if ((v > 0 && d < 1.0) || (px.z > 8 && v < 0)) v = 0;
      px.vx = dx / d * v; px.vz = dz / d * v;
      px.x += px.vx * step; px.z += px.vz * step;
      sim.system.setPlayer({ position: [px.x, 0, px.z], velocity: [px.vx, 0, px.vz], crouched: sim.crouch, noise: footNoise(Math.abs(v)), food: true });
      if (sim.car) {
        sim.car.z += sim.car.vz * step;
        sim.system.setVehicles([{ position: [sim.car.x, 0, sim.car.z], velocity: [0, 0, sim.car.vz] }]);
        carMesh.position.set(sim.car.x, 0.7, sim.car.z);
        if (Math.abs(sim.car.z) > 22) { sim.car = null; carMesh.visible = false; sim.system.setVehicles([]); }
      }
      sim.system.step(step);
      sim.view.mixer.update(step * (a.gait === 'walk' || a.gait === 'run' ? 1 : 1));
    }
    const a = sim.agent;
    setClip(clipFor(a));
    const action = sim.view.actions[sim.clip];
    if (action) action.timeScale = a.gait === 'walk' || a.gait === 'run' ? a.rate : 1;
    sim.view.root.position.set(a.x, a.y, a.z);
    sim.view.root.rotation.set(0, a.heading, 0);
    person.position.set(px.x, 0, px.z);
    person.rotation.y = Math.atan2(a.x - px.x, a.z - px.z);
    person.scale.y = sim.crouch ? 0.6 : 1;
    { // fit the animal, the person and some run-off room into the view; the viewer's own orbit direction is kept
      const cx = (a.x + px.x) / 2, cz = (a.z + px.z) / 2, span = Math.hypot(a.x - px.x, a.z - px.z);
      const want = new THREE.Vector3(cx, 0.6, cz), before = controls.target.clone();
      controls.target.lerp(want, 0.08);
      const dir = camera.position.clone().sub(before).normalize();
      const dist = Math.min(24, fitDistance(Math.max(span / 2 + 1.6, 2.4), 1.5, camera.fov, camera.aspect || 1.6));
      const cur = camera.position.distanceTo(before);
      camera.position.copy(controls.target).addScaledVector(dir, cur + (dist - cur) * 0.08);
    }
    $('#vp-time').textContent = `${sim.t.toFixed(1)} s`;
    readout();
  };

  const mode = (m, crouch = false) => () => { sim.mode = m; sim.crouch = crouch; };
  $('#a-walk').onclick = mode('walk'); $('#a-run').onclick = mode('run'); $('#a-still').onclick = mode('still'); $('#a-kneel').onclick = mode('still', true); $('#a-back').onclick = mode('back');
  $('#a-shot').onclick = () => sim.system.noise({ position: [px.x, 0, px.z], kind: 'gunshot' });
  $('#a-car').onclick = () => { sim.car = { x: 2.5, z: -20, vz: 14 }; carMesh.visible = true; };
  $('#a-pet').onclick = () => { try { sim.system.interact(sim.agent.id, 'pet'); } catch (e) { console.warn(e); } };
  $('#a-feed').onclick = () => { try { sim.system.interact(sim.agent.id, 'feed'); } catch (e) { console.warn(e); } };
  $('#a-reset').onclick = () => reset();
  $('#tspeed').addEventListener('input', e => { sim.rate = Number(e.target.value); $('#tspeedv').textContent = `${sim.rate.toFixed(2)}x`; });
  speciesSel.addEventListener('change', () => { fillIndividuals(); reset(); });
  indivSel.addEventListener('change', () => reset());
  fillIndividuals();
  await reset();
  window.__animals = { sim, px, reset, mode: (m, c) => mode(m, c)(), shot: () => $('#a-shot').click() };
}
