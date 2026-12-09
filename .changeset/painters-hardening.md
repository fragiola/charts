---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

Painters never skip silently, and do not leak.

- The worker painter sends its worker nothing more once it stopped painting (`paint-stats.error`): no frame, and no values, tails or drops of series either.
- The canvas painter keeps whether a colour hides what is under it for the last exact frame's colours only, not for every colour string a paint function or the themes went through.
- The engine forgets a deleted series' dropped head: what it kept per series id to move the focused point and the selection (`points.shift`) no longer outlives `data.delete`.
