# Architecture overview

OpenCity is an original open-world action game. This overview describes its **web version**, which gets maintenance only. The version being developed is the [Bevy version](bevy.html); the [Unity version](unity.html) is paused.

The web version runs in the browser (desktop first, WebXR kept possible). It is a thin game on top of reusable kits.

## The stack

| Layer | What | Where |
|---|---|---|
| Renderer | three.js 0.170, WebGL, four runtime quality tiers | `src/game`, `src/game/quality.js` |
| Physics | Jolt (wasm) by default, cannon-es as the fallback, behind one adapter interface | `src/game/physics.js`, `src/vendor/extensions/adapters` |
| Kits | 41 GameSystems extensions: vehicle, weapons, avatar, water, weather, transit, buildings, ... | `src/vendor/extensions` (read-only copies) |
| Game systems | traffic, wanted level, crime, population, scheduler: reusable by design, not yet promoted | `src/systems` |
| Game glue | city generation, HUD, missions, shops, radio, input, camera | `src/game` |
| Assets | GLBs and audio, all with a recorded licence | `public/`, synced assets |
| Tests | `node --test` unit tests, real-GPU browser smokes run through the GPU farm | `tests/`, `scripts/` |

## Principles

- **Reuse, do not rewrite.** A reusable system is written once in GameSystems and copied in by `npm run sync`, which records the commit and the sha256 of every file in `vendor.lock.json`. Edits made in the game are ported upstream, never left as forks. See [Systems and kits](#/architecture/systems-and-kits).
- **Quality tiers everywhere.** Every system is cheap and has switchable realism: HIGH, MEDIUM, LOW, MINIMAL, with per-tier budgets. See [Quality tiers](#/architecture/quality-tiers).
- **Verify as the player.** A feature is done when it has been driven with real input and photographed from the chase camera on every tier, on a real GPU. See [GPU test farm](#/architecture/gpu-farm).
- **Original content.** City, characters, vehicles, weapons and names are original. Only commercially safe licences (CC0, MIT, Apache-2.0, CC-BY with credit) are accepted; see [Credits](credits.html).
- **Milestones.** Features ship in numbered milestones on `milestone/<ver>` branches; fixes land on the oldest milestone with the bug and merge forward. See [MILESTONES](#/MILESTONES).

## How the pieces connect

```
 input -> player / vehicles --fixed 120 Hz--> physics (Jolt)
              |                                   |
   traffic, pedestrians, police, transit  <-- city tiles (streamed in and out)
              |                                   |
          render (three.js, tier budgets, LOD, instancing)  -->  canvas
```

Read next: [the game loop](#/architecture/game-loop), [how the city is generated](#/architecture/city-generation), [streaming and level of detail](#/architecture/streaming-lod). The long-form plan is in [PLAN](#/PLAN) and the review of where things stand in [PROJECT_REVIEW_2026-12](#/PROJECT_REVIEW_2026-12).
