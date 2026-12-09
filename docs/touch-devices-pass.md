# Touch devices pass

> **Status: the checklist is final; running it needs a person with the devices.** Pinch zoom,
> touch pan, tap, the touch brush and the brush's handles are implemented and tested with
> synthetic pointer events (`packages/core/tests/engine/gestures.test.ts`) and in a desktop
> browser (`apps/playground/e2e`); they have never run on a real phone or tablet. Nothing in the
> library waits for this pass; its findings go to `~/organizations/fragiola/todo/charts.md`.

## What the unit tests already cover, and what only a device shows

Covered by tests, with synthetic pointer events:

- every pointer the chart follows is captured (both fingers of a pinch), and a pointer that
  cannot be captured breaks nothing;
- one finger pans, with one final commit; a second finger ends the pan and starts the pinch; the
  finger left after a pinch does not pan; a third finger changes nothing and leaves no jump;
- a pinch out past the whole extent stops at it; a pinch zooms around the fingers' midpoint;
- a tap hovers and selects its point, and the hover stays when the finger lifts;
- a press the browser cancels (`pointercancel`) is not a tap, and a cancelled pan keeps what it
  panned;
- the plot's `touch-action` is `none` by default, and `pan-y` or `pan-x` when the app asks
  (`touchAction` on `Chart.Root` and on the engine);
- a brush drag (two axes with `brushAxisIds`, a plain drag with `dragAction: "brush"`);
- the brush's handles as sliders (their values, their ends, the arrows), and the data table's
  windowing, row numbers and sorting, by keyboard and mouse.

Only a device shows (the steps below): whether the browser really leaves the gestures to the
chart with each `touch-action`, when it fires `pointercancel`, palm and edge-swipe rejection, how
the gestures feel (thresholds, speed, the absence of kinetic scrolling), the frame rate on a real
GPU, and the screen readers' own gestures.

Not built: **kinetic pan** (the chart stops when the finger lifts). It needs frames after the
gesture ends, an animation clock the engine does not have yet; it comes with animation.

## Setup

1. `pnpm install`, then `pnpm --filter playground build` and
   `pnpm --filter playground preview --host`, and open the address it prints from the device (same
   network), or use the examples on fragiola.com once the library is registered there.
2. Devices: one recent iPhone (Safari), one recent Android phone (Chrome), one tablet, and one
   low-end Android phone if there is one.
3. Record the device, OS and browser versions in the results table, then one row per step:
   `as expected`, or what happened instead.

## Checklist

### Gestures (`/line-1m`, then `/scatter-300k`)

1. One finger dragged along the plot. Expected: the chart pans; the page does not scroll while
   the finger started on the plot.
2. One finger dragged across the plot's cross axis (vertically on a time series). Expected: with
   the default `touch-action: none` the chart keeps the gesture and the page does not scroll.
   Note whether that feels right in a page that scrolls: `touchAction="pan-y"` is the option
   (steps 13 to 15).
3. Two-finger pinch. Expected: the chart zooms around the midpoint of the fingers; the browser
   does not zoom the page.
4. Pinch out to the full range and keep going. Expected: the zoom stops at the extent, with no
   jump.
5. A tap on a point or near a line. Expected: the crosshair and the tooltip show the nearest
   point and stay after the finger lifts; a second tap elsewhere moves them; a tap outside the
   plot leaves them where the app decides.
6. A long press. Expected: no text selection, no callout menu over the chart.
7. Rotate the device. Expected: the chart takes its new size with no blank frame and keeps its
   zoom.

### Pointer capture and interrupted gestures

8. Start a pan on the plot and slide the finger off the chart, then back. Expected: the chart
   keeps panning the whole time and stops when the finger lifts, wherever it lifts.
9. Start a pinch on the plot and slide one finger off the chart before lifting it. Expected: the
   zoom ends cleanly; the next single-finger drag pans (no stuck zoom).
10. Pan with one finger, add a second finger (pinch), lift one, lift the other. Expected: no jump
    at any transition; the finger left after the pinch does not pan.
11. Pinch, then rest a third finger (or the palm) on the plot and lift it. Expected: the zoom
    goes on with the first two fingers, with no jump.
12. During a pan, trigger a system gesture (the home swipe, the notification shade, an incoming
    call banner). Expected: the pan ends where it was; the chart is not stuck panning afterwards.

