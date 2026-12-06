# The game loop

`src/game/main.js` owns one frame function. It is **on demand**: when nothing moves it schedules a wake-up (at most every 2.5 s, or at the tier's idle rate) instead of drawing 60 times a second, so an idle city costs close to nothing.

## One frame

1. `physics.updateTiles(target)`: move the streamed city tiles in and out around the player or the car being driven.
2. Navigation, time and weather tick (`time-weather.js`, which also drives lighting).
3. Read input for the on-foot player.
4. Ambient life: traffic, pedestrians, parking, emergency response (`city/life.js`), then combat, social, transit, economy, businesses, missions, buildings, props and animals, each with its own `tick(now, running)` that returns whether it changed anything visible.
5. **Fixed-step physics.** Time accumulates; while the accumulator holds a full step (`FIXED_STEP = 1/120 s`) the vehicle step runs. At most 0.1 s is caught up per frame, so a stall cannot cause a spiral of death.
6. Water, activities (races, taxi, jumps), camera orbit.
7. **Render if anything changed**: a dirty flag, any system reporting a change, moving cars or people, weather or lighting changes. Interpolation uses the leftover accumulator fraction.
8. Schedule the next wake: immediately while anything is active, otherwise the idle timer.

## Why this shape

- Fixed 120 Hz physics keeps driving and collisions identical across machines and replayable (the replay system records inputs and states).
- Every system reports `changed` so rendering is skipped when the picture would be identical.
- The simulation level-of-detail scheduler (`src/systems/scheduler`) gives each system a budget and rate per tier, so far-away traffic and people update less often.

## Related documents

- [Performance architecture research](#/research/performance_architecture)
- [P1 / camera notes](#/P6A_CAMERA_NOTES)
- [City loop soak tests](#/CITY_LOOP)
