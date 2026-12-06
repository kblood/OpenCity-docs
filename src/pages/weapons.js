import { chrome, $, h, getJSON, url, fmt, ready, fail } from '../common.js';
import { createViewer, loadGLB, disposeObject } from '../viewer.js';

chrome('weapons');
const app = $('#app');

const SLOT_LABEL = { sidearm: 'Sidearms', primary: 'Long guns', melee: 'Melee', throwable: 'Throwables' };
const ORDER = ['sidearm', 'primary', 'melee', 'throwable'];

// One shot = the layers the game's gunshot-audio kit mixes: crack + body + mechanism + street tail, at the profile's gains.
let audio = null;
const buffers = new Map();
async function buffer(file) {
  if (!buffers.has(file)) {
    buffers.set(file, fetch(url(`audio/gunshots/${file}`)).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)));
  }
  return buffers.get(file);
}
async function fire(sound) {
  audio ??= new AudioContext();
  await audio.resume();
  const layers = [[`crack_${sound.bank}_01.ogg`, sound.crack], [`body_${sound.bank}_01.ogg`, sound.body],
    [`mech_${sound.mechanism}_01.ogg`, sound.mech], ['tail_street_01.ogg', sound.tail]];
  const loaded = await Promise.all(layers.map(([file]) => buffer(file)));
  const now = audio.currentTime + 0.02;
  loaded.forEach((buf, i) => {
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = buf; gain.gain.value = 0.9 * (layers[i][1] ?? 1);
    source.connect(gain).connect(audio.destination);
    source.start(now + (i === 2 ? 0.05 : 0));
  });
}

function bar(label, value, max, text) {
  return h('div', { class: 'bar' }, h('span', {}, label), h('i', {}, h('b', { style: `width:${Math.min(100, (value / max) * 100)}%` })), h('span', {}, text ?? fmt(value)));
}

