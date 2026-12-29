# Streaming, LOD and impostors

## Today

- **Tiles.** The city is cut into square tiles (96 m: 2 x 2 blocks). Each tile owns prebuilt meshes and suspended static physics bodies. `createTileStream` adds and removes tiles from the scene and the broad phase as the player moves, with a retention band so crossing a border does not churn. Today every tile is still generated and meshed at boot; "streaming" toggles membership.
- **Vehicle LODs.** Every car ships three levels (about 156k, 43k and 7k triangles for the Halden SUV) plus a low model for far traffic; distant cars are drawn through batches. Doors, hood and tailgate are separate nodes with open animations.
- **Characters.** Pedestrians beyond the near ring use an instanced batch (`pedestrian-batch.js`); near ones are full CharacterCreator avatars. Animals carry three baked LODs.
- **Static instancing.** Props, signs, trees and building modules go through `static-instances` with one material per atlas, so draws stay low; a frame costs about 18 microseconds per draw on the main thread, which is the real limit.
- **Simulation LOD.** Agents update at FULL, REDUCED, COARSE or DORMANT rates depending on distance, visibility and importance, and only 0 to 5 cars are real physics bodies (the rest follow lanes with kinematic proxies).

## The Rust edition (Bevy)

Since 0.5.81 the meshes of the 50 tiles (192 m) come and go with the camera (`src/stream.rs`). A tile has two layers, what is seen from afar and the small things that are drawn close by, each with a lead (asked for before it is seen) and a wider band in which it is kept. Tiles are built on a background thread; after a jump, what is missing is built in that very frame. The rules keep the whole city in memory. On a PC the graphics card holds 681 MB instead of 971 MB. The browser build still loads everything.

Since 0.5.82 the city is two towns: Port Wren and Larkhaven, 2.3 km east across the bay. `tools/make-town.mjs` makes a town with the same generator on another seed, `towns/larkhaven` holds it, and `tools/join-towns.mjs` puts the towns together when the game is packed (71 tiles). With both, the graphics card still holds 681 MB, and 1117 MB with streaming off.

## Planned (research R4, R7)

R4 compared the approach with how large open-world games stream and concluded browser-first is viable at a deliberately smaller scale: a dense metro, a rich 200 m near field, a cheap far field to 8 to 12 km. The ranked plan: far-field skyline impostors, far traffic, fast first load (meshopt, Draco, KTX2 instead of about 90 MB of raw GLBs), far crowds with cross-fades, and lazy worker-generated tiles. R7 adds 192 m tiles that grow with real-size blocks. Both are scheduled for milestone 0.4.

Read: [R4 City streaming](#/research/R4_CITY_STREAMING), [R7 City scale](#/research/R7_CITY_SCALE), [Performance architecture](#/research/performance_architecture), [W0 World design](#/W0_WORLD_DESIGN), [R6 Browser vs native](#/research/R6_BROWSER_VS_NATIVE).
