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
// And the other direction, the reference's coverage (the API pages, `site/docs/api`):
//
// - every name every entry of both packages exports (the main one, `/canvas`, `/webgl`, `/worker`,
//   `/format`, `/export`), read from the entries themselves, is named on an API page;
// - every part of the `Chart` namespace and every painter component has its section
//   (`## Chart.Line`), with a row for each of its props and each field of its state, and its page
//   names its `data-charts-part` and every `data-*` attribute its source writes;
// - every hook has its section, and every field of every interface the React package exports is
//   a row of a page that names the interface;
// - the core's registries are whole: every `get` and `is` key and member of the model, every
//   key, action and member of the engine and of the painters, every error code, every command,
//   every key action, every announcement kind, every token, and every field of the types listed
//   in `CORE_TYPES` below.
//
// The lists are read from the sources (site/reference.ts), never written here: a new export, prop
// or key fails this test until a page documents it.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { exportedNames, specifierNames } from "../../scripts/exported-names.ts";
import { readPages } from "../contract.ts";
import {
    attributesOf,
    coreExports,
    declarationOf,
    ENTRIES as ENTRY_NAMES,
    entryComponents,
    fieldsOf,
    literalsOf,
    mentions,
    parts,
    reactExports,
    sectionOf,
    sourceFiles,
    stateTypeOf,
    tableRowNames,
} from "../reference.ts";
import { DOCS_DIR } from "../sources.ts";

const ROOT = join(import.meta.dirname, "../..");
const REACT_SRC = join(ROOT, "packages/react/src");
const VUE_SRC = join(ROOT, "packages/vue/src");
const ANGULAR_SRC = join(ROOT, "packages/angular/src");
const SVELTE_SRC = join(ROOT, "packages/svelte/src");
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
    ...Object.fromEntries(
        ["canvas", "webgl", "worker", "format", "export"].map((entry) => [
            `@fragiola/charts/${entry}`,
            new Set(exportedNames(read(join(CORE_SRC, `${entry}.ts`)))),
        ]),
    ),
    "@fragiola/charts-react": entryNames("index.ts", "index.ts"),
    "@fragiola/charts-react/canvas": entryNames("canvas.ts", "canvas.ts"),
    "@fragiola/charts-react/webgl": entryNames("webgl.ts", "webgl.ts"),
    "@fragiola/charts-react/worker": entryNames("worker.ts", "worker.ts"),
    "@fragiola/charts-react/format": entryNames("format.ts", "format.ts"),
    "@fragiola/charts-react/export": entryNames("export.ts", "export.ts"),
    ...Object.fromEntries(
        ["index", "canvas", "webgl", "worker", "format", "export"].map(
            (entry) => [
                entry === "index"
                    ? "@fragiola/charts-vue"
                    : `@fragiola/charts-vue/${entry}`,
                new Set([
                    ...exportedNames(read(join(VUE_SRC, `${entry}.ts`))),
                    ...exportedNames(read(join(CORE_SRC, `${entry}.ts`))),
                ]),
            ],
        ),
    ),
    ...Object.fromEntries(
        ["index", "canvas", "webgl", "worker", "format", "export"].map(
            (entry) => [
                entry === "index"
                    ? "@fragiola/charts-angular"
                    : `@fragiola/charts-angular/${entry}`,
                new Set([
                    ...exportedNames(read(join(ANGULAR_SRC, `${entry}.ts`))),
                    ...exportedNames(read(join(CORE_SRC, `${entry}.ts`))),
                ]),
            ],
        ),
    ),
    ...Object.fromEntries(
        ["index", "canvas", "webgl", "worker", "format", "export"].map(
            (entry) => [
                entry === "index"
                    ? "@fragiola/charts-svelte"
                    : `@fragiola/charts-svelte/${entry}`,
                new Set([
                    ...exportedNames(read(join(SVELTE_SRC, `${entry}.ts`))),
                    ...exportedNames(read(join(CORE_SRC, `${entry}.ts`))),
                ]),
            ],
        ),
    ),
};
const REACT = new Set(
    Object.entries(ENTRIES)
        .filter(([entry]) => entry.startsWith("@fragiola/charts-react"))
        .flatMap(([, names]) => [...names]),
);
const PARTS = new Set(exportedNames(read(join(REACT_SRC, "parts.ts"))));
/** The Vue package's own exports: every entry's, the core's names aside. */
const VUE_OWN = [
    "index",
    "canvas",
    "webgl",
    "worker",
    "format",
    "export",
].flatMap((entry) => exportedNames(read(join(VUE_SRC, `${entry}.ts`))));
const VUE_PARTS = new Set(exportedNames(read(join(VUE_SRC, "parts.ts"))));
/** The Svelte package's own exports: every entry's, the core's names aside. */
const SVELTE_OWN = [
    "index",
    "canvas",
    "webgl",
    "worker",
    "format",
    "export",
].flatMap((entry) => exportedNames(read(join(SVELTE_SRC, `${entry}.ts`))));
const SVELTE_PARTS = new Set(exportedNames(read(join(SVELTE_SRC, "parts.ts"))));
/**
 * The Angular package's own exports: every entry's, the core's names aside, and the `ɵ` names its
 * opt-in entries build on (no app's API).
 */
