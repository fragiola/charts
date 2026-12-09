# Touch devices pass

> **Status: pending, needs a person.** Pinch zoom, touch pan, tap and the touch brush are
> implemented and unit-tested with synthetic pointer events
> (`packages/core/tests/engine/gestures.test.ts`); they have never run on a real phone or tablet.
> Nothing in the library waits for this pass; its findings go to
> `~/organizations/fragiola/todo/charts.md`.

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
- a brush drag (two axes with `brushAxisIds`, a plain drag with `dragAction: "brush"`).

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

### Brush (`/scatter-300k` with a keyboard's Shift, or a page with `dragAction="brush"`)

16. Drag across the plot with `dragAction="brush"`. Expected: the brush follows the finger, on
    both axes when the root has `brushAxisIds` for an x and a y axis, and stays inside the plot
    when the finger leaves it.

### Volume (low-end phone first)

17. `/line-1m`: pan and pinch for ten seconds. Expected: the chart follows the fingers; note any
    stall.
18. `/scatter-300k` (canvas): the same. Note whether steps show a sampled picture that sharpens
    at rest, and how long the exact frame takes.
19. `/scatter-1m-worker`: the same, and note whether the page stays responsive.
20. `/live-feed`: leave it running for a minute, then pan back while it appends. Expected: the
    view does not jump. Then drag it forward to the newest data and lift: it follows the feed
    again.
21. `/scatter-300k?crosshair=canvas`: tap several points. Expected: the ring is on the tapped
    point at once, with the tooltip.

### Sizing

22. Zoom the browser page (pinch outside the chart, or the browser's zoom setting) and move the
    window between screens of different densities on a tablet with an external display.
    Expected: the canvas charts stay sharp (they repaint for the new device pixel ratio).
23. Put the chart in a hidden tab or a collapsed panel and show it again. Expected: it draws at
    once at its size, with its zoom.

### Accessibility on touch

24. The steps "Touch screen readers" of [screen-reader-pass.md](screen-reader-pass.md).

## Results

| device | OS, browser | step | result |
| --- | --- | --- | --- |
| | | | pending |
