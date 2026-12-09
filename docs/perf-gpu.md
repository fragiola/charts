# The real-GPU performance run

> **For the maintainer. An agent never starts this run:** it opens a visible Google Chrome on the
> machine's display and keeps it for hours.

Every WebGL number in [`reports/performance.md`](reports/performance.md) was measured on a
software GPU (SwiftShader). Whether the WebGL painter is the right choice for scatter from 2 M
points on a hardware GPU is still to be measured
([which renderer when](reports/performance.md#which-renderer-when)).

## Before

- The machine's GPU must be reachable from Chrome (`chrome://gpu` shows a hardware renderer). On
  the maintainer's desktop this needs a reboot after a driver update (`nvidia-smi` must not
  report a driver and library mismatch).
- Close what else uses the GPU or the CPU: the numbers compare only with each other, in one run.
- Google Chrome (the `chrome` channel) must be installed.

## Run

```sh
pnpm install
pnpm perf:gpu                      # every scenario, 1× and 4× CPU
pnpm perf:gpu scatter-5m scatter-10m      # or only the ones that decide the WebGL guidance
```

A probe runs first and stops the run on a software renderer (llvmpipe, SwiftShader);
`PERF_GPU_ALLOW_SOFTWARE=1` overrides it. `PERF_REPEATS`, `PERF_THROTTLING`, `PERF_RENDERERS` and
`PERF_INTERACTIONS` narrow a run.

## After

- The reports are written to `docs/reports/data/gpu/<scenario>.json`, each with the WebGL
  `renderer` string it ran on.
- `node scripts/perf-matrix.ts` prints the table.
- Update "which renderer when" in `docs/reports/performance.md` (and the docs page built from it)
  with what the run shows. The numbers are a report: nothing gates on them.
