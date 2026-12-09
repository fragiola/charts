---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

Life-cycle fixes found by mounting and destroying everything over and over.

- `engine.adapter.destroy()` detaches the elements still attached: their listeners, the size observer, the frame and the wheel's end the engine was waiting for go with it, so nothing of a destroyed engine runs later. The cleanup `attach` returned then does nothing (it may be called before or after, once or twice).
- A series with nothing to draw yet (added by `series.add` before its data is in the store, or whose data was deleted) has empty `SeriesView.buffers`. Reading them threw, which stopped the WebGL painter's paint.
- The WebGL painter frees the buffers of a series that left the chart (they were kept until the painter was destroyed; a hidden series keeps its buffers).
- The worker painter drops the worker's copy of the values of a series that left the chart, lost its data or is no longer a scatter, whether or not another frame follows (it was dropped only when the store had no data for it and a new frame was built).
