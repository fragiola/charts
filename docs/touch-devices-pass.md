# Touch devices pass

> **Status: pending, needs a person.** Pinch zoom and touch pan are implemented and unit-tested
> with synthetic pointer events; they have never run on a real phone or tablet. Nothing in the
> library waits for this pass; its findings go to `~/organizations/fragiola/todo/charts.md`.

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
2. One finger dragged across the plot's cross axis (vertically on a time series). Expected: note
   whether the page scrolls or the chart keeps the gesture, and whether that feels right in a
   page that scrolls.
3. Two-finger pinch. Expected: the chart zooms around the midpoint of the fingers; the browser
   does not zoom the page.
4. Pinch out to the full range and keep going. Expected: the zoom stops at the extent, with no
   jump.
5. A tap on a point or near a line. Expected: the crosshair and the tooltip show the nearest
   point; a second tap elsewhere moves them; a tap outside the plot leaves them where the app
   decides.
6. A long press. Expected: no text selection, no callout menu over the chart.
7. Rotate the device. Expected: the chart takes its new size with no blank frame and keeps its
   zoom.

### Volume (low-end phone first)

8. `/line-1m`: pan and pinch for ten seconds. Expected: the chart follows the fingers; note any
   stall.
9. `/scatter-300k` (canvas): the same. Note whether steps show a sampled picture that sharpens at
   rest, and how long the exact frame takes.
10. `/scatter-1m-worker`: the same, and note whether the page stays responsive.
11. `/live-feed`: leave it running for a minute, then pan back while it appends. Expected: the
    view does not jump.

### Accessibility on touch

12. The steps "Touch screen readers" of [screen-reader-pass.md](screen-reader-pass.md).

## Results

| device | OS, browser | step | result |
| --- | --- | --- | --- |
| | | | pending |
