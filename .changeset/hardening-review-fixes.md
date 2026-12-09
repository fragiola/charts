---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

Review fixes of the hardening Epic: a `CommandEvent`'s and a `BatchStep`'s `payload` is the one the command ran with (a middleware's replacement); the WebGL painters draw a dash list a canvas ignores (a negative or non-finite length) solid; `Chart.DataTable` extends its join on appends to its own series instead of joining again; a focusable `Chart.Brush` on a log axis gives the right `aria-valuemax`.