const ANGULAR_OWN = ["index", "canvas", "webgl", "worker", "format", "export"]
    .flatMap((entry) => exportedNames(read(join(ANGULAR_SRC, `${entry}.ts`))))
    .filter((name) => !name.startsWith("ɵ"));
/**
 * The parts of the Angular package (`CHART`), by React's names: `ChartAxisTicks` is
 * `Chart.AxisTicks`; an item template's directive (`ChartSeriesTemplate`) is the part's children
 * function, not a part.
 */
const ANGULAR_PARTS = new Set(
    [
        ...(
            /export const CHART = \[([^\]]*)\]/.exec(
                read(join(ANGULAR_SRC, "parts.ts")),
            )?.[1] ?? ""
        ).matchAll(/\bChart(\w+)\b/g),
    ]
        .map(([, name]) => name ?? "")
        .filter((name) => !name.endsWith("Template")),
);
/** The catalogue: every `defineCommand({ name: "<entity>.<verb>", … })` of the core. */
const COMMANDS = new Set(
    [
        ...sourcesOf(join(CORE_SRC, "commands")).matchAll(
            /^ {4}name: "([a-z]+(?:\.[a-z]+)?)",$/gm,
        ),
    ].map(([, name]) => name ?? ""),
);
const REACT_SOURCES = sourcesOf(REACT_SRC);
const TOKENS =
    read(join(CORE_SRC, "canvas/read-chart-tokens.ts")) +
    read(join(CORE_SRC, "canvas/create-crosshair-painter.ts"));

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

describe("the reference's reader", () => {
    it("reads the fields of an intersection with a union, and of nested utility types", () => {
        // `{ seriesIndex; plot } & ({ level; target } | { level; target })`
        expect(new Set(fieldsOf("ChartFocusIndicatorState"))).toEqual(
            new Set(["seriesIndex", "plot", "level", "target"]),
        );
        // `Partial<Omit<AxisDescriptor, …>>` is made of AxisDescriptor's fields
        const spec = fieldsOf("AxisSpec");
        expect(spec).toContain("scale");
        expect(spec).toEqual(fieldsOf("AxisDescriptor"));
    });
});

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

    it("every hook, painter component and creator is an export of the React or the Vue package", () => {
        const names = named(
            /`((?:use|create)Chart\w*|Chart(?:Canvas|Webgl|WorkerCanvas|Marks\w+))`/g,
        );
        expect(names.length).toBeGreaterThan(5);
        for (const { path, name } of names) {
            expect(
                REACT.has(name) ||
                    VUE_OWN.includes(name) ||
                    ANGULAR_OWN.includes(name) ||
                    SVELTE_OWN.includes(name),
                `${path}: ${name}`,
            ).toBe(true);
        }
    });

    it("every command is in the core's catalogue", () => {
        // a quoted name is a command a snippet runs or a page tells the reader to run; a file
        // title (`"chart.tsx"`, `"series.vue"`) is not one, nor a template's binding
        // (`:series-id="series.id"`: an attribute's value)
        const commands = named(
            /(?<!=)"((?:chart|axis|series|viewport|brush|selection|point|points|focus)\.[a-z]+)"/g,
        ).filter(
            ({ name }) => !/\.(tsx?|vue|css|json|mdx?|html|js)$/.test(name),
        );
        expect(commands.length).toBeGreaterThan(20);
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
        const tokens = named(/`--charts-(?:series-<(?:id|n)>-)?([a-z-]+)`/g);
        expect(tokens.length).toBeGreaterThan(2);
        for (const { path, name } of tokens) {
            expect(
                TOKENS.includes(`"${name}"`) ||
                    TOKENS.includes(`--charts-${name}\``),
                `${path}: --charts-${name}`,
            ).toBe(true);
        }
    });
});

