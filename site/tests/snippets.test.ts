// The pages' code is compiled and run, never trusted: every titled `ts` / `tsx` / `vue` / `svelte`
// block is written out as the file its title names and type-checked against the packages' sources
// (React's and the core's by `tsc`, Vue's by `vue-tsc`, Angular's by `ngc` with strict templates,
// Svelte's by `svelte-check`), every titled core module runs in Node against the real model, and
// the React, Vue and Svelte components render once on the server; Angular's are compiled only (the
// package does not render on a server). An
// untitled block, an Angular `html` template among them, is a fragment (site/snippets.ts has the
// rules). The AI and automation guide is held to the strictest one: all of its TypeScript runs.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readPages } from "../contract.ts";
import {
    fileOf,
    filesOf,
    importsOf,
    isAngularModule,
    isModule,
    isRunnable,
    isSvelteModule,
    isVueModule,
    ONE_ADAPTER_PAGES,
    removeSnippets,
    SNIPPET_FRAMEWORKS,
    SNIPPETS_DIR,
    type Snippet,
    type SnippetFramework,
    snippetsOf,
    writeSnippets,
} from "../snippets.ts";
import { DOCS_DIR } from "../sources.ts";

const SITE = join(import.meta.dirname, "..");
const CORE_SRC = join(SITE, "../packages/core/src");

// `SNIPPET_PAGES=guides/testing,api/` narrows a local run to the pages being written (by prefix)
const only = (process.env.SNIPPET_PAGES ?? "").split(",").filter(Boolean);
const pages = new Map(
    [...readPages(DOCS_DIR)].filter(
        ([page]) =>
            only.length === 0 || only.some((prefix) => page.startsWith(prefix)),
    ),
);
const all = [...pages].flatMap(([page, source]) => snippetsOf(page, source));
const byPage = new Map<string, Snippet[]>();
for (const snippet of all) {
    byPage.set(snippet.page, [...(byPage.get(snippet.page) ?? []), snippet]);
}
const where = (snippet: Snippet) =>
    `${snippet.page}.mdx:${snippet.line}${snippet.title ? ` (${snippet.title})` : ""}`;

/** The core's entries: what a module of any framework may import. */
const CORE = [
    "@fragiola/charts",
    "@fragiola/charts/canvas",
    "@fragiola/charts/webgl",
    "@fragiola/charts/worker",
    "@fragiola/charts/format",
    "@fragiola/charts/export",
    "@fragiola/charts/schema/chart.json",
    "@fragiola/charts/schema/commands.json",
];

/** What a Vue module may import: the core, the Vue package, Vue, and the files of its page. */
const VUE_PACKAGES = new Set([
    ...CORE,
    "@fragiola/charts-vue",
    "@fragiola/charts-vue/canvas",
    "@fragiola/charts-vue/webgl",
    "@fragiola/charts-vue/worker",
    "@fragiola/charts-vue/format",
    "@fragiola/charts-vue/export",
    "vue",
    "vue/server-renderer",
]);

/** What an Angular module may import: the core, the Angular package, Angular, and its page's files. */
const ANGULAR_PACKAGES = new Set([
    ...CORE,
    "@fragiola/charts-angular",
    "@fragiola/charts-angular/canvas",
    "@fragiola/charts-angular/webgl",
    "@fragiola/charts-angular/worker",
    "@fragiola/charts-angular/format",
    "@fragiola/charts-angular/export",
    "@angular/core",
    "@angular/platform-browser",
]);

/** What a Svelte module may import: the core, the Svelte package, Svelte, and its page's files. */
const SVELTE_PACKAGES = new Set([
    ...CORE,
    "@fragiola/charts-svelte",
    "@fragiola/charts-svelte/canvas",
    "@fragiola/charts-svelte/webgl",
    "@fragiola/charts-svelte/worker",
    "@fragiola/charts-svelte/format",
    "@fragiola/charts-svelte/export",
    "svelte",
    "svelte/server",
]);

/** The adapters: a block that imports one is that framework's code. */
const ADAPTER =
    /^@fragiola\/charts-(react|vue|angular|svelte)(\/|$)|^(react|react-dom|vue|svelte|@angular\/[a-z-]+)(\/|$)/;

