import { chrome, $, h, getJSON, url, fmt, REPO, ready, fail } from '../common.js';
import { createViewer } from '../viewer.js';
// The game's own animation code: the GameSystems anim-graph kit (state machine, blend spaces, masked layers, additives,
// IK, joint limits, tiers) over the CharacterCreator avatar and its procedural clips. Built here the way the game builds
// an actor (src/game/vehicles/car-actions.js, createCarActor.build).
import * as AG from '@repo/src/vendor/extensions/anim-graph/index.js';
import { prepareRig } from '@repo/src/vendor/extensions/avatar/rigdata.js';
import { CLIPS, makeContext } from '@repo/src/vendor/extensions/avatar/clips.js';
import { ccCharacters } from '@repo/src/vendor/extensions/character-cc/index.js';
import { PLAYER_PRESETS } from '@repo/src/game/people/appearance.js';

chrome('animation-system');
const app = $('#app');
let sha = 'master';
try { sha = (await getJSON('build.json')).opencity || sha; } catch { /* dev build */ }
const src = (path, label = path) => h('a', { href: `${REPO}/blob/${sha}/${path}` }, h('code', {}, label));
const KIT = 'src/vendor/extensions/anim-graph';

const TABS = [
  { id: 'loco', label: 'Locomotion blend' },
  { id: 'layer', label: 'Upper-body layer' },
  { id: 'add', label: 'Additives' },
  { id: 'trans', label: 'Transitions' },
  { id: 'ik', label: 'IK and ground' },
];

function intro() {
  const box = (title, items) => h('div', { class: 'panel' }, h('h3', {}, title), h('ul', { class: 'plain' }, items.map(i => h('li', {}, i))));
  return [
    h('p', { class: 'lede' }, 'Every character in OpenCity is posed by one small animator from the GameSystems anim-graph kit. It is allocation-free per frame and has switchable quality tiers, so the same code serves a crowd pedestrian and the player. The demos below run that exact code on a real character, live in your browser.'),
    h('div', { class: 'diagram', id: 'diagram', role: 'img', 'aria-label': 'Layer stack of the animator, base at the top, joint limits at the bottom' }),
    h('div', { class: 'grid2' },
      box('State machine (the base)', [
        'States hold a pose source: a clip, or a 1D blend space. The game\'s car actor has one state, "move", a blend of idle, walk and run clips whose playback rate follows ground speed (matchSpeed) so the feet do not slide.',
        'Transitions are checked in order and the first that passes fires. Each has a blend time, a mode (inertial, crossfade or snap), a curve, an optional exit time for one-shots, and an optional sync so a walk to run change keeps the feet in step.',
        h('span', {}, 'Source: ', src(`${KIT}/state-machine.js`), ', ', src(`${KIT}/nodes.js`), '.'),
      ]),
      box('Actions replace the base', [
        'Car enter, exit and the carjack pair are baked actions: the state machine pauses, an action runner plays a clip warped onto the door and seat anchors, and ending the action blends back (inertialised, so there is no pop). See the Animations page for the theft scene built from them.',
        h('span', {}, 'Source: ', src(`${KIT}/action.js`), ', ', src(`${KIT}/warp.js`), ', ', src('src/game/vehicles/car-actions.js'), '.'),
      ]),
      box('Override layers and masks', [
        'A layer is a pose source blended over the base through a per-bone mask (full, upperBody, lowerBody, legs, arms, leftArm, rightArm, head, fingers) with a weight that fades. The game uses one to run the legs of a running action at the world ground speed. The weapon-pose kit is another upper-body layer on top of any locomotion.',
        h('span', {}, 'Source: ', src(`${KIT}/masks.js`), ', ', src(`${KIT}/graph.js`), '.'),
      ]),
      box('Additives', [
        'Small damped springs write a delta pose that is added on top of whatever the layers produced: breathing, lean into turns and acceleration, weapon recoil, hit flinch. Zero cost when settled.',
        h('span', {}, 'Source: ', src(`${KIT}/additive.js`), '.'),
      ]),
      box('IK, look-at and ground', [
        'Two-bone limb IK reaches hands and feet to targets given in the character frame (hand on the wheel, hand on a door), look-at turns the head, and ground feet follow kerbs and slopes. Which effectors run depends on the tier.',
        h('span', {}, 'Source: ', src(`${KIT}/ik.js`), '.'),
      ]),
      box('Joint limits and tiers', [
        'One clamp pass after blending, additives, warp and IK keeps every limited joint anatomical. Tiers (HIGH, MEDIUM, LOW, MINIMAL) switch work off: IK, look-at, ground feet, fingers, additives, override layers, the blend style and the update rate. Far characters re-evaluate at a capped rate and skip the skinning upload.',
        h('span', {}, 'Source: ', src(`${KIT}/limits.js`), ', ', src(`${KIT}/tiers.js`), '.'),
      ]),
      box('Hit reactions and ragdoll', [
        'Hits are handled by the hitreact kit: spring impulses bend chains and shift the pelvis with planted feet, and the active ragdoll (11 segments, 10 joints) takes over when a character is knocked down, then blends back to a get-up clip. The ragdoll needs the physics engine, so it is not part of these in-browser demos; the flinch additive below is the animation-only part of it.',
        h('span', {}, 'Source: ', src('src/vendor/extensions/hitreact/index.js'), ', ', src('src/game/combat/pedestrians.js'), '.'),
      ]))];
}

