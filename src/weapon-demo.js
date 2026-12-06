// Weapon usage demos: a character uses one weapon with the game's own layers.
//   body, grip IK, aim, recoil, reload, draw and holster, melee swings and block   GameSystems weapon-pose kit (the same
//                                       layer the game's player and officers use, src/game/combat/weapon-pose.js)
//   grenade flight                      src/game/combat/throwables.js stepProjectile and throwVelocity
//   weapon stats (rate, reload, spread) the weapon catalog
// Muzzle flash, tracer, impact sparks, the target dummy's flinch and the blast are drawn by this site: the game's world
// (damage resolution, vehicles, physics) is not loaded here. Lazy: this module is imported on first use and disposed on switch.
import { h, $, url, fmt } from './common.js';
import { fitDistance } from './camera-fit.js';
import { createViewer, loadGLB, disposeObject } from './viewer.js';
import * as AG from '@repo/src/vendor/extensions/anim-graph/index.js';
import { prepareRig } from '@repo/src/vendor/extensions/avatar/rigdata.js';
import { CLIPS, makeContext } from '@repo/src/vendor/extensions/avatar/clips.js';
import { ccCharacters } from '@repo/src/vendor/extensions/character-cc/index.js';
import { PLAYER_PRESETS } from '@repo/src/game/people/appearance.js';
import { createWeaponPose, weaponDescriptor } from '@repo/src/vendor/extensions/weapon-pose/index.js';
import { CLASSES, CLASS_ALIASES, RELOADS, classOf } from '@repo/src/vendor/extensions/weapon-pose/classes.js';
import { stepProjectile, throwVelocity } from '@repo/src/game/combat/throwables.js';


/** The side and top cameras fit the whole action (thrower, target and blast) to the viewport, pulling back on portrait screens. */
const camerasFor = (d, extra = 0, fov = 36, aspect = 1.6) => {
  const z0 = -0.9, z1 = d + extra + 0.6, mid = (z0 + z1) / 2, hw = (z1 - z0) / 2;
  const sideD = fitDistance(hw, d > 8 ? 1.9 : 1.3, fov, aspect);
  const topH = fitDistance(Math.max(hw, 1.5), 1.5, fov, aspect);
  return {
    side: { label: 'Side', pos: [Math.max(sideD, 3.2), (d > 3 ? 1.6 : 1.5) + sideD * 0.08, mid], target: [0, 1.0, mid] },
    shoulder: { label: 'Over the shoulder', pos: [-0.75, 1.75, -1.7], target: [0, 1.35, Math.max(d, 3)] },
    front: { label: 'Front', pos: [1.5, 1.6, d > 3 ? d * 0.5 + 2.2 : 3.4], target: [0, 1.2, d > 3 ? 0.4 : 0.3] },
    close: { label: 'Close', pos: [1.5, 1.4, 1.5], target: [0, 1.25, 0.45] },
    top: { label: 'Top down', pos: [0.3, topH + 1, mid], target: [0, 0, mid] },
  };
};


/** The pose class for a catalog entry: an explicit animClass, else the catalog class, else (for the coarse melee-blade / melee-blunt
 *  classes) the kit's own families by size: short blades use the knife set, long blades the sword set, blunt weapons the bat set. */
export function poseClassOf(w) {
  const direct = classOf(w.animClass ?? w.class);
  if (direct) return direct;
  if (w.class === 'melee-blade') return (w.melee?.length ?? w.dimensions?.length ?? 0.5) < 0.35 ? 'knife' : 'sword';
  if (w.class === 'melee-blunt') return w.id === 'crowbar' ? 'sword' : 'bat';
  return 'pistol';
}

