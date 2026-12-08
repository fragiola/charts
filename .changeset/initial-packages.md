---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The first packages. `@fragiola/charts` is the framework-free core: scales, ticks, downsampling, geometry, hit-testing, keyboard targets, the data store (`createChartData`), the model with its command bus (`createChartModel`) and the engine (`createChartEngine`), for line, area, bar and scatter charts, with the painters as opt-in entries (`/canvas`, `/webgl`, `/worker`). `@fragiola/charts-react` is the React adapter: the headless `Chart.*` parts and their hooks, the core re-exported, and `ChartCanvas`, `ChartWebgl` and `ChartWorkerCanvas` on the same three entries.
