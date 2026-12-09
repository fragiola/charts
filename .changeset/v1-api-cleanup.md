---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The API cleanup before v1: what writing the documentation showed. Nothing was published, so every item below is a breaking change made while it is free.

**The bus**

- The payload's schema is checked before the middleware chain (it was after): a middleware never sees an unknown command or a payload that is not the command's shape, and a payload it replaces is validated again.
- An error's `path` has one base: a JSON Pointer into what the caller gave. `dispatch` points into the envelope (`/command`, `/payload`, `/payload/seriesId`, `/payload/commands/1/payload/axisId`; an unknown command is at `/command`); `run`, `can` and `check` into the payload (`/seriesId`, `/`). A batch step's path now goes through its `/payload` (`/commands/1/payload/axisId`, was `/commands/1/axisId`), and the `issues` of an invalid step point the same way.
- `can` and `check` take the same `RunOptions` as `run`, so a middleware reads the `meta` in a dry run.
- `ChartModelOptions.now` is gone: nothing read it.