const api = all.filter(({ path }) => path.startsWith("api/"));
const apiSource = api.map(({ source }) => source).join("\n");
const pageOf = (slug: string) => pages.get(`api/${slug}`) ?? "";

/** The API page that has a section titled `title`, with the section. */
function sectionOn(
    title: string,
): { path: string; source: string; section: string } | undefined {
    for (const { path, source } of api) {
        const section = sectionOf(source, title);
        if (section !== undefined) return { path, source, section };
    }
    return undefined;
}

/** `key` is a row of the page, or named in it as a quoted key: `` `"chart-json"` ``. */
const hasKey = (mdx: string, key: string) =>
    tableRowNames(mdx).has(key) || mdx.includes(`\`"${key}"\``);

/**
 * The core types whose every field is a row of the named API page. The React package's exported
 * interfaces need no list (all of them are checked); the core exports some three hundred names,
 * and these are the ones an app writes or reads field by field. Add to it with a page; never
 * take from it.
 */
const CORE_TYPES: Record<string, readonly string[]> = {
    model: [
        "ChartModelOptions",
        "ChartModel",
        "RunOptions",
        "CommandInfo",
        "ChartState",
        "ChartTypes",
    ],
    "command-bus": [
        "CommandError",
        "CommandEnvelope",
        "CommandEventBase",
        "CommandContextBase",
        "ChartInteraction",
    ],
    export: [
        "ExportSvgOptions",
        "ExportPngOptions",
        "ExportCsvOptions",
        "ExportPainter",
        "CsvColumn",
    ],
    annotations: [
        "LineAnnotation",
        "BandAnnotation",
        "AnnotationViewBase",
        "LineAnnotationView",
        "BandAnnotationView",
        "PointAnnotationView",
    ],
    "json-document": [
        "ChartDocument",
        "AxisJson",
        "SeriesJson",
        "PointRef",
        "Brush",
        "ValidationIssue",
    ],
    "data-store": [
        "ChartData",
        "ChartDataOptions",
        "SetOptions",
        "AppendResult",
        "StoredSeries",
        "SeriesInput",
        "PointInput",
        "DataChange",
    ],
    "tables-and-inference": [
        "ChartSpec",
        "SeriesSpec",
        "DataTable",
        "DataTableOptions",
        "DataColumn",
    ],
    engine: [
        "ChartEngineOptions",
        "ChartEngine",
        "EngineAdapter",
        "ChartView",
        "AxisView",
        "SeriesView",
        "Tick",
        "Hover",
        "Insets",
        "PlotRect",
        "ViewStats",
        "ChartHost",
        "HoverTarget",
        "FocusTarget",
        "SeriesFocusTarget",
        "BrushHandle",
    ],
    navigation: [
        "NavigationOptions",
        "KeymapEntry",
        "KeyPress",
        "ChartSummary",
        "SeriesSummary",
        "AxisSummary",
        "AnnouncedSeriesData",
    ],
    format: [
        "FormatOptions",
        "AxisTickOptions",
        "AxisTickLabel",
        "AxisValueOptions",
        "NumberTickOptions",
        "TimeTickLabel",
        "NumberFormatOptions",
        "DateFormatOptions",
    ],
    painters: [
        "CanvasPainterOptions",
        "CrosshairPainterOptions",
        "WebglPainterOptions",
        "WorkerPainterOptions",
        "ServeWorkerPainterOptions",
        "SeriesTokens",
        "CrosshairTokens",
        "PaintState",
        "PaintMark",
        "ChartTokens",
        "MarkStyle",
        "MarksPainterOptions",
        "MarksWebglPainterOptions",
        "WebglUnsupported",
    ],
    "scales-and-ticks": [
        "LinearScaleOptions",
        "LogScaleOptions",
        "TimeScaleOptions",
        "BandScaleOptions",
        "StackOptions",
        "LinearScale",
        "LogScale",
        "TimeScale",
        "BandScale",
        "TimeTicks",
        "TimeInterval",
        "StackedColumn",
        "SeriesStack",
        "SeriesStacks",
        "Downsampled",
        "MinMaxIndex",
    ],
    "geometry-and-hit": [
        "TooltipPlacementOptions",
        "TooltipPlacement",
        "BarRect",
        "Hit",
        "DownsampleOptions",
        "BarRectsOptions",
        "ScatterIndex",
        "BufferIndex",
    ],
    table: [
        "SeriesJoin",
        "RowOrder",
        "RowWindowOptions",
        "RowWindow",
        "TableColumn",
        "RowOrderBy",
    ],
    "layouts-and-marks": [
        "ChartLayout",
        "BufferLayout",
        "LayoutInput",
        "LayoutKeyContext",
        "LayoutPress",
        "LayoutView",
        "Mark",
        "MarkBuffers",
        "MarkBuffersBuilder",
        "BufferView",
        "BufferViewOptions",
        "AxisTransform",
        "CoordinateSystem",
        "DensityGrid",
    ],
};

