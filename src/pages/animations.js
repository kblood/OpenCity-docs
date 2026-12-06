import { chrome, $, h, getJSON, url, fmt, ready, fail } from '../common.js';
import { createViewer, disposeObject } from '../viewer.js';
// The game's own code: the CharacterCreator avatar, its procedural clips and animator, and the creature-kit animal loader.
import { ccCharacters } from '@repo/src/vendor/extensions/character-cc/index.js';
import { createAnimator } from '@repo/src/vendor/extensions/character-cc/vendor/cc/animation/animator.js';
import { CLIPS } from '@repo/src/vendor/extensions/avatar/clips.js';
import { SWIM_CLIPS } from '@repo/src/vendor/extensions/water/swim-clips.js';
import { PLAYER_PRESETS } from '@repo/src/game/people/appearance.js';
import { createAnimalModels } from '@repo/src/game/animals/models.js';

chrome('animations');
const app = $('#app');

try {
  const data = await getJSON('animations.json');
  const clips = { ...CLIPS, ...SWIM_CLIPS };
  const humanoidClips = data.humanoid;
  const hints = {
    idle: 'Standing idle: breathing and a weight shift, feet pinned.', walk: 'Walk cycle, phase-matched to stride length.', run: 'Run cycle.',
    idle_look: 'Idle with a look-around.', idle_breathe: 'Slow, deep breathing idle.', idle_fidget: 'Idle fidget.', walk_back: 'Backward walk.',
    strafe_left: 'Side step left.', strafe_right: 'Side step right.', jump: 'Standing jump (one shot).', fall: 'Airborne fall loop.', land: 'Landing recovery (one shot).',
  };
  app.replaceChildren(
    h('h1', {}, 'Animations'),
    h('div', { class: 'tabs', role: 'tablist' }, h('button', { id: 'tab-scenes', role: 'tab' }, 'Scripted scenes'), h('button', { id: 'tab-clips', role: 'tab' }, 'Single clips')),
    h('div', { id: 'pane-scenes' }),
    h('div', { id: 'pane-clips', hidden: true },
    h('p', { class: 'lede' }, 'Live playback of the clips the game ships. People are the CharacterCreator avatar driven by the game\'s procedural clip library and animator (no baked keyframes); cats and dogs play the clips baked into their creature-kit GLBs.'),
    h('div', { class: 'toolbar' }, h('label', {}, 'Subject ', h('select', { id: 'subject' })),
      h('label', {}, 'Speed ', h('input', { id: 'speed', type: 'range', min: '0.25', max: '2', step: '0.05', value: '1' }), h('span', { id: 'speedv' }, '1.00x')),
      h('button', { id: 'pause', 'aria-pressed': 'false' }, 'Pause'), h('label', {}, h('input', { id: 'repeat', type: 'checkbox', checked: true }), 'Repeat one-shots')),
    h('div', { class: 'stage' }, h('div', { class: 'picker', id: 'picker' }),
      h('div', {}, h('div', { class: 'viewport', id: 'vp' }, h('div', { class: 'hud' }, h('span', { id: 'vp-title' }), h('span', { id: 'vp-time' })), h('div', { class: 'loading', id: 'loading' }, 'Loading model...')),
        h('div', { class: 'panel', id: 'info' })))));

  async function initClips() {
  const subject = $('#subject');
  const optGroup = (label, items) => { const g = h('optgroup', { label }); items.forEach(([v, t]) => g.append(h('option', { value: v }, t))); subject.append(g); };
  optGroup('People', data.presets.map(p => [`person:${p.id}`, `Person: ${p.id} (${p.sex})`]));
  optGroup('Cats', data.animals.filter(a => a.kind === 'cat').map(a => [`animal:${a.id}`, a.label]));
  optGroup('Dogs', data.animals.filter(a => a.kind === 'dog').map(a => [`animal:${a.id}`, a.label]));

  const viewer = createViewer($('#vp'), { exposure: 1.05, fov: 34 });
  const animals = createAnimalModels({ baseURL: url('models/animals/'), prepare: async () => {} });
  let current = null; // { kind, clipNames, play(name), update(dt), dispose(), time() }
  let speed = 1, paused = false, token = 0, playing = null;
  const picker = $('#picker');

  viewer.onFrame = dt => {
    if (!current) return;
    if (!paused) current.update(dt);
    const t = current.time();
    $('#vp-time').textContent = t ? `${playing}  ${t.time.toFixed(2)} / ${t.duration.toFixed(2)} s${t.oneShot ? '  (one shot)' : ''}` : '';
    if (current.kind === 'person' && $('#repeat').checked && t && t.oneShot && !t.fading && current.finished()) current.play(playing);
  };

  function clipButton(name, group, subtitle) {
    return h('button', { 'data-clip': name, 'aria-pressed': 'false', onclick: () => play(name) }, name.replace(/_/g, ' '), subtitle ? h('small', {}, subtitle) : null);
  }
  function play(name) {
    playing = name;
    current?.play(name);
    for (const b of picker.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.clip === name));
    const hint = hints[name];
    $('#info').replaceChildren(h('h3', {}, name.replace(/_/g, ' ')), h('p', {}, hint ?? 'Clip from the game library.'));
  }

  async function loadPerson(id, mine) {
    const preset = PLAYER_PRESETS[id];
    const provider = ccCharacters({ assetsURL: url('models/avatar/'), quality: 'low' });
    const character = await provider.create({ options: preset });
    if (character.ready) await character.ready;
    if (mine !== token) { character.dispose?.(); return null; }
    const animator = createAnimator(character.humanoid, { clips, getBody: () => character.values });
    animator.setSpeed(speed);
    const group = new viewer.THREE.Group();
    group.add(character.root);
    animator.play('idle', { fade: 0 }); animator.update(0);
    return {
      kind: 'person', object: group, framing: 'front', dispose() { animator.dispose?.(); character.dispose?.(); },
      play: name => animator.play(name, { fade: 0.25 }), update: dt => animator.update(dt), setSpeed: s => animator.setSpeed(s),
      pause: () => {}, time: () => { const s = animator.state(); return s.clip ? { time: s.time, duration: (clips[s.clip]?.duration ?? 1) / s.speedScale, oneShot: s.oneShot, fading: s.fading } : null; },
      finished: () => { const s = animator.state(); return s.clip === 'idle' || !s.oneShot; },
      clipNames: humanoidClips,
    };
  }

  async function loadAnimal(id, mine) {
    const model = await animals.load(id);
    if (mine !== token) return null;
    const inst = animals.instance(model);
    inst.lods.forEach((lod, i) => { lod.visible = i === 0; });
    const names = Object.keys(model.clips);
    let active = null;
    const play = name => {
      const next = inst.actions[name]; if (!next) return;
      next.reset().setEffectiveWeight(1).fadeIn(0.2).play();
      if (active && active !== next) active.fadeOut(0.2);
      active = next;
    };
    return {
      kind: 'animal', object: inst.root, framing: 'three-quarter',
      dispose() { inst.mixer.stopAllAction(); inst.mixer.uncacheRoot(inst.root); },
      play, update: dt => inst.mixer.update(dt), setSpeed: s => { inst.mixer.timeScale = s; }, pause: () => {},
      time: () => active ? { time: active.time % active.getClip().duration, duration: active.getClip().duration, oneShot: false, fading: false } : null,
      finished: () => true, clipNames: names.map(n => ({ name: n, group: 'Baked clips', loop: true, duration: model.clips[n].duration })),
    };
  }

  async function select(value) {
    const mine = ++token;
    const [kind, id] = value.split(':');
    $('#loading').hidden = false;
    viewer.setModel(null);
    if (current) { current.dispose(); current = null; }
    try {
      const next = kind === 'person' ? await loadPerson(id, mine) : await loadAnimal(id, mine);
      if (!next) return;
      current = next;
      viewer.setModel(next.object, { framing: next.framing });
      if (next.kind === 'person') { // frame the whole standing body, not the clothing bounds only
        const c = viewer.controls.target; c.y = 0.9; viewer.camera.position.set(1.6, 1.3, 3.4);
        viewer.camera.near = 0.1; viewer.camera.far = 60; viewer.camera.updateProjectionMatrix(); viewer.controls.update();
      }
      next.setSpeed(speed);
      picker.replaceChildren();
      let last = null;
      for (const c of next.clipNames) {
        if (c.group !== last) { picker.append(h('div', { class: 'grp' }, c.group)); last = c.group; }
        picker.append(clipButton(c.name, c.group, `${c.loop ? 'loop' : 'one shot'}, ${fmt(c.duration, 1)} s`));
      }
      $('#vp-title').textContent = subject.selectedOptions[0].textContent;
      history.replaceState(null, '', `#${value}`);
      play(next.kind === 'person' ? 'walk' : (next.clipNames.find(n => n.name === 'walk') ? 'walk' : next.clipNames[0].name));
    } catch (error) { console.error(error); $('#info').textContent = `Failed to load: ${error.message}`; }
    if (mine === token) { $('#loading').hidden = true; ready({ subject: value }); }
  }

  subject.addEventListener('change', () => select(subject.value));
  $('#speed').addEventListener('input', e => { speed = Number(e.target.value); $('#speedv').textContent = `${speed.toFixed(2)}x`; current?.setSpeed(speed); });
  $('#pause').addEventListener('click', e => { paused = !paused; e.currentTarget.setAttribute('aria-pressed', String(paused)); e.currentTarget.textContent = paused ? 'Resume' : 'Pause'; });

  const start = location.hash.slice(1).startsWith('scene:') ? 'person:default' : (location.hash.slice(1) || 'person:default');
  subject.value = [...subject.options].some(o => o.value === start) ? start : 'person:default';
  await select(subject.value);
  window.__anim = { select, play, setSpeed: s => { speed = s; current?.setSpeed(s); } };
  void disposeObject;
  }

  let scenes = null, clipsStarted = false;
  async function show(tab) {
    $('#pane-scenes').hidden = tab !== 'scenes';
    $('#pane-clips').hidden = tab !== 'clips';
    for (const id of ['scenes', 'clips']) $('#tab-' + id).setAttribute('aria-selected', String(id === tab));
    if (tab === 'clips' && !clipsStarted) { clipsStarted = true; await initClips(); }
    if (tab === 'scenes' && !scenes) {
      $('#pane-scenes').append(h('p', { class: 'muted', id: 'scenes-wait' }, 'Loading the scene player...'));
      const { mountScenes } = await import('../scenes.js');
      scenes = await mountScenes($('#pane-scenes'));
      window.__scene = scenes;
    }
    if (tab === 'scenes') history.replaceState(null, '', location.hash.startsWith('#scene:') ? location.hash : '#scene:theft-driver');
    ready({ tab });
  }
  $('#tab-scenes').addEventListener('click', () => show('scenes').catch(e => fail(e, app)));
  $('#tab-clips').addEventListener('click', () => show('clips').catch(e => fail(e, app)));
  await show(location.hash && !location.hash.startsWith('#scene:') ? 'clips' : 'scenes');
} catch (error) { fail(error, app); }
