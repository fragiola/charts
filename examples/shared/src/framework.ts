// From Pivot Table (fragiola/pivot-table, examples/shared/src/framework.ts), same author and licence (itself from
// Query Builder's and Calendar's).
// The frameworks an examples app can be written in. Each one is an app of its own,
// `examples/<framework>` (package `examples-<framework>`), built for `<base>/embed/<framework>/`;
// what they share (the metadata, the themes, the embed protocol, the manifest, the e2e specs) is
// this package. `site/project.json`'s `frameworks` says which ones the site export ships. Another
// framework adds its name and its three entries here.

export const FRAMEWORKS = ["react", "vue", "angular", "svelte"] as const;

export type Framework = (typeof FRAMEWORKS)[number];

/** The file an example's folder is found by, and the code panel opens first. */
export const ENTRY_FILES: Record<Framework, string> = {
    react: "index.tsx",
    vue: "index.vue",
    angular: "index.ts",
    svelte: "index.svelte",
};

/** The adapter package an example of that framework installs (it brings the core). */
export const ADAPTER_PACKAGES: Record<Framework, string> = {
    react: "@fragiola/charts-react",
    vue: "@fragiola/charts-vue",
    angular: "@fragiola/charts-angular",
    svelte: "@fragiola/charts-svelte",
};

/**
 * The icon package an example imports itself (a consumer installs it): listed in the manifest's
 * `packages`, next to the adapter.
 */
export const ICON_PACKAGES: Record<Framework, string> = {
    react: "lucide-react",
    vue: "@lucide/vue",
    angular: "@lucide/angular",
    svelte: "@lucide/svelte",
};

export function isFramework(value: unknown): value is Framework {
    return FRAMEWORKS.includes(value as Framework);
}