describe("the reference's coverage: every export", () => {
    it("reads the entries", () => {
        expect(coreExports("").length).toBeGreaterThan(200);
        expect(reactExports("").length).toBeGreaterThan(80);
        expect(reactExports("canvas")).toContain("ChartCanvas");
        expect(coreExports("worker")).toContain("serveWorkerPainter");
        expect(parts().length).toBeGreaterThan(30);
        expect(api.length).toBeGreaterThan(15);
    });

    it.each(
        ENTRY_NAMES.map((entry) => [entry || "the main entry", entry] as const),
    )(
        "names every export of @fragiola/charts and @fragiola/charts-react (%s) on an API page",
        (_label, entry) => {
            const names = [
                ...coreExports(entry),
                ...reactExports(entry),
            ].filter((name) => name !== "Chart");
            expect(names.length).toBeGreaterThan(5);
            expect(
                names.filter((name) => !mentions(apiSource, name)),
                "exports no API page names",
            ).toEqual([]);
        },
    );
});

describe("the reference's coverage: the Vue package", () => {
    it("names every export of @fragiola/charts-vue on an API page", () => {
        const names = VUE_OWN.filter((name) => name !== "Chart");
        expect(names.length).toBeGreaterThan(60);
        expect(
            names.filter((name) => !mentions(apiSource, name)),
            "exports no API page names",
        ).toEqual([]);
    });

    it("renders every part of the React package, each named on the Vue page", () => {
        const page = pageOf("vue");
        expect(PARTS.size).toBeGreaterThan(30);
        expect([...PARTS].filter((name) => !VUE_PARTS.has(name))).toEqual([]);
        expect([...VUE_PARTS].filter((name) => !PARTS.has(name))).toEqual([]);
        expect(
            [...VUE_PARTS].filter(
                (name) => !page.includes(`\`Chart.${name}\``),
            ),
        ).toEqual([]);
    });

    it("has every component and function of the React package's opt-in entries, in the same entry", () => {
        for (const entry of [
            "canvas",
            "webgl",
            "worker",
            "format",
            "export",
        ] as const) {
            const vue = ENTRIES[`@fragiola/charts-vue/${entry}`];
            const react = reactExports(entry).filter((name) =>
                /^(?:Chart[A-Z]\w*|chartFormat|use[A-Z]\w*)$/.test(name),
            );
            expect(react.length, entry).toBeGreaterThan(0);
            expect(
                react.filter((name) => !vue?.has(name)),
                entry,
            ).toEqual([]);
        }
    });

    it("gives every React hook its composable, each named on the Vue page", () => {
        const page = pageOf("vue");
        const hooks = reactExports("").filter((name) => /^use[A-Z]/.test(name));
        expect(hooks.filter((name) => !VUE_OWN.includes(name))).toEqual([]);
        expect(hooks.filter((name) => !page.includes(`\`${name}(`))).toEqual(
            [],
        );
    });
});