/** What a module may import: the packages, React, and the files of its own page. */
const PACKAGES = new Set([
    ...CORE,
    "@fragiola/charts-react",
    "@fragiola/charts-react/canvas",
    "@fragiola/charts-react/webgl",
    "@fragiola/charts-react/worker",
    "@fragiola/charts-react/format",
    "@fragiola/charts-react/export",
    "react",
    "react-dom",
    "react-dom/client",
    "react-dom/server",
]);

/**
 * The compilers: TypeScript 7 for React and the core, vue-tsc (on TypeScript 6) for Vue, the
 * Angular compiler (on TypeScript 6) for Angular.
 */
const TSC = join(SITE, "node_modules/.bin/tsc");
const VUE_TSC = join(SITE, "../packages/vue/node_modules/.bin/vue-tsc");
const NGC = join(SITE, "../packages/angular/node_modules/.bin/ngc");
const SVELTE_CHECK = join(
    SITE,
    "../packages/svelte/node_modules/.bin/svelte-check",
);

/** A framework's project's type errors, each naming its page and its title ("" when none). */
function typeErrors(compiler: string, framework: SnippetFramework): string {
    const project = join(SNIPPETS_DIR, framework);
    // a narrowed run (SNIPPET_PAGES) may have no file for this framework
    if (filesOf(framework, all).length === 0) return "";
    const args =
        compiler === SVELTE_CHECK
            ? [
                  "--workspace",
                  project,
                  "--tsconfig",
                  join(project, "tsconfig.json"),
                  "--fail-on-warnings",
                  "--output",
                  "human",
              ]
            : ["-p", join(project, "tsconfig.json")];
    try {
        execFileSync(compiler, args, {
            cwd: project,
            encoding: "utf-8",
            stdio: "pipe",
        });
        return "";
    } catch (error) {
        const failed = error as { stdout?: string; stderr?: string };
        return `${failed.stdout ?? ""}${failed.stderr ?? ""}`.replaceAll(
            `${project}/`,
            "",
        );
    }
}

// a module that keeps the chart in the browser's storage reads it while rendering (React's and
// Vue's): one storage for the whole file, removed after it
const stored = new Map<string, string>();
beforeAll(() => {
    writeSnippets(pages);
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
        removeItem: (key: string) => stored.delete(key),
    });
});
afterAll(() => {
    removeSnippets();
    vi.unstubAllGlobals();
});