/** Which clips a weapon has, and which of them the pose class shares with every weapon of that class. */
export function clipsFor(w) {
  const cls = poseClassOf(w), C = CLASSES[cls], melee = Boolean(C.melee);
  const shared = `shared: every ${cls}-class weapon`;
  const rows = [];
  rows.push({ id: 'draw', label: 'Draw', kind: 'shared', note: `${shared}; ${fmt(C.draw)} s from ${C.holster}` });
  rows.push({ id: 'hold', label: melee ? 'Guard' : 'Hold (low ready)', kind: 'shared', note: shared });
  if (!melee) {
    rows.push({ id: 'hip', label: 'Hip aim', kind: 'shared', note: shared });
    rows.push({ id: 'ads', label: 'Aim down sights', kind: 'specific', note: 'sights come from this weapon\'s attach_sight sockets' });
    rows.push({ id: 'fire', label: 'Fire (recoil)', kind: 'specific', note: C.recoil ? `${shared} sets the kick; rate ${w.firearm?.rpm ?? '-'} rpm and spread are this weapon\'s` : shared });
    rows.push({ id: 'reload', label: 'Reload', kind: 'specific', note: `keys shared by ${cls}; takes ${fmt(w.firearm?.reload ?? 1.5)} s on this weapon` });
    if (RELOADS[cls]?.empty) rows.push({ id: 'reloadEmpty', label: 'Reload (empty, with rack)', kind: 'specific', note: `adds the ${cls === 'pistol' ? 'slide' : 'charging handle'} rack` });
  } else {
    for (const kind of Object.keys(C.swings ?? {})) rows.push({ id: `swing:${kind}`, label: `Swing: ${kind}`, kind: 'shared', note: `${shared}; paced by this weapon's mass (${fmt(w.dimensions.mass)} kg)` });
    if (C.block) rows.push({ id: 'block', label: 'Block', kind: 'shared', note: shared });
  }
  rows.push({ id: 'holster', label: 'Holster', kind: 'shared', note: `${shared}; ${fmt(C.stow)} s` });
  return { cls, melee, rows, throwable: Boolean(w.throwable) };
}