try {
  const data = await getJSON('weapons.json');
  const weapons = data.weapons;
  const max = key => Math.max(...weapons.map(w => w.firearm?.[key] ?? 0));
  const maxima = { damage: max('damage') * Math.max(...weapons.map(w => w.firearm?.pellets ?? 1)), range: max('range'), rpm: max('rpm'), capacity: max('capacity') };

  app.replaceChildren(
    h('h1', {}, 'Weapons'),
    h('p', { class: 'lede' }, `${weapons.length} original, fictional weapon designs from the GameSystems weapon library: ${weapons.filter(w => w.firearm).length} firearms, ${weapons.filter(w => w.melee).length} melee weapons and a grenade. Orbit the model, read the stats, and fire the ones with a sound bank.`),
    h('p', { class: 'muted small' }, 'In the game build today the Kestrel Service and Tern Compact Carbine are the carried firearms (docs W2); the rest are the shared library the gun store and future lanes draw from. Stats are illustrative game tuning, not ballistics.'),
    h('div', { class: 'stage' }, h('div', { class: 'picker', id: 'picker', role: 'listbox', 'aria-label': 'Weapons' }),
      h('div', {}, h('div', { class: 'viewport', id: 'vp' }, h('div', { class: 'hud' }, h('span', { id: 'vp-title' }), h('span', {}, 'drag to orbit, scroll to zoom')), h('div', { class: 'loading', id: 'loading' }, 'Loading model...')),
        h('div', { class: 'toolbar' }, h('button', { class: 'primary', id: 'fire', hidden: true }, 'Fire (play sound)'), h('button', { id: 'spin', 'aria-pressed': 'false' }, 'Auto-rotate'),
          h('span', { class: 'muted small', id: 'model-note' })),
        h('div', { id: 'details' }), h('section', { id: 'usage' }))));

  const picker = $('#picker');
  const buttons = new Map();
  for (const slot of ORDER) {
    const list = weapons.filter(w => w.slot === slot);
    if (!list.length) continue;
    picker.append(h('div', { class: 'grp' }, SLOT_LABEL[slot]));
    for (const w of list) {
      const b = h('button', { role: 'option', 'data-id': w.id, onclick: () => select(w.id) }, w.name, h('small', {}, w.class.replace('-', ' ')));
      buttons.set(w.id, b);
      picker.append(b);
    }
  }

  const viewer = createViewer($('#vp'), { exposure: 1.05 });
  viewer.controls.autoRotateSpeed = 2.2;
  $('#spin').addEventListener('click', e => {
    viewer.controls.autoRotate = !viewer.controls.autoRotate;
    e.currentTarget.setAttribute('aria-pressed', String(viewer.controls.autoRotate));
  });
  viewer.onFrame = null;
  let token = 0;
  let demo = null, demoToken = 0;
  async function showDemo(w, auto) {
    const mine = ++demoToken;
    demo?.dispose(); demo = null; window.__wdemo = null;
    const box = $('#usage');
    const hostEl = h('div', { id: 'usage-host' });
    const start = async () => {
      hostEl.replaceChildren(h('p', { class: 'muted' }, 'Loading the demo...'));
      try {
        const { mountWeaponDemo } = await import('../weapon-demo.js');
        if (mine !== demoToken) return;
        const api = await mountWeaponDemo(hostEl, w, { playSound: fire });
        if (mine !== demoToken) { api.dispose(); return; }
        demo = api; window.__wdemo = api;
        document.body.dataset.demo = w.id;
      } catch (error) { console.error(error); hostEl.replaceChildren(h('p', { class: 'err' }, `The usage demo could not start: ${error.message}`)); }
    };
    delete document.body.dataset.demo;
    box.replaceChildren(h('h2', {}, 'Usage demo and animation set'),
      h('p', { class: 'muted' }, 'Watch a character use this weapon, step by step, and play each animation of its set on its own. Loaded on demand.'),
      h('button', { class: 'primary', id: 'wd-load', onclick: start }, 'Load the usage demo'), hostEl);
    if (auto) start();
  }

  async function select(id, push = true) {
    const w = weapons.find(x => x.id === id) ?? weapons[0];
    const mine = ++token;
    for (const [key, b] of buttons) b.setAttribute('aria-pressed', String(key === w.id));
    if (push) history.replaceState(null, '', `#${w.id}`);
    $('#vp-title').textContent = w.name;
    $('#loading').hidden = false;
    $('#fire').hidden = !w.sound;
    $('#fire').onclick = () => fire(w.sound).catch(console.error);
    $('#details').replaceChildren(detail(w));
    showDemo(w, location.search.includes('demo'));
    try {
      const gltf = await loadGLB(url(`models/weapons/${w.model}`));
      if (mine !== token) { disposeObject(gltf.scene); return; }
      gltf.scene.traverse(o => { if (o.isMesh) o.castShadow = false; });
      viewer.setModel(gltf.scene, { framing: 'side' });
      $('#model-note').textContent = `${w.model} (${(w.dimensions.length * 100).toFixed(0)} cm long)`;
    } catch (error) { console.error(error); $('#model-note').textContent = `Model failed: ${error.message}`; }
    if (mine === token) { $('#loading').hidden = true; ready({ weapon: w.id }); }
  }

  function detail(w) {
    const f = w.firearm, m = w.melee;
    const rows = [['Class', `${w.class} (${w.slot}, ${w.hands === 2 ? 'two-handed' : 'one-handed'})`], ['Length', `${fmt(w.dimensions.length * 100, 1)} cm`],
      ['Mass', `${fmt(w.dimensions.mass)} kg`]];
    const panel = [h('div', { class: 'panel' }, h('h3', {}, w.name), h('p', {}, w.description), h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {}, rows.map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v)))))))];
    if (f) {
      panel.push(h('div', { class: 'panel' }, h('h3', {}, 'Firearm stats'), h('div', { class: 'bars' },
        bar('Damage', f.damage * (f.pellets || 1), maxima.damage, `${f.damage}${f.pellets > 1 ? ` x${f.pellets}` : ''}`),
        bar('Range', f.range, maxima.range, `${f.range} m`), bar('Fire rate', f.rpm, maxima.rpm, `${f.rpm} rpm`), bar('Magazine', f.capacity, maxima.capacity, `${f.capacity}`)),
      h('div', { class: 'tablewrap', style: 'margin-top:12px' }, h('table', {}, h('tbody', {}, [
        ['Ammunition', f.ammo], ['Action and modes', `${f.action}; ${f.modes.join(', ')}`], ['Reload', `${f.reload} s`], ['Spread (hip / aimed)', `${f.spreadHip} / ${f.spreadAim} rad`],
        ['Recoil (vertical)', `${f.recoil} rad`], ['Aim time / swap', `${f.aimTime} s / ${f.swapTime} s`], ['Vehicle / tyre damage', `${f.vehicleDamage} / ${f.tireDamage}`],
        ['Noise radius', `${f.loudness} m`], ['Sound bank', w.sound ? `${w.sound.bank} + ${w.sound.mechanism} mechanism` : '–'],
      ].map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v))))))));
      if (w.slots) panel.push(h('div', { class: 'panel' }, h('h3', {}, 'Attachment slots'), Object.entries(w.slots).map(([slot, parts]) =>
        h('div', {}, h('b', {}, `${slot}: `), parts.map(p => h('span', { class: 'pill' }, data.attachments[p] ?? p))))));
    }
    if (m) panel.push(h('div', { class: 'panel' }, h('h3', {}, 'Melee stats'), h('div', { class: 'bars' },
      bar('Damage', m.damage, 3, fmt(m.damage)), bar('Speed', m.speed, 2, fmt(m.speed)), bar('Reach', (m.length ?? 0) + (m.reach ?? 0), 1.2, `${fmt((m.length ?? 0) + (m.reach ?? 0))} m`),
      bar('Thrust', m.thrust ?? 0, 2, fmt(m.thrust ?? 0)), bar('Cut', m.cut ?? 0, 1.5, fmt(m.cut ?? 0))), h('p', { class: 'muted small' }, `${m.kind}, ${m.blunt ? 'blunt' : 'edged'}, balance ${m.balance}.`)));
    if (w.throwable) panel.push(h('div', { class: 'panel' }, h('h3', {}, 'Throwable'), h('pre', {}, JSON.stringify(w.throwable, null, 1))));
    panel.push(h('p', { class: 'muted small' }, `Licence ${w.licence}. ${w.provenance?.origin ?? ''} design by ${w.provenance?.author ?? 'OpenCity'}; source ${w.provenance?.source ?? ''}. Sound: original procedural CC0 render (GameSystems audio/synth_gunshots.py).`));
    return h('div', {}, panel);
  }

  await select(location.hash.slice(1) || 'kestrel', false);
} catch (error) { fail(error, app); }
