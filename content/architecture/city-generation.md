# City generation

The city is **seeded and deterministic**: `generateCity({ seed, expanded })` in `src/game/city/generate.js` (default seed 1704) returns the same blocks, lane graph and spawns every time, so saves, tests and replays line up. The [City design](city.html) page draws it live.

## Layers

1. **Grid core.** Six by six blocks (Ledger Heights, downtown) on a 48 m pitch: 12 m roads, 36 m islands, a 2.45 m sidewalk band. Each non-plaza block gets four plots with seeded footprint, height (a long-tailed distribution gives the occasional tower) and colour. The centre block is a plaza.
2. **Expansion** (`expanded.js`, `districts.js`). Two rings of district blocks: suburbs (Alderbank), docks (Brindle Quay), industrial (Cinderworks) and a park (Mallowmere Park), each with its own generator for houses, warehouses, containers, trees and props. Downtown buildings get a height boost. Landmarks are placed (the Ledger Needle tower, the Brindle Hoist crane, the Cinder Twins).
3. **Highway** (`highway.js`). An elevated ring road with ramps.
4. **Water** (`water/layout.js`): the bay, a canal, a pond, a lido and a fen subtract rectangles from the islands.
5. **Lane graph** (`lane-graph.js`): lanes with speed limits per class (local 8.3 m/s, feeder 11.1, arterial 13.9), junctions and spawn points; traffic, parking, buses and emergency vehicles all read this graph.
6. **Tiles** (`tile-stream.js`): blocks are grouped into 96 m tiles for streaming and one compound physics body each.
7. **World adapter** (`src/game/world`): puts the generated city into the GameSystems `world-layout` format (tiles and cells with canonical indices, per-tile seeds, a floating origin) so a bigger world can be sectioned.

## Dimensions live in one table

`src/game/city/scale.js` holds `CITY_SCALE.legacy` (what the generators read today) and `CITY_SCALE.real` (the sourced real-size target of lane R7: real street cross-sections, block faces of 90 x 120 m up to 200 x 300 m, storey heights, lots). See the comparison on the [City design](city.html) page and the [R7 report](#/research/R7_CITY_SCALE). Other research: [city_generation](#/research/city_generation), [W0 world design](#/W0_WORLD_DESIGN), [C2 districts](#/C2_DISTRICTS_NOTES).
