# The `ChartLayout` contract

A chart family that does not place its marks from two cartesian axes alone (polar, hierarchy,
graph, map, 3D, ...) is a **layout** given to the one engine: `createChartEngine({ layout })`. The
engine measures, takes the pointer and the keys, and runs commands; the layout answers what depends
on the coordinate system or the algorithm. Without a layout, the engine is the cartesian one.

This page is the checklist a new family implements. The types are in
`packages/core/src/marks/chart-layout.ts`; the smallest layout that satisfies them is
`packages/core/tests/fixtures/test-layout.ts`.

## What a layout receives

Every call gets a `LayoutInput`:

| Field       | What it is                                                                  |
| ----------- | --------------------------------------------------------------------------- |
| `state`     | the document (`ChartState`): series, axes, viewport, selection, focus, ...  |
| `data`      | the data store (`ChartData`): `data.get(seriesId)` gives the stored columns |
| `plot`      | the plot rectangle in the element's pixels                                  |
| `direction` | `"ltr"` or `"rtl"`                                                          |
| `axisBy`    | the cartesian axes as drawn now (empty when the document has none)          |

A layout is not called while the element has no size.

- [ ] Read the series from `state.series` and skip the hidden ones (`series.hidden`).
- [ ] Read values from `data.get(series.id)`; a series can be in the document **before** its data
      (`series.add` then `data.set`) and after its data was deleted: draw nothing for it, do not
      throw.
