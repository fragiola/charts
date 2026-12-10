---
"@fragiola/charts-svelte": patch
---

A value `Chart.Root` writes back to a `bind:` the app keeps in a deep `$state` is a copy the app
may change in place: the root now reads the bound prop back to tell, where it compared the
assignment's own value (always the one assigned) and wrote the model's frozen value, whose deep
proxy threw on the app's next write to one of its keys.