describe("the pages' code blocks", () => {
    it.skipIf(only.length > 0)("are found", () => {
        expect(all.length).toBeGreaterThan(100);
        expect(all.filter(isModule).length).toBeGreaterThan(60);
    });

    it.skipIf(only.length > 0)(
        "show Vue, Angular and Svelte wherever they show React",
        () => {
            expect(all.filter(isVueModule).length).toBeGreaterThan(60);
            expect(all.filter(isAngularModule).length).toBeGreaterThan(60);
            expect(all.filter(isSvelteModule).length).toBeGreaterThan(60);
            for (const [page, snippets] of byPage) {
                const count = (framework: SnippetFramework) =>
                    snippets.filter(
                        (snippet) => snippet.framework === framework,
                    ).length;
                if (count("react") === 0) continue;
                expect(
                    count("vue"),
                    `${page}.mdx: React code and no Vue code`,
                ).toBeGreaterThan(0);
                expect(
                    count("angular"),
                    `${page}.mdx: React code and no Angular code`,
                ).toBeGreaterThan(0);
                expect(
                    count("svelte"),
                    `${page}.mdx: React code and no Svelte code`,
                ).toBeGreaterThan(0);
            }
        },
    );

    it("hold an adapter's code inside its <Framework>, outside one only the core's", () => {
        for (const snippet of all) {
            if (snippet.framework !== undefined) continue;
            if (snippet.page in ONE_ADAPTER_PAGES) continue;
            if (snippet.lang === "tsx" && snippet.title !== undefined) {
                expect.fail(
                    `${where(snippet)}: a React module outside <Framework name="react">`,
                );
            }
            for (const specifier of importsOf(snippet.code)) {
                expect(
                    ADAPTER.test(specifier),
                    `${where(snippet)}: imports "${specifier}" outside a <Framework>`,
                ).toBe(false);
            }
        }
    });

    it("give every file a title that is unique on its page, in each framework", () => {
        for (const [page, snippets] of byPage) {
            for (const framework of SNIPPET_FRAMEWORKS) {
                const titles = filesOf(framework, snippets).map(
                    ({ title }) => title,
                );
                expect(
                    titles.filter(
                        (title, index) => titles.indexOf(title) !== index,
                    ),
                    `${page}.mdx (${framework}): a title names one file`,
                ).toEqual([]);
            }
        }
    });

    it("import only the packages, their framework and the files of their own page", () => {
        const check = (
            framework: SnippetFramework,
            modules: Snippet[],
            allowed: Set<string>,
        ) => {
            for (const snippet of modules) {
                const siblings = filesOf(
                    framework,
                    byPage.get(snippet.page) ?? [],
                );
                for (const specifier of importsOf(snippet.code)) {
                    const local =
                        specifier.startsWith("./") &&
                        siblings.some(
                            ({ title = "" }) =>
                                title === specifier.slice(2) ||
                                title.replace(/\.tsx?$/, "") ===
                                    specifier.slice(2),
                        );
                    expect(
                        allowed.has(specifier) || local,
                        `${where(snippet)}: import "${specifier}"`,
                    ).toBe(true);
                }
            }
        };
        check("react", all.filter(isModule), PACKAGES);
        check("vue", all.filter(isVueModule), VUE_PACKAGES);
        check("angular", all.filter(isAngularModule), ANGULAR_PACKAGES);
        check("svelte", all.filter(isSvelteModule), SVELTE_PACKAGES);
    });

    it("type-check against the packages' sources (React's and the core's with tsc)", () => {
        expect(typeErrors(TSC, "react")).toBe("");
    }, 180_000);

    it("type-check against the packages' sources (Vue's with vue-tsc)", () => {
        expect(typeErrors(VUE_TSC, "vue")).toBe("");
    }, 300_000);

    it("compile against the packages' sources (Angular's with ngc, strict templates)", () => {
        expect(typeErrors(NGC, "angular")).toBe("");
    }, 300_000);

    it("type-check against the packages' sources (Svelte's with svelte-check)", () => {
        expect(typeErrors(SVELTE_CHECK, "svelte")).toBe("");
    }, 300_000);

    it("parse as JSON where they say json, and validate where they are a chart document", async () => {
        const core = (await import(
            pathToFileURL(join(CORE_SRC, "index.ts")).href
        )) as {
            validateChart(json: unknown): { path: string; message: string }[];
        };
        const blocks = all.filter(({ lang }) => lang === "json");
        if (only.length === 0) expect(blocks.length).toBeGreaterThan(5);
        for (const snippet of blocks) {
            let value: unknown;
            expect(() => {
                value = JSON.parse(snippet.code);
            }, where(snippet)).not.toThrow();
            const record = value as { version?: unknown; axes?: unknown };
            if (record?.version === 1 && Array.isArray(record.axes)) {
                expect(core.validateChart(value), where(snippet)).toEqual([]);
            }
        }
    });
});

