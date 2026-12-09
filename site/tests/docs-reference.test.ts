// The pages are written by hand, and this test keeps what they name honest: it reads the sources
// with regular expressions (enough for this codebase's formatting, Biome) and fails when a page
// names something the packages do not have.
//
// What it checks today, for the pages this repository has (the landing and Getting started):
//
// - every `Chart.<Part>` a page names is a part of the namespace (packages/react/src/parts.ts);
// - every name a code block imports from `@fragiola/charts-react`, one of its painter entries or
//   `@fragiola/charts` is an export of that entry, and every hook, painter component and creator
//   a page names in its prose is an export of the React package;
// - every command a page names (`viewport.zoom`) is in the core's catalogue;
// - every `data-*` attribute a page names is one a part renders, and every `--charts-*` token it
//   names is one the canvas painter reads;
// - every example is linked (`/examples/<id>`) or embedded (`<Example id="<id>"`) from a page,
//   and an example's `docs` link is a page.
//
// What it does not check yet is the other direction, the reference's coverage: that every export,
// every part's props and state, every hook's fields, every `get` and `is` key and every command
// has its page and its row. That rule comes with the API pages themselves (Epic #25, Issue #23),
// from Pivot Table's `site/tests/docs-reference.test.ts`; it is recorded below as a `todo`, not
// faked with pages that do not exist.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { exportedNames, specifierNames } from "../../scripts/exported-names.ts";
import { readPages } from "../contract.ts";
import { DOCS_DIR } from "../sources.ts";

const ROOT = join(import.meta.dirname, "../..");
const REACT_SRC = join(ROOT, "packages/react/src");
const CORE_SRC = join(ROOT, "packages/core/src");
const EXAMPLES = join(ROOT, "examples/react/src/examples");
const META = join(ROOT, "examples/shared/src/meta");

const read = (path: string) => readFileSync(path, "utf-8");

/** Every source file under a directory, joined. */
function sourcesOf(dir: string): string {
    return readdirSync(dir)
        .map((name) => {
            const path = join(dir, name);
            if (statSync(path).isDirectory()) return sourcesOf(path);
            return /\.tsx?$/.test(name) ? read(path) : "";
        })
        .join("\n");
}

/** What an entry exports: its own names, and those of the core entry it re-exports whole. */
function entryNames(entry: string, coreEntry: string): Set<string> {
    return new Set([
        ...exportedNames(read(join(REACT_SRC, entry))),
        ...exportedNames(read(join(CORE_SRC, coreEntry))),
    ]);
}

const CORE = new Set(exportedNames(read(join(CORE_SRC, "index.ts"))));
const ENTRIES: Record<string, Set<string>> = {
    "@fragiola/charts": CORE,
    "@fragiola/charts-react": entryNames("index.ts", "index.ts"),
    "@fragiola/charts-react/canvas": entryNames("canvas.ts", "canvas.ts"),
    "@fragiola/charts-react/webgl": entryNames("webgl.ts", "webgl.ts"),
    "@fragiola/charts-react/worker": entryNames("worker.ts", "worker.ts"),
    "@fragiola/charts-react/format": entryNames("format.ts", "format.ts"),
};
const REACT = new Set(
    Object.entries(ENTRIES)
        .filter(([entry]) => entry.startsWith("@fragiola/charts-react"))
        .flatMap(([, names]) => [...names]),
);
const PARTS = new Set(exportedNames(read(join(REACT_SRC, "parts.ts"))));
/** The catalogue: every `defineCommand({ name: "<entity>.<verb>", … })` of the core. */
const COMMANDS = new Set(
    [
        ...sourcesOf(join(CORE_SRC, "commands")).matchAll(
            /^ {4}name: "([a-z]+(?:\.[a-z]+)?)",$/gm,
        ),
    ].map(([, name]) => name ?? ""),
);
const REACT_SOURCES = sourcesOf(REACT_SRC);
const TOKENS = read(join(CORE_SRC, "canvas/read-chart-tokens.ts"));

const pages = readPages(DOCS_DIR);
const all = [...pages].map(([path, source]) => ({ path, source }));

/** Every match of a pattern's first group in every page, with the page it is on. */
function named(pattern: RegExp): { path: string; name: string }[] {
    return all.flatMap(({ path, source }) =>
        [...source.matchAll(pattern)].map(([, name]) => ({
            path,
            name: name ?? "",
        })),
    );
}

describe("the sources this test reads", () => {
    it("are found: the parts, the entries and the commands", () => {
        expect(PARTS.has("Root")).toBe(true);
        expect(PARTS.size).toBeGreaterThan(20);
        expect(CORE.has("createChartModel")).toBe(true);
        expect(ENTRIES["@fragiola/charts-react"]?.has("useChart")).toBe(true);
        expect(ENTRIES["@fragiola/charts-react"]?.has("Chart")).toBe(true);
        expect(
            ENTRIES["@fragiola/charts-react/canvas"]?.has("ChartCanvas"),
        ).toBe(true);
        expect(COMMANDS.has("viewport.reset")).toBe(true);
        expect(COMMANDS.has("batch")).toBe(true);
        expect(pages.size).toBeGreaterThan(0);
    });
});

