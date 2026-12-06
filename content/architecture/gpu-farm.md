# GPU test farm

Rendering bugs only show on a real GPU, and the project is developed by many parallel agent lanes on one PC. The **R3 farm** runs every GPU smoke and benchmark through one queue and spreads work over the other machines on the LAN.

## How a run works

```sh
node scripts/gpu-run.mjs --lane=<name> -- node scripts/r1-player-smoke.mjs --out=test-results/r1
```

1. **This PC first.** If its build lock is free the command runs here, exactly like the older `with-build-lock`.
2. **Otherwise the farm.** The client snapshots the working tree (tracked changes, small untracked files, and the vendored `src/vendor`) into a commit that touches no branch, pushes it as `gpu/<lane>/<job>`, and queues a job on a small broker. A runner with a free GPU and a high enough tier claims it, checks out the snapshot, runs the command and ships `test-results/` back.
3. **First to start wins:** if this PC frees up before a runner claims the job, the job is cancelled and runs here.
4. Failures are loud (exit code 3) rather than silently queueing locally; clients retry through a broker restart; Ctrl+C cancels the remote job.

Only an allow-list of commands may run remotely (`node scripts/<x>.mjs`, `npx vite build`, `npm run <script>`). Chrome always uses the hardware GPU, never a software renderer, so numbers mean something. Benchmarks default to one PC so results stay comparable; A/B pairs stay on the same machine.

## What the smokes check

They drive the real game with real keyboard and mouse input and take screenshots from the chase camera on every tier (MINIMAL to HIGH), alongside probes (pose, draw calls, memory, frame time). The rule is: *verify as the player* before calling anything done.

Read: [GPU_FARM](#/GPU_FARM), [TEST_SCENARIOS](#/TEST_SCENARIOS), [PG_GPU_RESULTS](#/PG_GPU_RESULTS), [CITY_LOOP soak](#/CITY_LOOP).