describe("the modules that run", () => {
    const runnable = all.filter((snippet) =>
        isRunnable(snippet, byPage.get(snippet.page) ?? []),
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    afterAll(() => log.mockRestore());

    it.skipIf(only.length > 0)("are found", () => {
        expect(runnable.length).toBeGreaterThan(20);
    });

    it.skipIf(only.length > 0 && !pages.has("guides/ai-and-automation"))(
        "are every TypeScript block of the AI and automation guide",
        () => {
            const guide = (byPage.get("guides/ai-and-automation") ?? []).filter(
                ({ lang }) => lang === "ts" || lang === "tsx",
            );
            expect(guide.length).toBeGreaterThan(5);
            for (const snippet of guide) {
                expect(runnable.includes(snippet), where(snippet)).toBe(true);
            }
        },
    );

    for (const snippet of runnable) {
        it(`${where(snippet)} runs against the real model`, async () => {
            const file = fileOf(snippet);
            expect(existsSync(file)).toBe(true);
            await import(pathToFileURL(file).href);
        });
    }
});

/** The PascalCase functions a module exports that take no props: its components to render. */
function componentsOf(code: string): string[] {
    return [
        ...code.matchAll(/export (?:default )?function ([A-Z]\w*)\s*\(\s*\)/g),
    ].map(([, name]) => name ?? "");
}

// A React module is compiled above; this renders it once, on the server (React DOM's
// `renderToString`, no DOM needed): each exported component that takes no props, alone, or
// inside a chart when it is a part of one (it throws outside a root). A module with a `declare`
// (the page's data, shown elsewhere) is compiled only.
describe("the React modules that render", () => {
    const modules = all.filter(
        (snippet) =>
            isModule(snippet) &&
            snippet.title?.endsWith(".tsx") === true &&
            // a module that declares what the page does not show has nothing to render it with
            !/^\s*declare\s/m.test(snippet.code) &&
            componentsOf(snippet.code).length > 0,
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    afterAll(() => error.mockRestore());

    it.skipIf(only.length > 0)("are found", () => {
        expect(modules.length).toBeGreaterThan(60);
    });

    for (const snippet of modules) {
        it(`${where(snippet)} renders`, async () => {
            const { createElement } = await import("react");
            const { renderToString } = await import("react-dom/server");
            const { Chart } = await import("@fragiola/charts-react");
            const module = (await import(
                pathToFileURL(fileOf(snippet)).href
            )) as Record<string, unknown>;
            for (const name of componentsOf(snippet.code)) {
                const component = (module[name] ?? module.default) as
                    | (() => React.ReactNode)
                    | undefined;
                expect(component, `${where(snippet)}: ${name}`).toBeTypeOf(
                    "function",
                );
                if (!component) continue;
                // a part of a chart throws outside its parents: render it in a chart, inside the
                // part it names (a crosshair, a series)
                const inChart = (part: React.ReactNode) =>
                    createElement(
                        Chart.Root,
                        {
                            rows: [
                                { x: 1, y: 2 },
                                { x: 2, y: 3 },
                            ],
                            series: [{ kind: "line", x: "x", y: "y" }],
                            width: 400,
                            height: 200,
                        },
                        createElement(Chart.Plot, null, part),
                    );
                const element = createElement(component);
                const tries = [
                    element,
                    inChart(element),
                    inChart(createElement(Chart.Crosshair, null, element)),
                    inChart(
                        createElement(Chart.Series, {
                            children: () => element,
                        }),
                    ),
                ];
                let html = "";
                for (const [index, tried] of tries.entries()) {
                    try {
                        html = renderToString(tried);
                        break;
                    } catch (thrown) {
                        const outside = /must be inside <Chart\./.test(
                            String(thrown),
                        );
                        if (!outside || index === tries.length - 1)
                            throw thrown;
                    }
                }
                expect(html, `${where(snippet)}: ${name}`).not.toBe("");
            }
        });
    }
});

// A Vue module is compiled above; this renders it once, on the server (Vue's `renderToString`, no
// DOM needed): each single-file component that takes no props (no `defineProps`), alone, or
// inside a chart when it is a part of one (it throws outside a root). A module with a `declare`
// (the page's data, shown elsewhere) is compiled only.
describe("the Vue modules that render", () => {
    const modules = all.filter(
        (snippet) =>
            isVueModule(snippet) &&
            snippet.lang === "vue" &&
            !/\bdeclare\s/.test(snippet.code) &&
            !/\bdefineProps\b/.test(snippet.code),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    afterAll(() => warn.mockRestore());

    it.skipIf(only.length > 0)("are found", () => {
        expect(modules.length).toBeGreaterThan(40);
    });

    for (const snippet of modules) {
        it(`${where(snippet)} renders`, async () => {
            const { createSSRApp, h } = await import("vue");
            const { renderToString } = await import("vue/server-renderer");
            const { Chart } = await import("@fragiola/charts-vue");
            const module = (await import(
                pathToFileURL(fileOf(snippet, "vue")).href
            )) as { default: import("vue").Component };
            const component = module.default;
            // a part of a chart throws outside its parents: render it in a chart, inside the part
            // it names (a crosshair, a series)
            const inChart = (part: () => import("vue").VNode) => () =>
                h(
                    Chart.Root,
                    {
                        rows: [
                            { x: 1, y: 2 },
                            { x: 2, y: 3 },
                        ],
                        series: [{ kind: "line", x: "x", y: "y" }],
                        width: 400,
                        height: 200,
                    },
                    { default: () => h(Chart.Plot, null, { default: part }) },
                );
            const alone = () => h(component);
            const tries = [
                alone,
                inChart(alone),
                inChart(() => h(Chart.Crosshair, null, { default: alone })),
                inChart(() => h(Chart.Series, null, { default: alone })),
            ];
            let html = "";
            for (const [index, tried] of tries.entries()) {
                try {
                    const app = createSSRApp({ render: tried });
                    app.config.errorHandler = (error) => {
                        throw error;
                    };
                    html = await renderToString(app);
                    break;
                } catch (thrown) {
                    const outside =
                        /must be inside <Chart\.|must be inside the|inside <Chart\.Root>/.test(
                            String(thrown),
                        );
                    if (!outside || index === tries.length - 1) throw thrown;
                }
            }
            expect(html, where(snippet)).not.toBe("");
        });
    }
});

/**
 * The Svelte harness: a module alone, or inside a chart (in its plot, a crosshair or a series),
 * since a part of a chart throws outside its parents. Written next to the pages' modules.
 */
const SVELTE_HARNESS = `<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import type { Component } from "svelte";

    let { component: Inner, wrap }: { component: Component; wrap: string } = $props();
    const rows = [
        { x: 1, y: 2 },
        { x: 2, y: 3 },
    ];
    const series = [{ kind: "line", x: "x", y: "y" }] as const;
</script>

{#if wrap === "alone"}
    <Inner />
{:else}
    <Chart.Root {rows} {series} width={400} height={200}>
        <Chart.Plot>
            {#if wrap === "chart"}
                <Inner />
            {:else if wrap === "crosshair"}
                <Chart.Crosshair>
                    {#snippet children()}<Inner />{/snippet}
                </Chart.Crosshair>
            {:else}
                <Chart.Series>
                    {#snippet children()}<Inner />{/snippet}
                </Chart.Series>
            {/if}
        </Chart.Plot>
    </Chart.Root>
{/if}
`;

// A Svelte module is compiled above; this renders it once, on the server (`svelte/server`'s
// `render`, no DOM needed): each component that takes no props (no `$props`), alone, or inside a
// chart when it is a part of one (it throws outside a root). A module with a `declare` (the page's
// data, shown elsewhere) is compiled only.
describe("the Svelte modules that render", () => {
    const modules = all.filter(
        (snippet) =>
            isSvelteModule(snippet) &&
            snippet.lang === "svelte" &&
            !/\bdeclare\s/.test(snippet.code) &&
            !/\$props\(/.test(snippet.code),
    );
    const harness = join(SNIPPETS_DIR, "svelte-render", "in-chart.svelte");
    beforeAll(() => {
        mkdirSync(dirname(harness), { recursive: true });
        writeFileSync(harness, SVELTE_HARNESS);
    });

    it.skipIf(only.length > 0)("are found", () => {
        expect(modules.length).toBeGreaterThan(40);
    });

    for (const snippet of modules) {
        it(`${where(snippet)} renders`, async () => {
            const { render } = await import("svelte/server");
            const { default: Harness } = (await import(
                pathToFileURL(harness).href
            )) as {
                default: import("svelte").Component<{
                    component: import("svelte").Component;
                    wrap: string;
                }>;
            };
            const { default: component } = (await import(
                pathToFileURL(fileOf(snippet, "svelte")).href
            )) as { default: import("svelte").Component };
            let html = "";
            const tries = ["alone", "chart", "crosshair", "series"];
            for (const [index, wrap] of tries.entries()) {
                try {
                    html = render(Harness, { props: { component, wrap } }).body;
                    break;
                } catch (thrown) {
                    const outside =
                        /must be inside <Chart\.|must be inside the|inside <Chart\.Root>/.test(
                            String(thrown),
                        );
                    if (!outside || index === tries.length - 1) throw thrown;
                }
            }
            expect(html, where(snippet)).not.toBe("");
        });
    }
});
