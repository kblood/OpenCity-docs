# GPU test farm

Rendering bugs only show on a real GPU, and the project is developed by many parallel agent lanes on one PC. The **R3 farm** runs every GPU smoke and benchmark through one queue and spreads work over the other machines on the LAN.

## How a run works

```sh
node scripts/gpu-run.mjs --lane=<name> -- node scripts/r1-player-smoke.mjs --out=test-results/r1
```

1. **This PC first.** If its build lock is free the command runs here, exactly like the older `with-build-lock`.
2. **Otherwise the farm.** The client snapshots the working tree (tracked changes, small untracked files, and the vendored `src/vendor`) into a commit that touches no branch, pushes it as `gpu/<lane>/<job>`, and queues a job on a small broker. A runner with a free GPU and a high enough tier claims it, checks out the snapshot, runs the command and ships `test-results/` back.
3. **First to start wins:** if this PC frees up before a runner claims the job, the job is cancelled and runs here.
4. `--timeout` (for example `--timeout 30m`, given to gpu-run itself) stops a hung job, counted from when it starts and not while it waits for the lock: only the job's own process tree is stopped and gpu-run exits 124.
5. Failures are loud (exit code 3) rather than silently queueing locally; clients retry through a broker restart; Ctrl+C cancels the remote job.

Only an allow-list of commands may run remotely (`node scripts/<x>.mjs`, `npx vite build`, `npm run <script>`). Chrome always uses the hardware GPU, never a software renderer, so numbers mean something. Benchmarks default to one PC so results stay comparable; A/B pairs stay on the same machine.

## Slots and reservations

A runner can be configured to run several jobs at once (`slots`); the default is one. Jobs have a class (`cpu`, `blender`, `gpu`, `exclusive`), and with more than one slot a job starts only when its expected video and system memory fit beside what is running. An `exclusive` job, such as a benchmark, runs alone. Each slot has its own checkout and ports, and a guard stops a job if memory runs out.

A machine can be booked ahead with `node scripts/gpu-farm/reserve.mjs`: before the window the runner only starts jobs expected to finish in time, and during it claims nothing. `node scripts/gpu-farm/wait-idle.mjs` waits until the farm is idle. Runners update their own scripts.

## What the smokes check

They drive the real game with real keyboard and mouse input and take screenshots from the chase camera on every tier (MINIMAL to HIGH), alongside probes (pose, draw calls, memory, frame time). The rule is: *verify as the player* before calling anything done.

Read: [GPU_FARM](#/GPU_FARM), [TEST_SCENARIOS](#/TEST_SCENARIOS), [PG_GPU_RESULTS](#/PG_GPU_RESULTS), [CITY_LOOP soak](#/CITY_LOOP).