describe("what the pages name", () => {
    it("every Chart.<Part> is a part of the namespace", () => {
        const parts = named(/\bChart\.([A-Z]\w*)/g);
        expect(parts.length).toBeGreaterThan(10);
        for (const { path, name } of parts) {
            expect(PARTS.has(name), `${path}: Chart.${name}`).toBe(true);
        }
    });

    it("every import of a code block is an export of its entry", () => {
        const imports = all.flatMap(({ path, source }) =>
            [
                ...source.matchAll(
                    /^\s*import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*"(@fragiola\/[^"]+)";/gm,
                ),
            ].map(([, list = "", entry = ""]) => ({ path, list, entry })),
        );
        expect(imports.length).toBeGreaterThan(5);
        for (const { path, list, entry } of imports) {
            const names = ENTRIES[entry];
            expect(names, `${path}: the entry ${entry}`).toBeDefined();
            for (const name of specifierNames(list, "before-as")) {
                expect(names?.has(name), `${path}: ${name} from ${entry}`).toBe(
                    true,
                );
            }
        }
    });

    it("every hook, painter component and creator is an export of the React package", () => {
        const names = named(
            /`((?:use|create)Chart\w*|Chart(?:Canvas|Webgl|WorkerCanvas|Marks\w+))`/g,
        );
        expect(names.length).toBeGreaterThan(5);
        for (const { path, name } of names) {
            expect(REACT.has(name), `${path}: ${name}`).toBe(true);
        }
    });

    it("every command is in the core's catalogue", () => {
        const commands = named(
            /[`"]((?:series|viewport|brush|selection|point)\.[a-z]+)[`"]/g,
        );
        expect(commands.length).toBeGreaterThan(2);
        for (const { path, name } of commands) {
            expect(COMMANDS.has(name), `${path}: ${name}`).toBe(true);
        }
    });

    it("every data-* attribute is one a part renders", () => {
        const attributes = named(/`data-([a-z-]+)`/g);
        expect(attributes.length).toBeGreaterThan(3);
        for (const { path, name } of attributes) {
            // written as `"data-charts-part"`, or as a key of `dataAttributes({ … })`
            const rendered =
                REACT_SOURCES.includes(`data-${name}`) ||
                new RegExp(`^\\s+"?${name}"?[:,]`, "m").test(REACT_SOURCES);
            expect(rendered, `${path}: data-${name}`).toBe(true);
        }
    });

    it("every --charts-* token is one the canvas painter reads", () => {
        const tokens = named(/`--charts-(?:series-<id>-)?([a-z-]+)`/g);
        expect(tokens.length).toBeGreaterThan(2);
        for (const { path, name } of tokens) {
            expect(
                TOKENS.includes(`"${name}"`),
                `${path}: --charts-${name}`,
            ).toBe(true);
        }
    });
});

describe("the reference's coverage", () => {
    it.todo(
        "names every export of @fragiola/charts-react and its painter entries on an api page (Epic #25)",
    );
    it.todo(
        "gives every Chart part its page, its exact Props table, its state and its part name (Epic #25)",
    );
    it.todo(
        "gives every hook its section, and every get and is key, model member and command its row (Epic #25)",
    );
});

describe("the examples", () => {
    const ids = readdirSync(EXAMPLES).filter(
        (name) =>
            !name.startsWith("_") &&
            statSync(join(EXAMPLES, name)).isDirectory(),
    );
    const sources = [...pages.values()];

    it("links or embeds every example from a docs page", () => {
        expect(ids.length).toBe(14);
        for (const id of ids) {
            expect(
                sources.some(
                    (mdx) =>
                        mdx.includes(`/examples/${id})`) ||
                        mdx.includes(`/examples/${id}"`) ||
                        mdx.includes(`<Example id="${id}"`),
                ),
                `example ${id} is linked or embedded`,
            ).toBe(true);
        }
    });

    it("points an example's docs link at a page", () => {
        const linked = ids.flatMap((id) => {
            const docs = /docs: "\/docs\/([^"#]+)"/.exec(
                read(join(META, `${id}.ts`)),
            )?.[1];
            return docs === undefined ? [] : [{ id, docs }];
        });
        // the guides the other examples belong to come with the documentation Epic (#25)
        expect(linked.length).toBeGreaterThan(0);
        for (const { id, docs } of linked) {
            expect(pages.has(docs), `${id}: /docs/${docs}`).toBe(true);
        }
    });
});
