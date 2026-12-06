# Quality tiers

Every system has four runtime-switchable tiers, ordered to match the GameSystems host: **MINIMAL, LOW, MEDIUM, HIGH** (default MEDIUM; `?quality=high` or the settings menu). The target is that a Quest-class device stays possible, so cost is measured, not assumed.

## What a tier changes (`src/game/quality.js`)

| Tier | Draw distance | Facade detail | Roof detail | Shadows | Pixel ratio | Idle redraw | Pixel budget |
|---|---|---|---|---|---|---|---|
| MINIMAL | 56 m | off | off | off | 0.8 | none | 1.4 MP |
| LOW | 88 m | off | 38 m | off | 1.0 | none | 2.2 MP |
| MEDIUM | 135 m | 55 m | 66 m | on | 1.15 | 12 Hz | 3 MP |
| HIGH | 205 m | 106 m | 120 m | on | 1.6 | 12 Hz | uncapped |

The pixel budget caps the drawing buffer so a 4K window at MEDIUM and below does not shade several times the pixels of a 1080p one.

## Per-system budgets

Beyond the renderer, each system carries its own table, for example `TRAFFIC_QUALITY` (simulation rates and how many cars are drawn or physical), `COMBAT_QUALITY` (how many pedestrians, how much gore and smoke), the emergency response cap (4, 3, 2, 1 responders) and the character quality (`low` or `high` avatar, cloth and hair upgrades only when asked). The simulation scheduler time-slices updates per tier and distance.

## Why it works

- Budgets are numbers in a table, so a regression is a number that moved. The benchmark guard (`scripts/t6a-c-benchmark-guard.mjs`) compares frame time, draw calls and triangles per tier against recorded results.
- Cheap by default: an idle scene does not redraw, off-screen agents are not simulated at full rate, and far geometry drops to instanced or impostor forms. See [streaming and LOD](#/architecture/streaming-lod).

Measured results: [PG_GPU_RESULTS](#/PG_GPU_RESULTS), [A7_GRAPHICS_NOTES](#/A7_GRAPHICS_NOTES), [T6A_MEMORY_NOTES](#/T6A_MEMORY_NOTES).
