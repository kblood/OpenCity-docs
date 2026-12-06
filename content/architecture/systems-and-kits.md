# Systems and kits

## Three levels of reuse

1. **GameSystems extensions** (`github.com/kblood/GameSystems`, MIT): engine-free, tested kits such as `vehicle`, `vehicle-dynamics`, `vehicle-damage`, `weapons`, `gunshot-audio`, `avatar`, `character-cc`, `humanoid`, `anim-graph`, `water`, `weather`, `transit`, `buildings`, `world-layout`. Each folder has a README with its contract and imports nothing outside itself except named sibling kits. Three.js and loaders are passed in.
2. **`src/systems`**: traffic, wanted level, crime, population and the simulation scheduler. Written to the same contract and kept in the game until they are promoted upstream.
3. **`src/game`**: the glue that is specific to this game (city layout, HUD, missions, shops).

## How a kit gets into the game

`tools/sync.mjs` copies the committed files of GameSystems `main` into `src/vendor/extensions/<name>/`, writes a `SYNCED.json` per kit and updates `vendor.lock.json` with the commit and sha256 of every file. The vendored copy is git-ignored: a clean clone runs `node tools/fetch-vendor.mjs`, which fetches the locked commits from GitHub (a shallow, sparse checkout) and refuses to finish unless every hash matches. CI runs the same check.

Rules that follow from this:

- Never edit `src/vendor`. A fix goes upstream into GameSystems, then `npm run sync`.
- A project-local improvement is generalised and ported back into the kit ("standalone systems").
- Each milestone pins its own GameSystems commit; GameSystems itself has no milestone branches.

## Character Creator and the Creature Kit

- `character-cc` is a snapshot of [CharacterCreator](https://github.com/kblood/CharacterCreator) (MIT commit) built on MakeHuman CC0 assets: body morphs, hair, clothing, wardrobe slots.
- Cats and dogs are baked at sync time from [creature-kit](https://github.com/kblood/creature-kit) (`tools/animals-bake.mjs`): procedural, measured-breed bodies with vertex colours, 32 bones, three LODs of 8000, 3000 and 1000 triangles, and clips idle, idle-happy, idle-alert, idle-fear, walk, walk-happy, walk-fear, run, sit, lie and eat. The Creature Kit's own labs are in the Universe Atlas: [creature lab](https://www.dionysus.dk/webxr/IWSDK/universe-atlas/creature-lab.html) and [animal lab](https://www.dionysus.dk/webxr/IWSDK/universe-atlas/animal-lab/).

The full, generated list of kits with their descriptions is on the [Systems and kits](systems.html) page. Design background: [PLAN](#/PLAN) and [LICENSE-NOTES](#/LICENSE-NOTES).
