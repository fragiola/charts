---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Annotations: reference lines, bands, regions and point notes as document state. The document's new `annotations` field (`AnnotationJson[]`: `{ id, kind: "line", axisId, value }`, `{ id, kind: "band", ranges }` reusing the brush's `AxisRange`, `{ id, kind: "point", values }` or `{ id, kind: "point", at: PointRef }`, each with `extent?: boolean`) is changed by the commands `annotation.add`, `annotation.set` and `annotation.remove`, read with `get("annotations")`, validated (unique ids, known axes and series), published in `schema/chart.json` (`annotationSchema`) and restored by `restoreCommands` (`ChartInteraction.annotations`). `ChartTypes` takes an optional `annotationId` (`AnnotationIdOf<T>`), so existing registries still compile. `ChartView.annotations` places them in pixels from the axes' maps (`AnnotationView`: a line's ends, a band's rectangle cut at the plot, a point; a label anchor and `inPlot`), so zoom and pan run no layout; `dataExtentOf` counts an annotation with `extent: true`; `get("summary")` lists them. `series.remove` removes the point notes at its points; `axis.remove` is refused while an annotation is placed on the axis.
