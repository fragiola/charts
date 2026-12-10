# @fragiola/charts-svelte

## 0.1.0

### Minor Changes

- [#54](https://github.com/fragiola/charts/pull/54) [`12fc009`](https://github.com/fragiola/charts/commit/12fc0097e11fd2a2fea53042a04b1071de52d314) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-svelte` reaches the React package's parity: `Chart.DataTable`,
  `Chart.DataTableHeader` and `Chart.DataTableSort` (multi-series, sortable with `bind:sort` or
  `sort` and `onsortchange`, virtualised, the `header` and `children` snippets, `header={null}` for
  no header row, a caption as a string or a snippet, the default structure written by the root's
  `format`), and the opt-in entries `/canvas` (`ChartCanvas`, `ChartCrosshairCanvas`,
  `ChartMarksCanvas`), `/webgl` (`ChartWebgl`, `ChartMarksWebgl`), `/worker` (`ChartWorkerCanvas`)
  and `/format` (`chartFormat`, `ChartAxisTickLabels`), each re-exporting its core entry. A painter
  part hands its painter to `bind:painter`. A worker script importing `/worker` is bundled with the
  Svelte plugin in Vite's `worker.plugins`.

- [#54](https://github.com/fragiola/charts/pull/54) [`346a187`](https://github.com/fragiola/charts/commit/346a187339ffc3d64658ecaffbf17cc7fc9cc4b6) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-svelte`, the Svelte 5 adapter: every part of the SVG layer (`Chart.Root`,
  `Plot`, `Layer`, `Series`, `Line`, `Area`, `Bars`, `Bar`, `Points`, `Point`, `SelectedPoints`,
  `Marks`, `Mark`, `Guides`, `Guide`, `Axis`, `AxisLine`, `AxisTicks`, `AxisTick`, `AxisTickMark`,
  `AxisTickLabel`, `Gridlines`, `Crosshair`, `CrosshairLine`, `CrosshairMarker`, `FocusIndicator`,
  `Tooltip`, `Legend`, `LegendItem`, `Brush`, `BrushHandle`, `Empty`, `LiveRegion`) with the React
  package's contract: the same elements, `data-*` attributes, state, keyboard and ARIA, written the
  Svelte way (the `render` snippet, `class` and `style` as values or functions of the state,
  `children` snippets for the children functions, `bind:ref`, `bind:*` and `on*change` callbacks on
  the root). The lower layer is its runes (`useChart`, `useChartSelector`, `useChartRef`,
  `useChartAxis`, `useChartSeries`, `useChartLegendItem`, `useChartHover`, ...), read through
  `current`, and `typedChart<T>()` binds the registry's ids in templates. The core is re-exported
  whole.

### Patch Changes

- [#54](https://github.com/fragiola/charts/pull/54) [`56714e5`](https://github.com/fragiola/charts/commit/56714e5f85d313394e6ff1b0226c67ccda78d9be) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A value `Chart.Root` writes back to a `bind:` the app keeps in a deep `$state` is a copy the app
  may change in place: the root now reads the bound prop back to tell, where it compared the
  assignment's own value (always the one assigned) and wrote the model's frozen value, whose deep
  proxy threw on the app's next write to one of its keys.

- [#54](https://github.com/fragiola/charts/pull/54) [`faffbb7`](https://github.com/fragiola/charts/commit/faffbb7a8d52cfd8b58f24cef8314b38f5efa077) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/charts-svelte`: a command the app runs inside its own `$effect` (the brush made the
  selection, as React's `useEffect` does) no longer makes that effect follow the chart's counters:
  the root's, the data table's, the live region's and `useChartSelector`'s listeners read and write
  untracked, so the effect runs once per change of what it reads itself.
  
  An HTML part's `render` snippet `props` (`RenderedProps`) are typed for any HTML element, so they
  spread on another tag than the part's own (`<aside {...props}>` for a tooltip) under
  `svelte-check`.
- Updated dependencies [[`967fa0f`](https://github.com/fragiola/charts/commit/967fa0f70b489830bfdf0dbd8d700c2d09b0097d), [`1a3030e`](https://github.com/fragiola/charts/commit/1a3030ef259f76f8ba88ad6b208a0f23effdfe07), [`1ec0060`](https://github.com/fragiola/charts/commit/1ec006019a8cdcee557abd2b46c97748ff032d1a), [`e3a4f89`](https://github.com/fragiola/charts/commit/e3a4f890a0c4463948446b5bf3e4b7371c23b72f), [`917e431`](https://github.com/fragiola/charts/commit/917e431f2824cb907056a78bdcd1ce3088ea4512), [`4a0bd97`](https://github.com/fragiola/charts/commit/4a0bd97e8a710f655a9de85adae31e4bdd112264), [`0730853`](https://github.com/fragiola/charts/commit/07308531aaa175d15d11ddc19c8001d4a6bd9780), [`4eeb3bb`](https://github.com/fragiola/charts/commit/4eeb3bbc9dfca9fa21f011e67dcf0dbe4abb36c6), [`a9cf011`](https://github.com/fragiola/charts/commit/a9cf011707a7c13a9f100d1682469e8d1b15fd21), [`693e7e2`](https://github.com/fragiola/charts/commit/693e7e2df1861249905c53cc314040c3f3eece1e), [`775634f`](https://github.com/fragiola/charts/commit/775634fdb2269bebfcfc941b20ae822d2c14d807), [`a7e13d5`](https://github.com/fragiola/charts/commit/a7e13d56c626c4230e292bc346515a947b7103b4), [`d3e62c6`](https://github.com/fragiola/charts/commit/d3e62c61bad91a2b5bbb4de4e17a6aaa701fa178), [`d0efe27`](https://github.com/fragiola/charts/commit/d0efe270819d90676c2c6fe785319dbd07ebda40), [`f90250c`](https://github.com/fragiola/charts/commit/f90250c6571c846af1433704a8be6d7d35a97147), [`5b3b589`](https://github.com/fragiola/charts/commit/5b3b589e51a6653c7d0d281aa7235c3c55ab26aa), [`629fe82`](https://github.com/fragiola/charts/commit/629fe82584d47bfd76ac7e90ffcdb246c6c5ee66), [`f8397b9`](https://github.com/fragiola/charts/commit/f8397b997262359fb2ecfcdc74c488efdc06ada9), [`7b4429b`](https://github.com/fragiola/charts/commit/7b4429b563a4b1aa1e23039b45c178aad2bb91b0), [`8009eda`](https://github.com/fragiola/charts/commit/8009eda47aa7c13d2fe6c7d09f2cec9790eaa57a), [`57866ea`](https://github.com/fragiola/charts/commit/57866eafc772836aac67cf2e71895c813cb763b8), [`e8d0e5f`](https://github.com/fragiola/charts/commit/e8d0e5fe0846020a8b9c5b5234845e716fd02991), [`3dee429`](https://github.com/fragiola/charts/commit/3dee429ad689f422a1bc0816ceedd1704c35e214), [`2a86f5f`](https://github.com/fragiola/charts/commit/2a86f5f4179304ef67ead60f4d74894d3cdbdefb), [`ab42d0b`](https://github.com/fragiola/charts/commit/ab42d0b955e96d062d56994c52a0b29a47a0fd75), [`844f409`](https://github.com/fragiola/charts/commit/844f409c6657afce943d39b8541b1b8a582cc5ec), [`9d2b030`](https://github.com/fragiola/charts/commit/9d2b03079f7e9879d6d8b7c320d3e648cc319b19), [`9d4213b`](https://github.com/fragiola/charts/commit/9d4213b05f252d5acd807ed04b079741ff20d1de), [`9537609`](https://github.com/fragiola/charts/commit/9537609da85bee6082906150620fab71a821a9c6), [`628888f`](https://github.com/fragiola/charts/commit/628888f1d0e8f13c36e00356a1a78a2db4acfda1), [`38ff4ce`](https://github.com/fragiola/charts/commit/38ff4ce3e48d22f8ebceb954d8bb1d6575b1e69e), [`f60ca11`](https://github.com/fragiola/charts/commit/f60ca113323e4615d276eef5183a688456fa1bea), [`5973db1`](https://github.com/fragiola/charts/commit/5973db1d117bc066ed12cb22a09d2b65965667ad), [`0275bbb`](https://github.com/fragiola/charts/commit/0275bbbbbe285a098f9b86312e97f72044ed4da9), [`eeacd5e`](https://github.com/fragiola/charts/commit/eeacd5e5c204991de85f10b940ca246b70afcfac), [`f7943fa`](https://github.com/fragiola/charts/commit/f7943fa2b461a0706920914025c11874e14d1f7a), [`8e52315`](https://github.com/fragiola/charts/commit/8e52315f66d4f4fc2232a9c9449a43dd581b5db2), [`ba6d258`](https://github.com/fragiola/charts/commit/ba6d258c03bbe28441839b12a22d9e45f8c3a6a8), [`42c89b0`](https://github.com/fragiola/charts/commit/42c89b0e21683665f2147bbf33383605faab786c), [`d545743`](https://github.com/fragiola/charts/commit/d545743e001b35e5514c8b9a979f60d223f3b6ae)]:
  - @fragiola/charts@0.1.0
