# About this site

This is the OpenCity showcase and documentation site. It lives in its own repository, [OpenCity-docs](https://github.com/kblood/OpenCity-docs), and shows the game as it is at one **pinned OpenCity commit** (named in the footer of every page and in `opencity.lock.json`).

Everything the pages show comes from that commit: the viewers import the game's own modules (the car-action code, the radio, the fauna simulation, the city generator), the data tables are read from the game's data files, and the design documents under "Docs" are the markdown in OpenCity's `docs/` folder. The architecture overviews and this page are written in the docs repository.

## The other versions

The pages "Versions of the game", "Unity version" and "Bevy version" are written in this repository, not generated from those repositories. The commits they describe are in `versions.lock.json`, next to the OpenCity pin. To refresh: run `npm run bump-versions`, read the changes behind the printed compare links, update `src/pages/versions.js`, `unity.js` and `bevy.js`, then commit. Only features on main are described as part of a version; work on branches is marked as such.

**For every new Bevy owner build**, as a fixed step: add one entry at the top of `content/builds.json` (`n`, `date`, `commit`, `news`, a `new` list of three to five items, and from build 27 `milestone`), and check `content/roadmap.json` against the plan in the game's `docs/ROADMAP.md`. The build of the site stops if the pinned Bevy commit has no entry.

## Pages

Home (the newest Bevy build, the status of the three versions, the plan, and the web version), Bevy, Plan and builds (milestones and the Bevy build history), Animations (scripted multi-actor car scenes, including the car theft), How animation works (state machine and layer diagram plus live blend, layer, additive, transition and IK demos on the game's animation kit), Animals (the fauna simulation), Weapons (catalogue, stats, sound, a usage demo per weapon on the weapon-pose layer, and each weapon's animation clip set), Vehicles (with the levels of detail and the player-car fix), Public transport (the city bus, stops, routes and a map of the real-city network), Shops and robbery (how a hold-up plays on master today), Radio (the game's own radio code), City (the generated legacy map and the real-scale `?world=real` city with its far skyline), Docs (the design documents, searchable), Systems and Credits.

The weapon demos show the animation, sound and aim of each weapon class. The target dummy, muzzle flash, tracer, hit sparks and the grenade blast are drawn by this site; the game's damage, vehicle and explosion code is not loaded there. Fists, shooting vehicles and the explosion chain are not shown yet.

The site documents what is on OpenCity master at the pinned commit. Work still on lanes (further performance and far-field passes) is deliberately left out until it merges.

## Building

```
npm ci
npm run fetch-opencity     # fetch the pinned OpenCity commit and its vendored kits into ./opencity
npm run build              # writes ./dist
npm run dev                # local development server
```

`OPENCITY_DIR=<path>` points the build at an existing, synced OpenCity checkout instead of fetching one. `npm run bump-opencity` moves the pin to the current OpenCity master.

The site is built with relative URLs only, so it can be served from any sub-path (the public copy is under `/webxr/OpenCity/docs/`).

## Updating

A small script on the hosting machine pulls this repository on a timer, and rebuilds when either the docs commit or the pinned OpenCity commit changed. See `deploy/` in the repository. An optional, off-by-default daily bump follows OpenCity master without changing the pin in git.

Milestone-specific documentation (`docs/m/<ver>/`, built from a milestone tag) is left for later.
