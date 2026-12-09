# The real-GPU performance run

> **For the maintainer. An agent never starts this run:** it opens a visible Google Chrome on the
> machine's display and keeps it for hours.

Every WebGL number in [`reports/performance.md`](reports/performance.md) was measured on a
software GPU (SwiftShader). Whether the WebGL painter is the right choice for scatter from 2 M
points on a hardware GPU is still to be measured
([which renderer when](reports/performance.md#which-renderer-when)), and so is what its line,
area and bar programs cost: on SwiftShader a frame of the 3 × 1 M lines takes a quarter of a
second to a second (over ten seconds before the painter drew them from a level of detail), so
the software run leaves them out ([`gpu-marks`](#the-line-and-area-programs)).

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
pnpm perf:gpu gpu-marks                   # the line and area programs (below)
```

A probe runs first and stops the run on a software renderer (llvmpipe, SwiftShader);
`PERF_GPU_ALLOW_SOFTWARE=1` overrides it. `PERF_REPEATS`, `PERF_THROTTLING`, `PERF_RENDERERS` and
`PERF_INTERACTIONS` narrow a run.

## The line and area programs

`pnpm perf:gpu gpu-marks` loads, zooms, pans and hovers the `line-1m` and `line-1m-area` charts
(3 series × 1 M points) with their series drawn by each painter, unthrottled and at 4× CPU:

| Renderer in the report | Page |
| --- | --- |
| `line-svg`, `line-canvas`, `line-webgl`, `line-worker` | `/line-1m?renderer=svg\|canvas\|webgl\|worker` |
| `area-svg`, `area-canvas`, `area-webgl`, `area-worker` | `/line-1m-area?renderer=…` |

What to read in `docs/reports/data/gpu/gpu-marks.json`:

- `line-webgl` against `line-canvas`: WebGL draws a dense line from a level of detail (the
  lowest and the highest point of each block of 16, 64, 256, ... points, the block at most half
  a device pixel wide; no values uploaded on zoom or pan) and every segment as a capsule once
  fewer than about 32 points share a device pixel, or when the view holds a gap or unsorted x;
  the canvas draws the view's downsampled points. This decides from which size, if any, WebGL is
  the painter for lines. The mid-zoom frames (tens of thousands of capsules) are the ones to
  look at.
- `area-webgl` against `line-webgl`: the fill's cost (one piece per device pixel when the
  vertices are denser than that).
- the load: the upload of 3 M values in chunks, and whether the first frames hold the page.

`PERF_RENDERERS=line-webgl,line-canvas pnpm perf:gpu gpu-marks` narrows it (the report then goes
to `gpu-marks.partial.json`). Bars at volume are `pnpm perf:gpu bars-volume`
(`/bars-volume?bars=2000|20000&renderer=svg|canvas|webgl`, two grouped series, beside ECharts'
`large` bars).

## After

- The reports are written to `docs/reports/data/gpu/<scenario>.json`, each with the WebGL
  `renderer` string it ran on.
- `node scripts/perf-matrix.ts` prints the table.
- Update "which renderer when" in `docs/reports/performance.md` (and the docs page built from it)
  with what the run shows. The numbers are a report: nothing gates on them.
