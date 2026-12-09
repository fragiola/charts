---
"@fragiola/charts": patch
---

Fixed after the review of the model API and the engine: an axis id that every object has as a name (`constructor`, `toString`, as `__proto__` already) is refused by `axis.add` and in a document, since the viewport is keyed by axis id; `hover-at-value` answers such a key `not_found` instead of throwing; the engine's hover lets go of a series in the same step it is removed or hidden; a drag or a pinch whose pointer capture is lost (`lostpointercapture` with no release) ends as a cancelled gesture instead of staying under way.