- [ ] Keep nothing from one call that the next would read stale. A cache inside the layout is keyed
      by what it was made from (the stored series object, the plot's size), as `seriesBuffers` does
      per stored series.

## What a layout returns

`buffers(input)` returns a `BufferLayout`: `BufferViewOptions` without the transform.

| Field         | Required | What it is                                                                       |
| ------------- | -------- | -------------------------------------------------------------------------------- |
| `buffers`     | yes      | the marks as `MarkBuffers`: runs in drawing order, the last on top               |
| `frame`       | yes      | the `LayoutFrame`: the plot, and a radial layout's centre and radii (else zeros) |
| `guides`      | no       | what is drawn around the marks and stands for no point (rings, spokes, a frame)  |
| `slop`        | no       | how far from a thin mark a pixel still hits it (default 4)                       |
| `hittable`    | no       | which marks answer a hit (default: all)                                          |
| `cull`        | no       | `marks` lists only the marks in the frame; hits and painters still see all       |
| `space`       | no       | an object shared by layouts whose buffers are in the same units                  |
| `hitFallback` | no       | the point under a pixel when no indexed mark is (a map's regions)                |

- [ ] Make buffers, not `Mark` objects: `createMarkBuffersBuilder` for a family that writes runs,
      `marksToBuffers(marks)` for a small one. A `Mark` object is made only on demand.
- [ ] Buffers and guides are in the **layout's own space**. Without `transform`, that space is the
      element's pixels. With `transform`, it is whatever the layout chooses, and the viewport is the
      transform.
- [ ] A circle's radius and a polyline's width are pixels; every other length is in layout units.
- [ ] A run of one series with consecutive indexes sets `series` and `index` as numbers, so a point's
      mark is found by arithmetic and the run can point at the store's own columns without a copy.

## Keys: when `buffers` runs again

The engine keeps the last buffer view and calls `buffers` again only when this key changes:

```
[state.series, state.axes, data revision, plot x, y, width, height,
 layout.revision(), direction, ...layout.layoutKey(input)]
```

Each entry is compared by identity. So:

- a series added, removed, moved, hidden, shown or changed (`state.series` is a new array) runs the
  layout once;
- data replaced, appended, shifted or deleted (the data revision) runs it once;
- a new plot or direction runs it once;
- **nothing else does**: hover, focus, selection, a brush, and a viewport step all keep the buffers.

What the key leaves out is the rule to remember: **any other part of the state the layout reads to
place a mark must be in `layoutKey`**. The viewport is the usual case (a level of detail, a culling
window), and so is a family's own state (the node a hierarchy is drilled into, a 3D orbit when it is
not expressed as the transform).

- [ ] Express the viewport as `transform(input)` whenever the picture under a zoom or a pan is the
      same marks moved: a step then builds a view object, and nothing else.
- [ ] `layoutKey(input)` returns the **discrete** values that change the marks (a level number, a
      rounded window), never a continuous one (the viewport's bounds): a key that changes on every
      step runs the layout on every step.
- [ ] `layoutKey` is called on every view computation: keep it to arithmetic.
- [ ] A layout whose marks move by themselves (a simulation) bumps `revision()` and returns `true`
      from `step()` while it moves.

## Buffers and the index

The engine makes **one** view of the buffers with **one** spatial index; every viewport step is
`view.withTransform(transform)` over the same buffers, index and identity map.

- [ ] When `buffers` runs again and the result is the same marks, return the **same** `MarkBuffers`
      object: the engine then keeps the index (the same buffers and the same `hittable`). A new
      object is a new index, built when first asked for a hit.
- [ ] Return new buffers when the data changed. The old ones, their index and the marks made from
      them are let go with the view: hold no reference to them in the layout.
- [ ] Painters key their uploads by run and by the store's columns: a run that points at the same
      columns is not uploaded again, an appended series uploads its tail.

## Hit records

`hit(x, y)` and `markOf(point)` are answered by the buffer view, not by the layout. What the layout
controls is what each mark carries:

- [ ] `series` and `index`: the mark's identity, the `PointRef` a hover, a click and the focus name.
      The index is the **data** index, also when the layout draws fewer marks than points (a level
      of detail): the point a mark stands for is a point of the data.
- [ ] `anchorX`, `anchorY`: where the focus indicator and the tooltip go, in layout units.
- [ ] `value`: what a tooltip says and a colour scale reads.
- [ ] `part`: the part of its series a mark draws when a point has several marks. The **first** mark
      of a point in drawing order is its main one: `markOf` answers it.
- [ ] `hittable` for the marks that are drawn and never answer (a run with `yInPixels` never does).
- [ ] A point that has no mark now (it left with a level, or with its data) has `markOf` undefined:
      the focus indicator and the tooltip then show nothing, and the engine clears a focused point
      past the end of its series.

## Announcement data

The engine announces a commit from the event and the data: a focused point's values, its place in
the series, a selection, a viewport change. A layout adds to it in two ways:

- [ ] `fields` on a run (`{ open, high, low, close }`): the named values of each mark, which the
      tooltip and the focus announcement carry beside `value`.
- [ ] `announce(event, data)`: the announcement of a commit the engine cannot word by itself (a
      drill, a node moved). Return `undefined` for the engine's own, `null` for none.

Text is never built here: an announcement is data, and the app's `format` says it.

## Keys and gestures

All optional; each falls back to the cartesian behaviour.

- [ ] `keymap(direction)`: the family's keys.
- [ ] `key(context)`: the point a key moves the focus to, `null` when handled without a focus move,
      `undefined` for the engine's own. It acts through `context.run`, so its commits carry the
      keyboard meta.
- [ ] `wheel` / `wheelEnd`: transient steps while the wheel turns, one finished command at its end.
- [ ] `press` returns a `LayoutPress` (`move`, `end`, optional `cancel`) for a drag the layout
      takes; `cancel` undoes the steps and commits nothing.
- [ ] `activate`: a double click on a mark.
- [ ] `extent(axisId, state, data)`: an axis' full domain when the data's extent is not it.

Every change goes through a command (`run`): a layout never writes the state.

## Life cycle

A layout is an object the engine reads; the engine owns no resource of it.

- [ ] Hold no listener, observer, timer or frame: `step()` is called by the engine on its own host
      frame, and stops being called when the engine is destroyed.
- [ ] Hold no reference to the engine, the element or a view.

## What the tests prove

| Test                                               | What it proves                                                                                              |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `tests/fixtures/test-layout.ts`                    | the smallest layout: rect and circle runs with a part, guides, a frame; used by the painters' and React tests |
| `tests/engine/layout-life-cycle.test.ts` (layout)  | a layout with a `layoutKey` (a level of detail): one run at the first size; none for hover, focus, selection, brush; a viewport step within the key keeps buffers and index; crossing it runs once; hits and `markOf` answer from the level shown; one run per series command; one run per data change, with the old marks let go and a focused point past the end cleared; one run for a new plot or direction, none at no size; the same buffers keep the index |
| `tests/engine/layout-life-cycle.test.ts` (series)  | the cartesian series' buffers through `series.add/remove/move/set`, hide, `data.set/append/delete`, a resize and a viewport step: only the series that changed is laid out |
| `tests/life-cycle.test.ts`                         | the engine with a layout, the marks painters (canvas, WebGL) and the series painters, mounted and destroyed over and over: no subscription, listener, observer, frame, timer, GL object or worker left |
| `packages/react/tests/life-cycle.test.tsx`         | the same through React, in `StrictMode` (every effect mounted twice)                                        |

A new family adds its own layout to these: its `buffers` against the test layout's cases, and its
`layoutKey` against the level layout's.
