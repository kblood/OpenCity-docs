# OpenCity-docs

The public showcase and documentation site for [OpenCity](https://github.com/kblood/OpenCity): live viewers (animations and scripted scenes, how the animation system works, animals, weapons with a usage demo each, vehicles, radio, city design), the design documents, and credits. Live at <https://www.dionysus.dk/webxr/OpenCity/docs/>.

OpenCity exists in three versions: **Bevy** (active, the game being developed), **web** (maintenance only) and **Unity** (paused). For every new Bevy owner build, add an entry to `content/builds.json` (see `content/site.md`).

The site is built from a **pinned OpenCity commit** (`opencity.lock.json`), the way OpenCity pins GameSystems. Pages import the game's own modules and read its data; the design documents are OpenCity's `docs/**` rendered from the pinned copy. MIT licence.

Needs Node 22.18 or newer (OpenCity's vendor restore step reads TypeScript sources directly).

```
npm ci
npm run fetch-opencity     # pinned OpenCity commit + its vendored kits into ./opencity
npm run dev                # or: npm run build  (-> dist/)
npm run bump-opencity      # move the pin to OpenCity master, then commit opencity.lock.json
```

`OPENCITY_DIR=<path>` uses an existing synced OpenCity checkout instead. `deploy/` has the updater and systemd units for the hosting machine (see `content/site.md`).
