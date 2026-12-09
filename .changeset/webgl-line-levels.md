---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The WebGL painter draws a dense line from a level of detail. At upload a line or an area keeps, beside its values, the lowest and the highest value of every block of 16, 64, 256, … points (a sixth of the series' buffer in all); a frame draws the coarsest level whose blocks are at most half a device pixel wide, chosen by the attributes' offset, so a zoom or a pan still uploads nothing and reads no value, and an append writes its tail and one block a level. A million points on a thousand pixels are about eight thousand capsules a series instead of a million. The line is drawn whole, as before, where its points are fewer than about 32 a device pixel, where it breaks in sight (a missing value), where one step of x in sight is wide, and where its x turns back. `WebglPaintStats.segments` is the number of line segments the last paint drew.
