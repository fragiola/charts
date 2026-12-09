// The pages' code is compiled and run, never trusted: every titled `ts` / `tsx` block is written
// out as the file its title names and type-checked against the packages' sources, and every
// titled core module runs in Node against the real model (site/snippets.ts has the rules). The
// AI and automation guide is held to the strictest one: all of its TypeScript runs.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readPages } from "../contract.ts";
import {
    fileOf,
    importsOf,
    isFile,
    isModule,
    isRunnable,
    removeSnippets,
    SNIPPETS_DIR,
    type Snippet,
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

/** What a module may import: the packages, React, and the files of its own page. */
const PACKAGES = new Set([
    "@fragiola/charts",
    "@fragiola/charts/canvas",
    "@fragiola/charts/webgl",
    "@fragiola/charts/worker",
    "@fragiola/charts/format",
    "@fragiola/charts/schema/chart.json",
    "@fragiola/charts/schema/commands.json",
    "@fragiola/charts-react",
    "@fragiola/charts-react/canvas",
    "@fragiola/charts-react/webgl",
    "@fragiola/charts-react/worker",
    "@fragiola/charts-react/format",
    "react",
    "react-dom",
    "react-dom/client",
    "react-dom/server",
]);

beforeAll(() => {
    writeSnippets(pages);
});
afterAll(() => {
    removeSnippets();
});

describe("the pages' code blocks", () => {
    it.skipIf(only.length > 0)("are found", () => {
        expect(all.length).toBeGreaterThan(100);
        expect(all.filter(isModule).length).toBeGreaterThan(60);
    });

    it("give every file a title that is unique on its page", () => {
        for (const [page, snippets] of byPage) {
            const titles = snippets.filter(isFile).map(({ title }) => title);
            expect(
                titles.filter(
                    (title, index) => titles.indexOf(title) !== index,
                ),
                `${page}.mdx: a title names one file`,
            ).toEqual([]);
        }
    });

    it("import only the packages, React and the files of their own page", () => {
        for (const snippet of all.filter(isModule)) {
            const siblings = (byPage.get(snippet.page) ?? []).filter(isFile);
            for (const specifier of importsOf(snippet.code)) {
                const local =
                    specifier.startsWith("./") &&
                    siblings.some(
                        ({ title = "" }) =>
                            title === specifier.slice(2) ||
                            title.replace(/\.tsx?$/, "") === specifier.slice(2),
                    );
                expect(
                    PACKAGES.has(specifier) || local,
                    `${where(snippet)}: import "${specifier}"`,
                ).toBe(true);
            }
        }
    });

    it("type-check against the packages' sources", () => {
        let output = "";
        try {
            execFileSync(
                "pnpm",
                ["exec", "tsc", "-p", join(SNIPPETS_DIR, "tsconfig.json")],
                { cwd: SITE, encoding: "utf-8", stdio: "pipe" },
            );
        } catch (error) {
            const failed = error as { stdout?: string; stderr?: string };
            output = `${failed.stdout ?? ""}${failed.stderr ?? ""}`;
        }
        // only the snippets' own errors: each one names its page and its title
        expect(output.replaceAll(`${SNIPPETS_DIR}/`, "")).toBe("");
    }, 180_000);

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
    // a module that keeps the chart in the browser's storage reads it while rendering
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
        removeItem: (key: string) => stored.delete(key),
    });
    afterAll(() => {
        error.mockRestore();
        vi.unstubAllGlobals();
    });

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