function drawDiagram(root) {
  const layers = [
    ['Base: state machine', 'states: move (idle / walk / run blend)  |  jump  |  fall  |  land   - or the action runner (enter, exit, jack, jacked)', '#2a6df4'],
    ['Override layers', 'masked pose sources, weight faded: upperBody, legs, arms, head  (aim while running, run legs under an action)', '#8a5cf5'],
    ['Additives', 'breathe, lean, recoil, flinch', '#14a37f'],
    ['IK', 'hands and feet to targets, look-at, ground feet  (tier-gated)', '#e0802b'],
    ['Joint limits', 'one clamp pass: all joints / limbs / hinges by tier', '#c0392b'],
    ['Skeleton binding', 'pose written onto the CharacterCreator bones', '#5b6b7a'],
  ];
  root.replaceChildren(...layers.map(([title, text, colour], i) => h('div', { class: 'layer', style: `--c:${colour}` },
    h('b', {}, `${i + 1}. ${title}`), h('span', {}, text))));
}

function bars(host) {
  const rows = new Map();
  return {
    set(items) {
      for (const [key, label, value] of items) {
        let row = rows.get(key);
        if (!row) {
          const fill = h('i', {}), val = h('span', { class: 'v' });
          row = { fill, val, node: h('div', { class: 'bar', 'data-bar': key }, h('span', { class: 'l' }, label), h('div', { class: 'track' }, fill), val) };
          rows.set(key, row); host.append(row.node);
        }
        row.fill.style.width = `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
        row.val.textContent = value.toFixed(2);
      }
    },
    clear() { rows.clear(); host.replaceChildren(); },
  };
}

async function main() {
  app.replaceChildren(h('h1', {}, 'How animation works'), ...intro());
  drawDiagram($('#diagram'));

  // ---- the demo: one real character, one real animator, five ways to drive it
  const tabButtons = TABS.map(t => h('button', { role: 'tab', 'data-tab': t.id, onclick: () => selectTab(t.id) }, t.label));
  const tierSel = h('select', { id: 'tier', 'aria-label': 'Animation tier' }, AG.TIER_NAMES.map(n => h('option', { value: n }, n)));
  const pauseBtn = h('button', { id: 'a-pause', 'aria-pressed': 'false', onclick: () => { paused = !paused; pauseBtn.textContent = paused ? 'Play' : 'Pause'; pauseBtn.setAttribute('aria-pressed', String(paused)); } }, 'Pause');
  const controls = h('div', { class: 'panel', id: 'a-controls' });
  const barHost = h('div', { class: 'bars', id: 'a-bars' });
  const note = h('p', { class: 'muted small', id: 'a-note' });
  const hud = h('div', { class: 'hud' }, h('span', { id: 'a-title' }), h('span', { id: 'a-state' }));
  const loading = h('div', { class: 'loading' }, 'Loading the character...');
  const vp = h('div', { class: 'viewport', id: 'a-vp' }, hud, loading);
  const demo = h('section', { id: 'demos' }, h('h2', {}, 'Try it'),
    h('p', { class: 'muted' }, 'One CharacterCreator character, one animator built from the same calls the game\'s car actor uses. The clips are the game\'s procedural ones (no keyframes). Pick a concept, move the sliders and watch the weights.'),
    h('div', { class: 'tabs', role: 'tablist' }, tabButtons),
    h('div', { class: 'toolbar' }, h('label', {}, 'Tier ', tierSel), pauseBtn),
    h('div', { class: 'stage2' }, vp, h('div', {}, controls, barHost, note)));
  app.append(demo);

  const bar = bars(barHost);
  const viewer = createViewer(vp, { exposure: 1.05, fov: 34 });
  
  const provider = ccCharacters({ assetsURL: url('models/avatar/'), quality: 'low' });
  const character = await provider.create({ options: PLAYER_PRESETS.default });
  if (character.ready) await character.ready;
  viewer.setModel(character.root, { framing: 'front' });
  loading.hidden = true;

  // ---- build the animator the way createCarActor.build() does, plus the pieces the demos poke
  const rig = prepareRig(character.restHeads());
  const skel = AG.createSkeleton(rig);
  const ctx = makeContext(rig), ctxFast = makeContext(rig, { speedScale: 2 });
  const clip = (name, c = ctx) => AG.fromAvatarClip(CLIPS[name], c, { skeleton: skel });
  const idle = clip('idle'), walk = clip('walk'), run = clip('run'), sprint = clip('run', ctxFast);
  const move = AG.blend1D({ samples: [{ clip: idle, at: 0 }, { clip: walk, at: walk.speed }, { clip: run, at: run.speed }, { clip: sprint, at: sprint.speed }],
    param: 'speed', matchSpeed: true, maxRate: 2.4 });
  const jump = AG.clipNode(clip('jump')), fall = AG.clipNode(clip('fall')), land = AG.clipNode(clip('land'));
  const walkS = AG.clipNode(walk), jogS = AG.clipNode(run), idleS = AG.clipNode(idle);
  const states = {
    move: { node: move },
    jump: { node: jump, next: 'fall' }, fall: { node: fall }, land: { node: land, next: 'move' },
    idleS: { node: idleS, sync: 'feet' }, walkS: { node: walkS, sync: 'feet' }, jogS: { node: jogS, sync: 'feet' },
  };
  const sm = AG.createStateMachine({ states, params: { speed: 0 }, initial: 'move',
    transitions: [{ from: 'fall', to: 'land', trigger: 'land', blend: 0.1 }, { from: 'move', to: 'jump', trigger: 'jump', blend: 0.1 }] });
  // the aim layer: the game's weapon-pose kit is an upper-body layer; here a standing idle look stands in as the aim pose
  const aimNode = AG.clipNode(clip('idle_look'));
  const aimMask = AG.MASKS.upperBody;
  const animator = AG.createAnimator({ skeleton: skel, stateMachine: sm, tier: 'HIGH',
    layers: [{ name: 'upper', mask: aimMask, weight: 0, source: aimNode }] });
  const binding = AG.bindCharacter(character);
  const P0 = [0, 0, 0], Q0 = [0, 0, 0, 1];

  let tab = 'loco', paused = false, time = 0;
  let tr = { mode: 'inertial', blend: 0.4, sync: false, started: -9, dur: 0.4, from: '', to: '' };
  const ik = { reach: 0, x: 0.35, y: 1.25, z: 0.45, left: 0, right: 0 };
  // The speed lives in one place; the slider and its readout follow whoever sets it (the slider, a tab change or code), and the other way round.
  let speedUI = null, speedValue = 0;
  const speedRef = { get v() { return speedValue; }, set v(x) {
    speedValue = x;
    if (speedUI) { speedUI.input.value = String(x); speedUI.out.textContent = `${Number(x).toFixed(2)} m/s`; }
  } };

  function slider(label, id, min, max, step, value, on, fmtFn = v => fmt(v)) {
    const out = h('span', { class: 'val' }, fmtFn(value));
    const input = h('input', { id, type: 'range', min, max, step, value, 'aria-label': label, oninput: () => { out.textContent = fmtFn(Number(input.value)); on(Number(input.value)); } });
    return h('label', { class: 'sl' }, h('span', {}, label), input, out);
  }
  function speedSlider(id, start) {
    const el = slider('Speed (m/s)', id, 0, 9, 0.05, start, v => { speedValue = v; }, v => `${v.toFixed(2)} m/s`);
    speedUI = { input: el.querySelector('input'), out: el.querySelector('.val') };
    return el;
  }
  const button = (id, text, on) => h('button', { id, onclick: on }, text);

  function selectTab(id) {
    tab = id;
    tabButtons.forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    $('#a-title').textContent = TABS.find(t => t.id === id).label;
    bar.clear(); sm.play('move', { mode: 'snap' }); speedRef.v = 0;
    animator.setLayerWeight('upper', 0, 0); animator.setIK('leftHand', null, 0); animator.setIK('rightFoot', null, 0); animator.setGround(0, 0, 0);
    const c = controls; c.replaceChildren();
    if (id === 'loco') {
      c.append(speedSlider('speed', 0),
        h('p', { class: 'small muted' }, 'A 1D blend space on the "speed" parameter: idle at 0, walk, run and a fast run (the run clip at speedScale 2). Two neighbouring clips blend by weight; playback rate follows the speed so the feet match the ground. The bars are the weights the blend space reports.'));
      note.textContent = 'Source: anim-graph nodes.js blend1D; clips from avatar/clips.js.';
    } else if (id === 'layer') {
      speedRef.v = 3.2;
      c.append(speedSlider('speed2', 3.2),
        h('label', { class: 'sl' }, h('span', {}, 'Upper-body layer'), h('input', { id: 'layer-on', type: 'checkbox', onchange: e => animator.setLayerWeight('upper', e.target.checked ? 1 : 0, 0.25) }), h('span', { class: 'val' }, 'on / off')),
        h('label', { class: 'sl' }, h('span', {}, 'Mask'), h('select', { id: 'mask', onchange: e => { animator.layer('upper').mask = AG.MASKS[e.target.value]; } },
          ['upperBody', 'full', 'arms', 'head', 'legs'].map(m => h('option', { value: m }, m)))),
        h('p', { class: 'small muted' }, 'The base runs; a second pose source (a standing idle look, standing in for the aim pose the weapon layer provides) is blended on top through a mask. With upperBody the legs keep running while chest, head and arms follow the layer. Try full: the whole body is overridden and the run is lost; try legs: only the legs are replaced.'));
      note.textContent = 'Source: anim-graph masks.js MASKS, graph.js overrides.';
    } else if (id === 'add') {
      speedRef.v = 0;
      c.append(speedSlider('speed3', 0),
        h('div', { class: 'toolbar' },
          button('add-recoil', 'Recoil', () => animator.additives.recoil(1.4)),
          button('add-flinch-l', 'Flinch from left', () => animator.additives.flinch(1, 0, 1.4)),
          button('add-flinch-r', 'Flinch from right', () => animator.additives.flinch(-1, 0, 1.4)),
          button('add-flinch-f', 'Flinch from front', () => animator.additives.flinch(0, -1, 1.4))),
        slider('Lean (turn)', 'lean', -1, 1, 0.05, 0, v => animator.additives.lean(v, 0)),
        slider('Breath depth', 'breath', 0, 3, 0.1, 1, v => animator.additives.breathe(0.25, v)),
        h('p', { class: 'small muted' }, 'Additives are deltas, not poses: they ride on top of whatever the base and layers produced, so one recoil works on idle, walk or run alike. Change the speed and fire it again.'));
      note.textContent = 'Source: anim-graph additive.js (spring impulses).';
    } else if (id === 'trans') {
      sm.play('idleS', { mode: 'snap' });
      tr = { mode: 'crossfade', blend: 0.6, sync: true, started: -9, dur: 0.6, from: '', to: 'idleS' };
      const go = to => {
        tr.from = sm.current; tr.to = to; tr.dur = tr.blend; tr.started = time;
        sm.play(to, { blend: tr.blend, mode: tr.mode, sync: tr.sync });
      };
      c.append(
        h('label', { class: 'sl' }, h('span', {}, 'Mode'), h('select', { id: 'tr-mode', onchange: e => { tr.mode = e.target.value; } }, ['crossfade', 'inertial', 'snap'].map(m => h('option', { value: m }, m)))),
        slider('Blend time (s)', 'tr-blend', 0.05, 2, 0.05, 0.6, v => { tr.blend = v; }, v => `${v.toFixed(2)} s`),
        h('label', { class: 'sl' }, h('span', {}, 'Sync feet'), h('input', { id: 'tr-sync', type: 'checkbox', checked: true, onchange: e => { tr.sync = e.target.checked; } }), h('span', { class: 'val' }, 'walk to jog keeps phase')),
        h('div', { class: 'toolbar' }, button('go-idle', 'Idle', () => go('idleS')), button('go-walk', 'Walk', () => go('walkS')), button('go-jog', 'Jog', () => go('jogS')), button('go-jump', 'Jump', () => { sm.play('jump', { blend: tr.blend, mode: tr.mode }); tr.from = ''; tr.to = 'jump'; tr.started = time; tr.dur = tr.blend; })),
        h('p', { class: 'small muted' }, 'Crossfade evaluates both states and mixes for the blend time. Inertial evaluates only the new state and decays the old pose\'s motion into it, which is what the game uses by default (cheaper, no ghosting). Snap cuts. With sync on, walk to jog starts the new clip at the same step phase.'));
      note.textContent = 'Source: anim-graph state-machine.js (transitions, modes, sync), inertial.js.';
    } else if (id === 'ik') {
      speedRef.v = 0;
      c.append(
        h('label', { class: 'sl' }, h('span', {}, 'Left hand reach'), h('input', { id: 'ik-reach', type: 'checkbox', onchange: e => { ik.reach = e.target.checked ? 1 : 0; } }), h('span', { class: 'val' }, 'IK on / off')),
        slider('Target height (m)', 'ik-y', 0.6, 1.8, 0.02, 1.25, v => { ik.y = v; }, v => `${v.toFixed(2)} m`),
        slider('Target forward (m)', 'ik-z', 0.1, 0.9, 0.02, 0.45, v => { ik.z = v; }, v => `${v.toFixed(2)} m`),
        slider('Left foot step (m)', 'gr-l', -0.15, 0.2, 0.01, 0, v => { ik.left = v; }, v => `${v.toFixed(2)} m`),
        slider('Right foot step (m)', 'gr-r', -0.15, 0.2, 0.01, 0, v => { ik.right = v; }, v => `${v.toFixed(2)} m`),
        h('p', { class: 'small muted' }, 'Hands go to a target given in the character frame (the game puts a hand on the steering wheel or the door handle this way); ground feet follow a surface height under each ankle (kerbs and slopes). Switch the tier to LOW or MINIMAL and both stop: IK and ground feet are tier-gated.'));
      note.textContent = 'Source: anim-graph ik.js (solveLimb, groundFeet), tiers.js.';
    }
    viewer.invalidate();
  }

  tierSel.addEventListener('change', () => animator.setTier(tierSel.value));

  viewer.onFrame = dt => {
    if (paused) return;
    time += dt;
    sm.set('speed', speedRef.v);
    if (tab === 'ik') {
      if (ik.reach) animator.setIK('leftHand', [0.18 + 0.1, ik.y, ik.z], 1); else animator.setIK('leftHand', null, 0);
      animator.setGround(ik.left, ik.right, 1);
    }
    if (sm.current === 'fall') sm.trigger('land');
    animator.update(dt);
    binding.apply(animator.pose); binding.place(P0, Q0, animator.pose);
    $('#a-state').textContent = `state ${sm.current}${sm.blending ? ' (blending)' : ''}  tier ${animator.tier.name}`;
    if (tab === 'loco' || tab === 'layer' || tab === 'add') {
      const w = move.weights, items = [];
      const names = ['idle', 'walk', 'run', 'fast run'];
      move.samples.forEach((s, i) => items.push([`s${i}`, names[i], (s === w.a ? 1 - w.w : 0) + (s === w.b && w.a !== w.b ? w.w : s === w.b ? 1 : 0)]));
      items.push(['spd', 'speed / 9', speedRef.v / 9]);
      if (tab === 'layer') items.push(['layer', 'upper layer weight', animator.layer('upper').weight]);
      bar.set(items);
    } else if (tab === 'trans') {
      const u = tr.mode === 'snap' ? 1 : Math.min(1, (time - tr.started) / Math.max(0.01, tr.dur));
      bar.set([['out', `out: ${tr.from || '-'}`, tr.started < 0 ? 0 : 1 - u], ['in', `in: ${tr.to}`, tr.started < 0 ? 1 : u]]);
    } else if (tab === 'ik') {
      bar.set([['reach', 'hand IK weight', ik.reach && animator.tier.ik.includes('leftHand') ? 1 : 0], ['gnd', 'ground feet', animator.tier.groundFeet ? 1 : 0]]);
    }
  };

  window.__anim = { selectTab, animator, sm, speedRef, get paused() { return paused; }, setPaused(v) { paused = v; }, move, ik, tr: () => tr, step: dt => { const p = paused; paused = false; viewer.onFrame(dt); paused = p; } };
  selectTab('loco');
  $('#status')?.remove();
  ready();
}

main().catch(e => { console.error(e); fail(e); });