/** Mount the usage demo for one weapon into `host`. Resolves to { dispose, api }. */
export async function mountWeaponDemo(host, w, { playSound } = {}) {
  const { cls, melee, rows, throwable } = clipsFor(w);
  const C = CLASSES[cls];
  const swingKinds = Object.keys(C.swings ?? {});

  const dummyDistance = throwable ? 9.5 : melee ? 0.75 + (w.melee?.reach ?? 0.4) * 0.55 + (w.melee?.length ?? 0.4) * 0.4 : 6;
  const blastExtra = throwable ? Math.min(w.throwable.radius ?? 5, 4.5) : 0;
  let CAMERAS = camerasFor(dummyDistance, blastExtra);
  const camButtons = Object.entries(CAMERAS).map(([id, c]) => h('button', { 'data-cam': id, onclick: () => setCamera(id) }, c.label));
  const playBtn = h('button', { id: 'wd-play', onclick: () => setPaused(!paused) }, 'Pause');
  const restartBtn = h('button', { id: 'wd-restart', onclick: () => restart() }, 'Restart');
  const slow = h('input', { id: 'wd-speed', type: 'range', min: '0.1', max: '1.5', step: '0.05', value: '1', 'aria-label': 'Playback speed', oninput: () => { rate = Number(slow.value); slowOut.textContent = `${rate.toFixed(2)}x`; } });
  const slowOut = h('span', { class: 'val' }, '1.00x');
  const soundBox = h('input', { id: 'wd-sound', type: 'checkbox', checked: true });
  const hud = h('div', { class: 'hud' }, h('span', { id: 'wd-title' }, w.name), h('span', { id: 'wd-phase' }));
  const loading = h('div', { class: 'loading' }, 'Loading the character and the weapon...');
  const vp = h('div', { class: 'viewport', id: 'wd-vp' }, hud, loading);
  const list = h('div', { class: 'clips', id: 'wd-clips' }, rows.map(r => h('button', { class: `clip ${r.kind}`, 'data-clip': r.id, onclick: () => manual(r.id) },
    h('b', {}, r.label), h('span', { class: 'tag' }, r.kind === 'shared' ? 'shared' : 'this weapon'), h('small', {}, r.note))));
  host.replaceChildren(
    h('p', { class: 'muted' }, throwable
      ? 'A character draws the grenade, winds up and throws it with the weapon-pose layer. The arc and bounces are the game\'s own throwable code (stepProjectile, throwVelocity); the fuse and radius are this weapon\'s. The blast, the knock-back and the dummies are drawn by this site, the game\'s explosion and physics are not loaded here.'
      : melee
        ? 'A character draws the weapon, holds a guard, swings every swing the pose class has, blocks, and holsters, driven by the game\'s weapon-pose layer. The target dummy is drawn by this site and flinches on the layer\'s contact window.'
        : 'A character draws, aims, fires, reloads and holsters with the game\'s weapon-pose layer: grip IK on both hands, the sights on the eye line, recoil, and the keyed reload. Fire rate, spread and reload time are this weapon\'s catalog values. Flash, tracer and impact sparks are drawn by this site; damage resolution and vehicles are not loaded here.'),
    h('div', { class: 'toolbar' }, playBtn, restartBtn, h('label', {}, 'Speed ', slow, slowOut), h('label', {}, soundBox, 'Sound')),
    h('div', { class: 'toolbar', role: 'group', 'aria-label': 'Camera presets' }, h('span', { class: 'muted small' }, 'Camera'), camButtons),
    vp,
    h('h3', {}, 'Animation set'),
    h('p', { class: 'muted small' }, 'Click a clip to play it on its own; Restart goes back to the full scene. "shared" clips come from the pose class and are the same for every weapon of the class; "this weapon" clips depend on its own sockets or catalog values.'),
    list);

  const viewer = createViewer(vp, { exposure: 1.05, fov: 36 });
  const { THREE, scene, camera, controls } = viewer;
  controls.maxPolarAngle = Math.PI * 0.49;
  scene.background = new THREE.Color('#1a2430');

  // ---- the character and its weapon-pose layer
  const provider = ccCharacters({ assetsURL: url('models/avatar/'), quality: 'low' });
  const [character, gltf] = await Promise.all([
    provider.create({ options: PLAYER_PRESETS.default }).then(async c => { if (c.ready) await c.ready; return c; }),
    loadGLB(url(`models/weapons/${w.model}`)),
  ]);
  loading.hidden = true;
  scene.add(character.root);
  const rig = prepareRig(character.restHeads());
  const skel = AG.createSkeleton(rig);
  const idleNode = AG.clipNode(AG.fromAvatarClip(CLIPS.idle, makeContext(rig), { skeleton: skel }));
  const base = AG.createPose();
  const binding = AG.bindCharacter(character);
  const wp = createWeaponPose(rig, { tier: 'HIGH', seed: 7, tune: { rifle: { ads: { drop: -0.045 } } } });

  const weaponModel = gltf.scene;
  weaponModel.traverse(o => { if (o.isMesh) o.castShadow = false; });
  character.root.add(weaponModel);
  // sockets: the model's attach_* nodes in the weapon frame, like the game reads them
  weaponModel.updateWorldMatrix(true, true);
  const inv = weaponModel.matrixWorld.clone().invert();
  const sockets = {};
  weaponModel.traverse(o => {
    if (!o.name.startsWith('attach_')) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    sockets[o.name] = [p.x, p.y, p.z];   // positions only, like the game's VIEW_SOCKETS: the class hand frames fit the grips
  });
  const entry = { id: w.id, animClass: poseClassOf(w), class: w.class, hands: w.hands, holster: w.holster, dimensions: w.dimensions,
    reload: w.firearm?.reload, firearm: w.firearm ? { reload: w.firearm.reload } : undefined };
  const descriptor = weaponDescriptor(entry, sockets);

  // ---- the target
  const dummy = new THREE.Group();
  const dummyBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.8, 4, 12), new THREE.MeshStandardMaterial({ color: '#b04a3e', roughness: 0.8 }));
  dummyBody.position.y = 0.95;
  const dummyHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({ color: '#c9a58a', roughness: 0.7 }));
  dummyHead.position.y = 1.7;
  dummy.add(dummyBody, dummyHead);
  scene.add(dummy);
  dummy.position.set(0, 0, dummyDistance);
  const flinch = { x: 0, vx: 0, z: 0, vz: 0, kx: 0, vkx: 0 };
  const hit = (strength = 1, knock = 0) => { flinch.vx -= 5 * strength; flinch.vz += (Math.random() - 0.5) * 2 * strength; flinch.vkx += knock; };

  const ground = new THREE.Mesh(new THREE.CircleGeometry(18, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#33414f', roughness: 1 }));
  scene.add(ground);
  const light = scene.children.find(c => c.isDirectionalLight);
  void light;

  // ---- effects drawn by the site
  const fx = [];
  const flashMat = () => new THREE.MeshBasicMaterial({ color: '#ffd37a', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const flashLight = new THREE.PointLight('#ffb25a', 0, 4); scene.add(flashLight);
  function addFx(mesh, life, update) { scene.add(mesh); fx.push({ mesh, life, t: 0, update }); }
  function muzzleFlash(pos, dir) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 8, 1, true).rotateX(-Math.PI / 2), flashMat());
    m.position.copy(pos).addScaledVector(dir, 0.14); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    flashLight.position.copy(pos); flashLight.intensity = 6;
    addFx(m, 0.09, (f, u) => { f.mesh.material.opacity = 1 - u; flashLight.intensity = 6 * (1 - u); });
  }
  function tracer(from, to) {
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ffe6a8', transparent: true, opacity: 0.9 }));
    addFx(line, 0.12, (f, u) => { f.mesh.material.opacity = 0.9 * (1 - u); });
  }
  function spark(pos, size = 1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.06 * size, 8, 6), flashMat());
    m.position.copy(pos);
    addFx(m, 0.18, (f, u) => { f.mesh.scale.setScalar(1 + u * 3); f.mesh.material.opacity = 1 - u; });
  }
  function blast(pos, radius) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    ball.position.copy(pos); ball.position.y = Math.max(0.3, pos.y);
    addFx(ball, 0.7, (f, u) => { f.mesh.scale.setScalar(0.4 + u * radius * 0.35); f.mesh.material.opacity = 0.9 * (1 - u) ** 1.5; flashLight.position.copy(pos); flashLight.intensity = 30 * (1 - u); flashLight.distance = radius * 3; });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.set(pos.x, 0.05, pos.z);
    addFx(ring, 0.9, (f, u) => { f.mesh.scale.setScalar(0.5 + u * radius); f.mesh.material.opacity = 0.6 * (1 - u); });
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: '#2b2f33' }));
      d.position.copy(pos); const v = new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6);
      addFx(d, 1.1, (f, u, dt) => { v.y -= 9.8 * dt; f.mesh.position.addScaledVector(v, dt); f.mesh.position.y = Math.max(0.05, f.mesh.position.y); f.mesh.material.opacity = 1; });
    }
  }

  // ---- the scene script
  const AIM = [0, 1.4, dummyDistance];
  const aimOffsetFor = () => [AIM[0], AIM[1], AIM[2]];
  let paused = false, rate = 1, time = 0, phase = 'start', phaseT = 0, token = 0;
  let mode = 'carry', aimInput = null, trigger = false, blockIn = 0, manualMode = false;
  const nextShot = { t: 0, left: 0 };
  const interval = w.firearm?.interval ?? 0.2;
  const shots = melee || throwable ? 0 : Math.min(w.firearm?.capacity ?? 6, Math.max(2, Math.round(1.1 / interval)), 6);
  const grenade = { live: null, mesh: null };
  const tmpP = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  let swingIndex = 0, hitDone = false, status = '';
  const counters = { shots: 0, hits: 0, reloads: 0, swings: 0, blasts: 0 };

  function reset() {
    wp.select(null);
    wp.update(base, { mode: 'carry' }, 0.5);
    mode = 'carry'; aimInput = null; trigger = false; blockIn = 0;
    phase = 'start'; phaseT = 0; nextShot.left = 0; swingIndex = 0; hitDone = false; manualMode = false;
    if (grenade.mesh) { scene.remove(grenade.mesh); grenade.mesh = null; grenade.live = null; }
    dummy.visible = true; dummy.position.set(0, 0, dummyDistance); dummy.rotation.set(0, 0, 0);
    Object.assign(flinch, { x: 0, vx: 0, z: 0, vz: 0, kx: 0, vkx: 0 });
    list.querySelectorAll('button').forEach(b => b.removeAttribute('aria-pressed'));
  }
  function restart() { reset(); time = 0; setPaused(false); }
  function go(next) { phase = next; phaseT = 0; }

  function shoot() {
    const o = wp.out;
    wp.fire();
    counters.shots++;
    tmpP.fromArray(o.muzzle.position).applyMatrix4(character.root.matrixWorld);
    tmpD.fromArray(o.muzzle.direction).transformDirection(character.root.matrixWorld);
    muzzleFlash(tmpP, tmpD.clone());
    const spread = (w.firearm?.spreadAim ?? 0.002) * 6;
    const to = new THREE.Vector3(AIM[0] + (Math.random() - 0.5) * spread * dummyDistance, AIM[1] + (Math.random() - 0.5) * spread * dummyDistance, dummy.position.z - 0.2);
    tracer(tmpP.clone(), to);
    spark(to, 1.4); counters.hits++; hit(0.6 + (w.firearm?.impulse ?? 3) * 0.05);
    if (soundBox.checked && w.sound && playSound) playSound(w.sound).catch(() => {});
  }

  function stepScript(dt) {
    phaseT += dt;
    const o = wp.out;
    if (manualMode) return;
    switch (phase) {
      case 'start': wp.select(descriptor); go('draw'); break;
      case 'draw': if (o.ready && phaseT > 0.1) go(throwable ? 'windup' : melee ? 'guard' : 'aim'); break;
      // ---- firearms
      case 'aim': mode = 'ads'; aimInput = aimOffsetFor(); if (phaseT > 0.9) { go('fire'); nextShot.left = shots; nextShot.t = 0; } break;
      case 'fire':
        mode = 'ads'; trigger = true;
        nextShot.t -= dt;
        if (nextShot.t <= 0 && nextShot.left > 0) { shoot(); nextShot.left--; nextShot.t = Math.max(interval, 0.09); }
        if (nextShot.left === 0 && nextShot.t < -0.5) { trigger = false; go('reload'); }
        break;
      case 'reload':
        mode = 'carry'; aimInput = null; trigger = false;
        if (phaseT < 0.02) { wp.reload({ empty: counters.reloads % 2 === 1, duration: w.firearm?.reload ?? 1.5 }); counters.reloads++; }
        else if (!o.reloading && phaseT > 0.3) go('ready2');
        break;
      case 'ready2': mode = 'ads'; aimInput = aimOffsetFor(); if (phaseT > 0.8) go('holster'); break;
      // ---- melee
      case 'guard': mode = 'guard'; if (phaseT > 0.7) go('swing'); break;
      case 'swing':
        if (phaseT < 0.02) { hitDone = false; const kind = swingKinds[swingIndex % swingKinds.length]; wp.swing(kind); counters.swings++; }
        else if (o.swing.active) { if (o.swing.contact && !hitDone) { hitDone = true; tmpP.fromArray(o.muzzle.position).applyMatrix4(character.root.matrixWorld); spark(tmpP, 2); hit(2.2, 0.3); counters.hits++; } }
        else if (phaseT > 0.3) { swingIndex++; go(swingIndex >= swingKinds.length ? (C.block ? 'block' : 'holster') : 'guardPause'); }
        break;
      case 'guardPause': if (phaseT > 0.5) go('swing'); break;
      case 'block': blockIn = Math.min(1, phaseT * 4); if (phaseT > 1.3) { blockIn = 0; go('holster'); } break;
      // ---- thrown
      case 'windup':
        mode = 'guard';
        if (phaseT < 0.02) { hitDone = false; wp.swing(swingKinds[0]); counters.swings++; }
        if (o.swing.active && o.swing.u > 0.45 && !hitDone) { hitDone = true; release(); }
        else if (!o.swing.active && phaseT > 0.3) go(grenade.live ? 'flight' : 'holster');
        if (hitDone && grenade.live) go('flight');
        break;
      case 'flight': break;
      case 'holster':
        if (phaseT < 0.02) wp.select(null);
        if (phaseT > 0.4 && !o.holstering && o.weapon.state === 'none') go('done');
        break;
      case 'done': if (phaseT > 1.4) { reset(); } break;
    }
  }

  // ---- thrown grenade: the game's stepProjectile / throwVelocity over a flat ground
  function release() {
    weaponModel.visible = false;
    const mesh = weaponModel.clone(true); mesh.visible = true;
    tmpP.fromArray(wp.out.weapon.position).applyMatrix4(character.root.matrixWorld);
    mesh.position.copy(tmpP); mesh.quaternion.identity(); scene.add(mesh);
    const stats = w.throwable;
    grenade.mesh = mesh;
    grenade.live = { position: [tmpP.x, tmpP.y + 0.2, tmpP.z], velocity: throwVelocity([0, 0, 1], stats.throwSpeed * 0.62), resting: false, t: 0, fuse: stats.fuse, exploded: false };
    go('flight');
  }
  const raycast = (from, to) => {
    if (to[1] > 0.05) return null;
    const f = (from[1] - 0.05) / Math.max(1e-6, from[1] - to[1]);
    return { point: [from[0] + (to[0] - from[0]) * f, 0.05, from[2] + (to[2] - from[2]) * f], normal: [0, 1, 0], fraction: f };
  };
  function stepGrenade(dt) {
    const g = grenade.live; if (!g) return;
    g.t += dt;
    if (!g.exploded) {
      stepProjectile(g, dt, raycast);
      grenade.mesh.position.set(g.position[0], g.position[1], g.position[2]);
      grenade.mesh.rotation.x += dt * 9;
      if (g.t >= g.fuse) {
        g.exploded = true;
        scene.remove(grenade.mesh); grenade.mesh = null;
        const at = new THREE.Vector3(g.position[0], 0.3, g.position[2]);
        blast(at, w.throwable.radius);
        counters.blasts++;
        const d = Math.hypot(dummy.position.x - at.x, dummy.position.z - at.z);
        if (d < w.throwable.radius) { hit(4, 1 - d / w.throwable.radius); counters.hits++; }
        g.blastAt = d;
      }
    } else if (g.t > g.fuse + 2.2) { grenade.live = null; weaponModel.visible = true; go('holster'); }
  }

  function manual(id) {
    manualMode = true; trigger = false; blockIn = 0; aimInput = null; counters.reloads += 0;
    list.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.clip === id)));
    setPaused(false);
    const o = wp.out;
    if (id !== 'draw' && o.weapon.state === 'none') wp.select(descriptor);
    if (id === 'draw') { wp.select(null); wp.update(base, { mode: 'carry' }, 0.7); wp.select(descriptor); mode = 'carry'; }
    else if (id === 'hold') mode = melee ? 'guard' : 'carry';
    else if (id === 'hip') mode = 'hip';
    else if (id === 'ads') { mode = 'ads'; aimInput = aimOffsetFor(); }
    else if (id === 'fire') { mode = 'ads'; aimInput = aimOffsetFor(); trigger = true; setTimeout(() => { if (manualMode) shoot(); }, 150); setTimeout(() => { trigger = false; }, 300); }
    else if (id === 'reload') { mode = 'carry'; wp.reload({ empty: false, duration: w.firearm?.reload ?? 1.5 }); }
    else if (id === 'reloadEmpty') { mode = 'carry'; wp.reload({ empty: true, duration: w.firearm?.reload ?? 1.5 }); }
    else if (id === 'holster') wp.select(null);
    else if (id === 'block') { mode = 'guard'; blockIn = 1; }
    else if (id.startsWith('swing:')) { mode = 'guard'; hitDone = false; wp.swing(id.slice(6)); manualSwing = true; }
  }
  let manualSwing = false;

  function setPaused(v) { paused = v; playBtn.textContent = v ? 'Play' : 'Pause'; playBtn.setAttribute('aria-pressed', String(v)); }
  let followCam = null;
  let currentCam = 'side';
  function setCamera(name) {
    CAMERAS = camerasFor(dummyDistance, blastExtra, camera.fov, camera.aspect || 1.6);
    const c = CAMERAS[name]; if (!c) return;
    currentCam = name;
    camera.position.set(...c.pos); controls.target.set(...c.target); controls.update(); viewer.invalidate();
    camButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === name)));
  }
  setCamera('side');
  const fitObserver = new ResizeObserver(() => { if (!manualCam) setCamera(currentCam); });
  let manualCam = false;
  fitObserver.observe(vp);

  reset();
  viewer.onFrame = rawDt => {
    if (paused) return;
    const dt = Math.min(rawDt, 0.05) * rate;
    time += dt;
    stepScript(dt);
    stepGrenade(dt);
    if (manualMode && manualSwing && !wp.out.swing.active && wp.out.swing.contact === false) {
      /* a manual swing ends by itself */
    }
    if (manualMode && wp.out.swing.contact && !hitDone) { hitDone = true; tmpP.fromArray(wp.out.muzzle.position).applyMatrix4(character.root.matrixWorld); spark(tmpP, 2); hit(2.2, 0.3); }
    idleNode.advance(dt, {}); idleNode.evaluate(base);
    const out = wp.update(base, { mode, aim: aimInput, trigger, block: blockIn, running: false }, dt);
    binding.apply(out.flat);
    binding.place([0, 0, 0], [0, 0, 0, 1], out.flat);
    if (out.weapon.state !== 'none' && weaponModel.visible !== false) {
      weaponModel.visible = true;
      weaponModel.position.fromArray(out.weapon.position); weaponModel.quaternion.fromArray(out.weapon.quaternion);
    } else if (!grenade.live) weaponModel.visible = out.weapon.state !== 'none';
    // dummy springs
    const k = 60, d = 9;
    flinch.vx += (-flinch.x * k - flinch.vx * d) * dt; flinch.x += flinch.vx * dt;
    flinch.vz += (-flinch.z * k - flinch.vz * d) * dt; flinch.z += flinch.vz * dt;
    flinch.vkx += (-flinch.kx * 18 - flinch.vkx * 5) * dt; flinch.kx += flinch.vkx * dt;
    dummy.rotation.x = flinch.x * 0.1; dummy.rotation.z = flinch.z * 0.1;
    dummy.position.z = dummyDistance + flinch.kx * 1.5;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt;
      const u = Math.min(1, f.t / f.life);
      f.update?.(f, u, dt);
      if (f.t >= f.life) { scene.remove(f.mesh); f.mesh.geometry?.dispose(); f.mesh.material?.dispose?.(); fx.splice(i, 1); }
    }
    $('#wd-phase', host).textContent = `${manualMode ? 'single clip' : phase}  ${out.reloading ? `reload ${Math.round(out.reloadProgress * 100)}%` : ''}${out.swing.active ? ` swing ${out.swing.kind} ${Math.round(out.swing.u * 100)}%${out.swing.contact ? ' (contact)' : ''}` : ''}`;
  };

  const api = {
    setRate(r) { rate = r; slow.value = String(r); slowOut.textContent = `${r.toFixed(2)}x`; },
    wp, get phase() { return phase; }, get counters() { return counters; }, setCamera, setPaused, restart, manual, descriptor, sockets,
    state: () => ({ phase, manualMode, out: { ready: wp.out.ready, reloading: wp.out.reloading, reloadProgress: wp.out.reloadProgress, swing: { ...wp.out.swing }, weapon: wp.out.weapon.state },
      counters: { ...counters }, grenade: grenade.live && { t: grenade.live.t, y: grenade.live.position[1], z: grenade.live.position[2], resting: grenade.live.resting } }),
    waitPhase: name => phase === name,
    dispose() {
      fitObserver.disconnect();
      viewer.onFrame = null;
      for (const f of fx) { scene.remove(f.mesh); }
      fx.length = 0;
      disposeObject(character.root); disposeObject(dummy); disposeObject(weaponModel); disposeObject(ground);
      character.dispose?.();
      viewer.dispose();
      host.replaceChildren();
    },
  };
  void CLASS_ALIASES;
  return api;
}