### A chart in a page that scrolls (`touchAction="pan-y"`)

Needs a page where the root has `touchAction="pan-y"` and the page is taller than the screen
(edit a playground scenario locally, or an example).

13. A vertical swipe that starts on the plot. Expected: the page scrolls; the chart does not pan
    and selects nothing.
14. A horizontal drag that starts on the plot. Expected: the chart pans; the page does not move
    sideways.
15. A pinch on the plot. Expected: the chart zooms, the page does not. Note any browser where the
    page zooms or scrolls instead.

### Brush and its handles

Needs a page with `dragAction="brush"` on the root (edit a playground scenario locally: `/a11y-line`
composes the two handles), since a touch screen has no Shift.

16. Drag across the plot. Expected: the brush follows the finger, on both axes when the root has
    `brushAxisIds` for an x and a y axis, and stays inside the plot when the finger leaves it.
17. Drag the brush's start handle, then its end handle. Expected: the edge follows the finger and
    the other edge stays; the page does not scroll; the handle cannot cross the other one or
    leave the plot. Note whether the handle is wide enough to catch with a finger: its size is
    the app's (a 24 px target is the floor to aim for), so a miss is a styling note, not a bug.
18. Drag a handle and slide the finger off the chart. Expected: the edge keeps following, and
    stops where the finger lifts.
19. Tap outside the brush. Expected: what the app decided (the playground keeps the brush; a
    tap selects the point under it).
20. Pinch while a range is brushed. Expected: the chart zooms and the brush stays on the same
    values (it is in data units, not pixels).

### Tap and hover

21. Tap a point, lift. Expected: the crosshair, the tooltip and the hover state stay on it (there
    is no pointer left to leave the chart).
22. Tap a second point. Expected: the hover moves there at once, with no stale tooltip.
23. Tap a legend button. Expected: the series hides; the hover on a point of that series goes.
24. Tap the chart, then scroll the page away and back. Expected: the tooltip is where the app
    placed it or gone, never detached from the chart.

### The data table on touch (`/a11y-line`, "Show data table")

25. Swipe the table up and down with one finger. Expected: it scrolls with the browser's own
    momentum, the header stays in place, and rows appear without a blank band at a fast fling
    (note how fast a fling shows one).
26. Fling to the end. Expected: the last row is Dec 31, 2025; scrolling back reaches Jan 1.
27. On `/line-1m`'s table: drag the scrollbar (Android) or fling several times. Expected: the
    last row is reachable and is row 1,000,000 (the table's height is capped and the scroll is
    mapped onto it; note any jump).
28. Tap a column header's button twice. Expected: sorted ascending, then descending; the rows
    in view change to the new order where the table is scrolled, and the arrow follows.
29. Scroll the table to its end and keep swiping. Expected: the page scrolls on (the table does
    not trap the scroll).
30. Rotate the device with the table open. Expected: it keeps its place and fills its new width.

### Volume (low-end phone first)

31. `/line-1m`: pan and pinch for ten seconds. Expected: the chart follows the fingers; note any
    stall.
32. `/scatter-300k` (canvas): the same. Note whether steps show a sampled picture that sharpens
    at rest, and how long the exact frame takes.
33. `/scatter-1m-worker`: the same, and note whether the page stays responsive.
34. `/live-feed`: leave it running for a minute, then pan back while it appends. Expected: the
    view does not jump. Then drag it forward to the newest data and lift: it follows the feed
    again.
35. `/scatter-300k?crosshair=canvas`: tap several points. Expected: the ring is on the tapped
    point at once, with the tooltip.

### Sizing

36. Zoom the browser page (pinch outside the chart, or the browser's zoom setting) and move the
    window between screens of different densities on a tablet with an external display.
    Expected: the canvas charts stay sharp (they repaint for the new device pixel ratio).
37. Put the chart in a hidden tab or a collapsed panel and show it again. Expected: it draws at
    once at its size, with its zoom.

### Accessibility on touch

38. Section H ("Touch screen readers") of [screen-reader-pass.md](screen-reader-pass.md), and
    its section F (forced colours, reduced motion) on the device.

## Results

| device | OS, browser | step | result |
| --- | --- | --- | --- |
| | | | pending |
