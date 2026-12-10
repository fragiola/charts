---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
"@fragiola/charts-vue": patch
---

Vue: `Chart.Root` applies the controlled values it mounts with (`viewport`, `hidden-series`,
`selection`, `brush`, `focused-point`) before it listens to the model, as the React root does:
mounting emits no `update:*`, `*-change`, `focus-change` or `commit`. A later value of the app's
is still reported.
