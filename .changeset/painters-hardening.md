---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

Painters never skip silently, and do not leak.

- The worker painter sends its worker nothing more once it stopped painting (`paint-stats.error`): no frame, and no values, tails or drops of series either.
- The canvas painter keeps whether a colour hides what is under it for the last exact frame's colours only, not for every colour string a paint function or the themes went through.
- The engine forgets a deleted series' dropped head: what it kept per series id to move the focused point and the selection (`points.shift`) no longer outlives `data.delete`.
- The WebGL painter finishes a stream's uploads. A series it derives (a monotone or step curve, `connectGaps`, a stack, a log axis) compares its new values with the slots it has and writes from the first that changed, into the same buffer, a dropped head kept in place, instead of uploading the whole series at every append: a big series fed a point a frame is whole after a few frames instead of never. Without the data store, a big series keeps its last whole upload drawn while the next one arrives.
- An update that lowers the last x no longer marks a WebGL line's x as unsorted until the next full upload (it drew every segment, and no level of detail, meanwhile).
