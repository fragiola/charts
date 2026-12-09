# @fragiola/charts

The framework-free core of [Fragiola Charts](https://fragiola.com/charts): headless, accessible
charts for large data. It computes scales (linear, time, band, log, sequential), ticks, downsampled
series, geometry, hit-testing and keyboard targets, and holds the interaction state (viewport,
brush, selection, focus, hidden series) in a typed model with a command bus: an immutable JSON
document, `run`, `can`, `check`, `get`, `is`. Series values stay outside the model, in typed arrays
(`createChartData`): a million points per series. It never decides how a mark looks, ships no CSS
and no text, and has no runtime dependency.

The painters are opt-in entries the main entry never imports: `@fragiola/charts/canvas`,
`@fragiola/charts/webgl` and `@fragiola/charts/worker` (the canvas painter in a worker).

```sh
pnpm add @fragiola/charts
```

A React app installs [`@fragiola/charts-react`](https://www.npmjs.com/package/@fragiola/charts-react)
instead: it re-exports this package whole.

Documentation: **<https://fragiola.com/charts>**. ESM only.

MIT licence.
