// Scripted multi-actor scenes: the game's own car-action code (src/game/vehicles/car-actions.js, car-scenes.js, car-entry.js)
// driving two CharacterCreator people and the Mote hatchback on a flat street piece. Nothing here re-implements the
// animation: the thief, the victim and the door all come from createNpcCarjack / createOccupantExit / the 'enter' clip.
// The site only supplies what the game's world normally does: a car transform, the door nodes and a pedestrian walk.
import { ccCharacters } from '@repo/src/vendor/extensions/character-cc/index.js';
import { PLAYER_PRESETS } from '@repo/src/game/people/appearance.js';
import { anchorSeat, createPuppetPool, ROLE_CLIPS, roleOf } from '@repo/src/game/vehicles/car-actions.js';
import { createNpcCarjack, createOccupantExit } from '@repo/src/game/vehicles/car-scenes.js';
import { ENTER_SPEED, toWorld } from '@repo/src/game/vehicles/car-entry.js';
import anchorDoc from '@repo/src/vendor/vehicles/mote_hatch.anchors.json';
import { createViewer, loadGLB } from './viewer.js';
import { $, h, url } from './common.js';

const VICTIM_NUDGE = 0.35; // metres, along the car's travel axis
const THIEF_BACK = 0.5;    // metres, outward from the car side along the door normal
const MODEL = 'mote_hatch';
const CAR_START = [-1.8, 0, 0];
const P = [0, 0, 0], Q = [0, 0, 0, 1];
const doorAngles = Object.fromEntries(Object.values(anchorDoc.seats).map(s => [s.door, s.openAngle]));
const DOOR_NODE = { door_fl: 'Door_FL', door_fr: 'Door_FR', door_rl: 'Door_RL', door_rr: 'Door_RR' };

export const SCENES = [
  { id: 'theft-driver', title: 'Car theft: driver pulled out', seat: 'driver', theft: true, from: [-7, 0, -3.4], drive: true,
    blurb: 'A thief walks up to the occupied car, opens the driver door, drags the driver out and takes the seat. The driver falls, gets up, turns and runs; the thief drives off. This is the game\'s NPC carjack (createNpcCarjack): the same paired \'jack\' and \'jacked\' clips the player\'s carjack uses.' },
  { id: 'theft-passenger', title: 'Car theft: passenger pulled out', seat: 'front-passenger', theft: true, from: [3.4, 0, -3.4], drive: false,
    blurb: 'The same carjack on the passenger side (\'jackedPassenger\', mirrored bake). The thief takes the passenger seat; in the game the crime system takes over the car from there.' },
  { id: 'exit', title: 'Getting out of the car', seat: 'driver', exit: true, drive: false,
    blurb: 'An occupant leaves on their own (createOccupantExit): seated idle, then the seat\'s exit clip through the driver door, which swings with the clip. Then the person walks off along the pavement.' },
  { id: 'enter', title: 'Getting into the car', seat: 'driver', enter: true, from: [-7, 0, 2.6], drive: true,
    blurb: 'The enter action the player and pedestrians use: walk to the door, open it, sit down and close it, then pull away. The door fraction comes from the clip\'s own door curve.' },
];

const CAMERAS = {
  wide: { label: 'Wide', pos: [-10.5, 3.8, -9], target: [-2.5, 0.9, 0] },
  door: { label: 'Driver door', pos: [-6.2, 1.9, -3.4], target: [-2.8, 1.0, 0.1] },
  passenger: { label: 'Passenger door', pos: [2.9, 1.9, -3.6], target: [-0.6, 1.0, 0.2] },
  front: { label: 'Front', pos: [-1.8, 2.4, 8.5], target: [-1.8, 0.9, 0] },
  top: { label: 'Top down', pos: [-1.8, 17, 0.2], target: [-1.8, 0, 0] },
  follow: { label: 'Follow car', pos: [-8, 3.2, -8], target: [-1.8, 1, 0], follow: true },
};

const yawQuat = yaw => [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];

