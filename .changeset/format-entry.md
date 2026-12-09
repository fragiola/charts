---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

`@fragiola/charts/format` (and `@fragiola/charts-react/format`): tick, tooltip and data table formats through `Intl`, an opt-in entry with no dependency that the main entry never imports. `formatNumberTicks(values, { locale, notation, step })` writes an axis' numbers with the fraction digits of their step (`tickFractionDigits`), as shares (`"percent"`) or shortened (`"compact"`); `formatTimeTicks(values, interval, { locale, timeZone })` returns each tick's lines: its fine part (the clock time, the day, the month) and the coarse part (the day, the month and year, the year) only on the first tick and where it changes; `formatAxisTicks(axis, options)` labels any `AxisView` (a band axis from its `categories`); `formatNumber` and `formatDate` write single values for tooltips and the data table. Every string is `Intl`'s, in the app's locale (default the runtime's) and the chart's time zone (`model.get("time-zone")`); the `Intl` formatters are built once per locale, zone and options.
