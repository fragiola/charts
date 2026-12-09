# Screen reader pass

> **Status: the checklist is final; running it needs a person.** No automated environment drives
> NVDA, VoiceOver or TalkBack, so nothing below has been heard yet. Every sentence quoted here is
> what the scenario's own formatter writes (`apps/playground/src/kit/announce/announce.ts`) and
> what the e2e suite reads from the live region (`apps/playground/e2e/src/a11y/keyboard.test.ts`):
> the pass checks what a screen reader does with them. Findings go to
> `~/organizations/fragiola/todo/charts.md`; the three open questions at the end are the ones this
> pass decides.

The library writes none of these words. The names, the summary and every sentence are the
playground's; another app hears its own. What the pass checks is the library's part: the roles,
the order, when something is said and that nothing is said twice or lost.

## Setup

1. `pnpm install`, `pnpm build`, then a production build of the playground:
   `pnpm --filter playground build && pnpm --filter playground preview --port 5310`
   (add `--host` to open it from a phone on the same network).
2. One row of the results table per combination:
   - **NVDA** (latest) with **Firefox**, then with **Chrome**, on Windows;
   - **VoiceOver** with **Safari** on macOS (Cmd+F5);
   - **VoiceOver** with **Safari** on iOS (an external keyboard for the key steps);
   - **TalkBack** with **Chrome** on Android (an external keyboard for the key steps).
3. Open `/a11y-line` (SVG, two series of 365 days) and `/a11y-scatter` (canvas, six clusters).
   Sections A to F are written for `/a11y-line`; section G says what changes on `/a11y-scatter`.
4. Record the screen reader, browser and versions, then one row per step: `as expected`, or what
   was said instead.

Wording around the quoted text differs between screen readers ("group", "grouping", "button",
"toggle button"). What matters is the role, the name, the description and the sentence: a step
fails when one of them is missing, wrong, said twice or cut.

`<value>`, `<day>` and `<n>` stand for the data's own values. A day is said as `Jan 1, 2025`, a
value as a number with at most two decimals.

## A. Reaching the chart

| step | do | expected |
| --- | --- | --- |
| A1 | Read the page down to the chart with the reading cursor | The paragraph "Daily values for Lisbon and Porto through 2025, 365 points each." |
| A2 | Tab once | The plot takes the focus. Name: "Daily values, Lisbon and Porto, 2025". Role description: "line chart" (in place of "group"). Description: the paragraph of A1. Nothing from inside the plot (no tick label is read as focus lands) |
| A3 | **NVDA:** listen for the focus-mode sound | Note whether NVDA went to focus mode by itself. If it stayed in browse mode the arrows of section B move NVDA's cursor, not the chart: press NVDA+Space and note it (open question 1) |
| A4 | **VoiceOver macOS:** press ArrowRight without the VO keys | The chart takes the key (step B1). If Quick Nav is on, VoiceOver keeps the arrows: turn it off (Left+Right together) and note it |
| A5 | Tab again, then Shift+Tab | The legend's first button ("Lisbon", toggle button, pressed), then back on the plot, named again. The plot is one tab stop: no stop inside it while nothing is brushed |

## B. The three levels: chart, series, point

Start on the plot (A2), nothing focused inside. Each sentence is said once, politely (after the
current speech, never interrupting it).