function buildWorld(THREE, scene) {
  const g = new THREE.Group();
  const mat = (color, rough = 0.95) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
  const box = (w, hh, d, x, y, z, m) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); mesh.position.set(x, y, z); mesh.receiveShadow = true; mesh.castShadow = true; g.add(mesh); return mesh; };
  const asphalt = mat('#2b2f34'), curb = mat('#8d9096'), walk = mat('#a9a69c'), line = mat('#e8e2cc', 0.7);
  box(10.4, 0.04, 90, 0, -0.02, 0, asphalt);
  box(0.12, 0.05, 90, -5.3, 0.075, 0, curb); box(0.12, 0.05, 90, 5.3, 0.075, 0, curb);
  box(6, 0.15, 90, -8.4, 0.075, 0, walk); box(6, 0.15, 90, 8.4, 0.075, 0, walk);
  for (let z = -40; z < 40; z += 4) box(0.14, 0.01, 2, 0, 0.005, z, line);
  // shop fronts, flat boxes only: a street piece to stand in, not a district
  const walls = ['#6b6f78', '#8a7f72', '#5c6670', '#7a6c66', '#68717a'];
  for (let i = 0; i < 6; i++) { box(5, 6 + (i % 3) * 2.5, 8, -14.5, 3 + (i % 3) * 1.2, -22 + i * 9, mat(walls[i % 5])); box(5, 7 + (i % 2) * 3, 8, 14.5, 3.5 + (i % 2) * 1.5, -22 + i * 9, mat(walls[(i + 2) % 5])); }
  // a lamp post and a bench for scale
  const metal = mat('#3a4048', 0.5);
  for (const [x, z] of [[-6.6, -5], [6.6, 6]]) { box(0.12, 4.6, 0.12, x, 2.3, z, metal); box(1.1, 0.1, 0.12, x + (x < 0 ? 0.5 : -0.5), 4.6, z, metal); }
  box(1.8, 0.08, 0.5, -9.6, 0.5, 4, mat('#6b4a2e')); box(1.8, 0.45, 0.08, -9.6, 0.8, 4.22, mat('#6b4a2e'));
  scene.add(g);
  return g;
}