describe("the reference's coverage: the Angular package", () => {
    it("names every export of @fragiola/charts-angular on an API page", () => {
        expect(ANGULAR_OWN.length).toBeGreaterThan(60);
        expect(
            ANGULAR_OWN.filter((name) => !mentions(apiSource, name)),
            "exports no API page names",
        ).toEqual([]);
    });

    it("renders every part of the React package, each named on the Angular page with its directive", () => {
        const page = pageOf("angular");
        expect(ANGULAR_PARTS.size).toBeGreaterThan(30);
        expect([...PARTS].filter((name) => !ANGULAR_PARTS.has(name))).toEqual(
            [],
        );
        expect([...ANGULAR_PARTS].filter((name) => !PARTS.has(name))).toEqual(
            [],
        );
        const selector = (name: string) => `chart${name}`;
        expect(
            [...ANGULAR_PARTS].filter(
                (name) =>
                    !page.includes(`\`Chart.${name}\``) ||
                    !(
                        page.includes(`[${selector(name)}]`) ||
                        page.includes(`*${selector(name)}=`)
                    ),
            ),
        ).toEqual([]);
    });

    it("has every component and function of the React package's opt-in entries, in the same entry", () => {
        for (const entry of [
            "canvas",
            "webgl",
            "worker",
            "format",
            "export",
        ] as const) {
            const angular = ENTRIES[`@fragiola/charts-angular/${entry}`];
            // a part's props are its directive's inputs: no type of their own in Angular; a hook
            // is an injection function
            const react = reactExports(entry)
                .filter(
                    (name) =>
                        /^(?:Chart[A-Z]\w*|chartFormat|use[A-Z]\w*)$/.test(
                            name,
                        ) && !name.endsWith("Props"),
                )
                .map((name) => name.replace(/^use/, "inject"));
            expect(react.length, entry).toBeGreaterThan(0);
            expect(
                react.filter((name) => !angular?.has(name)),
                entry,
            ).toEqual([]);
        }
    });

    it("gives every React hook its injection function, each named on the Angular page", () => {
        const page = pageOf("angular");
        const injections = reactExports("")
            .filter((name) => /^use[A-Z]/.test(name))
            .map((name) => name.replace(/^use/, "inject"));
        expect(injections.length).toBeGreaterThan(10);
        expect(
            injections.filter((name) => !ANGULAR_OWN.includes(name)),
        ).toEqual([]);
        expect(
            injections.filter((name) => !page.includes(`\`${name}(`)),
        ).toEqual([]);
    });
});

describe("the reference's coverage: the Svelte package", () => {
    it("names every export of @fragiola/charts-svelte on an API page", () => {
        const names = SVELTE_OWN.filter((name) => name !== "Chart");
        expect(names.length).toBeGreaterThan(60);
        expect(
            names.filter((name) => !mentions(apiSource, name)),
            "exports no API page names",
        ).toEqual([]);
    });

    it("renders every part of the React package, each named on the Svelte page", () => {
        const page = pageOf("svelte");
        expect(SVELTE_PARTS.size).toBeGreaterThan(30);
        expect([...PARTS].filter((name) => !SVELTE_PARTS.has(name))).toEqual(
            [],
        );
        expect([...SVELTE_PARTS].filter((name) => !PARTS.has(name))).toEqual(
            [],
        );
        expect(
            [...SVELTE_PARTS].filter(
                (name) => !page.includes(`\`Chart.${name}\``),
            ),
        ).toEqual([]);
    });

    it("has every component and function of the React package's opt-in entries, in the same entry", () => {
        for (const entry of [
            "canvas",
            "webgl",
            "worker",
            "format",
            "export",
        ] as const) {
            const svelte = ENTRIES[`@fragiola/charts-svelte/${entry}`];
            const react = reactExports(entry).filter((name) =>
                /^(?:Chart[A-Z]\w*|chartFormat|use[A-Z]\w*)$/.test(name),
            );
            expect(react.length, entry).toBeGreaterThan(0);
            expect(
                react.filter((name) => !svelte?.has(name)),
                entry,
            ).toEqual([]);
        }
    });

    it("gives every React hook its rune, each named on the Svelte page", () => {
        const page = pageOf("svelte");
        const hooks = reactExports("").filter((name) => /^use[A-Z]/.test(name));
        expect(hooks.length).toBeGreaterThan(10);
        expect(hooks.filter((name) => !SVELTE_OWN.includes(name))).toEqual([]);
        expect(hooks.filter((name) => !page.includes(`\`${name}(`))).toEqual(
            [],
        );
    });
});