| step | do | expected |
| --- | --- | --- |
| B1 | ArrowRight | "Lisbon, series 1 of 2: 365 points, Jan 1, 2025 to Dec 31, 2025, values `<value>` to `<value>`." A rectangle is drawn around the line (sighted check) |
| B2 | ArrowRight | "Porto, series 2 of 2: 365 points, Jan 1, 2025 to Dec 31, 2025, values `<value>` to `<value>`." |
| B3 | ArrowRight again | Nothing new is said (the last series; the walk does not wrap) |
| B4 | ArrowLeft, then ArrowDown, then ArrowUp | "Lisbon, series 1 of 2: …", "Porto, series 2 of 2: …", "Lisbon, series 1 of 2: …" |
| B5 | End, then Home | "Porto, series 2 of 2: …", then "Lisbon, series 1 of 2: …" |
| B6 | Enter | "Lisbon, Jan 1, 2025: `<value>`. Point 1 of 365." A ring is drawn on the point |
| B7 | ArrowRight three times, slowly | "Lisbon, Jan 2, 2025: `<value>`. Point 2 of 365.", then point 3, then point 4, each once |
| B8 | ArrowDown, then ArrowUp | "Porto, Jan 4, 2025: `<value>`. Point 4 of 365.", then "Lisbon, Jan 4, 2025: `<value>`. Point 4 of 365." (the other series, at the same day) |
| B9 | Home, then PageDown, then PageUp | "…Point 1 of 365.", "…Point 38 of 365." (a tenth of the view), "…Point 1 of 365." |
| B10 | End | "Lisbon, Dec 31, 2025: `<value>`. Point 365 of 365." |
| B11 | ArrowRight | Nothing new is said (the last point) |
| B12 | Escape | "Lisbon, series 1 of 2: 365 points, …" (up one level: the series' summary again) |
| B13 | Escape | "Back on the chart." The indicator is gone; the focus is still on the plot |
| B14 | Escape again | Nothing is said and the focus stays on the plot (Escape is not a trap's way out; Tab leaves) |

## C. Held keys, repeats, selection, zoom, help

Start from B6 (a point focused).

| step | do | expected |
| --- | --- | --- |
| C1 | Hold ArrowRight for two seconds, release | Not every point is read: the first, at most a few on the way, then the one the focus stopped on (one sentence per 300 ms, the last one always said) |
| C2 | Enter | "Selected Lisbon, `<day>`. 1 selected." |
| C3 | ArrowRight | "Lisbon, `<day>`: `<value>`. Point `<n>` of 365." Then ArrowLeft: the same point ends ", selected." |
| C4 | ArrowRight, then Space | "Selected Lisbon, `<day>`. 2 selected." |
| C5 | Enter on a third point | "Selected Lisbon, `<day>`. 1 selected." (Enter replaces the selection, Space adds to it) |
| C6 | `+` | "Showing `<day>` to `<day>`." (the zoom is around the focused point) |
| C7 | Shift+ArrowRight, then Shift+ArrowLeft | "Showing `<day>` to `<day>`." twice, the second the same range as C6 |
| C8 | Home, then End | The first and the last point **in view**: neither is point 1 or point 365 |
| C9 | Ctrl+End, then Ctrl+Home | "…Point 365 of 365.", then "…Point 1 of 365." (the view follows the focus) |
| C10 | `-` until the whole year shows | "Showing `<day>` to `<day>`." for each step, then "Showing everything." |
| C11 | `?` | The keys, as one sentence per action: "→: Next series, or next point. ←: Previous series, or previous point. Shift+→: Pan forward. Shift+←: Pan back. ↓: Next series, at the same place. ↑: Previous series, at the same place. Home: First series, or first point in view. End: Last series, or last point in view. Ctrl+Home: First point of the series. Ctrl+End: Last point of the series. Page Down: Jump forward a tenth of the view. Page Up: Jump back a tenth of the view. Enter: Open the series; on a point, select it. Space: Open the series; on a point, add it to the selection. Esc: Clear the brush, then go back up a level. + / =: Zoom in around the focused point. - / _: Zoom out. ?: Say these keys." |
| C12 | Wait a second, `?` again | The same sentence, said again (a repeated sentence is not swallowed) |
| C13 | Note for `+`, `-`, `?` | Whether the screen reader or the browser took the key instead of the chart (open question 3) |

## D. After the plot: the brush's handles, the legend, the help

The handles exist only while a range is brushed. Brush one with a mouse (Shift+drag across the
plot), then Tab from the plot.

| step | do | expected |
| --- | --- | --- |
| D1 | Tab from the plot | A slider: "Brushed range, first day", value `<day>` (the day, not a number of milliseconds), horizontal |
| D2 | ArrowRight twice | The value changes and is read as a day each time. No point sentence is said: the arrows are the slider's here |
| D3 | Tab | A slider: "Brushed range, last day", value `<day>` |
| D4 | Shift+Tab twice, then Escape on the plot | Back on the plot; "Brush cleared." A second Escape goes up a level as in B12 |
| D5 | Tab past the plot (nothing brushed) | A group "Series" with two toggle buttons: "Lisbon", pressed; "Porto", pressed |
| D6 | Space on "Porto", then Shift+Tab back to the plot, Escape until "Back on the chart." is said (D4 left the focus on the Lisbon series: one Escape), then ArrowRight | "Porto", not pressed. On the plot, ArrowRight says "Lisbon, series 1 of 1: …" (a hidden series is never focused). Without the Escape the focus is still on the Lisbon series and ArrowRight says nothing: there is no other series to go to |
| D7 | Space on "Porto" again, Tab | A collapsed disclosure: "Keyboard: Tab to the chart, then" |
| D8 | Enter on it, read on | A list of eighteen keys and actions, the ones of C11 in the same order |

## E. The data table

| step | do | expected |
| --- | --- | --- |
| E1 | Tab to "Show data table", Enter | The button says "Hide data table", expanded |
| E2 | Tab | A region named by the table's caption: "Lisbon, Porto: value by day, every point". It is a tab stop so the keyboard can scroll it |
| E3 | Enter the table with the reader's table commands (NVDA: T, then Ctrl+Alt+arrows; VoiceOver: VO+Cmd+T, then VO+arrows; TalkBack: swipe) | A table with the caption of E2, **366 rows** and 3 columns (365 days and the header), although a few dozen rows exist in the DOM |
| E4 | Move along the first data row | Row 2. "Day": "Jan 1, 2025" (a row header); "Lisbon": `<value>`; "Porto": `<value>`. Each cell is read with its column header |
| E5 | Move down ten rows | Each row read with its day and its real row number |
| E6 | Scroll the region (focus it, Page Down a few times), then read a row | Its row number is the real one (for the 200th day: row 201), not its place among the rendered rows |
| E7 | Tab to the "Day" header's button | A button "Day" in a column header **sorted ascending** |
| E8 | Tab to "Lisbon", Enter | The header is now sorted ascending; "Day" no longer says a sort. The first data row (row 2) is Lisbon's lowest value |
| E9 | Enter again | Sorted descending; row 2 is Lisbon's highest value |
| E10 | Read the table's size again | Still 366 rows: sorting changes the order, never the count or the row numbers' range |
| E11 | Activate "Hide data table" | Collapsed; the region is gone from the page |

## F. Forced colours and reduced motion

Sighted checks, with the screen reader off or on.

| step | do | expected |
| --- | --- | --- |
| F1 | Windows: Settings, Accessibility, Contrast themes, pick each of the four; reload `/a11y-line` | The lines, the axes, the focus ring and the table are all visible in the theme's colours; the focus outline of the plot and of every button is visible |
| F2 | The same on an example of the site (`time-lines`, `accessible-line`) | The lines differ by their **dash** as well as their colour, and the legend's samples show the same dashes |
| F3 | The same on `scatter-canvas` | The clusters differ by their **shape** (circle, square, diamond, triangle) and the points are larger |
| F4 | With a contrast theme on, B1 to B13 again | The same sentences; the indicator is visible at both levels |
| F5 | Turn on "reduce motion" (Windows: Animation effects off; macOS and iOS: Reduce Motion; Android: Remove animations), open `/scatter-1m`, zoom with the wheel or a pinch | The sharp picture replaces the coarse one at once, with no cross-fade. With the setting off the same step fades over 150 ms |
| F6 | With reduce motion on, B1 to B13 again | The same sentences, the same indicator: nothing depended on the fade |

## G. On canvas (`/a11y-scatter`)

Sections A to E again, with these differences. Nothing is ever read from the canvas itself (it is
`aria-hidden`): everything comes from the plot, the live region and the table.

| step | expected instead |
| --- | --- |
| A1, A2 | Name: "Six clusters of points". Role description: "scatter plot". Description: "`<n>` points in six clusters, drawn on a canvas. The arrows choose a cluster, Enter opens it; then the arrows move through it from left to right, Down and Up change cluster, and Escape goes back." |
| B1, B2 | "North cluster, series 1 of 6: `<n>` points, `<x>` to `<x>`, values `<y>` to `<y>`.", then "East cluster, series 2 of 6: …" (then South, West, Centre, Edge) |
| B6, B7 | "North cluster, `<x>`: `<y>`. Point 1 of `<n>`.", then points 2, 3, 4 with `<x>` growing (the cluster is stored unsorted and walked from left to right) |
| B8 | "East cluster, `<x>`: `<y>`. Point `<n>` of `<n>`." (the nearest x in the other cluster) |
| C2, C4 | "Selected North cluster, `<x>`. 1 selected.", "…2 selected." |
| C6 | "Showing `<x>` to `<x>`." |
| D1 to D4 | Skipped: this scenario composes no brush handles |
| D5, D6 | Skipped: this scenario composes no legend |
| E2 | A "Series" picker beside the toggle (the clusters share no x, so the table shows one at a time). The region's name: "North cluster: y by x, every point" |
| E3 | Tens of thousands of rows (the cluster's points and the header) and 2 columns, "x" and "y" |

## H. Touch screen readers (VoiceOver on iOS, TalkBack)

| step | do | expected |
| --- | --- | --- |
| H1 | Explore by touch over the chart | The plot's name, role description and description (A2). Nothing from the canvas on `/a11y-scatter` |
| H2 | Swipe right from the plot | The legend's buttons with their names and pressed states, the keys' disclosure, "Show data table" |
| H3 | Double-tap "Show data table", swipe on | The region, the caption, the three column headers (each a button, the sorted one saying its order), then the rows of E4, cell by cell |
| H4 | Double-tap the "Porto" header's button | Sorted ascending, as E8 |
| H5 | Swipe through thirty rows | The table scrolls with the reading cursor and the rows keep their real numbers. Note it if the cursor stops at the last rendered row: the region then needs a three-finger scroll (VoiceOver) or a two-finger scroll (TalkBack) |
| H6 | With an external keyboard, sections B and C | The same sentences. Without a keyboard, note what reaches the chart: the table is the reading path on touch |
| H7 | With the screen reader on, double-tap and hold, then drag on the plot | Note whether the pass-through gesture pans the chart; nothing is required of it |

## Open questions this pass decides

1. **`role="group"` or `role="application"` on the plot** (POC decision 21). The plot is a
   focusable `group`. If NVDA stays in browse mode on it (A3), the arrows never reach the chart
   until NVDA+Space. `application` forces focus mode but takes the plot out of browse-mode
   reading. Record, per browser: did NVDA switch by itself, and with `role="application"` passed
   to `Chart.Plot` (try it locally) is the chart still announced with its name and description?
2. **The live region's size and `white-space`.** The playground hides the live region with the
   usual visually-hidden rule (1px, clipped, `white-space: nowrap`). Some screen readers read a
   1px region without `nowrap` as words run together or one letter per line; others drop the
   spaces of a `nowrap` one. Record whether C11 (the longest sentence) is read with its words
   apart, and try the region without `white-space: nowrap`. The rule is the app's CSS; the answer
   goes into the accessibility guide.
3. **`+`, `-` and `?` against the screen reader's own keys.** In NVDA's browse mode `+`/`-` are
   not bound but single letters and `?` may be; on a laptop layout NVDA+`-` and VoiceOver's
   commander can take them; Chrome and Firefox keep Ctrl+`+`/`-` (the chart never binds a key with
   Ctrl except Home and End). Record for C6, C10 and C11 who took the key. The keymap is data
   (`keymap` on the engine), so a clash is fixed by remapping, not by a change of behaviour.

## Results

| screen reader | browser | versions | step | result |
| --- | --- | --- | --- | --- |
| NVDA | Firefox | | | pending |
| NVDA | Chrome | | | pending |
| VoiceOver | Safari (macOS) | | | pending |
| VoiceOver | Safari (iOS) | | | pending |
| TalkBack | Chrome (Android) | | | pending |
