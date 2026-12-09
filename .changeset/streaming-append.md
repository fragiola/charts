---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Streaming. `data.append(seriesId, columns)` adds points at a cost that follows the points added, never the series: the columns grow by doubling, the extent, the min-max block index, the x order and the hover index are extended for the tail, and a line or an area that is scrolled back is not laid out again. It answers with a result, never a throw (`AppendResult`: `appended`, `dropped`, `length`, `revision`): an x older than the last is `refused` at its path and nothing is added; a series that does not exist yet is created. `data.update(seriesId, point)` rewrites the last point. `createChartData({ maxLength })` (or `set(..., { maxLength })`) keeps a window: the oldest points are dropped as new ones arrive. `data.subscribe` listeners receive what changed (`DataChange`: `"set"`, `"append"`, `"update"`, `"delete"`, with the counts).

The viewport follows as model state. The document gains `follow` (the zoomed axes that keep their end at the newest data), the command `viewport.follow` turns it on and off, `model.get("follow")` and `model.is("viewport-following")` read it. A viewport whose end is at the end of the data follows, one scrolled back stays where it is, a zoom or pan step that ends at the newest data follows again, and nothing moves during a drag or a wheel gesture: the policy is applied when the gesture ends. The wheel zooms a following axis around its end.

Focus, selection and hover survive the stream. When appended data drops the head, the engine runs `points.shift` (a new command: `{ seriesId, by }`), so the focused and the selected points keep their points and the ones that were dropped are let go; the hover is tested again at once on every data change. After `data.set` the app still decides, with the same command.

Appended data is announced as a record, never text: `Announcement` gains `{ kind: "data", series: AnnouncedSeriesData[] }` (`DATA_META` marks its commands), sent at once and then at most every 5 s with what arrived meanwhile merged per series (`announceData` on the engine and on `Chart.Root`: the interval, or `false`).

Changed: `MinMaxIndex` holds each block's lowest and highest point as offsets in the block (`low`, `high`, `shift`) and grows with `createGrowingMinMaxIndex`; `StoredSeries` gains `first` and `lineage`; a `data.subscribe` listener takes the change as its second argument; the arrays given to `data.set` are never written (the first append copies them).