describe("the reference's coverage: the parts", () => {
    const components = [...parts(), ...entryComponents()];
    const titleOf = (part: { name: string; component: string }) =>
        part.name === part.component ? part.name : `Chart.${part.name}`;

    it("documents the props every part takes once, on the root's page", () => {
        expect(declarationOf("PartProps")?.fields).toEqual([
            "render",
            "className",
            "style",
            "ref",
        ]);
        const common = sectionOf(pageOf("root"), "Common props") ?? "";
        for (const field of ["render", "className", "style", "ref"]) {
            expect(tableRowNames(common).has(field), field).toBe(true);
        }
    });

    it.each(components.map((part) => [titleOf(part), part] as const))(
        "%s has its section, with every prop and every field of its state",
        (title, part) => {
            const found = sectionOn(title);
            expect(
                found,
                `a "## ${title}" section on an API page`,
            ).toBeDefined();
            if (!found) return;
            const rows = tableRowNames(found.section);
            for (const prop of fieldsOf(`${part.component}Props`, part.file)) {
                expect(rows.has(prop), `${title}: the prop ${prop}`).toBe(true);
            }
            const state = stateTypeOf(part);
            if (state !== undefined) {
                // its own table, or the name of a state documented on another page (`ChartSeriesState`)
                const fields = fieldsOf(state, part.file);
                const own = fields.every((field) => rows.has(field));
                expect(
                    own || mentions(found.section, state),
                    `${title}: its state, ${state} (${fields.join(", ")})`,
                ).toBe(true);
            }
            if (
                declarationOf(`${part.component}Props`, part.file)?.bases.some(
                    (base) => /PartProps$/.test(base),
                ) &&
                found.path !== "api/root"
            ) {
                expect(
                    found.source,
                    `${found.path} links the common props`,
                ).toContain("/docs/api/root#common-props");
            }
        },
    );

    it.each(components.map((part) => [titleOf(part), part] as const))(
        "%s: its page names its part and every data-* attribute it writes",
        (title, part) => {
            const page = sectionOn(title)?.source ?? "";
            const { attributes, partNames } = attributesOf(part.file);
            for (const name of partNames) {
                expect(
                    page.includes(`"${name}"`) || page.includes(`\`${name}\``),
                    `${title}: data-charts-part="${name}"`,
                ).toBe(true);
            }
            for (const attribute of attributes) {
                expect(
                    page.includes(`\`data-${attribute}`),
                    `${title}: data-${attribute}`,
                ).toBe(true);
            }
        },
    );

    it("names every data-charts-part the package renders on an API page", () => {
        const names = new Set(
            sourceFiles(REACT_SRC).flatMap(
                (file) => attributesOf(file).partNames,
            ),
        );
        expect(names.size).toBeGreaterThan(40);
        expect(
            [...names].filter(
                (name) =>
                    !apiSource.includes(`"${name}"`) &&
                    !apiSource.includes(`\`${name}\``),
            ),
        ).toEqual([]);
    });
});

describe("the reference's coverage: hooks and types of the React package", () => {
    const own = ENTRY_NAMES.flatMap((entry) => reactExports(entry));

    it("gives every hook its section", () => {
        const hooks = own.filter((name) => /^use[A-Z]/.test(name));
        expect(hooks.length).toBeGreaterThan(12);
        for (const hook of hooks) {
            expect(sectionOn(hook), `a "## ${hook}" section`).toBeDefined();
        }
    });

    it("has a row for every field of every interface it exports", () => {
        let checked = 0;
        for (const name of own) {
            if (/Props$/.test(name) || !declarationOf(name)) continue;
            const fields = fieldsOf(name);
            if (fields.length === 0) continue;
            const homes = api.filter(({ source }) => mentions(source, name));
            const rows = new Set(
                homes.flatMap(({ source }) => [...tableRowNames(source)]),
            );
            for (const field of fields) {
                checked++;
                expect(rows.has(field), `${name}.${field}`).toBe(true);
            }
        }
        expect(checked).toBeGreaterThan(120);
    });
});

