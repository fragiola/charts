<div align="center" id="top">
  <img src=".github/assets/cover.png" width="900" alt="Fragiola Charts" />
</div>

<div align="center">
  <h1>Fragiola Charts</h1>
  <h3>Headless, accessible and fast charts for the web: the core computes everything but the pixels.</h3>
</div>

<p align="center">
  <a href="https://github.com/fragiola/charts/fork" target="_blank">
    <img src="https://img.shields.io/github/forks/fragiola/charts?" alt="Badge showing the total of project forks"/>
  </a>

  <a href="https://github.com/fragiola/charts/stargazers" target="_blank">
    <img src="https://img.shields.io/github/stars/fragiola/charts?" alt="Badge showing the total of project stars"/>
  </a>

  <a href="https://github.com/fragiola/charts/commits/main" target="_blank">
    <img src="https://img.shields.io/github/commit-activity/m/fragiola/charts?" alt="Badge showing average commit frequency per month"/>
  </a>

  <a href="https://github.com/fragiola/charts/commits/main" target="_blank">
    <img src="https://img.shields.io/github/last-commit/fragiola/charts?" alt="Badge showing when the last commit was made"/>
  </a>

  <a href="https://github.com/fragiola/charts/issues" target="_blank">
    <img src="https://img.shields.io/github/issues/fragiola/charts?" alt="Badge showing the total of project issues"/>
  </a>

  <a href="https://github.com/fragiola/charts/pulls" target="_blank">
    <img src="https://img.shields.io/github/issues-pr/fragiola/charts?" alt="Badge showing the total of project pull-requests"/>
  </a>
</p>

<p align="center">
  <a href="#dart-about">About</a> &#xa0; | &#xa0;
  <a href="#sparkles-features">Features</a> &#xa0; | &#xa0;
  <a href="#world_map-roadmap">Roadmap</a>
</p>

## :dart: About ##

Charts are where web apps get heavy: many chart libraries ship their own markup and styles, slow down on large data sets and leave keyboard and screen reader users out. **A chart should be as styleable as the rest of the app, fast on real data and readable without a mouse.** 📊

**Fragiola Charts is headless, accessible and fast charts for the web**: `@fragiola/charts`, a framework-free core with zero runtime dependencies that computes everything but pixels, and its adapters, `@fragiola/charts-react`, `@fragiola/charts-vue`, `@fragiola/charts-angular` and `@fragiola/charts-svelte`, the same unstyled `Chart.*` parts with hooks (composables in Vue, injection functions in Angular, runes in Svelte). 🎨

| package | what it is |
| --- | --- |
| `@fragiola/charts` | the core: scales, ticks, the data store, the model API, the engine and the painters (`/canvas`, `/webgl`, `/worker`) |
| `@fragiola/charts-react` | the React adapter (React 19): the `Chart.*` parts, the hooks and the painter components; it re-exports the core |
| `@fragiola/charts-vue` | the Vue adapter (Vue 3.5): the same parts, with scoped slots, `v-model` and composables; it re-exports the core |
| `@fragiola/charts-angular` | the Angular adapter (Angular 22, zoneless): the same parts as directives on your own elements, with signals, two-way bindings and injection functions; it re-exports the core |
| `@fragiola/charts-svelte` | the Svelte adapter (Svelte 5, runes): the same parts, with snippets, `bind:` and runes; it re-exports the core |

```sh
pnpm add @fragiola/charts-react   # or @fragiola/charts-vue, -angular, -svelte; @fragiola/charts alone without a framework
```

Documentation, guides and live examples: **<https://fragiola.com/charts>**. Releases go to npm through Changesets and npm trusted publishing ([`docs/releasing.md`](docs/releasing.md)).

The first version is the cartesian family, built on the architecture proven by the maintainer's proof of concept ([`maurodesouza/poc-headless-chart`](https://github.com/maurodesouza/poc-headless-chart)). It is part of the [Fragiola](https://fragiola.com) ecosystem. 📦

## :sparkles: Features ##

What the first version is built to do:

- :chart_with_upwards_trend: **The cartesian family**: line, area, bar and scatter charts, production-grade, plus range areas, floating bars, waterfalls, lollipops, dumbbells, error bars, bubbles, streamgraphs, bump and slope charts, horizontal lines and areas, and sparklines.

- :straight_ruler: **Scales**: time, linear, log and band.

- :art: **Any renderer, one view**: SVG, canvas, WebGL or a worker draw from the same computed view.

- :racing_car: **Fast on big data**: data in typed arrays outside the model, downsampling, one hit index and mark buffers with the viewport as a transform.

- :wheelchair: **Accessible on every renderer**: keyboard and screen reader support, plus a data table.

- :jigsaw: **The Fragiola model API**: interaction state as a JSON document, changed through validated commands.

- :feather: **Light core**: framework-free, with zero runtime dependencies.

- :handshake: **React, Vue, Angular and Svelte**: one contract in every adapter, the same 33 examples in each.

## :world_map: Roadmap ##

Later: the other chart families (statistical, financial, matrix, polar, hierarchy, flow, network, geographic, 3D and others), more framework adapters, sonification, and chart blocks in the Fragiola UI registry.


Made with :heart: by <a href="https://github.com/fragiola" target="_blank">Fragiola</a>

&#xa0;

<a href="#top">Back to top</a>
