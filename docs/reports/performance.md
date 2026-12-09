# Report: frames at volume, and how Fragiola compares (Q7)

Epic C (#17), Issues #13–#16; the 5 M and 10 M verdict was redone by Epic E (#30), in
[its section](#epic-e-5-m-and-10-m-points-load-zoom-and-pan-the-new-verdict), and the big
scatter's gesture frames by Epic F (#34), in the
[first section](#epic-f-big-scatter-zoom-and-pan-without-pixelation). Verdict by the rule of [`docs/plan.md`](../plan.md#verdict-rules).
**The numbers are reports, never gates** (AGENTS.md rule 8): they compare only with each other,
taken on one machine, and nothing in the repository asserts a time or a size.
How ECharts and zrender keep every series type fast, and what Fragiola adopts:
[echarts-techniques.md](echarts-techniques.md); the render pipeline built from them is
[Epic G's section](#epic-g-one-render-pipeline-for-every-chart).
Every family on that pipeline, and every playground scenario measured once against ECharts or ECharts GL:
[Epic H's section](#epic-h-every-family-on-the-render-pipeline-measured-once-against-echarts).
Streaming (`data.append`) beside uPlot's `setData` and lightweight-charts' `update()`:
[the streaming section](#streaming-dataappend-beside-uplot-lightweight-charts-and-echarts).
Hover at 300 k and 1 M with the crosshair in SVG and painted on a canvas of its own (cause A):
[the hover section](#hover-at-300-k-and-1-m-the-crosshair-in-svg-and-on-a-canvas-of-its-own-cause-a).
The canvas pans in two modes at 4×, the `line-10m` pan's p95 and the `scatter-300k` zoom spikes, each looked at once:
[Issue #13's section](#epic-16-issue-13-three-open-causes-of-the-canvas-painter-each-looked-at-once).
The whole cartesian matrix rerun beside ECharts, uPlot and lightweight-charts, bars at volume, and the WebGL line's level of detail:
[Issue #15's section](#epic-16-issue-15-the-cartesian-matrix-bars-at-volume-and-the-webgl-lines-levels);
it is the newest full verdict, and [which renderer when](#which-renderer-when) is written from it.
What v1's last Issue ran again on the final code, and what it carried over:
[the final rerun](#epic-25-issue-24-the-final-rerun-narrowed).

- **Q7 — partly** (Epic C; Epic E turned its 11 worse cases at 5 M and 10 M to better or equal on
  the CPU paths, leaving A, D and E, and WebGL on a GPU open). Up to 1 M points Fragiola's best renderer is **better or equal** than the best
  of ECharts, ECharts GL and uPlot on zoom and pan, unthrottled and at 4× CPU (often by a wide
  margin: `scatter-1m` zoom at 4× 36.8 fps against ECharts' 26.4; `line-10m` zoom unthrottled
  53.6 against uPlot's 25.8), and on first render at 4×. It is **worse** in 15 of 48 cases, each
  with a named cause below: zoom and pan at 5 M and 10 M points (8 cases, where ECharts' canvas
  presents partial progressive frames and WebGL, Fragiola's and ECharts GL's alike, runs on a
  software GPU here), hover at 5 M and 10 M (3 cases, the hit test), hover at 300 k and 1 M
  unthrottled (2 cases, 4–5 frames more dropped, in the display compositor), `line-1m` drag pan
  unthrottled (57.7 against 59.2 fps) and `line-1m` first render unthrottled (366 against
  uPlot's 231 ms).
- **What changed in this Epic** (the [before and after](#before-and-after) tables): scatter zoom
  at 4× went from 7.7 to 36.8 fps at 1 M points, lines on the canvas from 10.6 to 52.0 fps on a
  pan at 4×, and `line-10m` on the canvas from 21.0 to 54.0 fps on a pan. The new WebGL and worker
  painters are opt-in entries; the library never picks a renderer by itself.
- **The caveat that matters most:** this machine's headless Chromium has **no GPU** (decision 39),
  so every WebGL number here is SwiftShader, a software rasterizer: 0.4–17 fps for Fragiola's
  WebGL painter, 0.1–3.1 fps for ECharts GL. On a real GPU a WebGL frame costs the CPU next to
  nothing (it is uniforms), so the WebGL rows say nothing about WebGL on users' machines.

## Epic #25, Issue #24: the final rerun, narrowed

The last Issue of v1 measured again what the Epics after the matrix above could have changed for
the cartesian marks (the React parts of Epic #19, the keyboard layer, the table and the cue tokens
of Epic #22, the API cleanup of Epic #25), and carried the rest over. `pnpm perf …` on 9 December
2026, working tree on `93747a3`, same machine and method as the section below: headless Chromium
159 on SwiftShader, unthrottled and at 4× CPU, 5 s per run, alone on the machine. **Every number
is software, and a report: nothing in the repository asserts one of them.** `pnpm perf:gpu` was
not run (it is the maintainer's: [perf-gpu.md](../perf-gpu.md)).

### What ran, and what is carried over

| run | scenarios | repeats | took |
| --- | --- | --- | --- |
| 1 | `line-1m`, `scatter-300k`, `streaming`, `streaming-tail` | 2 | 51 min |
| 2 | `bars-2k` | 2 | 5 min |
| 3 | the small pages: `bars-composition`, `a11y-line`, `a11y-scatter`, `ai-driven`, `cross-filter`, `undo`, `url-state`, `custom-render`, `synced-charts`, `live-feed`, `scatter-1m-worker`, `hybrid-alignment` | 1 | 20 min |

- **Rerun:** one scenario per mark and painter path that the later Epics touched: lines in SVG at
  a million points, scatter on every painter at 300 k, bars at 2 000, the append path in both
  views, and every page built from the React parts. Their JSON under [`data/`](data/) is this
  run's.
- **Carried over from the run of the section below** (Issue #15, working tree on `acc22cf`),
  untouched: `bars-20k`, `gpu-marks`, `line-1m-area`, `line-1m-canvas`, `line-10m`, `scatter-1m`,
  `scatter-5m`, `scatter-10m`. Nothing merged since changes the painters or the engine paths they
  measure; their rows in the matrix below stand as they are.
- **Carried over from earlier still:** `hover-crosshair` (Issue #11), `model-api`, the CPU
  profiles.
- **Not run:** every real-GPU run.

### What changed in the rerun's rows

By the [comparison rule](#the-comparison-rule), `node scripts/perf-matrix.ts --all <the 17
files>`: 128 cases, **six worse**, as in the earlier run of the same files; five of the six are
the same cases.

| scenario | case | CPU | Fragiola | best other | earlier run |
| --- | --- | --- | --- | --- | --- |
| `line-1m` | hover | 1× | 2 dropped (SVG) | 0 dropped (uPlot) | worse, 2 against 0 |
| `bars-2k` | hover | 1× | 11.5 dropped (SVG) | 0 dropped (ECharts) | worse, 14 against 0 |
| `bars-2k` | hover | 4× | 43 dropped (canvas) | 0 dropped (ECharts) | worse, 33 against 0 |
| `streaming` | stream | 1× | 10 fps, 30–43 dropped (SVG) | 10 fps (uPlot) | worse, the same way |
| `streaming-tail` | first render | 4× | 1 043 ms (SVG) | 342 ms (uPlot) | worse, 1 026 against 335 |
| `streaming-tail` | stream | 1× | 10 fps (SVG) | 10 fps (uPlot) | not worse |

- `line-1m` first render at 4× left the list (831 ms against uPlot's 784; it was 823 against 783,
  inside the rule's margin both times: the two runs differ by less than the rule can tell).
- `streaming-tail` at 1× entered it with both sides at 10 presented frames a second, every tick
  shown: with both at the feed's rate the rule falls back to the spread of two runs, which is
  noise here. The table below has the frames.
- Everything else moved inside the spread of the runs: zoom and pan on `line-1m` (57.9 and 29.0
  fps on a wheel zoom at 1× and 4×, 57.5 and 29.9 before), `scatter-300k` (58.4 and 57.7 on a
  wheel zoom, 58.3 and 57.8 before), `bars-2k` (58.3 and 44.9, 58.3 and 45.0 before), and the
  small pages. **Nothing the later Epics added shows in a frame.** The hover rows of `bars-2k`
  are the open cause the section below names (dropped compositor frames over many rectangles),
  unchanged.

### Streaming, again

`pnpm perf streaming.perf` in run 1 ([streaming.json](data/streaming.json),
[streaming-tail.json](data/streaming-tail.json)): the same pages and feed as
[the streaming section](#streaming-dataappend-beside-uplot-lightweight-charts-and-echarts) (a
line of 1 M points, 100 more every 100 ms, the window sliding), two runs a side. Ten presented
frames a second is every tick shown.

**`streaming`: the whole 1 M in view**

| | CPU | presented fps (2 runs) | frame p95, ms | dropped frames | first render, ms | heap, MB |
| --- | --- | --- | --- | --- | --- | --- |
| Fragiola (SVG) | 1× | 9.98 / 9.98 | 114–115 | 30–43 | 144 | 15 |
| uPlot | 1× | 9.99 / 9.99 | 125–129 | 72 | 155 | 22 |
| lightweight-charts | 1× | 0.90 / 0.84 | 1 234–1 428 | 331–352 | 2 007 | 1 635 |
| ECharts | 1× | 3.03 / 3.19 | 352–368 | 301–304 | 810 | 146 |
| Fragiola (SVG) | 4× | 9.99 / 9.99 | 101 | 0 | 1 054 | 25 |
| uPlot | 4× | 9.99 / 9.99 | 102 | 104–153 | 379 | 29 |
| lightweight-charts | 4× | 0.19 / 0.18 | 5 294–5 502 | 600 | 6 997 | 689 |
| ECharts | 4× | 0.71 / 0.72 | 1 397–1 404 | 327–335 | 3 408 | 115 |

**`streaming-tail`: the last 2 000 points in view, following**

| | CPU | presented fps (2 runs) | frame p95, ms | dropped frames | first render, ms | heap, MB |
| --- | --- | --- | --- | --- | --- | --- |
| Fragiola (SVG) | 1× | 9.98 / 9.98 | 105–107 | 0 | 127 | 15 |
| uPlot | 1× | 9.99 / 9.99 | 103–112 | 0–51 | 140 | 15 |
| lightweight-charts | 1× | 0.75 / 1.07 | 1 217–1 349 | 332–393 | 2 000 | 1 060 |
| ECharts | 1× | 3.03 / 3.15 | 365–401 | 302–308 | 835 | 133 |
| Fragiola (SVG) | 4× | 9.99 / 9.99 | 101–112 | 0 | 1 043 | 141 |
| uPlot | 4× | 9.99 / 9.99 | 101–102 | 0 | 342 | 26 |
| lightweight-charts | 4× | 0.19 / 0.22 | 4 664–5 416 | 551–594 | 6 527 | 1 166 |
| ECharts | 4× | 0.70 / 0.71 | 1 413–1 433 | 332–338 | 3 173 | 103 |

- **Fragiola and uPlot show every tick** in both views, at 1× and 4×, as on 8 December;
  lightweight-charts and ECharts do not at this size, for the reasons that section gives.
- **The first render at 4× is the one row that differs from 8 December** (1 054 and 1 043 ms
  against 368 and 412 then). It is not new in this run: the run of Issue #15 had it (1 029 and
  1 026 ms), and its table of worse rows names it: the first load at 4× is slow, the warm ones
  are not, and it was not looked at. It stays open, and it is the `streaming-tail` row above.
- The dropped frames with the whole window in view at 1× are the vsyncs counted while a tick's
  frame is rastered in software (about 42 ms a frame), as before: every tick is presented.

## Epic #16, Issue #15: the cartesian matrix, bars at volume, and the WebGL line's levels

The last Issue of the Epic reran every cartesian scenario beside ECharts, ECharts GL, uPlot and
lightweight-charts, added bars at volume, and gave the WebGL painter a level of detail for dense
lines. `pnpm perf …` on 9 December 2026 (working tree on `acc22cf`), headless Chromium 159 on
SwiftShader (this machine has no GPU for it: an i7-10700F, 16 threads, 30 GB), unthrottled and
at 4× CPU, 5 s per run. **Every number is software, and a report: nothing in the repository
asserts one of them, and none is a threshold.** `pnpm perf:gpu` was not run (it is the
maintainer's: [perf-gpu.md](../perf-gpu.md)).

### What ran, and what did not

| run | scenarios | repeats | took |
| --- | --- | --- | --- |
| 1 | `bars-2k`, `bars-20k` (new), `gpu-marks`, `line-1m`, `line-1m-area`, `line-1m-canvas`, `line-10m`, `scatter-300k`, `streaming`, `streaming-tail` | 2 | 1 h 49 min |
| 2 | `scatter-1m`, `scatter-5m`, `scatter-10m`, and the small pages (`bars-composition`, `a11y-line`, `a11y-scatter`, `ai-driven`, `cross-filter`, `undo`, `url-state`, `custom-render`, `synced-charts`, `live-feed`, `scatter-1m-worker`, `hybrid-alignment`) | 1 | 53 min |
| 3 | `hybrid-alignment` again | 3 | 4 min |

- **Narrowed to stay near three hours**: two repeats where the earlier reports took three, and
  one at 1 M scatter and above and on the small pages. With one run a side, the table's rule is
  a margin (10 % of fps or of the first render, 5 dropped frames) and not a spread.
- **`scatter-1m` ran twice.** In run 1 uPlot's page did not finish its first wheel zoom within
  the harness's 900 s and the spec stopped with no report (uPlot presents 0.2–0.8 frames a
  second there, and its gesture runs on long past the 5 s); in run 2 it went through, with one
  repeat. No Fragiola page was involved.
- **`hybrid-alignment` ran again with three repeats** because its one run in run 2 had a drag
  pan at 47.1 fps unthrottled (61 dropped) beside 58.8 at 4×: the three runs after gave
  58.5–58.8, as the report of 7 December had. The file kept is the three-repeat one.
- **Software WebGL is left out** wherever a frame takes seconds (decision 167): the line and
  area programs in `gpu-marks`, the bar program in `bars-2k` and `bars-20k`, and both sides'
  WebGL at 1 M scatter and above (`scatter-1m` now leaves them out as 5 M and 10 M did; the
  files name them in `skipped`). `scatter-300k` keeps its software WebGL row.
- **Not run:** `hover-crosshair` (its report of Issue #11 stands), `model-api` (no frames),
  `perf-placeholder`, the CPU profile spec, and every real-GPU run.

### The matrix

Fragiola's best renderer beside the best page of every other library, by the
[comparison rule](#the-comparison-rule) (`node scripts/perf-matrix.ts --all <files>`: the
baseline is the best of ECharts, uPlot and lightweight-charts, not ECharts alone). **172 cases
with a baseline: 160 not worse, 12 worse.** The 92 cases of the small pages are all not worse
(their files are in [data/](data/)); the 80 at volume:

| scenario | case | CPU | Fragiola | baseline | verdict |
| --- | --- | --- | --- | --- | --- |
| bars-2k | load | 4× | 182.3 ms (fragiola-canvas) | 444.9 ms (echarts) | not worse |
| bars-2k | load | 1× | 57.6 ms (fragiola-canvas) | 151.4 ms (echarts) | not worse |
| bars-2k | drag-pan | 1× | 58.3 fps (fragiola-canvas) | 47.9 fps (echarts) | not worse |
| bars-2k | drag-pan | 4× | 30.1 fps (fragiola-canvas) | 22.2 fps (echarts) | not worse |
| bars-2k | pointer-sweep | 1× | 14 dropped (fragiola-svg) | 0 dropped (echarts) | **worse** |
| bars-2k | pointer-sweep | 4× | 33 dropped (fragiola-svg) | 0 dropped (echarts) | **worse** |
| bars-2k | wheel-zoom | 1× | 58.3 fps (fragiola-canvas) | 26 fps (echarts) | not worse |
| bars-2k | wheel-zoom | 4× | 45 fps (fragiola-canvas) | 9.2 fps (echarts) | not worse |
| bars-20k | load | 4× | 349.7 ms (fragiola-canvas) | 5562.4 ms (echarts) | not worse |
| bars-20k | load | 1× | 90.4 ms (fragiola-canvas) | 1370.6 ms (echarts) | not worse |
| bars-20k | drag-pan | 1× | 53.1 fps (fragiola-canvas) | 24.7 fps (echarts) | not worse |
| bars-20k | drag-pan | 4× | 13.4 fps (fragiola-canvas) | 16.7 fps (echarts) | **worse** |
| bars-20k | pointer-sweep | 1× | 44.5 dropped (fragiola-canvas) | 1 dropped (echarts) | **worse** |
| bars-20k | pointer-sweep | 4× | 49 dropped (fragiola-canvas) | 1 dropped (echarts) | **worse** |
| bars-20k | wheel-zoom | 1× | 55.2 fps (fragiola-canvas) | 20.2 fps (echarts) | not worse |
| bars-20k | wheel-zoom | 4× | 16.7 fps (fragiola-canvas) | 7.8 fps (echarts) | not worse |
| line-1m | load | 4× | 823.3 ms (fragiola-svg) | 783 ms (uplot) | **worse** |
| line-1m | load | 1× | 215.4 ms (fragiola-svg) | 213.5 ms (uplot) | not worse |
| line-1m | drag-pan | 1× | 58.1 fps (fragiola-svg) | 59.2 fps (echarts) | not worse (both at 60 Hz) |
| line-1m | drag-pan | 4× | 49.7 fps (fragiola-svg) | 19.6 fps (uplot) | not worse |
| line-1m | pointer-sweep | 1× | 2 dropped (fragiola-svg) | 0 dropped (uplot) | **worse** |
| line-1m | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 0 dropped (uplot) | not worse |
| line-1m | wheel-zoom | 1× | 57.5 fps (fragiola-svg) | 53.5 fps (uplot) | not worse |
| line-1m | wheel-zoom | 4× | 29.9 fps (fragiola-svg) | 19.5 fps (uplot) | not worse |
| line-1m-area | load | 4× | 836.8 ms (fragiola-svg) | 1574.1 ms (echarts) | not worse |
| line-1m-area | load | 1× | 216.6 ms (fragiola-svg) | 429.7 ms (echarts) | not worse |
| line-1m-area | drag-pan | 1× | 57.9 fps (fragiola-svg) | 59.1 fps (echarts) | not worse (both at 60 Hz) |
| line-1m-area | drag-pan | 4× | 31 fps (fragiola-svg) | 18.1 fps (echarts) | not worse |
| line-1m-area | pointer-sweep | 1× | 2.5 dropped (fragiola-svg) | 2 dropped (echarts) | not worse |
| line-1m-area | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 5 dropped (echarts) | not worse |
| line-1m-area | wheel-zoom | 1× | 55.7 fps (fragiola-svg) | 37.8 fps (echarts) | not worse |
| line-1m-area | wheel-zoom | 4× | 31.4 fps (fragiola-svg) | 7 fps (echarts) | not worse |
| line-10m | load | 4× | 2214.6 ms (fragiola-svg) | 2210.6 ms (uplot) | not worse |
| line-10m | load | 1× | 559.9 ms (fragiola-svg) | 589.2 ms (uplot) | not worse |
| line-10m | drag-pan | 1× | 57.4 fps (fragiola-svg) | 31.4 fps (uplot) | not worse |
| line-10m | drag-pan | 4× | 34.5 fps (fragiola-canvas) | 21.5 fps (echarts) | not worse |
| line-10m | pointer-sweep | 1× | 2.5 dropped (fragiola-canvas) | 0 dropped (uplot) | **worse** |
| line-10m | pointer-sweep | 4× | 1.5 dropped (fragiola-svg) | 0 dropped (uplot) | **worse** |
| line-10m | wheel-zoom | 1× | 46.3 fps (fragiola-canvas) | 27.5 fps (uplot) | not worse |
| line-10m | wheel-zoom | 4× | 16.4 fps (fragiola-svg) | 7 fps (uplot) | not worse |
| scatter-300k | load | 4× | 277.1 ms (fragiola-worker) | 1234.5 ms (echarts) | not worse |
| scatter-300k | load | 1× | 83.6 ms (fragiola-worker) | 350 ms (echarts) | not worse |
| scatter-300k | drag-pan | 1× | 58.5 fps (fragiola-worker) | 53.1 fps (echarts) | not worse |
| scatter-300k | drag-pan | 4× | 58.4 fps (fragiola-worker) | 31.9 fps (echarts) | not worse |
| scatter-300k | pointer-sweep | 1× | 0 dropped (fragiola-webgl) | 0 dropped (uplot) | not worse |
| scatter-300k | pointer-sweep | 4× | 0 dropped (fragiola-webgl) | 4.5 dropped (echarts) | not worse |
| scatter-300k | wheel-zoom | 1× | 58.3 fps (fragiola-worker) | 54.7 fps (echarts) | not worse |
| scatter-300k | wheel-zoom | 4× | 57.8 fps (fragiola-worker) | 28.6 fps (echarts) | not worse |
| scatter-1m | load | 4× | 611.3 ms (fragiola-worker) | 3327.7 ms (echarts) | not worse |
| scatter-1m | load | 1× | 160.9 ms (fragiola-worker) | 860.5 ms (echarts) | not worse |
| scatter-1m | drag-pan | 1× | 58.9 fps (fragiola-canvas) | 48 fps (echarts) | not worse |
| scatter-1m | drag-pan | 4× | 58.4 fps (fragiola-worker) | 36.4 fps (echarts) | not worse |
| scatter-1m | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 0 dropped (echarts) | not worse |
| scatter-1m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 0 dropped (uplot) | not worse |
| scatter-1m | wheel-zoom | 1× | 58.9 fps (fragiola-canvas) | 54.9 fps (echarts) | not worse |
| scatter-1m | wheel-zoom | 4× | 58.5 fps (fragiola-worker) | 28.7 fps (echarts) | not worse |
| scatter-5m | load | 4× | 809.5 ms (fragiola-canvas) | 13399 ms (echarts) | not worse |
| scatter-5m | load | 1× | 618.9 ms (fragiola-canvas) | 3811.1 ms (echarts) | not worse |
| scatter-5m | drag-pan | 1× | 58.4 fps (fragiola-worker) | 47.7 fps (echarts) | not worse |
| scatter-5m | drag-pan | 4× | 58.4 fps (fragiola-worker) | 42.6 fps (echarts) | not worse |
| scatter-5m | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 2 dropped (echarts) | not worse |
| scatter-5m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 3 dropped (echarts) | not worse |
| scatter-5m | wheel-zoom | 1× | 58.6 fps (fragiola-worker) | 55.9 fps (echarts) | not worse |
| scatter-5m | wheel-zoom | 4× | 58.5 fps (fragiola-worker) | 27.3 fps (echarts) | not worse |
| scatter-10m | load | 4× | 1462.4 ms (fragiola-canvas) | 26641.6 ms (echarts) | not worse |
| scatter-10m | load | 1× | 1160.8 ms (fragiola-canvas) | 7430.9 ms (echarts) | not worse |
| scatter-10m | drag-pan | 1× | 58.1 fps (fragiola-canvas) | 48.8 fps (echarts) | not worse |
| scatter-10m | drag-pan | 4× | 58.3 fps (fragiola-canvas) | 37.3 fps (echarts) | not worse |
| scatter-10m | pointer-sweep | 1× | 18 dropped (fragiola-canvas) | 2 dropped (echarts) | **worse** |
| scatter-10m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 2 dropped (echarts) | not worse |
| scatter-10m | wheel-zoom | 1× | 57.8 fps (fragiola-canvas) | 55.7 fps (echarts) | not worse |
| scatter-10m | wheel-zoom | 4× | 48.6 fps (fragiola-canvas) | 27.8 fps (echarts) | not worse |
| streaming | load | 4× | 1029.3 ms (fragiola-svg) | 384.9 ms (uplot) | not worse |
| streaming | load | 1× | 128.5 ms (fragiola-svg) | 149.8 ms (uplot) | not worse |
| streaming | stream | 1× | 10 fps (fragiola-svg) | 10 fps (uplot) | **worse** by the rule (9.98 against 9.99: every tick shown by both) |
| streaming | stream | 4× | 10 fps (fragiola-svg) | 10 fps (uplot) | not worse |
| streaming-tail | load | 4× | 1025.6 ms (fragiola-svg) | 334.6 ms (uplot) | **worse** |
| streaming-tail | load | 1× | 130.9 ms (fragiola-svg) | 138.5 ms (uplot) | not worse |
| streaming-tail | stream | 1× | 10 fps (fragiola-svg) | 10 fps (uplot) | not worse |
| streaming-tail | stream | 4× | 10 fps (fragiola-svg) | 9.8 fps (uplot) | not worse |

`gpu-marks` and `line-1m-canvas` have no other library's page; their rows are in the
[guidance](#which-renderer-when) below.

### The twelve worse rows

| rows | numbers | cause |
| --- | --- | --- |
| `bars-20k` drag pan, 4× | 13.4 against ECharts' 16.7 fps | **The canvas painter fills every bar on every step.** 40 000 bars on a plot about 1 000 px wide is some 40 bars a device pixel, and each is a rectangle of its own: paint 56 ms and script 16 ms a frame at p50, every frame alike (p95 79 ms). ECharts (`large`) presents more frames, most of them empty and a few very long (frame p50 16.7 ms, p95 458–488 ms, the longest 917 ms). There is no preview picture for bars as there is for points and lines, and no merging of bars narrower than a pixel. Open, for `todo/charts.md`. Unthrottled the same pan is 53.1 against 24.7 fps, and the zoom is ahead at both rates. |
| `bars-2k` hover, 1× and 4×; `bars-20k` hover, 1× and 4× | 14 and 33 dropped (SVG), 44.5 and 49 (canvas), against 0–1 | Two causes. **Over the canvas painter**, 40–50 frames are lost at 2 000 and at 20 000 bars alike, at both rates, with script 5–12 ms and paint 4–5 ms a frame at p95 and no long task: frames of 50–117 ms with nothing in them, the pattern of [cause A](#hover-at-300-k-and-1-m-the-crosshair-in-svg-and-on-a-canvas-of-its-own-cause-a) (a run drops none or about 35–45; not the page's work; open for a hardware GPU). **In SVG** at 2 000 bars the hover costs script 23–29 ms a frame at p95 and 21–23 ms of raster unthrottled, over 4 000 `rect` elements. Neither was profiled further. Open, for `todo/charts.md`. |
| `scatter-10m` hover, 1× | 18 against 2 dropped (one run) | Cause A's mode again: 0 dropped at 4× in the same run, script 2.9 ms a frame at p95, the hit test 0.2 ms a move at p95 (cause B, the hit test at 10 M, is gone: it was 9.8 ms). |
| `line-1m` hover, 1×; `line-10m` hover, 1× and 4× | 1.5–2.5 against 0 dropped | Two frames of 300: cause A as first recorded (the SVG overlay and the tooltip composited in software over the chart). With two runs a side the rule has no margin, so a frame counts. |
| `line-1m` first render, 4× | 820 against uPlot's 771–808 ms | Cause E: React's mount and the SVG commit of three downsampled paths. Unthrottled the two are level (215 against 214 ms). |
| `streaming-tail` first render, 4× | 386 against uPlot's 335 ms (warm); the first load at 4× took 1 665 ms | Not looked at. The warm gap is the same as on 8 December (373 against 335–346). The first load of the page after the throttle is set takes 1.66–1.74 s on all three pages of this feed (`streaming`, `streaming-tail`, `live-feed`), in that report too; with two runs the median shows it. Open, for `todo/charts.md`. |
| `streaming`, 1× | 9.98 against 9.99 fps | Not a difference: the feed changes the chart ten times a second and both show every tick. The rule compares fps to the hundredth. |

What is no longer worse, against the verdicts above in this report: zoom and pan at 5 M and
10 M (cause C; canvas 48.6–58.3 fps against ECharts' 27.3–55.9), the hover at 5 M (cause B), and
the `line-1m` pan unthrottled (cause D; both at the display's rate).

### Bars at volume

New in this Issue: `/bars-volume?bars=…&renderer=svg|canvas|webgl` (two grouped series on a
band axis) beside ECharts' `large` bars. Median of 2 runs, presented fps (dropped frames):

| | renderer | first render 1× / 4×, ms | zoom 1× | zoom 4× | pan 1× | pan 4× |
| --- | --- | --- | --- | --- | --- | --- |
| 2 000 × 2 | SVG | 171 / 540 | 21.0 | 5.2 | 20.8 | 5.6 |
| 2 000 × 2 | canvas | 58 / 182 | 58.3 | 45.0 | 58.3 | 30.1 |
| 2 000 × 2 | ECharts | 151 / 445 | 26.0 | 9.2 | 47.9 | 22.2 |
| 20 000 × 2 | SVG | 1 087 / 4 243 | 2.1 | 0.5 | 2.4 | 0.8 |
| 20 000 × 2 | canvas | 90 / 350 | 55.2 | 16.6 | 53.1 | 13.4 |
| 20 000 × 2 | ECharts | 1 371 / 5 562 | 20.2 | 7.8 | 24.7 | 16.7 |

SVG is a `rect` per bar: it stops being the renderer for bars well before 4 000 of them move.

### The WebGL line's level of detail

Until this Issue the WebGL painter drew every segment of a line as a capsule on every frame: 3 M
instances for `line-1m`, over ten seconds a frame on SwiftShader. Now a series sorted by x keeps
levels beside its values: the lowest and the highest point of each block of 16, 64, 256, …
points, in their order, in one more buffer written as the values are uploaded. A frame draws
the coarsest level whose blocks are at most half a device pixel wide, by an attribute offset:
**a zoom or a pan still uploads no value** (tested: no `bufferData` or `bufferSubData` on a
step that changes the level). The view falls back to every segment when fewer than about 32
points share a device pixel, and when it holds a gap, unsorted x or a wide step in x. The
alignment test draws 200 000 points in WebGL from a level and compares its ink with the SVG
path: at most 1 device pixel off at DPR 1 and 2 at DPR 2 at rest (p95 0.66 and 1.46), and
within 1 once zoomed to every segment.

A narrowed software run (`PERF_SOFTWARE_WEBGL=1 PERF_RENDERERS=line-webgl,area-webgl,line-canvas
PERF_REPEATS=1 pnpm perf gpu-marks`, one run;
[gpu-marks-software-webgl-levels.json](data/epic-16/gpu-marks-software-webgl-levels.json)):
the WebGL line and area present 2.6–3.0 fps on a zoom and 2.2–2.3 on a pan, with frames of
0.47–0.96 s at p95, where a frame took over ten seconds; the canvas beside them presents
41.8–54.6. So on a software rasterizer the WebGL line is still not a renderer to use, and the
matrix leaves it out. What it costs on a GPU is unmeasured (`pnpm perf:gpu gpu-marks`); the
frames to look at there are the mid-zoom ones, where tens of thousands of capsules are still
drawn in full.

## Epic #16, Issue #13: three open causes of the canvas painter, each looked at once

The canvas pans at 4× CPU that came in two modes, the `line-10m` pan's p95 frame after the
preview, and the `scatter-300k` zoom spikes. **Narrowed runs on the software GPU** (9 December
2026, headless Chromium on SwiftShader, the canvas renderer only: `PERF_RENDERERS=fragiola-canvas
PERF_INTERACTIONS=… pnpm perf <scenario>`; the full matrix was not rerun and `pnpm perf:gpu` was
not run). Raw runs: [data/epic-16/](data/epic-16/) (`*-before` on `45082d5`, `*-after` on
`16e16b3`). A report, never a gate: nothing asserts these numbers, and none of them is a
threshold.

**One cause was found, and it is the same for the first two.** The painter paints exactly once
"the gesture rests", and a rest was one frame with no step. On a slow page a step comes a frame
late, the painter takes it for a rest and paints exactly, and the exact frame (145 ms for 10 M
points at 4×) holds the next steps back, which then look like another rest. `paint-stats` shows
it: in a 5 s pan of `line-10m` at 4×, 130–154 paints of which only 84–111 were previews, and 27–30
long tasks a run adding up to 3.95–4.39 s of the 5 s. A run falls into the loop or stays out of
it, which is the two modes Epic G recorded and could not find in a profile (the profile is the
same function by function: the same exact frame, run more often).

The change (decision reported with this Issue): while the gesture is under way, the exact frame
waits for a rest as long as the last exact frame took. Before and after, median (min–max):

| scenario | case | runs | before, fps | before, dropped | after, fps | after, dropped |
| --- | --- | --- | --- | --- | --- | --- |
| `line-10m` | drag pan, 4× | 6 / 4 | 16.9 (13.9–19.1) | 223 (215–239) | 34.2 (34.2–34.2) | 128 (128–128) |
| `line-10m` | drag pan, 1× | 6 / 4 | 50.7 (48.3–52.5) | 43 (35–55) | 48.6 (46.7–50.0) | 53 (47–61) |
| `scatter-300k` | drag pan, 4× | 6 / 4 | 45.1 (44.7–45.5) | 70 (69–72) | 55.7 (55.3–55.7) | 16 (16–16) |
| `scatter-300k` | drag pan, 1× | 6 / 4 | 57.8 (56.9–58.0) | 4 (2–7) | 56.0 (55.7–56.6) | 14 (10–16) |
| `scatter-300k` | wheel zoom, 4× | 6 / 4 | 42.6 (42.2–44.1) | 85 (76–87) | 44.1 (42.8–45.2) | 77 (72–84) |
| `scatter-300k` | wheel zoom, 1× | 6 / 4 | 55.4 (55.0–57.0) | 19 (10–22) | 54.5 (54.3–55.2) | 23 (19–25) |

What the numbers say, plainly:

- **Pans at 4× gained and stopped varying**: `line-10m` 16.9 → 34.2 fps with the four runs within
  0.02 fps of each other, `scatter-300k` 45.1 → 55.7 with 16 dropped frames in all four runs. The
  exact frames left in a pan are the ones the pan asks for (the preview no longer covers 85 % of
  the plot): 16 a run on `line-10m`, every run.
- **Unthrottled pans lost a little**: `scatter-300k` 4 → 14 dropped frames of about 300, frame p95
  17.4–25.9 → 27.4–31.7 ms. The exact frame painted in a frame with no step used to come for
  free there; it now comes with a step. `line-10m` unthrottled is within its spread. The rule
  was kept for what it wins at 4×.
- **`scatter-1m` pans at 4× did not show two modes in this look** (6 runs before the change:
  55.1–57.7 fps, 9–23 dropped): its steps are drawn from its points (280–294 sampled steps a
  run, Epic F), so no exact frame runs in a pan. The 38.7 and 58.4 fps of Epic G's two runs were
  not reproduced.
- **`line-10m` pan p95 after the preview: found, not removed.** The p95 frame is the exact frame
  itself (145–148 ms at 4×, 65–71 ms unthrottled, of which the core's view is 36–39 ms and
  22–24 ms), painted in one task each time the pan uncovers more than the preview covers. It
  happens 16 times in a 5 s pan, which is more than 5 % of the frames, so the p95 is that frame.
  Making it shorter is work on the exact line frame (in slices, or off the main thread), not on
  the preview: the worker's lines are Issue #14.
- **`scatter-300k` zoom spikes: found, not removed.** A zoom in takes an exact frame at every
  step whose preview would enlarge the points (Epic F: no pixelation), so 60 % of a zoom's frames
  are exact (the preview drew 111–123 of 282–300 paints). Their paint is 4.0–4.4 ms at p50 and
  22–31 ms at p99 (35 ms at most) unthrottled, and a frame with one of the long ones misses
  its deadline: frame p95 23.0–33.5 ms before the change, 33.4–33.7 after. Which exact frames are the long ones was not looked at
  (one look): 300 k points are fewer than the plot's pixels, so the zoom has no sampled steps to
  fall back on (`stepsReady` false).
- **Does this explain the hover at 300 k that drops about 35 frames (cause A, below)? No.** The
  same narrowed run swept the pointer over `scatter-300k` (4 runs a rate): 34–36 dropped
  unthrottled and 35–37 at 4×, as before, with **one** paint of the series canvas in the whole
  run (the painter skips a hover by its key) and 3.4–5.0 ms of script at p95. No exact frame
  runs, so the pans' cause is not the hover's. What the look adds: the frame times are whole
  frames with nothing in them (p95 50.0 ms and p99 83.3–83.7 ms in all eight runs, at both
  rates), which points at the presentation of frames on this software GPU and not at the page's
  work. Still open for a hardware GPU.

### The zoom preview of downsampled lines: re-stamped ink against the stretched picture

Issue #13 changed what a zoom step draws for downsampled lines: the last exact frame's ink (the
envelope's `column, top, bottom` spans) stamped again on device pixel columns under the step's
transform, where the picture used to be stretched. `line-1m-canvas`, wheel zoom, canvas only, 3
runs each, the same hour ([stretch](data/epic-16/line-1m-canvas-stretch.json),
[re-stamp](data/epic-16/line-1m-canvas-restamp.json)):

| | stretch, fps | stretch, dropped | re-stamp, fps | re-stamp, dropped |
| --- | --- | --- | --- | --- |
| 1× | 46.6–50.7 | 44–65 | 48.4–49.5 | 50–54 |
| 4× | 40.8–42.1 | 92–98 | 38.4–39.9 | 103–110 |

How far the preview's ink is from the exact frame that follows it (`hybrid-alignment`, one wheel
step, offset of the stroke's centre per pixel column, device pixels at p95):

| | zoom in 9 % | zoom in 23 % |
| --- | --- | --- |
| DPR 1, stretched | 3.71 | 3.88 |
| DPR 1, re-stamped | 2.81 | 2.95 |
| DPR 2, stretched | 4.61 | 5.82 |
| DPR 2, re-stamped | 4.41 | 5.89 |

Plainly: the re-stamp keeps the stroke's width and loses no column of ink on a zoom out, which
the stretch does not; it brings the centre closer at DPR 1 and not at DPR 2; and it costs about
two frames a second at 4× (its paint is 4.8 ms at p50 against 2.6). The offset that stays is not
the stamping: a step shows the last frame's samples, and the exact frame samples the new columns.
A variant stamping half-pixel rectangles as one path was closer (p95 1.89 and 2.18 at DPR 1, 3.25
and 4.50 at DPR 2) and slower at 4× (30.7–31.5 fps): not kept. "Preview lines up to 4 device
pixels off until the refine" (decision 31) is therefore reduced, not closed.

## Hover at 300 k and 1 M: the crosshair in SVG and on a canvas of its own (cause A)

Epic #12, Issue #11. Cause A was "hover at 300 k and 1 M drops a few compositor frames
unthrottled", put down to the crosshair being DOM over a canvas. Issue #11 added a crosshair
painter on a canvas of its own (`createCrosshairPainter`, `ChartCrosshairCanvas` in React: it
paints in the engine's listener and clears only the boxes it drew), and the playground's scatter
pages take `?crosshair=canvas` to use it for the hovered point's ring instead of `Chart.Crosshair`.

`pnpm perf hover-crosshair` on 9 December 2026 (working tree on `f8a0f0d`;
[hover-crosshair-300k.json](data/hover-crosshair-300k.json),
[hover-crosshair-1m.json](data/hover-crosshair-1m.json)): the pointer sweep only, 3 runs, 1× and
4× CPU. **A narrowed run on the software GPU** (headless Chromium on SwiftShader): only this
spec ran, the full matrix was not rerun, and `pnpm perf:gpu` was not run. A report, never a
gate: nothing asserts these numbers.

Dropped frames in the sweep, median (min–max) of 3 runs:

| scenario | renderer | crosshair | 1× | 4× |
| --- | --- | --- | --- | --- |
| `scatter-300k` | canvas | SVG | 34 (34–35) | 35 (34–37) |
| `scatter-300k` | canvas | painted | 37 (35–37) | 35 (34–36) |
| `scatter-300k` | WebGL | SVG | 0 (0–0) | 0 (0–0) |
| `scatter-300k` | WebGL | painted | 34 (34–35) | 35 (35–36) |
| `scatter-300k` | ECharts | its own | 5 (3–6) | 3 (0–5) |
| `scatter-1m` | canvas | SVG | 0 (0–0) | 0 (0–0) |
| `scatter-1m` | canvas | painted | 0 (0–0) | 0 (0–0) |
| `scatter-1m` | WebGL | SVG | 0 (0–0) | 0 (0–0) |
| `scatter-1m` | WebGL | painted | 0 (0–0) | 0 (0–0) |
| `scatter-1m` | ECharts | its own | 3 (0–4) | 2 (2–3) |

The same sweep before Issue #11's changes, the same day, unthrottled, SVG crosshair only (not
kept in the repository): `scatter-300k` canvas 35, 35, 35, WebGL 0, 0, 0, ECharts 5, 0, 0;
`scatter-1m` canvas 29, 0, 0, WebGL 0, 0, 0, ECharts 3, 2, 0.

What the numbers say, plainly:

- **The painted crosshair did not remove the dropped frames here.** On the canvas painter at
  300 k the count is the same with either crosshair (34–37), and on WebGL at 300 k painting the
  crosshair went from 0 to 34–36. At 1 M every Fragiola row dropped none, with either crosshair.
- **Cause A as it was recorded did not reproduce.** The earlier runs had the best Fragiola
  renderer a few frames behind ECharts; in these runs WebGL with the SVG crosshair dropped none
  in all 12 runs at 300 k and 1 M, and ECharts dropped 0–6.
- **The drops come in two modes, not by degrees**: a run drops none or about 35 (29 once at 1 M
  before the changes), and script time does not tell them apart (p95 3–5 ms a frame in every
  row). The canvas painter does not repaint on a hover, so at 300 k the frames are lost with no
  canvas of the chart written. With the painted crosshair the GPU share of a frame rises on
  this software GPU (p95 6–13 ms unthrottled against about 1 ms), which a hardware GPU may not
  show. No cause was found for the mode, and why 300 k lands in it and 1 M does not was not
  found either.
- **Open:** the same spec on a hardware GPU. Until then nothing here shows the painted crosshair
  to be faster than the SVG one; it stays an opt-in part for apps that want the hover drawn
  without the DOM.

## Streaming: `data.append` beside uPlot, lightweight-charts and ECharts

Epic #9, Issue #8. A line of 1 M points takes 100 points more every 100 ms, with no input: the
playground's `live-feed` on `data.append` (SVG, a window of 1 M: the oldest 100 are dropped with
each tick) beside three pages of the perf app fed the same walk (`apps/perf/src/kit/feed.ts`):

- **uPlot 1.6.32**, `setData` with the whole columns each tick (it has no append), the window kept
  at 1 M by sliding the columns in place;
- **lightweight-charts 5.3.0**, `setData` once and then `update()` for each of the 100 points of a
  tick, its incremental path; it cannot drop the oldest points short of `setData`, so its series
  grows; its time scale shifts with each new bar; all 1 M in view needs `minBarSpacing` far under
  its default;
- **ECharts 6.1.0**, `setOption` with the whole dataset each tick (the page Epic H already had).

Two views: **`streaming`**, the whole window in view, and **`streaming-tail`**, the last 2 000
points in view and following the newest (Fragiola: `viewport.zoom` to the tail, which then
follows by the model's policy; uPlot: `setScale` each tick; lightweight-charts:
`setVisibleLogicalRange` once; ECharts: a `dataZoom` share with `filterMode: "filter"`).

`pnpm perf streaming` on 8 December 2026 (working tree on `889b2b5`; [streaming.json](data/streaming.json),
[streaming-tail.json](data/streaming-tail.json)), 5 s per run, 3 runs, 1× and 4× CPU.
**Every number is software**: headless Chromium on SwiftShader, as the rest of this report;
`pnpm perf:gpu` was not run. Only these two scenarios ran (the full matrix was not rerun), and
the `streaming-tail` test failed twice in its own preparation before the run reported here (the
harness read the viewport's end wrongly; fixed in the spec, no library involved). **Nothing gates
on these numbers.**

The feed changes the chart ten times a second, so **10 presented frames a second is every tick
shown**; fewer means ticks piled up. "Tick" is what the page's own timer measured around the
library call and the microtasks it queued (p50, ms); what a library leaves to its next frame is in
the frames, not there. For Fragiola the tick is `data.append` alone, and "view" is the engine's
view computation it caused.

**`streaming`: the whole 1 M in view**

| | CPU | presented fps (3 runs) | frame p95, ms | tick p50, ms | first render, ms | heap, MB |
| --- | --- | --- | --- | --- | --- | --- |
| Fragiola (SVG) | 1× | 9.95 / 9.98 / 9.98 | 107–111 | 0.5 (view 6.8) | 106 | 15 |
| uPlot | 1× | 9.99 / 9.99 / 9.99 | 121–132 | 30.0 | 134 | 12 |
| lightweight-charts | 1× | 0.89 / 0.83 / 0.82 | 1 302–1 410 | 966 | 2 228 | 1 252 |
| ECharts | 1× | 3.21 / 3.02 / 3.08 | 335–375 | 323 | 546 | 184 |
| Fragiola (SVG) | 4× | 9.99 / 9.99 / 9.99 | 101–102 | 0.5 (view 6.7) | 368 | 26 |
| uPlot | 4× | 9.99 / 9.99 / 9.99 | 103 | 45.6 | 379 | 28 |
| lightweight-charts | 4× | 0.20 / 0.18 / 0.18 | 5 144–5 503 | 3 937 | 8 630 | 1 100 |
| ECharts | 4× | 0.72 / 0.73 / 0.73 | 1 381–1 448 | 1 333 | 1 967 | 115 |

**`streaming-tail`: the last 2 000 points in view, following**

| | CPU | presented fps (3 runs) | frame p95, ms | tick p50, ms | first render, ms | heap, MB |
| --- | --- | --- | --- | --- | --- | --- |
| Fragiola (SVG) | 1× | 9.98 / 9.97 / 9.98 | 105–106 | 0.6 (view 2.1) | 103 | 15 |
| uPlot | 1× | 9.98 / 9.99 / 9.98 | 100–105 | 4.5 | 125 | 17 |
| lightweight-charts | 1× | 0.75 / 0.92 / 1.01 | 1 115–1 342 | 921 | 2 250 | 938 |
| ECharts | 1× | 3.09 / 3.02 / 3.21 | 349–354 | 314 | 520 | 137 |
| Fragiola (SVG) | 4× | 9.99 / 9.99 / 9.99 | 101 | 0.5 (view 1.6) | 412 | 45 |
| uPlot | 4× | 9.99 / 9.99 / 9.99 | 101–102 | 6.1 | 337 | 22 |
| lightweight-charts | 4× | 0.20 / 0.22 / 0.22 | 4 495–4 943 | 3 526 | 8 099 | 698 |
| ECharts | 4× | 0.73 / 0.74 / 0.75 | 1 379–1 395 | 1 336 | 1 998 | 57 |

What the numbers say, and what they do not:

- **Fragiola and uPlot both show every tick** in both views, at 1× and 4×. They differ in what a
  tick costs the main thread: `data.append` is 0.5–0.6 ms whatever the view, and the view after it
  1.6–7 ms (the whole window in view is downsampled again from the block index; the tail is
  2 000 points); uPlot's `setData` goes through the columns again, 30–46 ms with the whole
  window in view and 4.5–6 ms on the tail. First render at 4× is uPlot's on the tail (337 against
  412 ms) and level on the whole window.
- **lightweight-charts does not keep up at 1 M points**: one tick's 100 `update()` calls took
  about 0.9 s (3.5–3.9 s at 4×), in both views, so under one frame a second was presented. The
  cost followed the series' length, not the view: an ad hoc run of the same page at
  `?points=100000` measured about 90 ms a tick and at `?points=10000` about 25–40 ms (one load
  each, not in the JSON). It is built for one bar at a time on tens of thousands of bars, in
  object rows (1.0–1.25 GB of heap here): 100 new time points ten times a second on 1 M is outside
  that. Its `enableConflation` option was tried and changed nothing here (840–880 ms a tick with
  and without); the page leaves it off (`?conflate` turns it on).
- **ECharts** sets the whole dataset again and samples it (LTTB): about 0.32 s a tick, 3 frames a
  second.
- The pages are not the same work: Fragiola, uPlot and ECharts keep a window and drop the head,
  lightweight-charts grows; Fragiola draws SVG, the others canvas. Fragiola's page also has what
  the playground scenario carries (hover, focus, selection, the live region), which the baseline
  pages do not.
- Fragiola's dropped frames with the whole window in view at 1× (20–49 in 5 s, 0 at 4× and 0 on
  the tail) are vsyncs the trace counts while a tick's frame is rastered (39–44 ms p50 of software
  raster a frame, against 11 ms of script): every tick was still
  presented. uPlot's rows show the same (72–95 at 1×, 121–153 at 4×).

## Epic H: every family on the render pipeline, measured once against ECharts

Epic H (#45), Issues #41–#44. Every family hands its marks as buffers in a layout space of its own
and its viewport as a transform (decisions 88–98): polar, statistical, financial and matrix
(#41), hierarchy, flow and network with the force layout optionally in a worker (#42),
geographic and 3D (#43), and one rendering path for all of them (#44). The engine tests count
the layout runs: no zoom, pan, camera step or force step builds buffers. Then the whole matrix
ran once at the end (decision 100): every playground scenario beside its ECharts or ECharts GL
page, load, wheel zoom, drag pan and hover, at 1× and 4× CPU, 3 repeats.

**What the matrix found, and what was fixed before the merge.**
- the canvas marks painter made every mark as an object at each step (heatmap zoom at 1×:
  49 fps against 55), decision 102;
- a map of 100 000 points ran a layout per zoom level and a hit test over every shape:
  it now zooms across its levels as one step, finds a point's mark by arithmetic and tests few
  shapes (decisions 105–106; zoom 58.2 / 57.9 fps against ECharts' 59.0 / 54.9);
- the first frame waited on a layout at size 0, a forced layout and idle work
  (decision 107), and idle work ran two slices a frame during a hover sweep (decision 108;
  `scatter-10m` hover from 30 dropped frames to 0);
- the playground's Suspense reveal added about 300 ms to every load (decision 99);
- a map's own drag now steps as a pan (decision 101);
- **the harness itself**: Playwright's trace screencast made the compositor copy every frame
  and caused the hover "worse" rows of the first final run (decision 109); the perf projects
  record no trace since.

### The numbers

`node scripts/perf-matrix.ts` over the reports of the final run (`bb03835`, 7 December 2026,
[data](data/)). **Every number is software**: headless Chromium's SwiftShader on this machine,
whose NVIDIA driver and library disagree, so no GPU was reachable and `pnpm perf:gpu` was not
run; software WebGL is left out at 5 M and 10 M (decision 68). Fragiola's best renderer against
the baseline's worst run, both at the display's rate decided by the dropped frames
(decisions 100 and 104). `line-1m-canvas` has no page of its own on the baseline side (its
ECharts and uPlot rows are `line-1m`'s); `model-api` and `perf-placeholder` have none.

**233 compared rows: 230 not worse, 3 worse, each with a cause outside the chart's work.**

| row | Fragiola | ECharts | cause |
| --- | --- | --- | --- |
| `globe` wheel zoom 1× | 40.6 fps, 0 dropped, p95 17.1–17.8 ms | 47.2 fps (GL), 63–93 dropped, p95 22–28 ms | the globe reaches its closest distance after 1.7 s and has nothing new to draw for 0.83 s; ECharts GL keeps redrawing (decision 110) |
| `heatmap` wheel zoom 1× | 50.3 fps, 5–7 dropped, p95 16.8–17.2 ms | 56.0 fps, 17–19 dropped, p95 20–23 ms | the day axis refuses a span under 7 days: 350 ms with no frame, the same at 1× and 4× (decision 110) |
| `line-1m-area` hover 1× | 2 dropped | 0 dropped | main frames dropped as the compositor restarts after the sweep's pause; no main-thread task over 9.7 ms (decision 111) |

Beside the rule: `scatter-300k`'s default canvas renderer drops 24 frames on hover at 1× and 4×
(the worker and WebGL renderers 0, ECharts 0–4). Traced: the main thread's tasks are 3–6 ms and the
GPU-side draw under 1 ms; the dropped records are main frames left open until the end of the
trace (0.2–1.3 s), not late ones, the compositor pattern Epic C reported at 300 k (it dropped
24–28 frames in Epic G's run too).

**Cost.** The JS heap after each run (`heapMb`, median) is lower than ECharts' in every scenario
but `line-10m` (34 MB against 30; uPlot 35): `candles-1m` 25 MB against 444, `live-feed` 31
against 120, `graph-5k` 26 against 89, the maps 31–36 against 38–39. Idle work (the hit indexes)
waits for the first frame, runs at most 6 ms a frame while the page draws and 12 ms slices when
it is idle (decision 108).

<details>
<summary>The full matrix (233 compared rows, software)</summary>

| scenario | case | CPU | Fragiola | baseline | verdict |
| --- | --- | --- | --- | --- | --- |
| a11y-line | load | 4× | 125.3 ms (fragiola-svg) | 174.2 ms (echarts) | not worse |
| a11y-line | load | 1× | 55.3 ms (fragiola-svg) | 82.6 ms (echarts) | not worse |
| a11y-line | drag-pan | 1× | 58.3 fps (fragiola-svg) | 59.9 fps (echarts) | not worse (both at 60 Hz) |
| a11y-line | drag-pan | 4× | 58.3 fps (fragiola-svg) | 59.7 fps (echarts) | not worse (both at 60 Hz) |
| a11y-line | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 2 dropped (echarts) | not worse |
| a11y-line | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| a11y-line | wheel-zoom | 1× | 58.1 fps (fragiola-svg) | 58.9 fps (echarts) | not worse (both at 60 Hz) |
| a11y-line | wheel-zoom | 4× | 58.3 fps (fragiola-svg) | 48.2 fps (echarts) | not worse |
| a11y-scatter | load | 4× | 309.2 ms (fragiola-canvas) | 1298.8 ms (echarts) | not worse |
| a11y-scatter | load | 1× | 86 ms (fragiola-canvas) | 350.9 ms (echarts) | not worse |
| a11y-scatter | drag-pan | 1× | 57.4 fps (fragiola-canvas) | 53.5 fps (echarts) | not worse |
| a11y-scatter | drag-pan | 4× | 50.3 fps (fragiola-canvas) | 27.9 fps (echarts) | not worse |
| a11y-scatter | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 4 dropped (echarts) | not worse |
| a11y-scatter | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 5 dropped (echarts) | not worse |
| a11y-scatter | wheel-zoom | 1× | 55.6 fps (fragiola-canvas) | 56.2 fps (echarts) | not worse |
| a11y-scatter | wheel-zoom | 4× | 43.7 fps (fragiola-canvas) | 27.7 fps (echarts) | not worse |
| ai-driven | load | 4× | 130.5 ms (fragiola-svg) | 180.4 ms (echarts) | not worse |
| ai-driven | load | 1× | 60.5 ms (fragiola-svg) | 88.1 ms (echarts) | not worse |
| ai-driven | drag-pan | 1× | 58.5 fps (fragiola-svg) | 59.9 fps (echarts) | not worse (both at 60 Hz) |
| ai-driven | drag-pan | 4× | 58.5 fps (fragiola-svg) | 59.7 fps (echarts) | not worse (both at 60 Hz) |
| ai-driven | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| ai-driven | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| ai-driven | wheel-zoom | 1× | 58.6 fps (fragiola-svg) | 58.6 fps (echarts) | not worse (both at 60 Hz) |
| ai-driven | wheel-zoom | 4× | 58.4 fps (fragiola-svg) | 52.8 fps (echarts) | not worse |
| bars-composition | load | 4× | 133.1 ms (fragiola-svg) | 190.4 ms (echarts) | not worse |
| bars-composition | load | 1× | 49.5 ms (fragiola-svg) | 80.9 ms (echarts) | not worse |
| bars-composition | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| bars-composition | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| candles-1m | load | 4× | 1438.8 ms (fragiola-canvas) | 16279.3 ms (echarts) | not worse |
| candles-1m | load | 1× | 401.4 ms (fragiola-canvas) | 7553.9 ms (echarts) | not worse |
| candles-1m | drag-pan | 1× | 58.5 fps (fragiola-canvas) | 11.9 fps (echarts) | not worse |
| candles-1m | drag-pan | 4× | 57.7 fps (fragiola-canvas) | 2.3 fps (echarts) | not worse |
| candles-1m | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 274 dropped (echarts) | not worse |
| candles-1m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 294 dropped (echarts) | not worse |
| candles-1m | wheel-zoom | 1× | 58.6 fps (fragiola-canvas) | 37.8 fps (echarts) | not worse |
| candles-1m | wheel-zoom | 4× | 56 fps (fragiola-canvas) | 8.2 fps (echarts) | not worse |
| cross-filter | load | 4× | 164.2 ms (fragiola-svg) | 196.7 ms (echarts) | not worse |
| cross-filter | load | 1× | 54.4 ms (fragiola-svg) | 82.5 ms (echarts) | not worse |
| cross-filter | drag-pan | 1× | 58.4 fps (fragiola-svg) | 59.9 fps (echarts) | not worse (both at 60 Hz) |
| cross-filter | drag-pan | 4× | 58.3 fps (fragiola-svg) | 59 fps (echarts) | not worse (both at 60 Hz) |
| cross-filter | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| cross-filter | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| cross-filter | wheel-zoom | 1× | 58.3 fps (fragiola-svg) | 58.7 fps (echarts) | not worse (both at 60 Hz) |
| cross-filter | wheel-zoom | 4× | 58.5 fps (fragiola-svg) | 30.9 fps (echarts) | not worse |
| custom-render | load | 4× | 961.2 ms (fragiola-svg) | 1183.2 ms (echarts) | not worse |
| custom-render | load | 1× | 209.8 ms (fragiola-svg) | 441.5 ms (echarts) | not worse |
| custom-render | drag-pan | 1× | 58.5 fps (fragiola-svg) | 59.2 fps (echarts) | not worse (both at 60 Hz) |
| custom-render | drag-pan | 4× | 33.3 fps (fragiola-svg) | 13.5 fps (echarts) | not worse |
| custom-render | pointer-sweep | 1× | 1 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| custom-render | pointer-sweep | 4× | 15 dropped (fragiola-svg) | 3 dropped (echarts) | not worse |
| custom-render | wheel-zoom | 1× | 57.9 fps (fragiola-svg) | 35.6 fps (echarts) | not worse |
| custom-render | wheel-zoom | 4× | 33.4 fps (fragiola-svg) | 7.5 fps (echarts) | not worse |
| globe | load | 4× | 185.6 ms (fragiola-svg) | 388.4 ms (echarts-gl) | not worse |
| globe | load | 1× | 48.7 ms (fragiola-svg) | 153.6 ms (echarts-gl) | not worse |
| globe | drag-pan | 1× | 58.3 fps (fragiola-svg) | 35.4 fps (echarts-gl) | not worse |
| globe | drag-pan | 4× | 26.6 fps (fragiola-svg) | 23 fps (echarts-gl) | not worse |
| globe | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 33 dropped (echarts-gl) | not worse |
| globe | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 67 dropped (echarts-gl) | not worse |
| globe | wheel-zoom | 1× | 40.6 fps (fragiola-svg) | 47.2 fps (echarts-gl) | **worse** |
| globe | wheel-zoom | 4× | 40.6 fps (fragiola-svg) | 38.2 fps (echarts-gl) | not worse |
| graph-5k | load | 4× | 355.7 ms (fragiola-canvas) | 3914.8 ms (echarts) | not worse |
| graph-5k | load | 1× | 92.9 ms (fragiola-canvas) | 943.9 ms (echarts) | not worse |
| graph-5k | drag-pan | 1× | 49.8 fps (fragiola-canvas) | 34 fps (echarts) | not worse |
| graph-5k | drag-pan | 4× | 12 fps (fragiola-canvas) | 8.6 fps (echarts) | not worse |
| graph-5k | pointer-sweep | 1× | 5 dropped (fragiola-canvas) | 119 dropped (echarts) | not worse |
| graph-5k | pointer-sweep | 4× | 258 dropped (fragiola-canvas) | 625 dropped (echarts) | not worse |
| graph-5k | wheel-zoom | 1× | 51.1 fps (fragiola-canvas) | 9.5 fps (echarts) | not worse |
| graph-5k | wheel-zoom | 4× | 15 fps (fragiola-canvas) | 2.2 fps (echarts) | not worse |
| heatmap | load | 4× | 312.1 ms (fragiola-canvas) | 448.5 ms (echarts) | not worse |
| heatmap | load | 1× | 80.7 ms (fragiola-canvas) | 166.6 ms (echarts) | not worse |
| heatmap | drag-pan | 1× | 58.1 fps (fragiola-canvas) | 59.3 fps (echarts) | not worse (both at 60 Hz) |
| heatmap | drag-pan | 4× | 50.2 fps (fragiola-canvas) | 13.5 fps (echarts) | not worse |
| heatmap | pointer-sweep | 1× | 2 dropped (fragiola-canvas) | 1 dropped (echarts) | not worse |
| heatmap | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 4 dropped (echarts) | not worse |
| heatmap | wheel-zoom | 1× | 50.3 fps (fragiola-canvas) | 56 fps (echarts) | **worse** |
| heatmap | wheel-zoom | 4× | 42.8 fps (fragiola-canvas) | 37.5 fps (echarts) | not worse |
| hierarchy-gallery | load | 4× | 124.7 ms (fragiola-svg) | 1164 ms (echarts) | not worse |
| hierarchy-gallery | load | 1× | 40.2 ms (fragiola-svg) | 1099.7 ms (echarts) | not worse |
| hierarchy-gallery | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| hierarchy-gallery | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| hybrid-alignment | load | 4× | 203.6 ms (fragiola-canvas) | 238 ms (echarts) | not worse |
| hybrid-alignment | load | 1× | 52.1 ms (fragiola-canvas) | 83.3 ms (echarts) | not worse |
| hybrid-alignment | drag-pan | 1× | 58.7 fps (fragiola-canvas) | 59.8 fps (echarts) | not worse (both at 60 Hz) |
| hybrid-alignment | drag-pan | 4× | 58 fps (fragiola-canvas) | 59 fps (echarts) | not worse (both at 60 Hz) |
| hybrid-alignment | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 0 dropped (echarts) | not worse |
| hybrid-alignment | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 3 dropped (echarts) | not worse |
| hybrid-alignment | wheel-zoom | 1× | 58.7 fps (fragiola-canvas) | 58.8 fps (echarts) | not worse (both at 60 Hz) |
| hybrid-alignment | wheel-zoom | 4× | 56.6 fps (fragiola-canvas) | 37.7 fps (echarts) | not worse |
| line-10m | load | 4× | 2260.5 ms (fragiola-svg) | 5320.3 ms (echarts) | not worse |
| line-10m | load | 1× | 572.2 ms (fragiola-svg) | 1382.4 ms (echarts) | not worse |
| line-10m | drag-pan | 1× | 57.5 fps (fragiola-svg) | 13.1 fps (echarts) | not worse |
| line-10m | drag-pan | 4× | 22.9 fps (fragiola-canvas) | 19 fps (echarts) | not worse |
| line-10m | pointer-sweep | 1× | 2 dropped (fragiola-canvas) | 3 dropped (echarts) | not worse |
| line-10m | pointer-sweep | 4× | 1 dropped (fragiola-svg) | 7 dropped (echarts) | not worse |
| line-10m | wheel-zoom | 1× | 43.3 fps (fragiola-canvas) | 13.7 fps (echarts) | not worse |
| line-10m | wheel-zoom | 4× | 19.2 fps (fragiola-canvas) | 3.2 fps (echarts) | not worse |
| line-1m-area | load | 4× | 799.4 ms (fragiola-svg) | 1636 ms (echarts) | not worse |
| line-1m-area | load | 1× | 212.6 ms (fragiola-svg) | 458.9 ms (echarts) | not worse |
| line-1m-area | drag-pan | 1× | 57.8 fps (fragiola-svg) | 59.4 fps (echarts) | not worse (both at 60 Hz) |
| line-1m-area | drag-pan | 4× | 32.9 fps (fragiola-svg) | 16.3 fps (echarts) | not worse |
| line-1m-area | pointer-sweep | 1× | 2 dropped (fragiola-svg) | 0 dropped (echarts) | **worse** |
| line-1m-area | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 5 dropped (echarts) | not worse |
| line-1m-area | wheel-zoom | 1× | 56.9 fps (fragiola-svg) | 37.7 fps (echarts) | not worse |
| line-1m-area | wheel-zoom | 4× | 35.1 fps (fragiola-svg) | 7.1 fps (echarts) | not worse |
| line-1m-canvas | load | 4× | 791.9 ms (fragiola-svg) | – | no baseline |
| line-1m-canvas | load | 1× | 211 ms (fragiola-svg) | – | no baseline |
| line-1m-canvas | drag-pan | 1× | 58.3 fps (fragiola-svg) | – | no baseline |
| line-1m-canvas | drag-pan | 4× | 51.7 fps (fragiola-canvas) | – | no baseline |
| line-1m-canvas | pointer-sweep | 1× | 2 dropped (fragiola-canvas) | – | no baseline |
| line-1m-canvas | pointer-sweep | 4× | 0 dropped (fragiola-svg) | – | no baseline |
| line-1m-canvas | wheel-zoom | 1× | 57.8 fps (fragiola-svg) | – | no baseline |
| line-1m-canvas | wheel-zoom | 4× | 43 fps (fragiola-canvas) | – | no baseline |
| line-1m | load | 4× | 804.3 ms (fragiola-svg) | 1631.7 ms (echarts) | not worse |
| line-1m | load | 1× | 212.8 ms (fragiola-svg) | 444.3 ms (echarts) | not worse |
| line-1m | drag-pan | 1× | 58.1 fps (fragiola-svg) | 59.2 fps (echarts) | not worse (both at 60 Hz) |
| line-1m | drag-pan | 4× | 48.2 fps (fragiola-svg) | 18.5 fps (echarts) | not worse |
| line-1m | pointer-sweep | 1× | 2 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| line-1m | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 4 dropped (echarts) | not worse |
| line-1m | wheel-zoom | 1× | 56.4 fps (fragiola-svg) | 42.1 fps (echarts) | not worse |
| line-1m | wheel-zoom | 4× | 29.7 fps (fragiola-svg) | 7.7 fps (echarts) | not worse |
| live-feed | load | 4× | 491.9 ms (fragiola-svg) | 2026.3 ms (echarts) | not worse |
| live-feed | load | 1× | 131.5 ms (fragiola-svg) | 603.8 ms (echarts) | not worse |
| live-feed | drag-pan | 1× | 53.4 fps (fragiola-svg) | 18.6 fps (echarts) | not worse |
| live-feed | drag-pan | 4× | 24.3 fps (fragiola-svg) | 4 fps (echarts) | not worse |
| live-feed | pointer-sweep | 1× | 18 dropped (fragiola-svg) | 425 dropped (echarts) | not worse |
| live-feed | pointer-sweep | 4× | 172 dropped (fragiola-svg) | 983 dropped (echarts) | not worse |
| live-feed | wheel-zoom | 1× | 58.4 fps (fragiola-svg) | 5.2 fps (echarts) | not worse |
| live-feed | wheel-zoom | 4× | 23.6 fps (fragiola-svg) | 0.8 fps (echarts) | not worse |
| map-points-100k | load | 4× | 434 ms (fragiola-canvas) | 681.1 ms (echarts) | not worse |
| map-points-100k | load | 1× | 155.1 ms (fragiola-canvas) | 244.4 ms (echarts) | not worse |
| map-points-100k | drag-pan | 1× | 59.1 fps (fragiola-canvas) | 59.3 fps (echarts) | not worse (both at 60 Hz) |
| map-points-100k | drag-pan | 4× | 58.8 fps (fragiola-canvas) | 35.5 fps (echarts) | not worse |
| map-points-100k | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 0 dropped (echarts) | not worse |
| map-points-100k | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 3 dropped (echarts) | not worse |
| map-points-100k | wheel-zoom | 1× | 58.2 fps (fragiola-canvas) | 59 fps (echarts) | not worse (both at 60 Hz) |
| map-points-100k | wheel-zoom | 4× | 57.9 fps (fragiola-canvas) | 54.9 fps (echarts) | not worse |
| polar-gallery | load | 4× | 136.1 ms (fragiola-svg) | 237.6 ms (echarts) | not worse |
| polar-gallery | load | 1× | 43.8 ms (fragiola-svg) | 94 ms (echarts) | not worse |
| polar-gallery | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| polar-gallery | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| sankey | load | 4× | 114.4 ms (fragiola-svg) | 147.2 ms (echarts) | not worse |
| sankey | load | 1× | 41.2 ms (fragiola-svg) | 28.3 ms (echarts) | not worse |
| sankey | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| sankey | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 3 dropped (echarts) | not worse |
| scatter-10m | load | 4× | 1382.8 ms (fragiola-canvas) | 26064.8 ms (echarts) | not worse |
| scatter-10m | load | 1× | 1139.3 ms (fragiola-canvas) | 7403.9 ms (echarts) | not worse |
| scatter-10m | drag-pan | 1× | 58.3 fps (fragiola-canvas) | 48 fps (echarts) | not worse |
| scatter-10m | drag-pan | 4× | 58.3 fps (fragiola-canvas) | 38.6 fps (echarts) | not worse |
| scatter-10m | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 2 dropped (echarts) | not worse |
| scatter-10m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 2 dropped (echarts) | not worse |
| scatter-10m | wheel-zoom | 1× | 58 fps (fragiola-canvas) | 54.9 fps (echarts) | not worse |
| scatter-10m | wheel-zoom | 4× | 52.1 fps (fragiola-canvas) | 28.4 fps (echarts) | not worse |
| scatter-1m-worker | load | 4× | 625.5 ms (fragiola-worker) | 3580.6 ms (echarts) | not worse |
| scatter-1m-worker | load | 1× | 162.3 ms (fragiola-worker) | 883 ms (echarts) | not worse |
| scatter-1m-worker | drag-pan | 1× | 58.4 fps (fragiola-worker) | 46.3 fps (echarts) | not worse |
| scatter-1m-worker | drag-pan | 4× | 58.4 fps (fragiola-worker) | 26.3 fps (echarts) | not worse |
| scatter-1m-worker | pointer-sweep | 1× | 0 dropped (fragiola-worker) | 0 dropped (echarts) | not worse |
| scatter-1m-worker | pointer-sweep | 4× | 0 dropped (fragiola-worker) | 3 dropped (echarts) | not worse |
| scatter-1m-worker | wheel-zoom | 1× | 58.6 fps (fragiola-worker) | 54.6 fps (echarts) | not worse |
| scatter-1m-worker | wheel-zoom | 4× | 58.2 fps (fragiola-worker) | 24.8 fps (echarts) | not worse |
| scatter-1m | load | 4× | 598.6 ms (fragiola-worker) | 1503.9 ms (echarts-gl) | not worse |
| scatter-1m | load | 1× | 158.5 ms (fragiola-worker) | 424.7 ms (echarts-gl) | not worse |
| scatter-1m | drag-pan | 1× | 59.1 fps (fragiola-canvas) | 48.7 fps (echarts) | not worse |
| scatter-1m | drag-pan | 4× | 58.5 fps (fragiola-canvas) | 31.3 fps (echarts) | not worse |
| scatter-1m | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 0 dropped (echarts) | not worse |
| scatter-1m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 0 dropped (echarts-gl) | not worse |
| scatter-1m | wheel-zoom | 1× | 58.6 fps (fragiola-worker) | 54.9 fps (echarts) | not worse |
| scatter-1m | wheel-zoom | 4× | 58.5 fps (fragiola-worker) | 28.5 fps (echarts) | not worse |
| scatter-300k | load | 4× | 278.2 ms (fragiola-worker) | 1225.5 ms (echarts) | not worse |
| scatter-300k | load | 1× | 80.4 ms (fragiola-worker) | 353.6 ms (echarts) | not worse |
| scatter-300k | drag-pan | 1× | 58.6 fps (fragiola-worker) | 53.6 fps (echarts) | not worse |
| scatter-300k | drag-pan | 4× | 58.3 fps (fragiola-worker) | 29.9 fps (echarts) | not worse |
| scatter-300k | pointer-sweep | 1× | 0 dropped (fragiola-webgl) | 0 dropped (echarts) | not worse |
| scatter-300k | pointer-sweep | 4× | 0 dropped (fragiola-webgl) | 4 dropped (echarts) | not worse |
| scatter-300k | wheel-zoom | 1× | 58.4 fps (fragiola-worker) | 54.7 fps (echarts) | not worse |
| scatter-300k | wheel-zoom | 4× | 57.8 fps (fragiola-worker) | 28.5 fps (echarts) | not worse |
| scatter-3d | load | 4× | 230.8 ms (fragiola-webgl) | 268.4 ms (echarts-gl) | not worse |
| scatter-3d | load | 1× | 84.4 ms (fragiola-webgl) | 109.8 ms (echarts-gl) | not worse |
| scatter-3d | drag-pan | 1× | 58.4 fps (fragiola-webgl) | 59.5 fps (echarts-gl) | not worse (both at 60 Hz) |
| scatter-3d | drag-pan | 4× | 58.2 fps (fragiola-webgl) | 59.6 fps (echarts-gl) | not worse (both at 60 Hz) |
| scatter-3d | pointer-sweep | 1× | 0 dropped (fragiola-webgl) | 3 dropped (echarts-gl) | not worse |
| scatter-3d | pointer-sweep | 4× | 0 dropped (fragiola-webgl) | 6 dropped (echarts-gl) | not worse |
| scatter-3d | wheel-zoom | 1× | 58.3 fps (fragiola-webgl) | 59.5 fps (echarts-gl) | not worse (both at 60 Hz) |
| scatter-3d | wheel-zoom | 4× | 58 fps (fragiola-webgl) | 59.1 fps (echarts-gl) | not worse (both at 60 Hz) |
| scatter-5m | load | 4× | 790.3 ms (fragiola-canvas) | 13023.6 ms (echarts) | not worse |
| scatter-5m | load | 1× | 610.7 ms (fragiola-canvas) | 3767.1 ms (echarts) | not worse |
| scatter-5m | drag-pan | 1× | 58.6 fps (fragiola-worker) | 48.7 fps (echarts) | not worse |
| scatter-5m | drag-pan | 4× | 58.3 fps (fragiola-worker) | 42.3 fps (echarts) | not worse |
| scatter-5m | pointer-sweep | 1× | 0 dropped (fragiola-canvas) | 3 dropped (echarts) | not worse |
| scatter-5m | pointer-sweep | 4× | 0 dropped (fragiola-canvas) | 3 dropped (echarts) | not worse |
| scatter-5m | wheel-zoom | 1× | 58.6 fps (fragiola-worker) | 55.8 fps (echarts) | not worse |
| scatter-5m | wheel-zoom | 4× | 58.5 fps (fragiola-worker) | 27.8 fps (echarts) | not worse |
| stats-gallery | load | 4× | 165.9 ms (fragiola-svg) | 181.5 ms (echarts) | not worse |
| stats-gallery | load | 1× | 54.8 ms (fragiola-svg) | 93.1 ms (echarts) | not worse |
| stats-gallery | drag-pan | 1× | 57.9 fps (fragiola-svg) | 46.4 fps (echarts) | not worse |
| stats-gallery | drag-pan | 4× | 58.3 fps (fragiola-svg) | 46.3 fps (echarts) | not worse |
| stats-gallery | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| stats-gallery | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| stats-gallery | wheel-zoom | 1× | 58.4 fps (fragiola-svg) | 48.4 fps (echarts) | not worse |
| stats-gallery | wheel-zoom | 4× | 58.5 fps (fragiola-svg) | 47.8 fps (echarts) | not worse |
| surface-3d | load | 4× | 185.1 ms (fragiola-webgl) | 260.4 ms (echarts-gl) | not worse |
| surface-3d | load | 1× | 74 ms (fragiola-webgl) | 111.9 ms (echarts-gl) | not worse |
| surface-3d | drag-pan | 1× | 58.2 fps (fragiola-webgl) | 59.5 fps (echarts-gl) | not worse (both at 60 Hz) |
| surface-3d | drag-pan | 4× | 58.3 fps (fragiola-webgl) | 58.8 fps (echarts-gl) | not worse (both at 60 Hz) |
| surface-3d | pointer-sweep | 1× | 0 dropped (fragiola-webgl) | 3 dropped (echarts-gl) | not worse |
| surface-3d | pointer-sweep | 4× | 0 dropped (fragiola-webgl) | 2 dropped (echarts-gl) | not worse |
| surface-3d | wheel-zoom | 1× | 58.6 fps (fragiola-webgl) | 59 fps (echarts-gl) | not worse (both at 60 Hz) |
| surface-3d | wheel-zoom | 4× | 57.3 fps (fragiola-webgl) | 54.8 fps (echarts-gl) | not worse |
| synced-charts | load | 4× | 871 ms (fragiola-svg) | 2073.3 ms (echarts) | not worse |
| synced-charts | load | 1× | 292 ms (fragiola-svg) | 508 ms (echarts) | not worse |
| synced-charts | drag-pan | 1× | 58.4 fps (fragiola-svg) | 59.2 fps (echarts) | not worse (both at 60 Hz) |
| synced-charts | drag-pan | 4× | 31 fps (fragiola-svg) | 18.6 fps (echarts) | not worse |
| synced-charts | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| synced-charts | pointer-sweep | 4× | 2 dropped (fragiola-svg) | 6 dropped (echarts) | not worse |
| synced-charts | wheel-zoom | 1× | 52 fps (fragiola-svg) | 29.2 fps (echarts) | not worse |
| synced-charts | wheel-zoom | 4× | 28.7 fps (fragiola-svg) | 6.2 fps (echarts) | not worse |
| undo | load | 4× | 147.7 ms (fragiola-svg) | 327.5 ms (echarts) | not worse |
| undo | load | 1× | 57.4 ms (fragiola-svg) | 139.7 ms (echarts) | not worse |
| undo | drag-pan | 1× | 58.5 fps (fragiola-svg) | 60 fps (echarts) | not worse (both at 60 Hz) |
| undo | drag-pan | 4× | 58.1 fps (fragiola-svg) | 57.6 fps (echarts) | not worse (both at 60 Hz) |
| undo | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| undo | pointer-sweep | 4× | 1 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| undo | wheel-zoom | 1× | 58.7 fps (fragiola-svg) | 58.8 fps (echarts) | not worse (both at 60 Hz) |
| undo | wheel-zoom | 4× | 58.5 fps (fragiola-svg) | 19.1 fps (echarts) | not worse |
| url-state | load | 4× | 176.4 ms (fragiola-svg) | 219 ms (echarts) | not worse |
| url-state | load | 1× | 62.4 ms (fragiola-svg) | 111.2 ms (echarts) | not worse |
| url-state | drag-pan | 1× | 58.5 fps (fragiola-svg) | 59.9 fps (echarts) | not worse (both at 60 Hz) |
| url-state | drag-pan | 4× | 58.1 fps (fragiola-svg) | 59.4 fps (echarts) | not worse (both at 60 Hz) |
| url-state | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 0 dropped (echarts) | not worse |
| url-state | pointer-sweep | 4× | 1 dropped (fragiola-svg) | 1 dropped (echarts) | not worse |
| url-state | wheel-zoom | 1× | 58.6 fps (fragiola-svg) | 58.7 fps (echarts) | not worse (both at 60 Hz) |
| url-state | wheel-zoom | 4× | 55.7 fps (fragiola-svg) | 44.2 fps (echarts) | not worse |
| world-choropleth | load | 4× | 188.1 ms (fragiola-svg) | 216.5 ms (echarts) | not worse |
| world-choropleth | load | 1× | 55 ms (fragiola-svg) | 95.5 ms (echarts) | not worse |
| world-choropleth | drag-pan | 1× | 57.9 fps (fragiola-svg) | 58.4 fps (echarts) | not worse (both at 60 Hz) |
| world-choropleth | drag-pan | 4× | 58 fps (fragiola-svg) | 54 fps (echarts) | not worse |
| world-choropleth | pointer-sweep | 1× | 0 dropped (fragiola-svg) | 5 dropped (echarts) | not worse |
| world-choropleth | pointer-sweep | 4× | 0 dropped (fragiola-svg) | 5 dropped (echarts) | not worse |
| world-choropleth | wheel-zoom | 1× | 56.6 fps (fragiola-svg) | 58.5 fps (echarts) | not worse |
| world-choropleth | wheel-zoom | 4× | 58.1 fps (fragiola-svg) | 57.6 fps (echarts) | not worse (both at 60 Hz) |

3 case(s) worse than the baseline.

</details>

## Epic G: one render pipeline for every chart

Epic G (#40), Issues #37–#39. How ECharts and zrender keep each series type fast is surveyed in
[echarts-techniques.md](echarts-techniques.md); this Epic builds one pipeline from those
techniques (decisions 78–87) and moves the cartesian series onto it:

- **mark buffers** (`createMarkBuffersBuilder`, `seriesBuffers`): runs of one shape kind as typed
  columns; a scatter's and a line's are the data store's own arrays, zero copy;
- **the viewport as a transform** (`ViewTransform`): a buffer layout runs again only when its
  data or its `layoutKey` changes; a zoom or a pan is a new transform over the same buffers
  (`ViewStats.layoutRuns`);
- **one spatial index** (`createBufferIndex`) over the buffers in layout space, queried through
  the transform, built in idle time;
- **marks on demand** (`BufferView`): `Mark` objects only for hover, focus, selection, the
  keyboard, the live region, the data table and `Chart.Marks`;
- **painters**: the canvas marks painter batched by look with a level of detail, stable-sample
  gesture steps, progressive chunks, a blend at rest and an optional overlay canvas; a WebGL
  marks painter whose steps are uniforms only (`ChartMarksWebgl`); the cartesian WebGL painter
  uploads the buffers' columns.

**What it shows.** `pipeline-shapes` (hidden) lays out one mark of every shape kind as buffers on
two linear axes. Every kind drawn by the canvas, WebGL and SVG lights the direct paint's pixels
within one device pixel, at DPR 1 and 2, at rest and zoomed (measured: canvas 0, SVG 0, WebGL
0–1; `e2e/src/alignment/pipeline-alignment.test.ts`). With 300 000 points a wheel zoom and a drag
pan draw sampled steps (9 in the check) and no step lights a pixel the exact frame leaves dark
(`e2e/src/behaviour/pipeline-gesture-frames.test.ts`). The perf runs now record the layouts run
and the painter's stats (`pipeline` in each run): every cartesian zoom and pan above ran **0
layouts**, and the WebGL and worker painters uploaded only at load. `candles-1m` still lays out
at every step (about one layout per frame): the financial family moves to buffers in Epic H.

### The numbers

`pnpm perf` narrowed to Fragiola's renderers (`PERF_RENDERERS`), 3 repeats, median fps (min–max),
load in ms. **Every number is software**: headless Chromium's SwiftShader, on this machine whose
NVIDIA driver and library still disagree (`nvidia-smi`: "Driver/library version mismatch"), so no
GPU was reachable and `pnpm perf:gpu` was not run. Software WebGL is left out at 5 M and 10 M
(decision 68). **main** is `0e99a07` (Epic F merged) in its own worktree; **Epic G** is this
branch; both measured the same day with the same harness ([before](data/epic-g/before/),
[after](data/epic-g/after/)). `candles-1m`, `line-10m` and `scatter-1m` were measured again as a
pair after the fix of decision 85 (branch first, then main), and those are the rows below.
`bars-composition` has no perf spec, so bars are not in the table. Hover (`pointer-sweep`) is in
the JSONs and unchanged within the spread.

| scenario | renderer | case | CPU | main `0e99a07` | Epic G |
| --- | --- | --- | --- | --- | --- |
| `scatter-300k` | canvas | drag-pan, fps | 1× | 46.6 (46.3–58.1) | 58.2 (57.4–58.5) |
| `scatter-300k` | canvas | drag-pan, fps | 4× | 54.0 (53.7–56.3) | 56.8 (55.7–56.9) |
| `scatter-300k` | canvas | load: first points / fully drawn | 1× | 422 / 422 | 375 / 375 |
| `scatter-300k` | canvas | load: first points / fully drawn | 4× | 585 / 585 | 599 / 599 |
| `scatter-300k` | canvas | wheel-zoom, fps | 1× | 57.7 (45.0–58.3) | 58.0 (57.6–58.4) |
| `scatter-300k` | canvas | wheel-zoom, fps | 4× | 42.0 (40.8–42.2) | 40.6 (40.5–42.1) |
| `scatter-300k` | webgl | drag-pan, fps | 1× | 13.4 (13.3–13.5) | 12.6 (12.6–12.6) |
| `scatter-300k` | webgl | drag-pan, fps | 4× | 10.8 (10.8–10.8) | 10.7 (10.6–10.8) |
| `scatter-300k` | webgl | load: first points / fully drawn | 1× | 552 / 552 | 521 / 521 |
| `scatter-300k` | webgl | load: first points / fully drawn | 4× | 708 / 708 | 754 / 754 |
| `scatter-300k` | webgl | wheel-zoom, fps | 1× | 16.9 (15.4–17.0) | 15.7 (13.5–16.4) |
| `scatter-300k` | webgl | wheel-zoom, fps | 4× | 13.2 (12.2–14.5) | 11.9 (11.6–14.3) |
| `scatter-300k` | worker | drag-pan, fps | 1× | 58.1 (57.6–58.3) | 58.1 (58.0–58.3) |
| `scatter-300k` | worker | drag-pan, fps | 4× | 58.0 (57.5–58.0) | 56.2 (45.0–57.6) |
| `scatter-300k` | worker | load: first points / fully drawn | 1× | 416 / 416 | 380 / 380 |
| `scatter-300k` | worker | load: first points / fully drawn | 4× | 535 / 535 | 545 / 545 |
| `scatter-300k` | worker | wheel-zoom, fps | 1× | 57.6 (47.2–58.1) | 58.2 (58.1–58.2) |
| `scatter-300k` | worker | wheel-zoom, fps | 4× | 57.3 (57.1–57.5) | 57.3 (55.9–57.4) |
| `scatter-1m` | canvas | drag-pan, fps | 1× | 58.0 (55.6–59.5) | 59.0 (58.7–59.1) |
| `scatter-1m` | canvas | drag-pan, fps | 4× | 51.2 (46.1–51.5) | 38.7 (35.1–56.6) |
| `scatter-1m` | canvas | load: first points / fully drawn | 1× | 403 / 403 | 445 / 445 |
| `scatter-1m` | canvas | load: first points / fully drawn | 4× | 1 015 / 1 015 | 936 / 936 |
| `scatter-1m` | canvas | wheel-zoom, fps | 1× | 58.9 (54.5–59.0) | 59.3 (58.2–59.3) |
| `scatter-1m` | canvas | wheel-zoom, fps | 4× | 31.9 (30.2–32.2) | 36.9 (36.3–38.4) |
| `scatter-1m` | webgl | drag-pan, fps | 1× | 3.9 (3.8–3.9) | 3.9 (3.4–4.0) |
| `scatter-1m` | webgl | drag-pan, fps | 4× | 3.1 (3.0–3.1) | 3.7 (3.6–3.7) |
| `scatter-1m` | webgl | load: first points / fully drawn | 1× | 946 / 946 | 834 / 834 |
| `scatter-1m` | webgl | load: first points / fully drawn | 4× | 1 571 / 1 571 | 1 347 / 1 347 |
| `scatter-1m` | webgl | wheel-zoom, fps | 1× | 3.9 (3.8–4.0) | 4.1 (4.0–4.4) |
| `scatter-1m` | webgl | wheel-zoom, fps | 4× | 2.7 (2.7–2.8) | 4.2 (4.1–4.2) |
| `scatter-1m` | worker | drag-pan, fps | 1× | 58.3 (58.1–58.4) | 58.0 (57.5–58.5) |
| `scatter-1m` | worker | drag-pan, fps | 4× | 54.4 (51.6–57.6) | 55.9 (55.3–57.8) |
| `scatter-1m` | worker | load: first points / fully drawn | 1× | 436 / 436 | 458 / 458 |
| `scatter-1m` | worker | load: first points / fully drawn | 4× | 917 / 917 | 864 / 864 |
| `scatter-1m` | worker | wheel-zoom, fps | 1× | 58.2 (58.0–58.5) | 58.5 (58.5–58.6) |
| `scatter-1m` | worker | wheel-zoom, fps | 4× | 45.7 (44.6–47.2) | 51.8 (50.9–54.5) |
| `scatter-5m` | canvas | drag-pan, fps | 1× | 58.5 (58.4–58.5) | 58.2 (58.1–58.4) |
| `scatter-5m` | canvas | drag-pan, fps | 4× | 57.5 (57.5–58.0) | 58.0 (57.6–58.0) |
| `scatter-5m` | canvas | load: first points / fully drawn | 1× | 713 / 778 | 712 / 792 |
| `scatter-5m` | canvas | load: first points / fully drawn | 4× | 1 079 / 1 760 | 1 054 / 1 684 |
| `scatter-5m` | canvas | wheel-zoom, fps | 1× | 58.5 (58.4–58.5) | 58.5 (58.4–58.6) |
| `scatter-5m` | canvas | wheel-zoom, fps | 4× | 46.6 (45.8–49.0) | 46.5 (45.5–46.7) |
| `scatter-5m` | worker | drag-pan, fps | 1× | 58.5 (58.3–58.5) | 58.2 (47.1–58.5) |
| `scatter-5m` | worker | drag-pan, fps | 4× | 48.8 (43.5–52.2) | 55.6 (54.5–57.7) |
| `scatter-5m` | worker | load: first points / fully drawn | 1× | 791 / 791 | 789 / 789 |
| `scatter-5m` | worker | load: first points / fully drawn | 4× | 1 250 / 1 250 | 1 159 / 1 159 |
| `scatter-5m` | worker | wheel-zoom, fps | 1× | 58.4 (58.4–58.5) | 58.6 (58.4–58.6) |
| `scatter-5m` | worker | wheel-zoom, fps | 4× | 57.0 (54.9–57.6) | 56.8 (55.9–57.0) |
| `scatter-10m` | canvas | drag-pan, fps | 1× | 58.5 (58.4–58.6) | 58.5 (58.5–58.5) |
| `scatter-10m` | canvas | drag-pan, fps | 4× | 58.0 (57.9–58.0) | 57.8 (57.5–58.0) |
| `scatter-10m` | canvas | load: first points / fully drawn | 1× | 1 208 / 1 355 | 1 204 / 1 358 |
| `scatter-10m` | canvas | load: first points / fully drawn | 4× | 1 615 / 2 771 | 1 615 / 2 842 |
| `scatter-10m` | canvas | wheel-zoom, fps | 1× | 58.2 (58.2–58.4) | 57.9 (57.5–58.3) |
| `scatter-10m` | canvas | wheel-zoom, fps | 4× | 46.1 (45.0–47.4) | 43.8 (43.7–45.9) |
| `line-1m` | svg | drag-pan, fps | 1× | 58.0 (56.5–58.2) | 58.3 (57.9–58.3) |
| `line-1m` | svg | drag-pan, fps | 4× | 40.6 (40.0–41.0) | 42.3 (42.1–43.3) |
| `line-1m` | svg | wheel-zoom, fps | 1× | 55.2 (54.2–56.4) | 54.6 (53.5–55.7) |
| `line-1m` | svg | wheel-zoom, fps | 4× | 28.0 (27.7–34.6) | 33.6 (28.7–38.6) |
| `line-1m-canvas` | canvas | drag-pan, fps | 1× | 58.0 (57.6–58.3) | 58.5 (57.8–58.9) |
| `line-1m-canvas` | canvas | drag-pan, fps | 4× | 52.1 (52.1–53.3) | 52.0 (51.4–52.5) |
| `line-1m-canvas` | canvas | wheel-zoom, fps | 1× | 57.7 (57.1–58.8) | 58.2 (58.2–58.5) |
| `line-1m-canvas` | canvas | wheel-zoom, fps | 4× | 38.7 (37.3–39.3) | 38.8 (38.6–39.1) |
| `line-1m-canvas` | svg | drag-pan, fps | 1× | 57.6 (56.5–58.4) | 57.8 (57.7–58.2) |
| `line-1m-canvas` | svg | drag-pan, fps | 4× | 42.3 (40.6–43.8) | 43.5 (41.8–43.6) |
| `line-1m-canvas` | svg | wheel-zoom, fps | 1× | 55.2 (53.7–56.0) | 56.3 (56.2–57.4) |
| `line-1m-canvas` | svg | wheel-zoom, fps | 4× | 34.1 (28.7–35.8) | 28.2 (28.1–35.3) |
| `line-1m-area` | svg | wheel-zoom, fps | 1× | 48.2 (47.8–54.4) | 53.5 (51.2–57.7) |
| `line-1m-area` | svg | wheel-zoom, fps | 4× | 31.9 (30.6–32.8) | 33.2 (32.6–34.7) |
| `line-10m` | canvas | drag-pan, fps | 1× | 55.5 (55.4–55.7) | 51.7 (51.4–52.6) |
| `line-10m` | canvas | drag-pan, fps | 4× | 25.2 (23.4–29.0) | 15.3 (14.8–32.5) |
| `line-10m` | canvas | wheel-zoom, fps | 1× | 48.4 (47.6–48.6) | 46.2 (46.2–46.8) |
| `line-10m` | canvas | wheel-zoom, fps | 4× | 19.5 (18.5–19.6) | 17.9 (17.3–19.1) |
| `line-10m` | svg | drag-pan, fps | 1× | 57.2 (57.1–57.4) | 50.0 (45.1–50.7) |
| `line-10m` | svg | drag-pan, fps | 4× | 17.2 (16.7–17.2) | 15.6 (14.0–15.8) |
| `line-10m` | svg | wheel-zoom, fps | 1× | 28.4 (28.2–53.7) | 46.7 (42.9–49.7) |
| `line-10m` | svg | wheel-zoom, fps | 4× | 16.3 (16.0–17.3) | 15.6 (10.4–16.0) |
| `candles-1m` | canvas | drag-pan, fps | 1× | 58.0 (57.5–58.0) | 58.4 (58.3–58.5) |
| `candles-1m` | canvas | drag-pan, fps | 4× | 58.0 (58.0–58.0) | 57.8 (57.8–57.9) |
| `candles-1m` | canvas | wheel-zoom, fps | 1× | 58.4 (58.3–58.6) | 58.2 (57.9–58.5) |
| `candles-1m` | canvas | wheel-zoom, fps | 4× | 56.8 (56.3–57.2) | 51.3 (47.8–56.2) |

**Reading.**
- The cartesian series moved onto the pipeline without a cost at rest or on load: first points
  and fully drawn are within the spread everywhere.
- Most zoom and pan cases are equal within the run-to-run spread. The one gain in both runs is
  the canvas' `scatter-1m` zoom at 4× (38.7 → 41.3 fps, then 31.9 → 36.9); the worker's
  `scatter-1m` zoom at 4× went down in one run (56.0 → 51.1) and up in the other (45.7 → 51.8).
  The software WebGL rows move by a few tenths of a frame. Some paired-run rows are below main
  with wide ranges (`line-10m` SVG pan at 1×, 57.2 → 50.0; `candles-1m` zoom at 4×, 56.8 →
  51.3), on paths whose per-step work did not change (the SVG line, the stats layout).
- The first run of this branch put `candles-1m` at 16.8 fps on a pan at 4× (57.9 on main): the
  canvas bridged the stats layout's marks to buffers at every step. Decision 85 put the direct
  paint back for families not on buffers yet; the paired run is 57.8 against 58.0.
- **Canvas pans at 4× CPU are the open case.** Their runs are bimodal on both branches, and
  the two runs of this Epic disagree: `scatter-1m` went 43.1 → 58.4 fps in the first run and
  51.2 → 38.7 (35.1–56.6) in the paired one; `line-10m` 32.5 → 17.4 and 25.2 → 15.3 (14.8–32.5).
  An alternating A/B of `line-10m`, 5 runs a side ([data](data/epic-g/line-10m-ab/): `main-*` and `branch-*`), gave main
  32.4 and 31.9 fps, this branch 22.6 and 32.0 (zoom 18.3 / 18.1 against 18.6 / 18.2). The slow
  runs are long tasks outside the chart's frames (exact repaints when the painter sees no step
  for a frame), and a CPU profile of a 4× zoom is the same function by function on both
  branches. The series canvas painter did not change in this Epic and no cause was found in the
  code; the machine was shared with other jobs. It is recorded for Epic H to measure again.
  (Found by Issue #13: exact frames taken for a rest of one late step,
  [its section](#epic-16-issue-13-three-open-causes-of-the-canvas-painter-each-looked-at-once).)

## Epic F: big scatter zoom and pan without pixelation

Epic F (#34), Issues #32–#33. In Chrome without a GPU, the maintainer saw Epic E's canvas show
large pixel blocks after a zoom: a zoom or pan step drew the last picture stretched, or density
pyramid cells many pixels wide past the pyramid's finest level. Gesture steps now draw real
points at their true size (decisions 71–76):

- every point in view when they fit the step's budget (deep zoom), through a range query on the
  scatter index: the exact frame's very pixels;
- otherwise a uniform, stable sample of them (a fixed level per point, from a hash of its index);
- the exact frame blends in over 150 ms when the gesture rests (none under
  `prefers-reduced-motion`).

**The visual result.** The e2e check `behaviour/gesture-frames.test.ts` (in `pnpm e2e` and CI)
takes the last step of a wheel zoom and of a drag pan on `scatter-5m` and `scatter-10m`, at the
overview and deep in a sparse area. It compares each one with the exact frame of the same view,
in the same run. A step fails if it lights a pixel the exact frame leaves dark.

| run | overview zoom | overview pan | deep zoom | deep pan |
| --- | --- | --- | --- | --- |
| Epic E's `main`, 5 M | 1 708 stray of 127 068 lit | 0 | 53 543 stray of 66 769 lit | 0 |
| Epic E's `main`, 10 M | 1 692 of 135 020 | 0 | 50 980 of 73 981 | 0 |
| Epic F, 5 M | 0 of 38 060 (sample level 8) | 0 of 37 389 (8) | 0 of 13 226 (exact) | 0 of 13 509 (exact) |
| Epic F, 10 M | 0 of 38 355 (level 9) | 0 of 37 663 (9) | 0 of 23 001 (exact) | 0 of 23 414 (exact) |

Epic E's pans passed: there they moved the last exact picture by whole pixels. Its zoom steps
did not. The picture below is the deep zoom step of both, as shown on the canvas (the axes are
SVG and left out):

![A deep zoom step: Epic E's blocks, Epic F's points](epic-f-deep-zoom-step.png)

At the overview a step shows a sample: about one point in 2^level. A dense cloud looks lighter
while the gesture runs, then the full set blends in. This is the Epic's accepted risk.

### The numbers

`pnpm perf`, 3 repeats, median fps (dropped frames for hover; load in ms). **Every number is
software**: headless Chromium's SwiftShader, on the CPU paths. The machine's NVIDIA driver and its
library still disagree (`nvidia-smi`: "Driver/library version mismatch"), so no GPU was
reachable, and `pnpm perf:gpu` was not run. WebGL renderers are skipped on both sides (decision
68). **Epic E** is `main` at `7ed9c29`, measured again in this session with the same harness
(the canvas page only, [data](data/epic-f/before/)). **Epic F** and **ECharts** (its canvas,
large and progressive) come from the same runs ([`scatter-5m.json`](data/scatter-5m.json),
[`scatter-10m.json`](data/scatter-10m.json)).

| scenario | case | CPU | Epic E (canvas) | Epic F (canvas) | ECharts (canvas) |
| --- | --- | --- | --- | --- | --- |
| `scatter-5m` | wheel-zoom, fps | 1× | 57.8 (57.6–57.9) | 58.2 (58.1–58.4) | 55.1 (54.9–55.5) |
| `scatter-5m` | wheel-zoom, fps | 4× | 43.6 (43.5–43.8) | 46.5 (45.3–47.2) | 25.2 (25.2–25.6) |
| `scatter-5m` | drag-pan, fps | 1× | 57.6 (57.0–58.5) | 58.4 (58.3–58.5) | 48.5 (46.5–48.6) |
| `scatter-5m` | drag-pan, fps | 4× | 50.6 (50.1–51.1) | 58.0 (57.9–58.1) | 38.6 (36.0–39.2) |
| `scatter-5m` | hover, dropped | 1× | 3 (0–5) | 3 (2–30) | 3 (2–4) |
| `scatter-5m` | hover, dropped | 4× | 23 (19–24) | 0 (0–0) | 3 (2–3) |
| `scatter-5m` | load: first points / fully drawn | 1× | 753 / 828 | 682 / 748 | 1 084 / 3 890 |
| `scatter-5m` | load: first points / fully drawn | 4× | 1 055 / 1 729 | 1 014 / 1 629 | 2 519 / 14 340 |
| `scatter-5m` | load: interactive / hover-interactive | 1× | 910 / 1 187 | 842 / 1 134 | 1 353 |
| `scatter-5m` | load: interactive / hover-interactive | 4× | 1 690 / 2 916 | 1 614 / 2 937 | 14 352 |
| `scatter-10m` | wheel-zoom, fps | 1× | 57.1 (56.8–58.5) | 58.5 (57.3–58.5) | 55.5 (54.8–55.7) |
| `scatter-10m` | wheel-zoom, fps | 4× | 44.1 (43.5–45.6) | 47.6 (46.1–49.2) | 23.5 (23.3–25.8) |
| `scatter-10m` | drag-pan, fps | 1× | 57.1 (56.4–58.1) | 58.4 (57.5–58.5) | 47.0 (46.6–48.4) |
| `scatter-10m` | drag-pan, fps | 4× | 50.8 (50.7–51.1) | 57.8 (57.8–58.0) | 34.6 (34.0–38.1) |
| `scatter-10m` | hover, dropped | 1× | 0 (0–0) | 6 (5–8) | 3 (2–3) |
| `scatter-10m` | hover, dropped | 4× | 0 (0–12) | 0 (0–0) | 2 (2–3) |
| `scatter-10m` | load: first points / fully drawn | 1× | 1 230 / 1 386 | 1 203 / 1 340 | 1 906 / 7 508 |
| `scatter-10m` | load: first points / fully drawn | 4× | 1 647 / 2 899 | 1 602 / 2 730 | 4 466 / 28 205 |
| `scatter-10m` | load: interactive / hover-interactive | 1× | 1 384 / 1 886 | 1 332 / 1 946 | 2 167 |
| `scatter-10m` | load: interactive / hover-interactive | 4× | 2 885 / 4 848 | 2 255 / 5 017 | 28 171 |

The hit test per pointer move is unchanged: p95 0.1–0.2 ms unthrottled, 0.7 ms at 4×, before
and after.

**The steps** (`steps` in each run of the JSONs). Every zoom and pan step of these runs drew
real points: no pyramid frame and no fallback. The 5 s gestures stay near the overview, so every
step was sampled; the deep steps of the visual check were exact.

| scenario | case | CPU | points per step (3 runs) | budget at the end |
| --- | --- | --- | --- | --- |
| `scatter-5m` | wheel-zoom | 1× / 4× | 20 k–41 k / 25 k–26 k | 32 k / 48 k |
| `scatter-5m` | drag-pan | 1× / 4× | 80 k–83 k / 21 k–24 k | 213 k / 44 k |
| `scatter-10m` | wheel-zoom | 1× / 4× | 75 k–87 k / 24 k–26 k | 211 k / 36 k |
| `scatter-10m` | drag-pan | 1× / 4× | 79 k–83 k / 21 k | 210 k / 44 k |

**Reading.**
- Zoom and pan are better than Epic E or equal in every case, and stay better than ECharts'
  canvas. The largest gain is pan at 4×: 50.6 → 58.0 fps at 5 M, 50.8 → 57.8 at 10 M. A step
  now costs a few thousand sampled points read in order plus the plot's pixels. Epic E's steps
  were cheap pictures moved, then a pyramid frame at every drift.
- The first build of this Epic was slower than Epic E at 4×: 28.8 and 26.0 fps on zoom, 34.7 and
  29.9 on pan, at 5 M and 10 M. A sampled step visited every index cell in view and read values
  scattered through the series. The level groups (decision 72) and a budget measured on the
  steps themselves (decision 73) fixed that before the final runs.
- Load is unchanged within the spread. The first points and fully drawn are the same exact frame
  as before.

**The cost.**
- **Memory**, outside the JS heap (typed arrays), so not in `heapMb`:
  - the level groups take 18 bytes per grouped point, one point in 16;
  - each index cell takes a byte;
  - the step's density grid takes 5 bytes per plot pixel, and the blend's copy 4;
  - in all, about 17 MB at 10 M points and 10 MB at 5 M, beside the 160 MB and 80 MB of values;
  - the hit index itself was already built in idle time in Epic E.
- **Idle time:** sorting the cells and filling the groups takes about 45 ms per 1.7 M points in a
  Node bench, so about 270 ms at 10 M, in idle slices after the index. The useful hover comes
  that much later on the slowest case: hover-interactive at 10 M and 4× is 5.0 s, against 4.8 s.
- **Hover at 10 M unthrottled:** 6 dropped frames (5–8), against 0 for Epic E and 3 for ECharts.
  This is within the 5-frame band Q7 counts as equal.
- **During a gesture at the overview** the cloud is a sample, so it looks lighter. The exact
  frame blends in at rest.

## Epic E: 5 M and 10 M points, load, zoom and pan (the new verdict)

Epic E (#30), Issues #26–#29. The maintainer opened `scatter-5m` and `scatter-10m` in Chrome on
this machine's RTX 3070 and found ECharts clearly faster to load, zoom and pan. Every Epic C
number below was taken on a software rasterizer, so it could not show that. The maintainer's
experience is the ground truth this section answers.

**No GPU run happened.** The NVIDIA kernel module (595.99.02) and its user-space library (NVML
595.112) disagree until the machine reboots. So every new browser gets a software renderer:
headless Chromium reports `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))`, and
headed Google Chrome with its GPU flags reports no WebGL at all ("none"). The probe of
`pnpm perf:gpu` refused to run on it, which is what it is for. The verdict below therefore rests
on the **CPU paths** (the canvas and the worker, which need no GPU) against ECharts' canvas, plus
**CPU-side evidence** for WebGL from V8 profiles. After a reboot, one command gives the GPU numbers:

```sh
pnpm perf:gpu -- src/perf/scatter-5m.perf.ts src/perf/scatter-10m.perf.ts
```

It runs headed Chrome on the GPU, stops if the renderer is software, and writes
`docs/reports/data/gpu/scatter-5m.json` and `scatter-10m.json`, with the renderer string in each.

- **Q7 at 5 M and 10 M: better.** It was worse in 11 cases (zoom, pan and hover). On the CPU
  paths Fragiola is now better than ECharts' canvas, or equal, on zoom, pan, hover and load, both
  unthrottled and at 4× CPU.
  - Zoom at 4×: 43.7 fps against 24.5 at 5 M, and 43.2 against 24.2 at 10 M.
  - Pan at 4×: 50.0 against 32.9 at 5 M, and 50.3 against 31.3 at 10 M.
  - Hover at 4×: 0 dropped frames against 4 at 5 M, and 0 against 2 at 10 M.
  - Load: first points come sooner and the page is fully drawn far sooner (10 M at 4×: 2.8 s
    against 28.6 s).
  - The WebGL rows of both libraries (Fragiola's and ECharts GL) are **software, and skipped** in
    these runs (decision 68). They are open until `pnpm perf:gpu` runs.
- **What made the maintainer's Chrome slower** (named from profiles, fixed, tested): see
  [the causes](#the-causes-at-5-m-and-10-m) below.
  - The hover's hit index was built inside the first wheel step and the first hover: 227 ms at
    10 M, in one task.
  - Every wheel step ran a hit test on top of the zoom.
  - The data set was generated on the main thread: about 1 s, in both apps.
  - The WebGL upload was one block.
  - On the canvas, an exact frame touched every point at every step.
  - On a GPU, Fragiola's WebGL zoom was already uniforms. Its main-thread cost was the first
    three items.

### The causes at 5 M and 10 M

From `pnpm perf:profile`: a V8 CPU profile per renderer of the load, a 3 s wheel zoom and a 3 s
drag pan, at 10 M points, against unminified builds (decision 63). The profiles are
[before](data/epic-e/before/profile-scatter-10m.json) and
[after](data/profile/scatter-10m.json). Self time, ms, from the profiles. Software WebGL's
rasterizing shows as `program` (not script) and is left out.

- **F — the hit index on the first zoom step and the first hover (every renderer).**
  - Fragiola's WebGL zoom spent its script time in the scatter index's `build`: 227 ms in the
    first step. Next came `nearest`, the hit test re-run under the pointer on every step: 30 ms
    over 3 s, and up to 40 ms a move at 4× (cause B).
  - **Fix:** the index is built after the first frame, in idle slices, and the hover answers "not
    ready" until then (decision 57). No hit test runs during a zoom (decision 58). The query
    searches outward from the pointer and stops early (decision 70).
  - Hit test per move at 10 M, p95: 12.7 → 0.2 ms unthrottled, and 51.0 → 0.7 ms at 4×. The first
    query went from 230 ms (1 061 at 4×) to 0.2 ms (1.2), because it is built by then.
  - The WebGL zoom's script went from 327 ms to 228 ms over 3 s. What remains of it is the idle
    index build (`prepare`, 135 ms), in slices no longer than 12 ms.
- **G — the data set made on the main thread (both apps).**
  - `normal`, `clusteredScatter` and `buildScatter` took about 0.95 s of each page's load at 10 M.
  - **Fix:** both apps make it in a worker, with the same module (decision 60). It is reported as
    `poc:dataset` (0.5–1.2 s, off the main thread).
  - Fragiola's WebGL load script went from 1 302 ms to 237 ms. The ECharts pages lose the same
    work, from the same module.
- **H — one WebGL upload.**
  - `uploadOf` and `encodeValues`, about 150 ms in one task before the first frame at 10 M.
  - **Fix:** chunks of 256 k points within 8 ms a frame (decision 59). On SwiftShader the first
    frame came at 2.6 s instead of 5.8 s. Rasterizing dominates that time, so on a GPU it says
    little. The task itself is gone.
  - A test counts zero reads of the values during a zoom and a pan: no per-point CPU work.
- **C — the canvas' exact frame at every step** (Epic C's cause).
  - `densityGrid` and `projectPoints` took 2.2 s of 3 s of zoom at 10 M. A chart frame took
    119 ms at p95.
  - **Fix:** the exact frame is painted a chunk at a time and shown complete, byte-equal to a
    direct paint (decision 64). A gesture step draws the last picture transformed while it is
    close, and past that a frame from a density pyramid built in idle time (decision 65).
  - Profile after: 628 ms of script over the 3 s zoom (`pyramidGrid` 232 ms, the exact frames'
    `addPoint` 107 ms), with a chart frame at 13.6 ms at p95 (it was 119 ms).
  - A first build drew the pyramid at every step and the pan at 4× fell to 16 fps (30–50 ms a
    frame). The preview-first order fixed it: 50 fps.
- **ECharts GL re-projects every point on the CPU at every zoom frame.**
  - In its 3 s zoom at 10 M: `DataStore.get` 7.6 s, `progress` 6.1 s,
    `Cartesian2D.dataToPoint` 3.8 s and `bufferData` 2.5 s of script (the software rasterizer
    stretched the 3 s).
  - That work is on the CPU, so a GPU would not remove it. Fragiola's WebGL zoom changes only
    uniforms (tested). This is the case `pnpm perf:gpu` must settle on the GPU.

### Q7 at 5 M and 10 M after Epic E

`pnpm perf`: 3 repeats; ECharts in the same runs. The page settles first: three 40 ms idle periods
before each interaction (decision 67; it can miss Fragiola's own idle-time slices, which only
costs Fragiola). Renderer: **software** (SwiftShader). The canvas and worker
paths draw on the CPU, and the WebGL renderers of both sides are skipped (decision 68). Data:
[`scatter-5m.json`](data/scatter-5m.json), [`scatter-10m.json`](data/scatter-10m.json). Median
(min–max) fps, or dropped frames for hover.

| scenario | case | CPU | best Fragiola | Fragiola | ECharts (canvas) | verdict | run |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `scatter-5m` | wheel-zoom | 1× | canvas | 58.5 (58.1–58.5) | 53.9 (53.3–54.2) | **better** | software, CPU path |
| `scatter-5m` | wheel-zoom | 4× | worker† | 53.6 (53.2–55.4); canvas 43.7 | 24.5 (23.4–25.9) | **better** | software, CPU path |
| `scatter-5m` | drag-pan | 1× | worker† | 58.1 (58.1–58.5); canvas 58.0 | 47.8 (47.0–47.9) | **better** | software, CPU path |
| `scatter-5m` | drag-pan | 4× | canvas | 50.0 (48.0–50.8) | 32.9 (32.7–37.9) | **better** | software, CPU path |
| `scatter-5m` | hover (dropped) | 1× | canvas | 1 (0–1) | 4 (2–4) | **equal** | software, CPU path |
| `scatter-5m` | hover (dropped) | 4× | canvas | 0 (0–0) | 4 (3–4) | **equal** | software, CPU path |
| `scatter-5m` | first points | 1× | canvas | 685 ms | 1 067 ms | **better** | software, CPU path |
| `scatter-5m` | first points | 4× | canvas | 1 021 ms | 2 492 ms | **better** | software, CPU path |
| `scatter-10m` | wheel-zoom | 1× | canvas | 58.0 (57.4–58.2) | 54.9 (54.0–55.0) | **better** | software, CPU path |
| `scatter-10m` | wheel-zoom | 4× | canvas | 43.2 (43.1–43.3) | 24.2 (23.7–25.4) | **better** | software, CPU path |
| `scatter-10m` | drag-pan | 1× | canvas | 57.0 (50.2–58.1) | 48.4 (48.0–48.5) | **better** | software, CPU path |
| `scatter-10m` | drag-pan | 4× | canvas | 50.3 (50.3–51.2) | 31.3 (27.7–33.1) | **better** | software, CPU path |
| `scatter-10m` | hover (dropped) | 1× | canvas | 4 (2–29) | 3 (2–4) | **equal** | software, CPU path |
| `scatter-10m` | hover (dropped) | 4× | canvas | 0 (0–0) | 2 (2–2) | **equal** | software, CPU path |
| `scatter-10m` | first points | 1× | canvas | 1 299 ms | 2 196 ms | **better** | software, CPU path |
| `scatter-10m` | first points | 4× | canvas | 1 605 ms | 4 489 ms | **better** | software, CPU path |
| both | WebGL against ECharts GL | 1×, 4× | WebGL | — | — | **open** | needs `pnpm perf:gpu` after a reboot |

The comparison rule is Q7's: with repeats, worse or better means the ranges do not overlap.
Hover counts as equal within 5 frames. The worker (†) counts by its points'
refresh rate, as in Epic C.

### Load

From the navigation, median of 3, ms. The metrics are defined in decision 62.
- **Interactive** is the first pointer move answered within 50 ms. For Fragiola it is
  also given as **hover-interactive**: the later of interactive and `hit-ready`, when a move
  finds a point. ECharts' moves are hit-tested from the start, so hover-interactive is the
  number to compare with its interactive.
- **Long tasks** is the main-thread total in tasks of 50 ms or more.
- **Before** is this branch with only the load harness and the worker data set
  ([data](data/epic-e/before/)): the same harness, renderer and machine.

| scenario | renderer | CPU | first points | fully drawn | interactive | hover-interactive | long tasks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `scatter-5m` | canvas, before | 1× | 817 | 817 | 1 030 | (the same) | 275 |
| `scatter-5m` | canvas, after | 1× | 685 | 756 | 850 | 1 061 | 0 |
| `scatter-5m` | ECharts | 1× | 1 067 | 3 879 | 1 335 | — | 397 |
| `scatter-5m` | canvas, before | 4× | 1 599 | 1 599 | 2 231 | (the same) | 1 270 |
| `scatter-5m` | canvas, after | 4× | 1 021 | 1 625 | 1 620 | 2 649 | 213 |
| `scatter-5m` | ECharts | 4× | 2 492 | 14 393 | 14 395 | — | 13 358 |
| `scatter-10m` | canvas, before | 1× | 1 537 | 1 537 | 1 882 | (the same) | 551 |
| `scatter-10m` | canvas, after | 1× | 1 299 | 1 444 | 1 437 | 1 900 | 0 |
| `scatter-10m` | ECharts | 1× | 2 196 | 9 455 | 2 390 | — | 868 |
| `scatter-10m` | canvas, before | 4× | 2 747 | 2 747 | 3 982 | (the same) | 2 420 |
| `scatter-10m` | canvas, after | 4× | 1 605 | 2 788 | 2 070 | 4 607 | 274 |
| `scatter-10m` | ECharts | 4× | 4 489 | 28 573 | 28 584 | — | 26 675 |

**Reading.**
- The first points come 15–42 % sooner, and the page answers input 17–48 % sooner. Long tasks
  nearly vanish.
- The cost is a later useful hover on the slowest case: at 10 M and 4×, the idle-built index is
  ready at 4.6 s, against the before page's first answered hover at 4.0 s. Before, that hover
  was the one move that built the index. Now every move is answered from 2.1 s on, and the
  crosshair appears from 4.6 s.
- ECharts draws its first points later and finishes far later: it is progressive, so "fully drawn"
  is its last chunk. Until then its main thread is busy, which is why its interactive equals its
  fully drawn at 4×.
- Hover-interactive is 1.1 s at 5 M and 1.9 s at 10 M unthrottled, against ECharts' 1.3 s and
  2.4 s.

### Before and after, frames

The same harness, renderer and machine; 3 repeats each; median fps (dropped frames for hover).
Before is the branch at its load-harness commit, measured again
([data](data/epic-e/before/)). Epic C's runs (500 ms settle, 1 repeat) are kept next to it.

| scenario | renderer | case | CPU | Epic C | before | after |
| --- | --- | --- | --- | --- | --- | --- |
| `scatter-5m` | canvas | wheel-zoom | 1× | 37.4 | 36.8 | 58.5 |
| `scatter-5m` | canvas | wheel-zoom | 4× | 12.9 | 9.9 | 43.7 |
| `scatter-5m` | canvas | drag-pan | 1× | 30.7 | 38.6 | 58.0 |
| `scatter-5m` | canvas | drag-pan | 4× | 19.1 | 17.3 | 50.0 |
| `scatter-5m` | canvas | hover, dropped | 1× | 27 | 26 | 1 |
| `scatter-5m` | canvas | hover, dropped | 4× | 40 | 50 | 0 |
| `scatter-5m` | worker | wheel-zoom | 4× | 52.9 | 36.1 | 53.6 |
| `scatter-5m` | worker | hover, dropped | 4× | 24 | 32 | 0 |
| `scatter-10m` | canvas | wheel-zoom | 1× | 23.4 | 22.2 | 58.0 |
| `scatter-10m` | canvas | wheel-zoom | 4× | 7.0 | 6.8 | 43.2 |
| `scatter-10m` | canvas | drag-pan | 1× | 25.7 | 35.3 | 57.0 |
| `scatter-10m` | canvas | drag-pan | 4× | 12.0 | 4.8 | 50.3 |
| `scatter-10m` | canvas | hover, dropped | 1× | 30 | 33 | 4 |
| `scatter-10m` | canvas | hover, dropped | 4× | 61 | 65 | 0 |

The other scatter volumes were checked once for regressions (`scatter-1m`, canvas and ECharts,
one repeat, [data](data/epic-e/scatter-1m-canvas.json)):
- Pan at 4×: 49.5 against Epic C's 45.6.
- Zoom at 4×: 29.6 against 36.8.
- On the same day ECharts' zoom at 4× also fell, 26.4 → 21.5. The machine was shared with other
  jobs for this whole Epic, so the 1 M zoom is read as within the spread, not as a regression.
- Hover at 4×: 0 dropped, against ECharts' 3. The hit test p95 is 0.5 ms.

What these numbers do not settle:
- **WebGL against ECharts GL on a GPU.** Both are skipped on software. On the CPU side,
  Fragiola's zoom and pan steps are uniforms (no read of the values: tested), while ECharts GL
  re-projects and re-uploads every point per frame. That predicts Fragiola's WebGL leads once a
  GPU draws both, but it is a prediction until `pnpm perf:gpu` runs.
- **The maintainer's Chrome had the GPU.** The causes F, G and H are main-thread costs that a
  GPU does not remove, which is why they showed up there. The canvas fixes (C) matter on machines
  without one.

## Method

`pnpm perf` (`e2e/src/perf/`), production builds, Chromium 159 headless, Intel i7-10700F, 16
threads, 30 GB, Linux 7.0. Raw runs: [`data/`](data/) (`scatter-300k`, `scatter-1m`,
`scatter-5m`, `scatter-10m`, `line-1m`, `line-1m-canvas`, `line-10m`).

- **Presented frames from a Chromium trace** (decision 28): a frame counts when the page's
  compositor drew it (`DrawFrame`); a dropped frame is an update the browser could not present
  in time (`PipelineReporter`). Each frame carries its main-thread split (script, GC, style and
  layout, paint, other), raster and display compositor ("GPU") time, which names the cause of a
  slow frame. The input runs at a steady 60 Hz without waiting for the page, as a hand does.
- **Interactions** (5 s each): `wheel-zoom` (a wheel step every frame), `drag-pan`,
  `pointer-sweep` (hover across the plot), and the first render (navigation to the chart's
  first painted frame). Each unthrottled and at **4× CPU** (CDP throttling, a mid-range laptop
  proxy).
- **Repeats:** 3 for the line scenarios, 2 for `scatter-300k` and `scatter-1m`, 1 for
  `scatter-5m` and `scatter-10m` (decision 40: at 3 repeats `scatter-10m` ran over 76 minutes
  without finishing on the software GPU). Tables give the median (min–max) of the runs.
- **Baselines** use each library's documented high-volume settings, never tuned down: ECharts 6.1
  `large: true` (scatter) and `sampling: "lttb"` (lines), its progressive defaults at 5 M and
  10 M; ECharts GL 2.1.0 `scatterGL` with typed arrays, `large: true`, `progressive: 1e6`;
  uPlot 1.6.32 faceted points and its own line paths. uPlot has no 5 M or 10 M page: it drew
  `scatter-1m` at 0.6–0.8 fps (decision 38).
- **Fragiola's renderers:** `fragiola-svg` (`Chart`), `fragiola-canvas` (`ChartCanvas`),
  `fragiola-webgl` (`ChartWebgl`), `fragiola-worker` (`ChartWorkerCanvas`), the same page
  with `?renderer=` (decision 35).

### The comparison rule

For each scenario, interaction and throttling, **the best Fragiola renderer against the best
baseline**: by presented fps for zoom and pan, by dropped frames for hover (a crosshair that
snaps to points has nothing new to show for many moves, so its fps undercounts), by the median for
first render. Worse means the Fragiola runs' best is worse than the baseline runs' worst; with a
single run, worse means past 10 % of the fps or 5 dropped frames. Hover cells also show the p95
of the intervals between presented frames: it is long on Fragiola's scatter pages (34–84 ms)
because a crosshair that snaps to the nearest point presents nothing while the pointer stays
nearest to the same point, not because frames are late; the dropped frames are the late ones.
Three readings from decision 40:

- **The worker** (marked †) counts by the rate its points refresh, `min(fps, 1000 / worker paint
  p50)`, only unthrottled, and not for first render (its mark is the page's first frame, before
  the worker has painted the points): the page presents ~58 fps while the worker paints (42–48 ms a
  frame at 5 M, ≈ 21–24 point updates a second), and CDP throttling does not reach the worker
  thread (its paint p50 is the same at 1× and 4×).
- **ECharts GL presents no frame during the pointer sweep** (`scatterGL` gives no hover
  feedback), so it is out of the hover comparison.
- **ECharts' progressive frames count as frames**, though during a gesture at 5 M and 10 M each
  one draws only part of the cloud. That favours ECharts; it is its own setting, so it stays.

## Q7

| scenario | case | CPU | best Fragiola | fps median (min–max), p95 ms | best baseline | fps median (min–max), p95 ms | verdict | cause |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `scatter-300k` | drag-pan | 1× | fragiola-worker† | 58.3 (58.3–58.4), 16.9 | echarts | 52.1 (51.3–52.9), 28.8 | **better** |  |
| `scatter-300k` | drag-pan | 4× | fragiola-canvas | 55.9 (54.0–57.8), 32.4 | echarts | 30.8 (27.8–33.8), 116.0 | **better** |  |
| `scatter-300k` | hover (dropped frames) | 1× | fragiola-worker† | 6.5 dropped (6–7); 33.8 fps, p95 78.9 | echarts | 2.5 dropped (2–3); 38.0 fps, p95 16.8 | **worse** | A |
| `scatter-300k` | hover (dropped frames) | 4× | fragiola-webgl | 0.0 dropped (0–0); 34.1 fps, p95 84.0 | echarts | 5.0 dropped (4–6); 37.8 fps, p95 16.7 | **better** |  |
| `scatter-300k` | wheel-zoom | 1× | fragiola-canvas | 58.2 (58.1–58.3), 16.7 | echarts | 55.2 (54.4–56.0), 31.0 | **better** |  |
| `scatter-300k` | wheel-zoom | 4× | fragiola-canvas | 47.1 (46.3–47.9), 43.5 | echarts | 26.6 (26.2–26.9), 116.7 | **better** |  |
| `scatter-300k` | first render | 1× | fragiola-canvas | 351 ms (344–393) | echarts | 335 ms (300–419) | **equal** |  |
| `scatter-300k` | first render | 4× | fragiola-webgl | 410 ms (402–502) | echarts | 1308 ms (1227–1339) | **better** |  |
| `scatter-1m` | drag-pan | 1× | fragiola-canvas | 58.3 (58.1–58.4), 16.8 | echarts | 48.1 (48.1–48.1), 28.9 | **better** |  |
| `scatter-1m` | drag-pan | 4× | fragiola-canvas | 45.6 (44.2–46.9), 72.9 | echarts | 37.5 (31.6–43.4), 96.7 | **better** |  |
| `scatter-1m` | hover (dropped frames) | 1× | fragiola-webgl | 6.5 dropped (6–7); 37.4 fps, p95 51.6 | echarts | 1.5 dropped (1–2); 39.3 fps, p95 16.9 | **worse** | A |
| `scatter-1m` | hover (dropped frames) | 4× | fragiola-webgl | 0.0 dropped (0–0); 37.4 fps, p95 51.2 | uplot | 2.0 dropped (0–4); 55.0 fps, p95 17.1 | **equal** |  |
| `scatter-1m` | wheel-zoom | 1× | fragiola-canvas | 58.3 (58.1–58.5), 16.8 | echarts | 54.8 (54.3–55.2), 33.0 | **better** |  |
| `scatter-1m` | wheel-zoom | 4× | fragiola-canvas | 36.8 (35.4–38.1), 67.7 | echarts | 26.4 (26.3–26.5), 123.7 | **better** |  |
| `scatter-1m` | first render | 1× | fragiola-canvas | 387 ms (361–459) | echarts-gl | 396 ms (357–733) | **equal** |  |
| `scatter-1m` | first render | 4× | fragiola-canvas | 742 ms (727–752) | echarts-gl | 1419 ms (1412–2194) | **better** |  |
| `scatter-5m` | drag-pan | 1× | fragiola-canvas | 30.7 (30.7–30.7), 78.1 | echarts | 47.0 (47.0–47.0), 28.9 | **worse** | C |
| `scatter-5m` | drag-pan | 4× | fragiola-canvas | 19.1 (19.1–19.1), 242.6 | echarts | 29.8 (29.8–29.8), 117.9 | **worse** | C |
| `scatter-5m` | hover (dropped frames) | 1× | fragiola-worker† | 3.0 dropped (3–3); 39.0 fps, p95 34.1 | echarts | 2.0 dropped (2–2); 39.9 fps, p95 16.8 | **equal** |  |
| `scatter-5m` | hover (dropped frames) | 4× | fragiola-webgl | 21.0 dropped (21–21); 33.7 fps, p95 34.6 | echarts | 3.0 dropped (3–3); 39.2 fps, p95 16.7 | **worse** | B |
| `scatter-5m` | wheel-zoom | 1× | fragiola-canvas | 37.4 (37.4–37.4), 67.0 | echarts | 54.0 (54.0–54.0), 33.3 | **worse** | C |
| `scatter-5m` | wheel-zoom | 4× | fragiola-canvas | 12.9 (12.9–12.9), 255.1 | echarts | 26.2 (26.2–26.2), 117.2 | **worse** | C |
| `scatter-5m` | first render | 1× | fragiola-canvas | 746 ms (733–754) | echarts-gl | 1508 ms (1168–2586) | **better** |  |
| `scatter-5m` | first render | 4× | fragiola-canvas | 2819 ms (2811–3053) | echarts-gl | 5916 ms (5857–6913) | **better** |  |
| `scatter-10m` | drag-pan | 1× | fragiola-canvas | 25.7 (25.7–25.7), 131.4 | echarts | 49.1 (49.1–49.1), 29.4 | **worse** | C |
| `scatter-10m` | drag-pan | 4× | fragiola-canvas | 12.0 (12.0–12.0), 452.3 | echarts | 32.8 (32.8–32.8), 120.7 | **worse** | C |
| `scatter-10m` | hover (dropped frames) | 1× | fragiola-webgl | 12.0 dropped (12–12); 36.2 fps, p95 41.0 | echarts | 3.0 dropped (3–3); 41.3 fps, p95 16.8 | **worse** | B |
| `scatter-10m` | hover (dropped frames) | 4× | fragiola-webgl | 39.0 dropped (39–39); 25.3 fps, p95 52.8 | echarts | 2.0 dropped (2–2); 40.5 fps, p95 16.7 | **worse** | B |
| `scatter-10m` | wheel-zoom | 1× | fragiola-canvas | 23.4 (23.4–23.4), 119.8 | echarts | 54.9 (54.9–54.9), 33.0 | **worse** | C |
| `scatter-10m` | wheel-zoom | 4× | fragiola-canvas | 7.0 (7.0–7.0), 469.9 | echarts | 25.2 (25.2–25.2), 109.2 | **worse** | C |
| `scatter-10m` | first render | 1× | fragiola-canvas | 1362 ms (1353–1371) | echarts-gl | 6811 ms (5175–8725) | **better** |  |
| `scatter-10m` | first render | 4× | fragiola-canvas | 5469 ms (5392–5841) | echarts-gl | 15201 ms (14874–19801) | **better** |  |
| `line-1m` | drag-pan | 1× | fragiola-svg | 57.7 (57.2–57.9), 17.5 | echarts | 59.2 (58.6–59.3), 26.5 | **worse** | D |
| `line-1m` | drag-pan | 4× | fragiola-svg | 41.8 (41.5–43.8), 25.6 | echarts | 20.8 (16.4–20.8), 30.9 | **better** |  |
| `line-1m` | hover (dropped frames) | 1× | fragiola-svg | 3.0 dropped (2–4); 55.4 fps, p95 17.2 | uplot | 2.0 dropped (2–18); 54.3 fps, p95 17.0 | **equal** |  |
| `line-1m` | hover (dropped frames) | 4× | fragiola-svg | 0.0 dropped (0–0); 55.6 fps, p95 17.8 | uplot | 0.0 dropped (0–4); 55.1 fps, p95 17.5 | **equal** |  |
| `line-1m` | wheel-zoom | 1× | fragiola-svg | 55.1 (54.5–55.6), 26.1 | uplot | 52.8 (51.6–53.0), 29.8 | **better** |  |
| `line-1m` | wheel-zoom | 4× | fragiola-svg | 31.3 (27.9–35.0), 43.7 | uplot | 18.3 (18.0–18.4), 114.9 | **better** |  |
| `line-1m` | first render | 1× | fragiola-svg | 366 ms (332–395) | uplot | 231 ms (185–252) | **worse** | E |
| `line-1m` | first render | 4× | fragiola-svg | 838 ms (817–848) | uplot | 804 ms (773–878) | **equal** |  |
| `line-10m` | drag-pan | 1× | fragiola-svg | 55.8 (54.7–57.2), 20.9 | uplot | 31.1 (31.0–31.1), 32.0 | **better** |  |
| `line-10m` | drag-pan | 4× | fragiola-canvas | 35.8 (32.8–40.3), 147.2 | echarts | 28.3 (23.9–29.0), 39.7 | **better** |  |
| `line-10m` | hover (dropped frames) | 1× | fragiola-svg | 3.0 dropped (2–4); 55.5 fps, p95 17.5 | echarts | 3.0 dropped (3–3); 58.2 fps, p95 16.8 | **equal** |  |
| `line-10m` | hover (dropped frames) | 4× | fragiola-canvas | 0.0 dropped (0–2); 55.5 fps, p95 17.4 | uplot | 0.0 dropped (0–4); 54.9 fps, p95 17.5 | **equal** |  |
| `line-10m` | wheel-zoom | 1× | fragiola-svg | 53.6 (40.4–53.9), 27.9 | uplot | 25.8 (25.7–26.1), 89.1 | **better** |  |
| `line-10m` | wheel-zoom | 4× | fragiola-canvas | 18.9 (17.8–19.1), 166.0 | uplot | 7.3 (7.3–7.5), 408.5 | **better** |  |
| `line-10m` | first render | 1× | fragiola-svg | 574 ms (569–643) | uplot | 594 ms (541–618) | **equal** |  |
| `line-10m` | first render | 4× | fragiola-svg | 2289 ms (2283–2303) | uplot | 2246 ms (2212–2329) | **equal** |  |

**A to E**, the causes of every worse case:

- **A — hover at 300 k and 1 M, unthrottled (6–7 against 1–3 dropped frames).** Not the
  chart's work: script is 2–3.5 ms per presented frame at p95 and the hit test 0.2–0.6 ms per move.
  The display compositor is: its time per frame is 15–20 ms at p95 on the compared pages (up to
  29 ms with the canvas painter) against 8 ms on ECharts', the hybrid page compositing a painted layer under the SVG overlay and the
  tooltip in software. At 4× the same pages drop none (throttling slows the page, not the GPU
  process, so frames arrive further apart). Known fix, untested: draw the crosshair into the
  painted layer's overlay so a move changes one layer; and a hardware compositor.
- **B — hover at 5 M and 10 M (`scatter-5m` 4×, `scatter-10m` both).** The hit test: its
  p95 per move is 4.2 / 17.2 ms at 5 M (1× / 4×) and 9.8 / 39.9 ms at 10 M (`hitTest` in the
  data files). The data-space index stops at 1024 × 1024 cells, so at 10 M a cell in a cluster
  holds hundreds of points, and the full view's hover radius spans several cells. Known fix:
  scale the grid past 1024² for big series (or a second, coarser level) and search the cells
  outward from the pointer's, stopping once no nearer cell can win (today the query scans the
  whole box of the radius).
- **C — zoom and pan at 5 M and 10 M (8 cases).** An exact canvas frame touches every point on
  the main thread (the density grid is bounded by the plot's pixels to paint, not to fill):
  script 2.9 s during the 5 s zoom at 5 M and 4.4 s at 10 M (11.4 s at 10 M and 4×, the
  frames running on past the gesture). The preview keeps
  the gesture moving between exact frames, which is why the canvas still presents 23–37 fps
  unthrottled. ECharts presents 47–55 fps there, but progressive: each frame draws part of the
  cloud. The worker keeps the page at 56–58 fps with a point refresh of ~21–24 a second (below the
  canvas painter's fps, so the canvas is the "best Fragiola" here). Known fix: the WebGL painter
  on a hardware GPU (a zoom is uniforms: about 1 ms of chart work a frame at 10 M, 0.1 ms of it the
  paint; everything else is SwiftShader rasterizing); for a CPU path, a density pyramid built once per
  series so an exact frame costs the pixels, not the points.
- **D — `line-1m` drag pan unthrottled (57.7 against ECharts' 59.2 fps).** One frame in 40.
  The SVG renderer commits a new path per step (script 1.3 s, style and layout 90 ms over the
  5 s); Fragiola's frames are steadier (p95 17.5 ms against ECharts' 26.5). Known fix: the canvas
  painter for big lines (`line-1m-canvas` pan unthrottled 58.4 fps, its spread 49–58.5).
- **E — `line-1m` first render unthrottled (366 against uPlot's 231 ms).** React's mount and
  the SVG commit of three downsampled paths over the engine's first view; uPlot draws one canvas
  with no framework (ECharts' page takes 430 ms). Equal at 4× (838 against 804 ms). Known fix,
  untested: the framework-free entry (the core with a painter, no React) for a first-paint
  sensitive page.

## Causes

What the trace named in the old frames, and what each fix did (all other changes on, against
the fix off; decisions 29–33):

- **Scatter hover rebuilt its index on every zoom step.** A CPU profile of `scatter-300k` zoom at
  4× put ~38 % of the CPU in rebuilding the pixel grid over 300 k projected points after every
  step, while the pointer sat on the plot. Now a data-space grid (`createScatterIndex`) is built
  once per series and queried through the scales (decision 29).
- **Every view projected every point** even for painters that never read the projection. Now
  the view computes it on first read (decision 30).
- **The canvas repainted all points on every gesture step.** Now it draws the last exact frame
  scaled and moved, and paints exactly when the drift passes ×1.25 or 85 % coverage, or two
  frames after the last step (decision 31): `scatter-1m` zoom 4× 16.6 → 36.0 fps, pan 4×
  15.7 → 44.7; `line-10m` canvas pan 1× 26.6 → 54.0.
- **Dense points were stamped one by one.** Now they aggregate per device pixel when they
  outnumber the plot's pixels, and round points stamp a mask (decision 32).
- **Canvas lines were a wide stroke of the min-max zigzag**: `SkCanvas::drawPath` took 2.2 s of
  3 s on `line-1m-canvas` at 4×. Now the stroke's ink is filled as rectangles per half device
  pixel column (decision 33): `line-1m-canvas` pan 4× 47.3 → 52.0, `line-10m` pan 1×
  33.2 → 55.1.
- **Overlays were not the cause**: React's commit of the tooltip and selection is a small share
  of the lost frames, so they were not decoupled (decision 34).

## Before and after

Presented fps, median (min–max), the same harness before the Epic's painters changed (Issue #13's
baseline run, [`data/epic-c/before/`](data/epic-c/before/)) and at the end. The ablation runs
behind decisions 31–33 (all changes on, the preview off, the stroke instead of the ink fill) are
in [`data/epic-c/`](data/epic-c/) too.

| scenario | renderer | case | CPU | before | after |
| --- | --- | --- | --- | --- | --- |
| `scatter-300k` | canvas | wheel-zoom | 4× | 21.2 (20.8–21.3) | 47.1 (46.3–47.9) |
| `scatter-300k` | canvas | drag-pan | 4× | 36.9 (34.3–37.1) | 55.9 (54.0–57.8) |
| `scatter-300k` | canvas | drag-pan | 1× | 57.8 (57.3–58.4) | 52.2 (46.1–58.2) |
| `scatter-1m` | canvas | wheel-zoom | 1× | 31.0 (31.0–31.2) | 58.3 (58.1–58.5) |
| `scatter-1m` | canvas | wheel-zoom | 4× | 7.7 (7.5–7.7) | 36.8 (35.4–38.1) |
| `scatter-1m` | canvas | drag-pan | 4× | 13.4 (13.3–13.5) | 45.6 (44.2–46.9) |
| `line-1m-canvas` | canvas | wheel-zoom | 4× | 13.8 (13.0–14.1) | 38.5 (37.0–40.0) |
| `line-1m-canvas` | canvas | drag-pan | 4× | 10.6 (5.7–14.8) | 52.0 (51.2–52.6) |
| `line-10m` | canvas | drag-pan | 1× | 21.0 (20.7–21.5) | 54.0 (53.6–55.3) |
| `line-10m` | canvas | wheel-zoom | 1× | 22.8 (22.2–23.2) | 48.6 (47.2–49.5) |
| `line-10m` | canvas | drag-pan | 4× | 4.7 (4.0–5.2) | 35.8 (32.8–40.3) |
| `line-10m` | canvas | wheel-zoom | 4× | 5.6 (4.5–5.7) | 18.9 (17.8–19.1) |
| `line-1m` | svg | wheel-zoom | 4× | 28.6 (28.2–36.6) | 31.3 (27.9–35.0) |
| `line-1m` | svg | drag-pan | 4× | 45.3 (43.5–45.8) | 41.8 (41.5–43.8) |

`scatter-300k` unthrottled is bimodal with the preview on: of two runs, one lands near 46 fps,
the other near 58. In the ablation it showed on the zoom (decision 31: preview off 57.6, on
52.3, spread 46–58), in the final runs on the pan (52.2, spread 46.1–58.2, against 57.8 before)
while the zoom held 58.2; the preview was kept for what it wins at 4× and at 1 M. `line-1m` SVG
pan at 4× moved within the runs' spread from one day to the next; the SVG path was not changed.
The baselines moved too between the two runs (`line-10m` ECharts pan unthrottled 13.4 → 9.9),
which is why the comparison reads the spread, never one number.

## Epic D: the families

Epic D (#23) changed the engine to take a `ChartLayout` (decision 41). It also added nine
families. Each has an opt-in entry, its own scenarios and its baselines in ECharts and ECharts GL
(decision 51). Numbers come from the same harness, machine and kind of run as above. The families
ran once each (decision 52), so the single-run rule applies: a case is worse only past 10 % of the
fps, or past 5 dropped frames for hover. All of this is a report (rule 8): Q8 is judged on
architecture, not on these numbers ([catalogue.md](catalogue.md#the-q8-verdict)).

### The cartesian hot path after the refactor

`line-1m` and `scatter-300k` were run again after the refactor, with Epic C's repeats
([`data/epic-d/`](data/epic-d/)). The script time per frame did not move: these are the p50
values, in ms.

| case | Epic C | Epic D |
| --- | --- | --- |
| `line-1m`, SVG, wheel zoom 1× | 4.04 | 3.97 |
| `line-1m`, SVG, drag pan 4× | 18.28 | 17.02 |
| `scatter-300k`, canvas, wheel zoom 1× | 0.88 | 0.93 |
| `scatter-300k`, canvas, drag pan 4× | 2.75 | 2.78 |

Presented fps stayed within the runs' spread, in both directions. For example, `line-1m` SVG pan
at 4× was 41.8 in Epic C and 45.3 in Epic D; `scatter-300k` canvas zoom at 4× was 47.9 and 48.6.

One case first came out lower: the worker's wheel zoom at 1×, at 50.1 and 46.8 fps against Epic
C's 57.3 and 57.5. The worker painter was not changed. Three more runs gave 57.3–58.3
([`data/epic-d/scatter-300k-worker-zoom-rerun.json`](data/epic-d/scatter-300k-worker-zoom-rerun.json)):
the same bimodal behaviour that `scatter-300k` shows unthrottled ([before and after](#before-and-after)).

### The families at volume

Presented fps, Fragiola against each baseline. For hover (a pointer sweep), the comparison is by
dropped frames (lower is better), following the Q7 rule. "Orbit" is the drag on a 3D scene.

| scenario | Fragiola | case | 1× | 4× | baseline 1× | baseline 4× |
| --- | --- | --- | --- | --- | --- | --- |
| `candles-1m` (1 M bars, volume) | canvas | zoom | 58.4 | 56.0 | ECharts 42.0, uPlot 58.3 | ECharts 9.1, uPlot 46.5 |
| | | pan | 58.1 | 58.1 | ECharts 12.2, uPlot 58.5 | ECharts 3.5, uPlot 37.1 |
| | | hover, dropped | 1 | 0 | ECharts 264, uPlot 0 | ECharts 283, uPlot 0 |
| `heatmap` (8 760 cells) | canvas | zoom | 53.8 | 41.5 | ECharts 55.6 | ECharts 36.9 |
| | | pan | 58.3 | 52.9 | 59.6 | 22.5 |
| | | hover, dropped | 3 | 3 | 1 | 4 |
| `graph-5k` (5 000 nodes, 6 500 links) | canvas | hover, dropped | 125 | 342 | ECharts 173 | ECharts 920 |
| `world-choropleth` (177 countries) | SVG | zoom | 57.9 | 47.3 | ECharts `map` 58.3 | 56.9 |
| | | pan | 57.6 | 57.2 | 58.4 | 49.3 |
| | | hover, dropped | 8 | 0 | 5 | 5 |
| `map-points-100k` | canvas | zoom | 13.6 | 3.9 | ECharts geo scatter 59.3 | 54.8 |
| | | pan | 13.0 | 3.2 | 59.4 | 35.5 |
| | | hover, dropped | 23 | 17 | 6 | 0 |
| `scatter-3d` (1 500 points) | WebGL | orbit | 56.4 | 52.4 | ECharts GL 59.6 | 59.6 |
| | | zoom | 57.0 | 41.8 | 59.3 | 58.2 |
| `surface-3d` (24 × 24) | WebGL | orbit | 58.1 | 56.8 | ECharts GL 59.6 | 59.5 |
| | | zoom | 57.7 | 48.1 | 55.4 | 49.3 |

First render, unthrottled. Fragiola is slower on the small scenes, because the React tree mounts
before the first paint:

| scenario | Fragiola | baseline |
| --- | --- | --- |
| `heatmap` | 364 ms | ECharts 178 ms |
| `world-choropleth` | 335 ms | ECharts 115 ms |
| `scatter-3d` | 393 ms | ECharts GL 175 ms |
| `map-points-100k` | 1 200 ms | ECharts 277 ms |
| `candles-1m` | 329 ms | ECharts 7 184 ms, uPlot 289 ms |

**Reading.** Where a family runs on the core's precomputed views, it matches or beats the
baselines, most of all under CPU pressure:

- `candles-1m` holds 56–58 fps at 4× CPU, against ECharts' 3.5–9;
- the heatmap pan at 4× runs at 52.9 fps, against 22.5;
- the choropleth pan at 4× runs at 57.2 fps, against 49.3.

The cases that are worse, each with a named cause:

- **`map-points-100k`: 4–14 fps, against 35–59.** A frame spends about 55 ms in script and 26 ms
  in paint, unthrottled. On each viewport step the geo layout builds 100 000 mark objects and
  their hit grid, and the generic marks painter traces 100 000 arcs. Nothing here uses the
  scatter pipeline Epic C built (Float32 pixel arrays, a data-space hit index, circle stamps, the
  zoom preview). **Fix:** draw a `geo-point` series through that pipeline over the projected
  plane, and keep mark objects for the hovered, focused and selected points only. That is
  production work, recorded in [production-scope.md](production-scope.md) (type 85).
- **The 3D zoom at 4× (41.8 and 48.1 fps, against 58.2 and 49.3), and the scatter orbit at 4×
  (52.4 against 59.6).** Each camera step projects every point on the CPU to keep the marks, the
  hover index and the focus overlay exact (decision 49). ECharts GL changes only a uniform.
  **Fix:** project lazily, after the gesture or on a hover, and let the GPU alone draw the steps.
- **The choropleth zoom at 4× (47.3 against 56.9).** Each zoom step turns 177 countries' rings
  into pixels and path strings again, and React re-renders their paths. The simplification is
  cached for each power-of-two zoom level, so it is not the cost. **Fix:** during the gesture,
  scale the plot's SVG group with a transform, and rebuild the exact paths once at the end. The
  marks painter could also draw the regions on the canvas while the gesture lasts.
- **`graph-5k`, both sides drop frames during hover.** The sweep runs while the simulation is
  still cooling, so every frame repaints 5 000 nodes and 6 500 links. Fragiola drops fewer frames
  (125 against 173 at 1×, 342 against 920 at 4×). A run before the force layout was rewritten
  (decision 55) dropped 142 against ECharts' 118 at 1×; the two runs differ in the simulation, so
  read them as one point each. **Fix, for both:** stop repainting the links while the simulation
  moves only a little.

**Software WebGL.** The 3D rows are SwiftShader on both sides, like Epic C's WebGL rows, and
the scenes are small on purpose (decision 49).

## Which renderer when

For v1's marks, from the runs of [Issue #15](#epic-16-issue-15-the-cartesian-matrix-bars-at-volume-and-the-webgl-lines-levels)
on this machine (a software GPU; presented fps unthrottled / at 4× CPU). **The library never
switches renderer by itself**: the app picks one per chart (AGENTS.md rule 1), and it may pick
from the size of its data and the GPU the browser reports, as the playground does (decision 66).
The sizes are where the numbers below change, not limits the library enforces.

| mark | volume | SVG (`Chart`) | canvas (`ChartCanvas`) | worker (`ChartWorkerCanvas`) | WebGL (`ChartWebgl`) |
| --- | --- | --- | --- | --- | --- |
| line | up to ~1 M points a chart | **yes**: zoom 57.5 / 29.9, pan 58.1 / 49.7 at 3 × 1 M; every mark is DOM, styled and accessible | for a slow device: zoom 50–51.5 / 42.4–42.9, pan 52.8–54.7 / 52.3–52.5 | page at 57.8 / 46.8 zoom, 58.1 / 57.2 pan (the fps is the page's, the lines refresh behind it) | unmeasured on a GPU |
| line | ~10 M points | zoom 30.9 / 16.4, pan 57.4 / 18.5 | **yes**: zoom 46.3 / 14.7, pan 48.3 / 34.5 | not measured at 10 M | unmeasured on a GPU; drawn from a level of detail, a zoom uploads nothing |
| area | up to ~1 M points a chart | **yes**: zoom 55.7–57.9 / 31.4–32.9, pan 57.9–58.3 / 31.0–34.4 | for a slow device: zoom 46.9 / 36.6, pan 52.7 / 49.6 | page at 58.3 / 39.8 zoom, 58.2 / 42.9 pan | unmeasured on a GPU |
| bar | hundreds | **yes** (`bars-composition`: level with ECharts) | not needed | no bar program | not needed |
| bar | ~4 000 (2 000 × 2) | no: zoom 21.0 / 5.2, pan 20.8 / 5.6 | **yes**: zoom 58.3 / 45.0, pan 58.3 / 30.1 | no bar program | unmeasured on a GPU |
| bar | ~40 000 (20 000 × 2) | no: 2 fps and under | **yes, with a cost at 4×**: zoom 55.2 / 16.6, pan 53.1 / 13.4 (every bar filled each step) | no bar program | unmeasured on a GPU; the candidate |
| scatter | thousands | when every point is to be DOM (not measured in this matrix) | **yes** (`a11y-scatter`: zoom 55.5 / 44.0, pan 55.2 / 55.3) | not needed | not needed |
| scatter | 300 k to 1 M | no | **yes**: zoom 54.9–58.9 / 43.6–56.6, pan 56.8–58.9 / 55.7–58.3 | when the main thread is busy elsewhere: page at 58.3–58.5 on every gesture and rate | software: 14.8–17.1 / 10.9–14.8 at 300 k; unmeasured on a GPU |
| scatter | 5 M to 10 M | no | **yes**: zoom 57.8–58.1 / 48.6–52.5, pan 58.1–58.3 at both rates | page at 58.4–58.6 at 5 M; hover and keys stay on the page | on a hardware GPU, to measure: a zoom is uniforms (no read of the values, tested) |
| streaming (`data.append`, 100 points every 100 ms into 1 M) | whole window or its tail | **yes**: every tick shown at both rates; the append 0.5 ms, the view 2–7 ms | not measured streaming | not measured streaming | the tail alone is uploaded on an append (tested); unmeasured |

**Dense lines.** Past about 1 M points in view, or on a slow device, use the **canvas**
painter: it draws the view's downsampled points, and on this machine it holds a pan of 10 M
points at 34.5 fps at 4× CPU where SVG gives 18.5. The **WebGL** painter draws a dense line
from a level of detail and uploads nothing on a zoom or a pan, which is what a GPU wants; on a
software rasterizer it presents 2–3 frames a second at 3 × 1 M, so there it is not the one to
use, and nothing here says yet from which size it wins on a hardware GPU
([perf-gpu.md](../perf-gpu.md)). A line with gaps, or with x not sorted, is drawn by WebGL
segment by segment, at the cost of every segment: the canvas painter is the one for those at
volume.

## Caveats

- **Epic E's runs settle first** (decision 67) and skip software WebGL (decision 68); Epic C's
  runs at 5 M and 10 M did neither. The machine was shared with other jobs during Epic E, so
  its absolute numbers moved from run to run; each comparison uses runs taken together.
- **Software WebGL.** Every WebGL row (Fragiola's and ECharts GL's) is SwiftShader. They compare
  with each other, not with a real GPU.
- **Fewer repeats** at 5 M and 10 M (one run): a 10 % or 5-frame margin stands in for the spread.
- **The worker's fps is the page's**, not its points'; its throttled runs do not slow it.
- **ECharts' progressive frames are partial** during gestures at 5 M and 10 M.
- **Preview frames are approximate** during a gesture: position-exact, but a downsampled line's
  ink may stand up to 4 device pixels off the exact frame's on steep runs until the refine
  (decision 31; the alignment test bounds it).
- **`line-10m` drag pan at 4×** counts as better on fps (35.8 against ECharts' 28.3), but its
  frame p95 is 147 ms against 39.7: the canvas presents more frames, a few of them long (an exact
  repaint after the preview).
- **Older data files:** `perf-placeholder.json` comes from Epic B's harness and was not re-run;
  nothing reads it. The data files of the families outside v1 are Epic H's.
- **Issue #15's repeats**: two a side at volume and one at 1 M scatter and above and on the
  small pages, where the earlier sections took three (Epic E one at 5 M and 10 M); the numbers
  in the older sections are their own runs, not rerun with them.
- **ECharts GL's first render** at 5 M and 10 M varies widely (5.2–8.7 s at 10 M); its median is
  what the table compares.
