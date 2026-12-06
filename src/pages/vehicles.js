import { chrome, $, h, getJSON, url, fmt, ready, fail } from '../common.js';
import { createViewer, loadGLB, disposeObject } from '../viewer.js';

chrome('vehicles');
const app = $('#app');

try {
  const data = await getJSON('vehicles.json');
  const { vehicles, paints } = data;
  app.replaceChildren(
    h('h1', {}, 'Vehicles'),
    h('p', { class: 'lede' }, `${vehicles.length} original, drivable vehicle models with a tintable paint material, opening doors, hood and tailgate, and a physical driving model. Specs come straight from each model's vehicle.json.`),
    h('p', { class: 'muted small' }, 'The viewer loads the lower level of detail the game uses at mid range (LOD1; the Aster uses its low model) to keep this page light. The in-game close-up models have up to 155,000 triangles.'),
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
