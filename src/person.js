// The person in the animal sandbox: the real CharacterCreator avatar on the game's anim-graph, played by the same clips the game
// uses (idle, walk, run, walk_back and the landing crouch for kneeling). Built the way createCarActor builds an actor.
import * as AG from '@repo/src/vendor/extensions/anim-graph/index.js';
import { prepareRig } from '@repo/src/vendor/extensions/avatar/rigdata.js';
import { CLIPS, makeContext } from '@repo/src/vendor/extensions/avatar/clips.js';
import { ccCharacters } from '@repo/src/vendor/extensions/character-cc/index.js';
import { PLAYER_PRESETS } from '@repo/src/game/people/appearance.js';

export async function createPerson({ assetsURL, scene }) {
  const provider = ccCharacters({ assetsURL, quality: 'low' });
  const character = await provider.create({ options: PLAYER_PRESETS.default });
  if (character.ready) await character.ready;
  scene.add(character.root);
  const rig = prepareRig(character.restHeads());
  const skel = AG.createSkeleton(rig);
  const ctx = makeContext(rig);
  const clip = name => AG.fromAvatarClip(CLIPS[name], ctx, { skeleton: skel });
  const idle = clip('idle'), walk = clip('walk'), run = clip('run');
  const move = AG.blend1D({ samples: [{ clip: idle, at: 0 }, { clip: walk, at: walk.speed }, { clip: run, at: run.speed }], param: 'speed', matchSpeed: true, maxRate: 2.4 });
  const sm = AG.createStateMachine({ params: { speed: 0 }, initial: 'move', transitions: [],
    states: { move: { node: move }, back: { node: AG.clipNode(clip('walk_back')) }, kneel: { node: AG.clipNode(clip('land')) } } });
  const animator = AG.createAnimator({ skeleton: skel, stateMachine: sm, tier: 'MEDIUM' });
  const binding = AG.bindCharacter(character);
  let state = 'move', kneelT = 0;
  const KNEEL_HOLD = 0.5;  // seconds into the crouch clip where the pose is held
  const Q = [0, 0, 0, 1], P = [0, 0, 0];
  return {
    root: character.root,
    /** mode: 'still' | 'walk' | 'run' | 'back'; speed in m/s (positive). */
    update(dt, mode, crouch, speed, x, z, yaw) {
      const want = crouch ? 'kneel' : mode === 'back' ? 'back' : 'move';
      if (want !== state) { sm.play(want, { mode: 'crossfade', blend: 0.25 }); state = want; kneelT = 0; }
      sm.set('speed', speed);
      if (state === 'kneel') { kneelT += dt; if (kneelT < KNEEL_HOLD) animator.update(dt); } else animator.update(dt);
      AG.qyaw(Q, 0, yaw);
      P[0] = x; P[1] = 0; P[2] = z;
      binding.apply(animator.pose); binding.place(P, Q, animator.pose);
    },
    dispose() { scene.remove(character.root); character.dispose?.(); },
  };
}
