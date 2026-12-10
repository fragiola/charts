// The Svelte options of the examples app (Flow's, fragiola/flow examples/svelte), read by the Vite
// plugin and svelte-check: every component is in runes mode (packages/svelte's own svelte.config.js).
/** @type {import("@sveltejs/vite-plugin-svelte").SvelteConfig} */
export default {
    compilerOptions: { runes: true },
};
