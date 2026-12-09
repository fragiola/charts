# Accessibility (Q4)

> **Q4: yes, provisional.** Every keyboard path works on SVG and on canvas, axe finds no
> violation on the a11y scenarios, and every sentence a screen reader hears is the app's (a
> contract test). What no automated test can say is how NVDA and VoiceOver actually voice it: the
> manual pass (`docs/screen-reader-pass.md`) is pending a person, and the verdict stays
> provisional until it is done. Its one open risk is NVDA's browse mode on a `group` plot
> (below).

The rule (`docs/plan.md`, "Verdict rules"): keyboard paths on both renderers in e2e, axe clean,
the app's text only, and the manual pass hearing what the checklist expects.

## What was built

**The keyboard model is in the core** (`packages/core/src/keyboard/`, no framework):

- The plot is the chart's **one tab stop** (`tabIndex=0`, `role="group"`); the app names it
  (`aria-label`), gives it a role description (`aria-roledescription="line chart"`) and points
  `aria-describedby` at its own summary. No point has an element, so there is no roving tabindex
  and no `aria-activedescendant`: the focused point is model state (`point.focus`), and the
  focus indicator and the live region show it.
- Keys, as data (`engine.get("keymap")`, `KeymapEntry { key, shift?, action }`): Left/Right the
  previous and next point, Up/Down the other series at the nearest x, Home/End the first and
  last point in view, PageUp/PageDown a tenth of the view, `+`/`-` zoom around the focused
  point, Shift+Left/Right pan, Enter/Space select (with Shift: add), Escape clears the brush,
  then the focus. In a right-to-left page Left and Right swap (the x axis is mirrored). The
  playground's keymap help is built from the same entries, so it cannot drift.
- Points are walked **in x order** even when a series is stored unsorted (the 300 k scatter): a
  permutation sorted by x is built once per stored series (a `Uint32Array`, cached); gaps (NaN)
  are skipped; a series switch lands on the nearest x; focusing a point outside a zoomed view
  pans to it; a hidden series is never focused.
- Keyboard commands carry `meta: { source: "keyboard" }`, so an app (or the announcer) can tell
  them from a pointer's.

**Announcements are records, never text.** Each commit that moves the focus, changes the
selection, or (from the keyboard) zooms, pans or clears becomes a `ChartAnnouncement`:
`focus { seriesId, index, x, y, position, count, selected }`, `selection { size, added? }`,
`viewport { axisId, domain }`, `clear { what }`. Transient gesture steps announce nothing. The
engine exposes the last one (`get("announcement")`, change `"announcement"`).

**The React parts** (`@poc/chart-react`):

- `Chart.LiveRegion format={…}`: a `role="status"`, `aria-live="polite"`, `aria-atomic` `div`
  holding the app's sentence. Throttled (300 ms, leading and trailing) so a held key says the
  first and the last point, not fifty. A repeated sentence is said again (a trailing no-break
  space toggles; the only character the library adds, and not a word).
- `Chart.FocusIndicator`: a `circle` on the focused point while the plot has the keyboard focus
  (`:focus-visible`, or a key after a click), with `data-focused`, `data-series-id`,
  `data-index`; the ring's look is the app's.
- `Chart.DataTable`: the series as a `table`, **virtualised**: only the rows in view are in the
  DOM; `aria-rowcount` and `aria-rowindex` give the real size and places; header and cells are
  the app's children; one series per table (the app picks it); it reads the chart's store, or
  one beside the chart (`data`).
- `Chart.Plot` gains `data-focused` and `data-focus-visible` for the app's ring.

**Reduced motion:** the charts have no animated transitions (a zoom or pan is applied in the next
frame, never tweened), so there is nothing for `prefers-reduced-motion` to skip; recorded
(decision 24) rather than adding a host read with no effect.

## Structured navigation (Epic #22, Issue #20)

What the sections above say about the keys is the POC's; this is what replaced it.

- **Three levels of focus**, model state: the chart, a series, a point (`model.get("focus")`).
  The moves are commands (`focus.next`, `focus.previous`, `focus.first`, `focus.last`,
  `focus.page`, `focus.across`, `focus.in`, `focus.out`, and `series.focus` beside `point.focus`):
  `can` and `check` say why a move is refused (the last point, no series shown, no data). The
  whole navigation runs through `dispatch` with no key event (a core test and an e2e).
  `packages/core/src/navigation/` holds the walk; the model takes the data store (`data`) and
  `navigation: { wrap, remember }`, both off by default.
