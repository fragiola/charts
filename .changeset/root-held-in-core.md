---
"@fragiola/charts": minor
"@fragiola/charts-react": patch
"@fragiola/charts-vue": patch
"@fragiola/charts-angular": patch
---

`chartRoot.next(input, last)`: what a root holds of its chart between renders (the table of its
rows and the chart inferred from them, its own store when given none, and the model and the
engine, made again only for a change of what they are made from), with `ChartRootInput`,
`ChartRootMade`, `ChartRootHeld` and `ChartRootChart`. The React, Vue and Angular roots use it;
their behaviour is unchanged.
