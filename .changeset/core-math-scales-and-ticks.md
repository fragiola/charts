---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Scales and ticks hardened. Linear ticks and nice domains are exact decimals at any magnitude (`±1e50`), never `-0`, keep an end that is a tick but for its last bit, and stop at a thousand. A log scale has one tick on a domain with no width, linear ticks inside a decade that holds no power, exact powers of ten, and never throws on a domain that reaches zero. Time ticks gain weeks (`TimeUnit` `"week"`, on Mondays, between two days and a month), and below a day the hour the clocks repeat keeps its ticks, so they stay evenly spaced across a DST change.

Changed: a span of about one to three months is ticked in weeks where it was ticked in months; code that switches on `TimeInterval["unit"]` gains the `"week"` case.