describe("the reference's coverage: the core's registries", () => {
    it.each(
        Object.entries(CORE_TYPES).flatMap(([slug, names]) =>
            names.map((name) => [name, slug] as const),
        ),
    )("%s: every field is a row of api/%s", (name, slug) => {
        const fields = fieldsOf(name);
        expect(fields.length, `${name} is declared`).toBeGreaterThan(0);
        const mdx = pageOf(slug);
        expect(mentions(mdx, name), `api/${slug} names ${name}`).toBe(true);
        const rows = tableRowNames(mdx);
        expect(fields.filter((field) => !rows.has(field))).toEqual([]);
    });

    it("lists every get and is key of the model", () => {
        const keys = [...fieldsOf("ChartGetMap"), ...fieldsOf("ChartIsMap")];
        expect(keys.length).toBeGreaterThan(18);
        expect(keys.filter((key) => !hasKey(pageOf("model"), key))).toEqual([]);
    });

    it("lists every get key, action and is key of the engine", () => {
        const keys = [
            ...fieldsOf("EngineGetMap"),
            ...fieldsOf("EngineActionMap"),
            ...literalsOf("EngineIsKey"),
        ];
        expect(keys.length).toBeGreaterThan(20);
        expect(keys.filter((key) => !hasKey(pageOf("engine"), key))).toEqual(
            [],
        );
    });

    it("lists every get key and action of the painters", () => {
        const keys = [
            "PainterGetMap",
            "PainterActionMap",
            "CrosshairPainterGetMap",
            "WebglPainterGetMap",
            "WebglPainterActionMap",
            "WorkerPainterGetMap",
            "WorkerPainterActionMap",
        ].flatMap((name) => {
            const fields = fieldsOf(name);
            expect(fields.length, name).toBeGreaterThan(0);
            return fields;
        });
        expect(keys.filter((key) => !hasKey(pageOf("painters"), key))).toEqual(
            [],
        );
    });

    it("lists every error code of a command", () => {
        const codes = literalsOf("CommandErrorCode");
        expect(codes.length).toBeGreaterThan(4);
        for (const code of codes) {
            expect(pageOf("command-bus"), code).toContain(`\`${code}\``);
        }
    });

    it("has a section for every command of the catalogue", () => {
        expect(COMMANDS.size).toBeGreaterThan(30);
        for (const command of COMMANDS) {
            expect(pageOf("commands"), command).toContain(`### \`${command}\``);
        }
    });

    it("lists every key action and every announcement kind", () => {
        const mdx = pageOf("navigation");
        const actions = literalsOf("KeyAction");
        expect(actions.length).toBeGreaterThan(15);
        expect(actions.filter((action) => !hasKey(mdx, action))).toEqual([]);
        const kinds = new Set(
            [
                ...read(join(CORE_SRC, "keyboard/announcement.ts")).matchAll(
                    /^\s+readonly kind: "([a-z-]+)";/gm,
                ),
            ].map(([, kind]) => kind ?? ""),
        );
        expect(kinds.size).toBeGreaterThan(5);
        expect([...kinds].filter((kind) => !hasKey(mdx, kind))).toEqual([]);
    });

    it("lists every token a painter reads on the tokens page", () => {
        const mdx = pages.get("concepts/tokens") ?? "";
        const series = fieldsOf("SeriesTokens").map((field) =>
            field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
        );
        expect(series.length).toBeGreaterThan(6);
        for (const token of series) {
            expect(mdx, token).toContain(`\`--charts-${token}\``);
        }
        expect(mdx).toContain("`--charts-unselected-opacity`");
        const crosshair = [
            ...read(
                join(CORE_SRC, "canvas/create-crosshair-painter.ts"),
            ).matchAll(/`(--charts-crosshair-[a-z-]+)`/g),
        ].map(([, token]) => token ?? "");
        expect(crosshair.length).toBeGreaterThan(5);
        for (const token of new Set(crosshair)) {
            expect(mdx, token).toContain(`\`${token}\``);
        }
    });
});

describe("the examples", () => {
    const ids = readdirSync(EXAMPLES).filter(
        (name) =>
            !name.startsWith("_") &&
            statSync(join(EXAMPLES, name)).isDirectory(),
    );
    const sources = [...pages.values()];

    it("links or embeds every example from a docs page", () => {
        expect(ids.length).toBe(47);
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