/** Mounts the scene player into `host`. Returns { select, restart, state, dispose }. */
export async function mountScenes(host, { onReady } = {}) {
  const list = h('select', { id: 'scene-pick', 'aria-label': 'Scene' }, SCENES.map(s => h('option', { value: s.id }, s.title)));
  const playBtn = h('button', { id: 'scene-play', 'aria-pressed': 'false' }, 'Pause');
  const restartBtn = h('button', { id: 'scene-restart' }, 'Restart');
  const speed = h('input', { id: 'scene-speed', type: 'range', min: '0.25', max: '2', step: '0.05', value: '1', 'aria-label': 'Playback speed' });
  const speedLabel = h('span', {}, '1.00x');
  const loop = h('input', { id: 'scene-loop', type: 'checkbox' });
  const camButtons = Object.entries(CAMERAS).map(([id, c]) => h('button', { 'data-cam': id, onclick: () => setCamera(id) }, c.label));
  const hud = h('div', { class: 'hud' }, h('span', { id: 'scene-title' }), h('span', { id: 'scene-phase' }));
  const loading = h('div', { class: 'loading', id: 'scene-loading' }, 'Loading the car and two characters...');
  const vp = h('div', { class: 'viewport scene-vp', id: 'scene-vp' }, hud, loading);
  const info = h('div', { class: 'panel', id: 'scene-info' });
  host.replaceChildren(
    h('p', { class: 'lede' }, 'Scripted scenes with two people and a car, played by the game\'s own car-action code (anim-graph vehicle clips warped onto the car\'s door and seat anchors). No keyframes live in the site: the thief\'s and victim\'s poses come from the same baked \'jack\', \'jacked\', \'enter\' and \'exit\' clips the game plays.'),
    h('div', { class: 'toolbar' }, h('label', {}, 'Scene ', list), playBtn, restartBtn,
      h('label', {}, 'Speed ', speed, speedLabel), h('label', {}, loop, 'Loop')),
    h('div', { class: 'toolbar', role: 'group', 'aria-label': 'Camera presets' }, h('span', { class: 'muted small' }, 'Camera'), camButtons),
    vp, info);

  const viewer = createViewer(vp, { floor: false, exposure: 1.0, fov: 38 });
  const { THREE, scene, camera, controls, renderer } = viewer;
  scene.background = new THREE.Color('#9fb4c8');
  scene.fog = new THREE.Fog('#9fb4c8', 40, 90);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sun = scene.children.find(c => c.isDirectionalLight);
  if (sun) {
    sun.position.set(-8, 14, -6); sun.intensity = 2.4; sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
    sun.shadow.bias = -0.0004;
  }
  buildWorld(THREE, scene);
  controls.maxPolarAngle = Math.PI * 0.49;

  // ---- the car: the full Mote model, door nodes swung by the clip's door fraction, wheels spun by distance
  const gltf = await loadGLB(url(`models/vehicles/${MODEL}.glb`));
  const carRoot = gltf.scene;
  carRoot.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const car = new THREE.Group();
  car.add(carRoot);
  scene.add(car);
  const find = n => carRoot.getObjectByName(n);
  const doorNodes = Object.fromEntries(Object.entries(DOOR_NODE).map(([id, n]) => [id, find(n)]));
  const wheels = ['FL', 'FR', 'RL', 'RR'].map(k => find(`Wheel_${k}`)).filter(Boolean);
  const steers = ['FL', 'FR'].map(k => find(`Steer_${k}`)).filter(Boolean);
  const carState = { position: [...CAR_START], quaternion: [0, 0, 0, 1], yaw: 0, speed: 0, travelled: 0 };
  const doors = { door_fl: 0, door_fr: 0, door_rl: 0, door_rr: 0 };
  const setDoor = (door, fraction) => { doors[door] = fraction; const node = doorNodes[door]; if (node) node.rotation.y = fraction * (doorAngles[door] ?? 1.18); };
  const doorFraction = door => doors[door] ?? 0;
  function placeCar() {
    car.position.set(...carState.position);
    car.quaternion.set(...carState.quaternion);
    for (const w of wheels) w.rotation.x = carState.travelled / 0.33;
  }

  // ---- the people: the game's puppet pool over CharacterCreator characters
  const provider = ccCharacters({ assetsURL: url('models/avatar/'), quality: 'low' });
  const looks = ['default', 'runner'];
  const pool = createPuppetPool({ scene, looks, size: 2, tier: 'MEDIUM',
    createCharacter: async look => {
      const character = await provider.create({ options: PLAYER_PRESETS[look] });
      if (character.ready) await character.ready;
      character.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
      return character;
    } });
  await pool.preload();
  loading.hidden = true;

  // ---- scene runner state
  let active = null, paused = false, rate = 1, time = 0, camName = 'wide', following = false;
  const followOffset = new THREE.Vector3();

  function setCamera(name, snap = true) {
    const c = CAMERAS[name]; if (!c) return;
    camName = name; following = Boolean(c.follow);
    if (snap) { camera.position.set(...c.pos); controls.target.set(...c.target); controls.update(); }
    followOffset.set(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]);
    camButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === name)));
    viewer.invalidate();
  }

  const actors = [];   // free people (not driven by a car scene): { puppet, update(dt) }
  function drawFree(puppet) { puppet.actor.placement(P, Q); puppet.actor.place(P, Q); puppet.actor.apply(); }

  /** A person on the pavement after an action: stands, turns to the car, then runs (or walks) away. */
  function spawnPerson({ at, yaw, look, behaviour, label }) {
    const puppet = pool.take(look);
    if (!puppet) return null;
    const actor = puppet.actor;
    actor.stop(0);
    actor.setRoot(at, yaw);
    const away = Math.atan2(at[0] - carState.position[0], at[2] - carState.position[2]);
    let t = 0, pos = [...at], heading = yaw;
    const person = { puppet, label, done: false, update(dt) {
      t += dt;
      if (behaviour === 'flee') {
        if (t < 0.7) { heading += (Math.atan2(carState.position[0] - at[0], carState.position[2] - at[2]) - heading) * Math.min(1, dt * 8); actor.steer(pos, heading, 0); }
        else if (t < 4.2) {
          heading += (away - heading) * Math.min(1, dt * 7);
          const v = Math.min(4.6, (t - 0.7) * 6);
          pos[0] += Math.sin(heading) * v * dt; pos[2] += Math.cos(heading) * v * dt;
          pos[0] = Math.max(-11, pos[0]);
          actor.steer(pos, heading, v);
        } else actor.steer(pos, heading, 0);
      } else if (behaviour === 'walk') {
        // walk off to the pavement on the driver's side, then stand
        const goal = Math.atan2(-8.6 - pos[0], 1.5);
        heading += (goal - heading) * Math.min(1, dt * 4);
        const v = pos[0] > -8.6 && t > 0.3 ? Math.min(1.45, (t - 0.3) * 2) : 0;
        pos[0] += Math.sin(heading) * v * dt; pos[2] += Math.cos(heading) * v * dt;
        actor.steer(pos, heading, v);
      }
      actor.update(dt);
      drawFree(puppet);
    } };
    actors.push(person);
    return person;
  }

  function startDrive(seat, seatId) {
    const puppet = pool.take(1);
    if (!puppet) return null;
    puppet.actor.stop(0);
    puppet.actor.setFrame(carState.position, carState.quaternion);
    puppet.actor.play(ROLE_CLIPS[roleOf(seat)].idle, seat, { blend: 0.2 });
    const run = { puppet, seatId, t: 0, update(dt) {
      puppet.actor.setFrame(carState.position, carState.quaternion);
      puppet.actor.doorState.doorFraction = 0;
      puppet.actor.update(dt);
      drawFree(puppet);
    } };
    actors.push(run);
    return run;
  }

  /** Accelerate the car away along its heading (+Z), wheels turning. */
  function driveCar(dt, t) {
    const a = t < 0.7 ? 0 : 3.2;
    carState.speed = Math.min(11, carState.speed + a * dt);
    carState.position[2] += carState.speed * dt;
    carState.travelled += carState.speed * dt;
  }

  function begin(def) {
    // tear down what the last scene left behind
    active?.cancel?.();
    for (const a of actors.splice(0)) a.puppet.release();
    carState.position = [...CAR_START]; carState.quaternion = [0, 0, 0, 1]; carState.yaw = 0; carState.speed = 0; carState.travelled = 0;
    for (const d of Object.keys(doors)) setDoor(d, 0);
    placeCar();
    time = 0;
    const seat = anchorSeat(MODEL, def.seat), door = seat.data.door, st = { phase: 'start', driving: false, driveT: 0, notes: [] };
    const from = { position: def.from ?? [-7, 0, -3.4], yaw: def.from && def.from[0] > 0 ? -Math.PI / 2 : Math.PI / 2 };
    const doorKey = door;
    const state = () => ({ position: carState.position, quaternion: carState.quaternion });
    const run = { def, st, seat, door };

    if (def.theft) {
      // The game's pair clips drag the victim through the thief's shoulder. The scene hands out its two puppets from the pool, so
      // record them and, while the pull plays, slide the victim outward from the car side along the door's normal (a bump that
      // is back to zero when the pull ends), so the two bodies stay apart. The clips themselves are untouched.
      const taken = [];
      const spyPool = { get ready() { return pool.ready; }, take: look => { const p = pool.take(look); if (p) taken.push(p); return p; } };
      const scene2 = createNpcCarjack({ pool: spyPool, modelId: MODEL, seatId: def.seat, carState: state, from, thiefLook: 1, driverLook: 0,
        setDoor, doorFraction,
        onVictimLanded: (at, yaw) => { st.notes.push('victim up'); spawnPerson({ at, yaw, look: 0, behaviour: 'flee', label: 'victim' }); },
        onSeated: () => { st.notes.push('thief seated'); startDrive(seat, def.seat); st.driving = Boolean(def.drive); st.driveT = 0; st.phase = 'seated'; } });
      if (!scene2) throw new Error('The carjack scene could not start (no free puppets)');
      run.update = dt => {
        if (scene2 && !scene2.finished) {
          scene2.update(dt); st.phase = scene2.phase;
          if (scene2.phase === 'pull') {
            st.pullT = (st.pullT ?? 0) + dt;
            const [thiefP, victim] = taken, bump = Math.sin(Math.PI * Math.min(1, st.pullT / 4)), out = def.from && def.from[0] > 0 ? 1 : -1;
            // the thief steps back from the car side, the victim slides forward along it: the two bodies no longer share space
            if (thiefP?.busy) thiefP.character.root.position.x += out * THIEF_BACK * bump;
            if (victim?.busy) victim.character.root.position.z += VICTIM_NUDGE * bump;
          }
        }
        if (st.driving) { st.driveT += dt; driveCar(dt, st.driveT); st.phase = 'drive-off'; }
      };
      run.cancel = () => scene2.cancel();
      run.sub = () => scene2;
    } else if (def.exit) {
      const scene2 = createOccupantExit({ pool, modelId: MODEL, seatId: def.seat, carState: state, look: 0, delay: 1.6, setDoor, doorFraction,
        onLanded: (at, yaw) => { st.notes.push('landed'); spawnPerson({ at, yaw, look: 0, behaviour: 'walk', label: 'walker' }); } });
      if (!scene2) throw new Error('The exit scene could not start');
      run.update = dt => { if (!scene2.finished) { scene2.update(dt); st.phase = scene2.phase; } else st.phase = 'walking'; };
      run.cancel = () => scene2.cancel();
    } else if (def.enter) {
      const puppet = pool.take(1);
      const actor = puppet.actor;
      actor.stop(0);
      actor.setFrame(carState.position, carState.quaternion);
      actor.setRoot(from.position, from.yaw);
      const approach = toWorld({ position: carState.position, quaternion: carState.quaternion }, seat.point('approach', actor.doorState, [0, 0, 0]), [0, 0, 0]);
      approach[1] = 0;
      actor.walkTo(approach, seat.data.approachYaw);
      st.phase = 'approach';
      run.update = dt => {
        actor.setFrame(carState.position, carState.quaternion);
        actor.doorState.doorFraction = doorFraction(doorKey);
        if (st.phase === 'approach' && !actor.walking) {
          st.phase = 'enter';
          actor.play('enter', seat, { from: { position: actor.root.position, yaw: actor.root.yaw }, blend: 0.3, speed: ENTER_SPEED });
        }
        actor.update(dt);
        if (st.phase === 'enter' && actor.acting && !actor.done && actor.runner.clip?.curves?.door) setDoor(doorKey, actor.runner.curve('door', actor.doorState.doorFraction));
        if (st.phase === 'enter' && actor.done) { setDoor(doorKey, 0); st.phase = 'seated'; actor.play(ROLE_CLIPS[roleOf(seat)].idle, seat, { blend: 0.35 }); st.driveT = 0; }
        if (st.phase === 'seated') { st.driveT += dt; if (st.driveT > 0.6) { st.driving = true; st.phase = 'drive-off'; } }
        if (st.driving) { st.driveT += dt; driveCar(dt, st.driveT); }
        drawFree(puppet);
      };
      run.cancel = () => { puppet.release(); };
    }
    active = run;
    $('#scene-title').textContent = def.title;
    info.replaceChildren(h('h3', {}, def.title), h('p', {}, def.blurb),
      h('p', { class: 'muted small' }, def.theft ? 'Source: src/game/vehicles/car-scenes.js createNpcCarjack, car-actions.js (playPair, createPuppetPool), anchors from the vehicle\'s anchors.json. The reaction run and the drive-off are this page\'s stand-ins for the crime and pedestrian systems.'
        : def.exit ? 'Source: src/game/vehicles/car-scenes.js createOccupantExit; the walk-off is a stand-in for pedestrian locomotion.'
          : 'Source: src/game/vehicles/car-actions.js (createCarActor, the baked \'enter\' clip) as played by car-entry.js.'));
    history.replaceState(null, '', `#scene:${def.id}`);
  }

  let lastDef = SCENES[0];
  function select(id) {
    const def = SCENES.find(s => s.id === id) ?? SCENES[0];
    lastDef = def; list.value = def.id;
    begin(def);
    setCamera(def.seat === 'front-passenger' ? 'passenger' : camName === 'passenger' ? 'wide' : camName);
    viewer.invalidate();
  }

  viewer.onFrame = dt => {
    if (paused || !active) return;
    let left = Math.min(dt, 0.1) * rate;
    while (left > 1e-6) {
      const step = Math.min(left, 1 / 30);
      left -= step; time += step;
      try { active.update(step); } catch (error) { console.error(error); paused = true; break; }
      for (const a of actors) a.update(step);
    }
    placeCar();
    const done = active.st.driving && carState.position[2] > 34;
    if (done && loop.checked) select(lastDef.id);
    $('#scene-phase').textContent = `${active.st.phase}  ${time.toFixed(1)} s`;
    if (following) {
      const target = new THREE.Vector3(...carState.position); target.y += 1;
      controls.target.copy(target);
      camera.position.copy(target).add(followOffset);
    }
  };

  list.addEventListener('change', () => select(list.value));
  playBtn.addEventListener('click', () => { paused = !paused; playBtn.setAttribute('aria-pressed', String(paused)); playBtn.textContent = paused ? 'Play' : 'Pause'; });
  restartBtn.addEventListener('click', () => { paused = false; playBtn.textContent = 'Pause'; playBtn.setAttribute('aria-pressed', 'false'); select(lastDef.id); });
  speed.addEventListener('input', () => { rate = Number(speed.value); speedLabel.textContent = `${rate.toFixed(2)}x`; });

  const wanted = location.hash.startsWith('#scene:') ? location.hash.slice(7) : SCENES[0].id;
  select(wanted);
  setCamera(lastDef.seat === 'front-passenger' ? 'passenger' : 'wide');
  onReady?.();

  const api = {
    select, setCamera,
    pause(v = true) { paused = v; playBtn.textContent = paused ? 'Play' : 'Pause'; },
    state: () => ({ scene: lastDef.id, phase: active?.st.phase, t: time, notes: active?.st.notes ?? [], paused,
      thiefT: active?.sub?.()?.phase ?? null, car: [...carState.position] }),
    dispose() { pool.dispose(); viewer.dispose(); },
  };
  void yawQuat;
  return api;
}