- **Keys** (`engine.get("keymap")`, `KeymapEntry { key, shift?, ctrl?, action, command? }`, the
  engine's `keymap` option remaps them): arrows next/previous (mirrored in a right-to-left page),
  Up/Down across series, Home/End the first/last in view, Ctrl+Home/End the first/last of the
  series, PageUp/PageDown, Enter drills in then selects, Space drills in then adds to the
  selection, Escape clears the brush, then goes up one level, and from the chart does nothing
  (Tab leaves). `?` announces the keymap as a record. Tab is never bound, and no entry puts a
  modifier on Tab, Enter, Space or Escape.
- **Records**: `series { seriesId, position, count, points, x, y, from }` (the series' summary),
  `focus` gained `from` (the level left), `keymap { keymap }`, `clear { what: "focus" }` when the
  focus is back on the chart.
- **The DOM**: one tab stop on the plot; then the brush's handles, two `slider`s whose
  `aria-valuemin`/`aria-valuemax` are the axis' whole extent and whose `aria-valuetext` is the
  app's (`valueText`); then the legend's buttons, in a `group` the app names. The focus indicator
  is a rectangle around the series at the series level and a circle at the point level
  (`data-level`). `Chart.Root announce={format}` renders a live region when the app composes none.
- **Renderers**: the same on SVG, canvas, WebGL and the worker: the focus, the indicator, the
  live region and the sliders are the DOM over the marks.

## The table, forced colours, reduced motion, the summary (Epic #22, Issue #21)

What the first section says about the data table and reduced motion is the POC's; this replaced
it.

**`Chart.DataTable` is one table of several series.** The series are joined on x (a row per x,
a column per series; two points at one x are two rows; a series with no point there has an empty
cell), in the core (`packages/core/src/table/`: `joinSeries`, `orderRows`, `windowRows`, on the
store's typed columns, with no copy of a point). A column header sorts it (`Chart.DataTableHeader`
carries `aria-sort`, `Chart.DataTableSort` is its button; `sort`, `defaultSort`, `onSortChange`),
gaps and missing points last in both directions. Only the rows in view are rendered, at any size:
`aria-rowcount` and `aria-rowindex` say the real one, and past the height a browser can lay out
the scroll is mapped onto the rows, so the last of a million is reachable. Header, cells and
caption are the app's; with none, the cells show the root's `format` and the headers the ids.

- **A native `<table>`, not ARIA roles.** Virtualising needs no `role="grid"`: `thead`, `tbody`,
  `tr`, `th`, `td` keep their roles, `aria-rowcount` and `aria-rowindex` carry the real size, and
  the two spacer rows that hold the scroll height are `aria-hidden`. axe finds nothing in light,
  dark and forced colours, at 365 and at a million rows. What only a screen reader can say (are
  the count and the indexes read) is step E3 to E6 of the pass.
- The scroller is a tab stop (a keyboard can scroll it); with a `caption` it is a `region` named
  by it.
- A canvas or WebGL chart uses the same table: it reads the store, not the marks.

**No colour in the adapter, and a cue that is not colour.** A test scans the adapter's source and
its rendered output for any colour (`packages/react/tests/no-color.test.tsx`): every SVG part is
styled from outside, by `data-charts-part` and its state attributes. The cue per series is data:

| cue | SVG | canvas 2D | WebGL | worker |
| --- | --- | --- | --- | --- |
| dash (`--charts-series-<n>-dash`) | the app's CSS (`stroke-dasharray` by `data-series-index`) | lines | not drawn: the line is solid, and `painter.get("unsupported")` lists it (`reason: "dash"`, `drawn: true`) | lines |
| point shape (`--charts-series-<n>-point-shape`: square, circle, diamond, triangle, cross) | `shape` on `Chart.Point` / `Chart.Points` (`data-shape`) | points, at every density | points | points |

Gaps: WebGL lines are never dashed (said by `unsupported`, never silent); the marks painters (`MarkStyle`) take no dash; bars and areas
have no cue of their own (an outline's dash, in the app's CSS, is the recipe). The five example
themes leave the lines solid and set both cues inside `@media (forced-colors: active)`, where the
system leaves six colours or fewer.

**Reduced motion.** The canvas painters fade a coarse picture into the exact one over 150 ms.
Under `prefers-reduced-motion: reduce` the exact picture replaces it at once, in the canvas
painter and in the marks painter (the two that blend; the WebGL and worker painters never did).
E2E with the emulated media counts the blended frames: some without the preference, none with it.

**The summary is the app's sentence over the chart's data.** `engine.get("summary")`
(`useChartSummary()` in React) gives `ChartSummary`: each series with its kind, axes, points and x
and y extents, how many are shown, the kinds, and each axis with its scale and extent. It follows
the data and the legend. The recipe (the `accessible-line` example):

```tsx
function Summary(props: { id: string }) {
    const summary = useChartSummary();
    return (
        <p id={props.id}>
            {summary.shown} lines, {summary.points} points
        </p>
    );
}

<p id={introId}>Daily mean temperature in Lisbon and Porto through 2025.</p>
<Chart.Root …>
    <Summary id={factsId} />
    <Chart.Plot aria-label="…" aria-describedby={`${introId} ${factsId}`}>…</Chart.Plot>
</Chart.Root>
```

`aria-describedby` takes the ids of the app's own elements, visible or not; the library writes no
word of it.

## Evidence

- Core unit tests (`packages/core/tests/navigation/`, `tests/keyboard/`): every move at every
  level, wrap and remembered focus, the dispatch-only walk; every key, RTL mirroring, x order on an
  unsorted series, gaps, hidden series, the page jump, bringing a point into view, zoom and pan
  around the focus, Escape's order, the announcement records and that transient steps and
  pointer zooms are not announced.
- Adapter tests (`packages/react/tests/a11y.test.tsx`): the tab stop and role, the focus
  indicator, the live region's role and attributes, the formatter's text and nothing else, the
  throttle (fake timers), the data table's windowing and row indexes.
- E2E (`e2e/src/a11y/keyboard.test.ts`), on the production build:
  - `a11y-line` (SVG): Tab reaches the plot; arrows at the series and point levels, Down/Up,
    Home/End, Ctrl+Home/End in a zoomed view, PageDown, Enter, Space, `+`/`-`, `?`, Escape level
    by level, the tab order through the sliders and the legend, each checked on the focus indicator's `data-*`, the live
    region's text and the viewport (`data-zoomed`);
  - `a11y-scatter` (canvas, 300 k unsorted points): the arrows walk a cluster in increasing x,
    Down switches cluster, Enter opens a cluster then selects, the focus ring is drawn over the canvas;
  - the throttle: twenty quick ArrowRight presses produce fewer than twenty sentences, the first
    and the last among them;
  - the data table: both series joined on the day, `aria-rowcount` 366 / 1 000 001 (`line-1m`,
    its height capped and the last row reached) / tens of thousands (`a11y-scatter`), a column
    sorted by the keyboard with `aria-sort`, the rows in view only;
  - axe in light, dark and forced colours, on both scenarios, the table open;
  - reduced motion (`e2e/src/a11y/reduced-motion.test.ts`): the blend runs without the
    preference and not with it, on the canvas painter and the marks painter;
  - axe at the chart, series and point levels, with the handles, the keymap help and the table
    open: no violation, both scenarios;
  - an accessibility-tree snapshot (`toMatchAriaSnapshot`): the named group with its sliders,
    the status and the legend, the same tree at every level;
  - `line-1m` (3 × 1 M points): the keyboard reaches point 1 000 000 with End.
- Examples (`examples/shared/e2e`): every example in every theme and in forced colours, axe
  clean; the lines of an SVG chart differ by their dash in forced colours and are solid outside
  them; a canvas chart reads a shape per series; the `accessible-line` table open in light, dark
  and forced colours; its summary follows the legend.
- Contract (`e2e/src/contract/primitives.test.ts`): on the bare chart, after arrows, Enter and
  `+`, the live region, focus indicator and data table hold **no text** (the formatter returns
  none), no name and no class, and every element has `data-chart-part`.

## What remains for the manual pass

`docs/screen-reader-pass.md` is final: every step with the sentence expected, on NVDA (Firefox,
Chrome), VoiceOver (Safari on macOS and iOS) and TalkBack (Chrome). It decides three questions:

- How NVDA treats a focusable `role="group"`: if it stays in browse mode, the arrows move its
  virtual cursor and never reach the chart until the user presses NVDA+Space. `role="application"`
  would force focus mode but hides everything inside from browse mode and is easy to misuse;
  `group` was chosen (decision 21) because every point is reachable from the live region and
  the table anyway, and the app can pass `role="application"` if the pass shows it is needed.
- Whether a visually hidden live region is read whole with or without `white-space: nowrap`
  (the app's CSS), and whether the 300 ms throttle feels responsive.
- Whether `+`, `-` and `?` reach the chart or are taken by the screen reader or the browser.

And it hears what axe cannot: that the virtual table's row count and indexes are read as the real
ones. `docs/touch-devices-pass.md` is the same for touch: the brush's handles, pinch, pan, tap
hover and the table.

## Compared with ECharts and Highcharts

Read from their documentation (ECharts handbook "Accessibility", Highcharts "Accessibility
module" and API reference), not measured.

| | Fragiola POC | ECharts `aria` | Highcharts accessibility module |
| --- | --- | --- | --- |
| Turned on | parts the app composes | `aria.show: true` and `AriaComponent` | `modules/accessibility.js` (in every licence) |
| Text | **the app's only**: records + the app's formatter | generated from templates into the container's `aria-label`; overridable (`aria.general.*`, `aria.description`) | built-in English strings (`lang.accessibility`, e.g. "Interactive chart"), overridable; point text from formats (`accessibility.point.valueDescriptionFormat`, `descriptionFormatter`) |
| Keyboard between points | yes, in x order, both renderers | not documented | yes (`accessibility.keyboardNavigation`, series, points, legend, with a focus border) |
| Live announcements | focus, selection, keyboard zoom | none documented | `announceNewData` for data updates |
| Data table | virtualised `Chart.DataTable`, every series joined, sortable | none in `aria` | "View as data table" (export-data module) |
| Non-colour cue | dash and point-shape tokens per series, set by the app's theme | `aria.decal` patterns | pattern fills (separate module) |
| Canvas | everything accessible lives in the DOM layer over it | the label sits on the container, whatever the renderer | SVG renderer |

What the POC shows: a headless chart can match Highcharts' keyboard reach without a single
string of its own, and do it identically on a canvas, because the accessible layer is the DOM
over the marks, not the marks. What it does not have: sonification, a generated summary (the app
writes it, from the data the chart gives), and Highcharts' years of screen reader testing; the manual pass is the first step.
