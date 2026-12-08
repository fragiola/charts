# Fragiola Charts

Headless, accessible and fast charts for the web: `@fragiola/charts` (a framework-free core with
zero runtime dependencies that computes everything but pixels) and `@fragiola/charts-react`
(unstyled `Chart.*` parts and hooks).

The first version is the cartesian family, production-grade: line, area, bar and scatter on
time, linear, log and band scales, drawn by SVG, canvas, WebGL or a worker from the same view,
with keyboard and screen reader support on every renderer, a data table, and interaction state
through the Fragiola model API (a JSON document, validated commands). It is built on the
architecture proven by the maintainer's proof of concept (`maurodesouza/poc-headless-chart`).

Later: the other chart families (statistical, financial, matrix, polar, hierarchy, flow,
network, geographic, 3D and others), a second framework adapter, sonification, and chart blocks
in the Fragiola UI registry.

Part of the [Fragiola](https://fragiola.com) ecosystem.
