// Fails when a package cannot be published as it is. Run by `pnpm check:package`, after the
// packages built, and by the release workflow on the tarballs it publishes (`--tarballs`, below).
// From Pivot Table (fragiola/pivot-table, scripts/check-package.ts), itself from Query Builder
// (fragiola/query-builder), Calendar (fragiola/calendar) and Dockable (fragiola/dockable), same
// author and licence.
// Each package is packed with pnpm, which applies `publishConfig` as the publish does, then:
//
// - its packed `exports` (from `publishConfig.exports`) are the repo's `exports` without the source
//   condition, and use only the `types`, `import`, `svelte` and `default` conditions, with targets in `dist`
//   (or a JSON file in `schema`, the published schemas) that the tarball holds;
// - publint (strict) and attw (`esm-only` profile) pass on the tarball (the Svelte package: but for
//   one problem, below);
// - every package is the core or an adapter of `ADAPTERS` (React, Vue, Angular, Svelte), and each adapter depends on
//   the core at its exact version and passes its smoke test: a scratch app outside the workspace
//   that installs the adapter's tarball only (the core tarball comes as its dependency),
//   typechecks, builds and loads its dev server (`reactSmoke`: a Vite + React app, its pins the
//   React package's own devDependencies; `vueSmoke`: a Vite + Vue app of render functions, its
//   pins the Vue package's; `angularSmoke`: a Vite + Angular app checked by ngc, its pins the
//   Angular package's; `svelteSmoke`: a Vite + Svelte 5 app checked by svelte-check on TypeScript
//   6, its pins the Svelte package's). Each app draws a chart from every entry (`/canvas`, `/webgl`,
//   `/worker`, with labels from `/format`, and a button that exports it from `/export`) and
//   starts its own worker script, which serves the
//   worker painter: the build must emit that worker as a chunk of its own, with no framework in
//   it. The core's schema files (`@fragiola/charts/schema/chart.json`, `/commands.json`) are read from the
//   install too, by their package paths.
//
// The Svelte package publishes its components as `.svelte` files (`@sveltejs/package`) under the
// `svelte` condition Svelte's tooling reads, and its declarations import them as `./x.svelte`
// (typed by `x.svelte.d.ts`): `moduleResolution: bundler` resolves those, `node16` does not, and
// attw reports an internal resolution error for each. That one problem is accepted for a package
// with a `svelte` field, and only for `.svelte` imports under `node16` (`svelteAttwProblems`), as
// Flow does (fragiola/flow, scripts/check-package.ts), same author and licence.
//
// `--tarballs <dir>` checks the tarballs found in `dir` (at any depth) instead of packing them,
// with the same checks and smoke apps: the release workflow passes the directory `changeset pack`
// wrote, so what is checked is what is published. A package with no tarball there (a publish plan
// may hold only some packages) is packed from the repo, as without the option. From Dockable
// (fragiola/dockable, scripts/check-package.ts), same author and licence.
//
// The scratch directories live under `~/.cache/fragiola-charts` (`CHECK_PACKAGE_DIR` moves them):
// an install is too large for a small tmpfs `/tmp`.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
    closeSync,
    mkdirSync,
    mkdtempSync,
    openSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { SOURCE_CONDITION } from "./source-condition.ts";

const root = join(import.meta.dirname, "..");

/** Where the tarballs and the smoke apps go: outside the workspace, and never in `/tmp`. */
export function scratchRoot(
    env: { readonly CHECK_PACKAGE_DIR?: string } = process.env,
    home = homedir(),
): string {
    return (
        env.CHECK_PACKAGE_DIR ??
        join(home, ".cache", "fragiola-charts", "check-package")
    );
}

/**
 * The only conditions a published `exports` may use: ESM, with its types, and `svelte` (the Svelte
 * adapter's components, which Svelte's tooling resolves through it).
 */
const PUBLISHED_CONDITIONS = ["types", "import", "svelte", "default"];

/** A published schema file: JSON, not built, so it lives beside `dist` and not in it. */
const SCHEMA_FILE = /^\.\/schema\/[a-z-]+\.json$/;

/**
 * What is wrong with published `exports`: a condition other than `types`, `import`, `svelte` and `default`,
 * or a target that is neither in `dist` nor a schema file (`./schema/<name>.json`), or missing
 * from the tarball (`files`, when given).
 */
export function exportProblems(
    exports: unknown,
    files?: ReadonlySet<string>,
    path = "exports",
): string[] {
    if (typeof exports === "string") {
        if (exports === "./package.json") return [];
        if (!exports.startsWith("./dist/") && !SCHEMA_FILE.test(exports)) {
            return [`${path}: "${exports}" is not in dist`];
        }
        return files && !files.has(exports)
            ? [`${path}: "${exports}" is not in the tarball`]
            : [];
    }
    if (exports === null || typeof exports !== "object") {
        return [`${path}: not a string or an object`];
    }
    return Object.entries(exports).flatMap(([key, value]) => [
        ...(key.startsWith(".") || PUBLISHED_CONDITIONS.includes(key)
            ? []
            : [`${path}: the "${key}" condition is published`]),
        ...exportProblems(value, files, `${path}["${key}"]`),
    ]);
}

/** `exports` without the source condition, at any depth (key order kept: it is the priority). */
export function withoutSource(exports: unknown): unknown {
    if (exports === null || typeof exports !== "object") return exports;
    return Object.fromEntries(
        Object.entries(exports)
            .filter(([key]) => key !== SOURCE_CONDITION)
            .map(([key, value]) => [key, withoutSource(value)]),
    );
}

/** Whether the published `exports` are the repo's `exports` without the source condition. */
export function publishedExportsProblems(
    exports: unknown,
    published: unknown,
): string[] {
    const expected = JSON.stringify(withoutSource(exports));
    const actual = JSON.stringify(published);
    return expected === actual
        ? []
        : [`published exports ${actual} are not the exports ${expected}`];
}

/** The directory of `--tarballs <dir>` (or `--tarballs=<dir>`), if given; any other argument throws. */
export function tarballsOption(args: string[]): string | undefined {
    let dir: string | undefined;
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--tarballs") {
            dir = args[++i];
            if (dir === undefined || dir.startsWith("--")) {
                throw new Error("--tarballs needs a directory");
            }
        } else if (arg?.startsWith("--tarballs=")) {
            dir = arg.slice("--tarballs=".length);
            if (dir === "") throw new Error("--tarballs needs a directory");
        } else {
            throw new Error(`unknown argument: ${arg}`);
        }
    }
    return dir;
}

/** The `.tgz` files under `dir`, at any depth, sorted. */
export function findTarballs(dir: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(".tgz"))
        .map((entry) => join(entry.parentPath, entry.name))
        .sort();
}

function run(command: string, args: string[], cwd = root): void {
    execFileSync(command, args, { cwd, stdio: "inherit" });
}

/** `pnpm pack` of `packages/<name>` into `dir`; returns the tarball's path. */
function pack(name: string, dir: string): string {
    const output = execFileSync(
        "pnpm",
        ["pack", "--pack-destination", dir, "--json"],
        { cwd: join(root, "packages", name), encoding: "utf8" },
    );
    return (JSON.parse(output) as { filename: string }).filename;
}

/** One problem attw reports (`attw -f json`'s `analysis.problems`). */
export interface AttwProblem {
    readonly kind: string;
    /** the import a resolution problem is about (`./components/chart-root.svelte`) */
    readonly moduleSpecifier?: string;
    /** the resolution of an internal import's problem (`node16`, `bundler`) */
    readonly resolutionOption?: string;
    /** the resolution of an entry point's problem (`node10`, `node16-cjs`, `node16-esm`, `bundler`) */
    readonly resolutionKind?: string;
}

/** The resolutions attw's `esm-only` profile ignores: an ESM-only package does not serve them. */
const ESM_ONLY_IGNORED = ["node10", "node16-cjs"];

/**
 * The problems that fail a Svelte package's tarball: those attw's `esm-only` profile fails on, but
 * an internal resolution error under `node16` of a `.svelte` import in a declaration file, which
 * `moduleResolution: bundler` resolves (to `x.svelte.d.ts`). A problem under `bundler` or
 * `node16-esm` is kept.
 */
export function svelteAttwProblems(
    problems: readonly AttwProblem[],
): AttwProblem[] {
    return problems.filter(
        (problem) =>
            !(
                problem.resolutionKind !== undefined &&
                ESM_ONLY_IGNORED.includes(problem.resolutionKind)
            ) &&
            !(
                problem.kind === "InternalResolutionError" &&
                problem.resolutionOption === "node16" &&
                problem.moduleSpecifier?.endsWith(".svelte") === true
            ),
    );
}

/** attw on a Svelte package's tarball, with its one accepted problem (`svelteAttwProblems`). */
function attwSvelte(tarball: string, scratch: string): void {
    // into a file: attw exits as soon as it has written, and a pipe would lose all but its first
    // 64 KiB; it exits non-zero on any problem, the accepted one too
    const dir = mkdtempSync(join(scratch, "attw-"));
    const file = join(dir, "report.json");
    const fd = openSync(file, "w");
    try {
        spawnSync(
            "pnpm",
            ["exec", "attw", tarball, "--profile", "esm-only", "-f", "json"],
            { cwd: root, stdio: ["ignore", fd, "inherit"] },
        );
    } finally {
        closeSync(fd);
    }
    const report = JSON.parse(readFileSync(file, "utf8")) as {
        analysis?: { problems?: AttwProblem[] };
    };
    rmSync(dir, { recursive: true, force: true });
    const left = svelteAttwProblems(report.analysis?.problems ?? []);
    if (left.length > 0) {
        throw new Error(
            `attw: ${tarball}:\n${left.map((problem) => JSON.stringify(problem)).join("\n")}`,
        );
    }
    console.log(
        "check-package: attw (esm-only) passes but for the .svelte imports node16 cannot resolve",
    );
}

function lint(name: string, tarball: string, scratch: string): string[] {
    const manifest = JSON.parse(
        execFileSync("tar", ["-xOzf", tarball, "package/package.json"], {
            encoding: "utf8",
        }),
    ) as { name: string; exports?: unknown };
    const repo = JSON.parse(
        readFileSync(join(root, "packages", name, "package.json"), "utf8"),
    ) as { exports?: unknown; svelte?: string };
    const files = new Set(
        execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" })
            .split("\n")
            .filter((line) => line.startsWith("package/"))
            .map((line) => `./${line.slice("package/".length)}`),
    );
    run("pnpm", ["exec", "publint", tarball, "--strict"]);
    if (repo.svelte === undefined) {
        run("pnpm", ["exec", "attw", tarball, "--profile", "esm-only"]);
    } else {
        attwSvelte(tarball, scratch);
    }
    return [
        ...exportProblems(manifest.exports, files),
        ...publishedExportsProblems(repo.exports, manifest.exports),
    ].map((problem) => `${manifest.name}: ${problem}`);
}

/** The frameworks an adapter is written for. */
export type Framework = "react" | "vue" | "angular" | "svelte";

/** What `check:package` checks of an adapter, besides what every package gets. */
export interface AdapterCheck {
    /** its directory, `packages/<dir>` */
    dir: string;
    framework: Framework;
    /**
     * Its smoke test, in an empty scratch directory outside the workspace: an app that installs
     * the adapter's tarball only (the core tarball comes as its dependency), typechecks, builds and
     * loads its dev server. Throws on any failure.
     */
    smoke: (
        app: string,
        tarballs: { core: string; adapter: string },
    ) => Promise<void>;
}

/**
 * The version the smoke app installs of `name`: the pin of `dir` (`packages/react`: the adapter's
 * devDependencies, what its tests run on). A pin missing from it fails.
 */
function smokeVersion(dir: string, name: string): string {
    const manifest = JSON.parse(
        readFileSync(join(root, dir, "package.json"), "utf8"),
    ) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
    };
    const version =
        manifest.devDependencies?.[name] ?? manifest.dependencies?.[name];
    if (version === undefined) {
        throw new Error(`${dir} does not pin ${name}`);
    }
    return version;
}

// Everything from the React package, the core included: a React app installs that one only. A
// line chart in SVG with its axes, tooltip, legend and keyboard parts, the same data on a canvas,
// with WebGL and in a worker, from the three opt-in painter entries, and its tick labels from the
// format entry. The worker is the app's own script (src/paint-worker.ts), started the way a
// bundler understands.
const REACT_SMOKE_MAIN = `import {
    Chart,
    type ChartDocument,
    createChartData,
    createChartModel,
    type SeriesDescriptor,
    type SeriesView,
    type Tick,
    useChartHover,
    useChartLegendItem,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { useChartExport } from "@fragiola/charts-react/export";
import { ChartAxisTickLabels, formatNumberTicks } from "@fragiola/charts-react/format";
import { ChartWebgl } from "@fragiola/charts-react/webgl";
import { ChartWorkerCanvas } from "@fragiola/charts-react/worker";
import { createRoot } from "react-dom/client";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
        { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
    ],
};
const data = createChartData();
const x = Float64Array.from({ length: 200 }, (_, index) => index);
data.set("a", { x, y: x.map((value) => Math.sin(value / 10)) });
data.set("b", { x, y: x.map((value) => Math.cos(value / 10)) }, { sorted: false });
const model = createChartModel(DOCUMENT);

const startWorker = () =>
    new Worker(new URL("./paint-worker.ts", import.meta.url), { type: "module" });
const tick = (each: Tick) => <Chart.AxisTick tick={each}><text>{formatNumberTicks([each.value])[0]}</text></Chart.AxisTick>;
const line = (series: SeriesView) => (series.kind === "line" ? <Chart.Line className="line" /> : <Chart.Points />);
const legendItem = (series: SeriesDescriptor) => <LegendItem seriesId={series.id} />;

function LegendItem(props: { seriesId: string }) {
    const { state, props: item } = useChartLegendItem(props.seriesId);
    return <button type="button" {...item}>{state.hidden ? "show" : "hide"} {props.seriesId}</button>;
}
function Readout() {
    const hover = useChartHover();
    return <output>{hover?.target ? hover.target.index : ""}</output>;
}
function Exports() {
    const exports = useChartExport();
    const run = async () => {
        const [svg, png] = await Promise.all([exports.svg(), exports.png({ pixelRatio: 2 })]);
        console.log(svg.length, png.size, exports.csv().length);
    };
    return <button type="button" onClick={run}>Export</button>;
}
function App() {
    return (
        <>
            <Chart.Root model={model} data={data} insets={{ start: 40, bottom: 24 }} style={{ height: 240 }}>
                <ChartCanvas kind="scatter" />
                <Chart.Plot aria-label="Two series">
                    <Chart.Gridlines axisId="y" />
                    <Chart.Series>{line}</Chart.Series>
                    <Chart.Axis axisId="x">
                        <Chart.AxisLine />
                        <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="y">
                        <ChartAxisTickLabels locale="en" />
                    </Chart.Axis>
                    <Chart.Crosshair />
                    <Chart.FocusIndicator />
                </Chart.Plot>
                <Chart.Tooltip>{(target) => String(target.index)}</Chart.Tooltip>
                <Chart.Legend>{legendItem}</Chart.Legend>
                <Chart.LiveRegion format={(announcement) => announcement.kind} />
                <Readout />
                <Exports />
            </Chart.Root>
            <Chart.Root document={DOCUMENT} data={data} style={{ height: 240 }}>
                <ChartWebgl />
                <Chart.Plot aria-label="WebGL" />
            </Chart.Root>
            <Chart.Root document={DOCUMENT} data={data} style={{ height: 240 }}>
                <ChartWorkerCanvas worker={startWorker} />
                <Chart.Plot aria-label="Worker" />
            </Chart.Root>
            <button type="button" onClick={() => model.run("viewport.reset", {})}>Reset</button>
        </>
    );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
`;

// The app's worker script: the worker side of the worker painter, from the one package the app
// installs. In a build it is a chunk of its own, with no React in it.
const REACT_SMOKE_WORKER = `import { serveWorkerPainter } from "@fragiola/charts-react/worker";

serveWorkerPainter(self, {
    now: () => performance.now(),
});
`;

/**
 * A scratch Vite + React app in `dir` that depends on the React tarball only: the core tarball is
 * installed as its dependency, never declared by the app. Its versions are the React package's
 * pins; Vite compiles the JSX itself.
 */
function writeReactSmokeApp(dir: string, core: string, react: string): void {
    const version = (name: string) => smokeVersion("packages/react", name);
    const manifest = {
        name: "charts-smoke",
        private: true,
        type: "module",
        dependencies: {
            "@fragiola/charts-react": `file:${react}`,
            react: version("react"),
            "react-dom": version("react-dom"),
        },
        devDependencies: {
            "@types/react": version("@types/react"),
            "@types/react-dom": version("@types/react-dom"),
            typescript: version("typescript"),
            vite: version("vite"),
        },
    };
    writeFileSync(
        join(dir, "package.json"),
        `${JSON.stringify(manifest, null, 4)}\n`,
    );
    // The React tarball depends on the core at its own version, which the registry does not have:
    // the packed core stands in for it. A file of its own also keeps the app out of any workspace.
    writeFileSync(
        join(dir, "pnpm-workspace.yaml"),
        `overrides:\n  "@fragiola/charts": "file:${core}"\n`,
    );
    writeFileSync(
        join(dir, "index.html"),
        `<!doctype html>\n<html lang="en">\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n`,
    );
    // strict, with the published declarations checked too (no skipLibCheck)
    const tsconfig = {
        compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM", "DOM.Iterable"],
            module: "ESNext",
            moduleResolution: "bundler",
            jsx: "react-jsx",
            strict: true,
            noUncheckedIndexedAccess: true,
            verbatimModuleSyntax: true,
            noEmit: true,
            types: [],
        },
        include: ["src"],
    };
    writeFileSync(
        join(dir, "tsconfig.json"),
        `${JSON.stringify(tsconfig, null, 4)}\n`,
    );
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/main.tsx"), REACT_SMOKE_MAIN);
    writeFileSync(join(dir, "src/paint-worker.ts"), REACT_SMOKE_WORKER);
}

function freePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const address = server.address();
            const port =
                typeof address === "object" && address ? address.port : 0;
            server.close(() => resolve(port));
        });
    });
}

async function fetchOk(url: string): Promise<string> {
    const response = await fetch(url);
    const body = await response.text();
    if (!response.ok) {
        throw new Error(`${url}: ${response.status}\n${body.slice(0, 2000)}`);
    }
    return body;
}

/** The absolute imports of a module served by Vite (`/node_modules/.vite/deps/…`, `/@id/…`). */
export function servedImports(code: string): string[] {
    return [...code.matchAll(/(?:from|import)\s*["'](\/[^"']+)["']/g)].flatMap(
        ([, path]) => (path === undefined ? [] : [path]),
    );
}

/** Starts the app's dev server, loads its entry and every module it imports, then stops it. */
async function loadThroughDevServer(
    dir: string,
    entryPath: string,
): Promise<void> {
    const port = await freePort();
    const base = `http://127.0.0.1:${port}`;
    const server = spawn(
        process.execPath,
        [
            join(dir, "node_modules/vite/bin/vite.js"),
            "--host",
            "127.0.0.1",
            "--port",
            String(port),
            "--strictPort",
        ],
        { cwd: dir, stdio: "inherit" },
    );
    const exited = new Promise<void>((resolve) => {
        server.once("exit", () => resolve());
    });
    try {
        const deadline = Date.now() + 30_000;
        for (;;) {
            try {
                await fetchOk(`${base}/`);
                break;
            } catch (error) {
                if (Date.now() > deadline) throw error;
                await new Promise((resolve) => setTimeout(resolve, 250));
            }
        }
        // the entry and the app's own modules it reaches (`/src/app.vue`), each import loaded
        const seen = new Set<string>([entryPath]);
        const queue = [entryPath];
        const imports: string[] = [];
        for (
            let path = queue.shift();
            path !== undefined;
            path = queue.shift()
        ) {
            const code = await fetchOk(`${base}${path}`);
            for (const imported of servedImports(code)) {
                if (seen.has(imported)) continue;
                seen.add(imported);
                imports.push(imported);
                if (imported.startsWith("/src/")) queue.push(imported);
                else await fetchOk(`${base}${imported}`);
            }
        }
        if (!imports.some((path) => path.includes("@fragiola"))) {
            throw new Error(
                `the dev server's entry imports no package (${entryPath}): ${imports.join(", ")}`,
            );
        }
        console.log(
            `check-package: the dev server loads the entry (${imports.length} imports)`,
        );
    } finally {
        // the app's directory is removed next: the server must be gone first
        server.kill();
        await exited;
    }
}

/**
 * What is wrong with the app's built worker: the build emits the worker script as a chunk of its
 * own (`new Worker(new URL(...))` resolved by the bundler), which serves the painter and carries
 * no framework (the adapter's worker entry re-exports the core's, tree-shaken to it).
 */
export function builtWorkerProblems(
    assets: readonly { readonly name: string; readonly code: string }[],
    framework: Framework = "react",
): string[] {
    const workers = assets.filter((asset) =>
        /^paint-worker-.*\.js$/.test(asset.name),
    );
    if (workers.length !== 1) {
        return [
            `the build has ${workers.length} worker chunks (paint-worker-*.js), not 1`,
        ];
    }
    const [worker] = workers as [{ name: string; code: string }];
    return [
        ...(worker.code.includes("addEventListener")
            ? []
            : [`${worker.name}: the worker listens to no message`]),
        ...(new RegExp(framework, "i").test(worker.code)
            ? [`${worker.name}: the worker chunk carries ${framework}`]
            : []),
    ];
}

/** The schema files the core publishes, by the paths an app reads them at. */
export const SCHEMA_EXPORTS = [
    "@fragiola/charts/schema/chart.json",
    "@fragiola/charts/schema/commands.json",
] as const;

/**
 * What is wrong with the installed core's schema files, resolved as a module of `from` does (the
 * adapter's install: the core is its dependency): each is JSON, the document schema describes
 * `version: 1` and the command list names commands with their two schemas.
 */
export function schemaExportProblems(
    read: (specifier: string) => unknown,
): string[] {
    const problems: string[] = [];
    const [chartPath, commandsPath] = SCHEMA_EXPORTS;
    let chart: unknown;
    let commands: unknown;
    try {
        chart = read(chartPath);
        commands = read(commandsPath);
    } catch (error) {
        return [`a schema file cannot be read: ${String(error)}`];
    }
    const version = (
        chart as { properties?: { version?: { const?: unknown } } } | null
    )?.properties?.version?.const;
    if (version !== 1) {
        problems.push(`${chartPath}: not the schema of a version 1 document`);
    }
    const listed =
        Array.isArray(commands) &&
        commands.length > 0 &&
        commands.every(
            (command: unknown) =>
                typeof command === "object" &&
                command !== null &&
                "name" in command &&
                "payloadSchema" in command &&
                "resultSchema" in command,
        );
    if (!listed) {
        problems.push(
            `${commandsPath}: not a list of commands with their schemas`,
        );
    }
    return problems;
}

/** Fails when the app's build has not emitted its worker as a chunk of its own (`builtWorkerProblems`). */
function checkBuiltWorker(app: string, framework: Framework): void {
    const assets = join(app, "dist", "assets");
    const problems = builtWorkerProblems(
        readdirSync(assets).map((name) => ({
            name,
            code: name.endsWith(".js")
                ? readFileSync(join(assets, name), "utf8")
                : "",
        })),
        framework,
    );
    if (problems.length > 0) throw new Error(problems.join("\n"));
    console.log("check-package: the build emits the worker as its own chunk");
}

/**
 * The React smoke test: the scratch Vite + React app installs the React tarball, typechecks,
 * builds (its worker a chunk of its own) and loads its dev server.
 */
async function reactSmoke(
    app: string,
    tarballs: { core: string; adapter: string },
): Promise<void> {
    writeReactSmokeApp(app, tarballs.core, tarballs.adapter);
    run("pnpm", ["install", "--no-frozen-lockfile"], app);
    run("pnpm", ["exec", "tsc", "--noEmit"], app);
    run("pnpm", ["exec", "vite", "build"], app);
    checkBuiltWorker(app, "react");
    // the core is the adapter's dependency: its schema files are read from there
    // (its real path: pnpm links the package from its store, where its dependencies are)
    const fromAdapter = createRequire(
        realpathSync(
            join(app, "node_modules/@fragiola/charts-react/package.json"),
        ),
    );
    const schemaProblems = schemaExportProblems((specifier) =>
        fromAdapter(specifier),
    );
    if (schemaProblems.length > 0) throw new Error(schemaProblems.join("\n"));
    console.log("check-package: the schema files are read by their paths");
    await loadThroughDevServer(app, "/src/main.tsx");
}

// Everything from the Vue package, the core included: a Vue app installs that one only. A line
// chart in SVG with its axes, tooltip, legend, keyboard parts and data table, a composable's
// control, and a control outside the root through a chart ref; the same data on a canvas (with its
// crosshair), with WebGL and in a worker, from the three opt-in painter entries, with tick labels
// and the root's format from the format entry. The worker is the app's own script
// (src/paint-worker.ts), started the way a bundler understands. Render functions: the app needs no
// SFC compiler.
const VUE_SMOKE_MAIN = `import {
    Chart,
    type ChartDocument,
    createChartData,
    createChartModel,
    type SeriesDescriptor,
    type Tick,
    useChartHover,
    useChartLegendItem,
    useChartRef,
} from "@fragiola/charts-vue";
import { type CanvasPainter, ChartCanvas, ChartCrosshairCanvas } from "@fragiola/charts-vue/canvas";
import { useChartExport } from "@fragiola/charts-vue/export";
import { ChartAxisTickLabels, chartFormat, formatNumberTicks } from "@fragiola/charts-vue/format";
import { ChartWebgl } from "@fragiola/charts-vue/webgl";
import { ChartWorkerCanvas } from "@fragiola/charts-vue/worker";
import { createApp, defineComponent, h } from "vue";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
        { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
    ],
};
const data = createChartData();
const x = Float64Array.from({ length: 200 }, (_, index) => index);
data.set("a", { x, y: x.map((value) => Math.sin(value / 10)) });
data.set("b", { x, y: x.map((value) => Math.cos(value / 10)) }, { sorted: false });
const model = createChartModel(DOCUMENT);
const format = chartFormat({ locale: "en" });
const startWorker = () =>
    new Worker(new URL("./paint-worker.ts", import.meta.url), { type: "module" });
let painter: CanvasPainter | null = null;

const LegendItem = defineComponent({
    props: { seriesId: { type: String, required: true } },
    setup(props) {
        const item = useChartLegendItem(() => props.seriesId);
        return () =>
            h("button", { type: "button", ...item.props.value }, [
                item.state.value.hidden ? "show " : "hide ",
                props.seriesId,
            ]);
    },
});
const Readout = defineComponent({
    setup() {
        const hover = useChartHover();
        return () => h("output", hover.value?.target ? String(hover.value.target.index) : "");
    },
});
const Exports = defineComponent({
    setup() {
        const exports = useChartExport();
        const run = async () => {
            const [svg, png] = await Promise.all([exports.svg(), exports.png({ pixelRatio: 2 })]);
            console.log(svg.length, png.size, exports.csv().length);
        };
        return () => h("button", { type: "button", onClick: run }, "Export");
    },
});
const App = defineComponent({
    setup() {
        const chart = useChartRef();
        return () => [
            h(
                Chart.Root,
                { model, data, format, chartRef: chart, insets: { start: 40, bottom: 24 }, style: { height: "240px" } },
                () => [
                    h(ChartCanvas, { kind: "scatter", painterRef: (made: CanvasPainter | null) => (painter = made) }),
                    h(Chart.Plot, { "aria-label": "Two series" }, () => [
                        h(Chart.Gridlines, { axisId: "y" }),
                        h(Chart.Series),
                        h(Chart.Axis, { axisId: "x" }, () => [
                            h(Chart.AxisLine),
                            h(Chart.AxisTicks, null, {
                                default: ({ tick }: { tick: Tick }) => [
                                    h(Chart.AxisTick, { tick }, () => [h("text", formatNumberTicks([tick.value])[0])]),
                                ],
                            }),
                        ]),
                        h(Chart.Axis, { axisId: "y" }, () => [h(ChartAxisTickLabels, { locale: "en" })]),
                        h(Chart.Crosshair),
                        h(Chart.FocusIndicator),
                    ]),
                    h(ChartCrosshairCanvas, { lines: "both" }),
                    h(Chart.Tooltip),
                    h(Chart.Legend, null, {
                        default: ({ series }: { series: SeriesDescriptor }) => [h(LegendItem, { seriesId: series.id })],
                    }),
                    h(Chart.LiveRegion, { format: (announcement: { kind: string }) => announcement.kind }),
                    h(Chart.DataTable, { rowHeight: 24, caption: "Two series", style: { height: "120px" } }),
                    h(Readout),
                    h(Exports),
                ],
            ),
            h(Chart.Root, { document: DOCUMENT, data, style: { height: "240px" } }, () => [
                h(ChartWebgl),
                h(Chart.Plot, { "aria-label": "WebGL" }),
            ]),
            h(Chart.Root, { document: DOCUMENT, data, style: { height: "240px" } }, () => [
                h(ChartWorkerCanvas, { worker: startWorker }),
                h(Chart.Plot, { "aria-label": "Worker" }),
            ]),
            h("button", { type: "button", onClick: () => chart.value?.model.run("viewport.reset", {}) }, "Reset"),
            h("button", { type: "button", onClick: () => painter?.run("refresh-tokens") }, "Refresh"),
        ];
    },
});
createApp(App).mount("#root");
`;

// The app's worker script: the worker side of the worker painter, from the one package the app
// installs. In a build it is a chunk of its own, with no Vue in it.
const VUE_SMOKE_WORKER = `import { serveWorkerPainter } from "@fragiola/charts-vue/worker";

serveWorkerPainter(self, {
    now: () => performance.now(),
});
`;

/**
 * A scratch Vite + Vue app in `dir` that depends on the Vue tarball only, as the React one does. Its
 * versions are the Vue package's pins; render functions need no Vite plugin.
 */
function writeVueSmokeApp(dir: string, core: string, vue: string): void {
    const version = (name: string) => smokeVersion("packages/vue", name);
    const manifest = {
        name: "charts-smoke-vue",
        private: true,
        type: "module",
        dependencies: {
            "@fragiola/charts-vue": `file:${vue}`,
            vue: version("vue"),
        },
        devDependencies: {
            typescript: version("typescript"),
            vite: version("vite"),
        },
    };
    writeFileSync(
        join(dir, "package.json"),
        `${JSON.stringify(manifest, null, 4)}\n`,
    );
    writeFileSync(
        join(dir, "pnpm-workspace.yaml"),
        `overrides:\n  "@fragiola/charts": "file:${core}"\n`,
    );
    writeFileSync(
        join(dir, "index.html"),
        `<!doctype html>\n<html lang="en">\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.ts"></script>\n</body>\n</html>\n`,
    );
    const tsconfig = {
        compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM", "DOM.Iterable"],
            module: "ESNext",
            moduleResolution: "bundler",
            strict: true,
            noUncheckedIndexedAccess: true,
            verbatimModuleSyntax: true,
            noEmit: true,
            types: [],
        },
        include: ["src"],
    };
    writeFileSync(
        join(dir, "tsconfig.json"),
        `${JSON.stringify(tsconfig, null, 4)}\n`,
    );
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/main.ts"), VUE_SMOKE_MAIN);
    writeFileSync(join(dir, "src/paint-worker.ts"), VUE_SMOKE_WORKER);
}

/**
 * The Vue smoke test: the scratch Vite + Vue app installs the Vue tarball, typechecks, builds (its
 * worker a chunk of its own) and loads its dev server; the core's schema files are read from the
 * adapter's install.
 */
async function vueSmoke(
    app: string,
    tarballs: { core: string; adapter: string },
): Promise<void> {
    writeVueSmokeApp(app, tarballs.core, tarballs.adapter);
    run("pnpm", ["install", "--no-frozen-lockfile"], app);
    run("pnpm", ["exec", "tsc", "--noEmit"], app);
    run("pnpm", ["exec", "vite", "build"], app);
    checkBuiltWorker(app, "vue");
    const fromAdapter = createRequire(
        realpathSync(
            join(app, "node_modules/@fragiola/charts-vue/package.json"),
        ),
    );
    const schemaProblems = schemaExportProblems((specifier) =>
        fromAdapter(specifier),
    );
    if (schemaProblems.length > 0) throw new Error(schemaProblems.join("\n"));
    await loadThroughDevServer(app, "/src/main.ts");
}

// The Angular package only, the core's names included: an Angular app installs that one only. One
// standalone component with the parts on its own elements, from Flow's Angular smoke (fragiola/flow,
// scripts/check-package.ts), same author and licence: a typed model, a line chart in SVG with its
// axes, crosshair, tooltip, legend, keyboard parts and data table, \`[(hiddenSeries)]\`, a chart
// ref and a selector outside the root, an injection function; the same data on a canvas (with its
// crosshair), with WebGL and in a worker, from the three opt-in painter entries, with tick labels
// and the root's format from the format entry. The worker is the app's own script
// (src/paint-worker.ts), started the way a bundler understands. Bootstrapped zoneless, checked by
// ngc (strict templates).
const ANGULAR_SMOKE_MAIN = `import {
    Component,
    provideZonelessChangeDetection,
    signal,
    viewChild,
} from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import {
    CHART,
    type ChartDocument,
    type ChartState,
    type ChartTypes,
    createChartData,
    createChartModel,
    injectChartHover,
    injectChartRef,
    injectChartSelector,
} from "@fragiola/charts-angular";
import { ChartCanvas, ChartCrosshairCanvas } from "@fragiola/charts-angular/canvas";
import { injectChartExport } from "@fragiola/charts-angular/export";
import { ChartAxisTickLabels, chartFormat, formatNumberTicks } from "@fragiola/charts-angular/format";
import { ChartWebgl } from "@fragiola/charts-angular/webgl";
import { ChartWorkerCanvas } from "@fragiola/charts-angular/worker";

interface Types extends ChartTypes {
    seriesId: "a" | "b";
    axisId: "x" | "y";
}

const DOCUMENT: ChartDocument<Types> = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
        { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
    ],
};
const data = createChartData<Types>();
const x = Float64Array.from({ length: 200 }, (_, index) => index);
data.set("a", { x, y: x.map((value) => Math.sin(value / 10)) });
data.set("b", { x, y: x.map((value) => Math.cos(value / 10)) }, { sorted: false });

@Component({
    selector: "app-readout",
    template: "<output>{{ hover()?.target?.index ?? '' }}</output>",
})
class Readout {
    readonly hover = injectChartHover<Types>();
}

@Component({
    selector: "app-exports",
    template: '<button type="button" (click)="run()">Export</button>',
})
class Exports {
    readonly exports = injectChartExport<Types>();
    async run(): Promise<void> {
        const [svg, png] = await Promise.all([this.exports.svg(), this.exports.png({ pixelRatio: 2 })]);
        console.log(svg.length, png.size, this.exports.csv().length);
    }
}

const zoomed = (state: ChartState<Types>) => Object.keys(state.viewport).length > 0;

@Component({
    selector: "app-root",
    imports: [CHART, Readout, Exports, ChartCanvas, ChartCrosshairCanvas, ChartAxisTickLabels, ChartWebgl, ChartWorkerCanvas],
    template: \`
        <button type="button" [disabled]="!isZoomed()" (click)="chart.current?.model?.run('viewport.reset', {})">Reset</button>
        <button type="button" (click)="canvas()?.painter()?.run('refresh-tokens')">Refresh</button>
        <div chartRoot [model]="model" [data]="data" [format]="format" [chartRef]="chart" [insets]="{ start: 40, bottom: 24 }"
            [(hiddenSeries)]="hidden" style="height: 240px">
            <canvas chartCanvas kind="scatter"></canvas>
            <svg chartPlot aria-label="Two series">
                <svg:g chartGridlines axisId="y" />
                <svg:g chartSeries>
                    <ng-template chartSeriesTemplate let-series>
                        @if (series.kind === "line") {
                            <svg:path chartLine class="line" />
                        }
                    </ng-template>
                </svg:g>
                <svg:g chartAxis axisId="x">
                    <svg:line chartAxisLine />
                    <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                        <svg:text chartAxisTickLabel>{{ label(tick.value) }}</svg:text>
                    </svg:g>
                </svg:g>
                <svg:g chartAxis axisId="y"><svg:g chartAxisTickLabels locale="en" /></svg:g>
                <svg:g chartCrosshair />
                <svg:circle chartFocusIndicator />
            </svg>
            <canvas chartCrosshairCanvas lines="both"></canvas>
            <div chartTooltip #tooltip="chartTooltip">{{ tooltip.state()?.target?.index }}</div>
            <ul chartLegend>
                <li *chartLegendTemplate="let series">
                    <button [chartLegendItem]="series.id">{{ hidden().includes(series.id) ? "show" : "hide" }} {{ series.id }}</button>
                </li>
            </ul>
            <div chartLiveRegion [format]="say"></div>
            <div chartDataTable [rowHeight]="24" caption="Two series" style="height: 120px"></div>
            <app-readout />
            <app-exports />
        </div>
        <div chartRoot [document]="document" [data]="data" style="height: 240px">
            <canvas chartWebgl></canvas>
            <svg chartPlot aria-label="WebGL"></svg>
        </div>
        <div chartRoot [document]="document" [data]="data" style="height: 240px">
            <canvas *chartWorkerCanvas="startWorker"></canvas>
            <svg chartPlot aria-label="Worker"></svg>
        </div>
    \`,
})
class App {
    readonly model = createChartModel<Types>(DOCUMENT);
    readonly document = DOCUMENT;
    readonly data = data;
    readonly format = chartFormat({ locale: "en" });
    readonly chart = injectChartRef<Types>();
    readonly isZoomed = injectChartSelector(zoomed, { chart: this.chart });
    readonly hidden = signal<readonly Types["seriesId"][]>([]);
    readonly canvas = viewChild(ChartCanvas);
    readonly say = (announcement: { kind: string }) => announcement.kind;
    readonly label = (value: number) => formatNumberTicks([value])[0];
    readonly startWorker = () =>
        new Worker(new URL("./paint-worker.ts", import.meta.url), { type: "module" });
}

bootstrapApplication(App, {
    providers: [provideZonelessChangeDetection()],
}).catch((error: unknown) => console.error(error));
`;

// The app's worker script: the worker side of the worker painter, from the one package the app
// installs. In a build it is a chunk of its own, with no Angular in it.
const ANGULAR_SMOKE_WORKER = `import { serveWorkerPainter } from "@fragiola/charts-angular/worker";

serveWorkerPainter(self, {
    now: () => performance.now(),
});
`;

/**
 * A scratch Vite + Angular app in `dir` (@analogjs/vite-plugin-angular) that depends on the
 * Angular tarball only (the core tarball comes as its dependency), on the Angular tools and the
 * TypeScript 6.0 its pins name (the Angular package's devDependencies). From Flow's
 * (fragiola/flow, scripts/check-package.ts), same author and licence.
 */
function writeAngularSmokeApp(
    dir: string,
    core: string,
    angular: string,
): void {
    const version = (name: string) => smokeVersion("packages/angular", name);
    const manifest = {
        name: "charts-smoke-angular",
        private: true,
        type: "module",
        dependencies: {
            "@angular/common": version("@angular/common"),
            "@angular/compiler": version("@angular/compiler"),
            "@angular/core": version("@angular/core"),
            "@angular/platform-browser": version("@angular/platform-browser"),
            "@fragiola/charts-angular": `file:${angular}`,
            rxjs: version("rxjs"),
        },
        devDependencies: {
            "@analogjs/vite-plugin-angular": version(
                "@analogjs/vite-plugin-angular",
            ),
            "@angular/build": version("@angular/build"),
            "@angular/compiler-cli": version("@angular/compiler-cli"),
            typescript: version("typescript"),
            vite: version("vite"),
        },
    };
    writeFileSync(
        join(dir, "package.json"),
        `${JSON.stringify(manifest, null, 4)}\n`,
    );
    // the core tarball for the version the Angular tarball pins; the Analog plugin's TypeScript is
    // the app's (6.0), and @angular/build's native helpers keep their prebuilt binaries
    writeFileSync(
        join(dir, "pnpm-workspace.yaml"),
        [
            "overrides:",
            `  "@fragiola/charts": "file:${core}"`,
            "packageExtensions:",
            '  "@analogjs/vite-plugin-angular":',
            "    peerDependencies:",
            '      typescript: "*"',
            "allowBuilds:",
            "  esbuild: true",
            '  "@parcel/watcher": false',
            "  lmdb: false",
            "  msgpackr-extract: false",
            "",
        ].join("\n"),
    );
    writeFileSync(
        join(dir, "vite.config.js"),
        `import angular from "@analogjs/vite-plugin-angular";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [angular({ tsconfig: "tsconfig.json" })] });\n`,
    );
    writeFileSync(
        join(dir, "index.html"),
        `<!doctype html>\n<html lang="en">\n<body>\n<app-root></app-root>\n<script type="module" src="/src/main.ts"></script>\n</body>\n</html>\n`,
    );
    // strict, strict templates, with the published declarations checked too (no skipLibCheck)
    const tsconfig = {
        compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM", "DOM.Iterable"],
            module: "ESNext",
            moduleResolution: "bundler",
            strict: true,
            noUncheckedIndexedAccess: true,
            verbatimModuleSyntax: true,
            useDefineForClassFields: false,
            types: [],
        },
        angularCompilerOptions: {
            strictTemplates: true,
            strictInjectionParameters: true,
            strictInputAccessModifiers: true,
        },
        include: ["src"],
    };
    writeFileSync(
        join(dir, "tsconfig.json"),
        `${JSON.stringify(tsconfig, null, 4)}\n`,
    );
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/main.ts"), ANGULAR_SMOKE_MAIN);
    writeFileSync(join(dir, "src/paint-worker.ts"), ANGULAR_SMOKE_WORKER);
}

/**
 * The Angular smoke test: the scratch Vite + Angular app installs the Angular tarball, typechecks
 * (ngc, strict templates), builds (its worker a chunk of its own) and loads its dev server; the
 * core's schema files are read from the adapter's install.
 */
async function angularSmoke(
    app: string,
    tarballs: { core: string; adapter: string },
): Promise<void> {
    writeAngularSmokeApp(app, tarballs.core, tarballs.adapter);
    run("pnpm", ["install", "--no-frozen-lockfile"], app);
    run("pnpm", ["exec", "ngc", "-p", "tsconfig.json", "--noEmit"], app);
    run("pnpm", ["exec", "vite", "build"], app);
    checkBuiltWorker(app, "angular");
    const fromAdapter = createRequire(
        realpathSync(
            join(app, "node_modules/@fragiola/charts-angular/package.json"),
        ),
    );
    const schemaProblems = schemaExportProblems((specifier) =>
        fromAdapter(specifier),
    );
    if (schemaProblems.length > 0) throw new Error(schemaProblems.join("\n"));
    await loadThroughDevServer(app, "/src/main.ts");
}

// The Svelte package only, the core's names included: a Svelte app installs that one only. A typed
// chart (`typedChart`) in SVG with its axes, crosshair, tooltip, legend, keyboard parts and data
// table (`bind:sort`), from a model of the app's; `bind:hiddenSeries`, a chart ref and a selector
// outside the root, runes inside it, a part's `render` snippet and a collection part's `children`
// snippet; the same data on a canvas (with its crosshair, `bind:painter`), with WebGL and in a
// worker, from the three opt-in painter entries, with tick labels and the root's format from the
// format entry. The worker is the app's own script (src/paint-worker.ts), started the way a
// bundler understands. Checked by svelte-check, warnings failing it.
const SVELTE_SMOKE_MAIN = `import { mount } from "svelte";
import App from "./app.svelte";

const root = document.getElementById("root");
if (root) mount(App, { target: root });
`;

const SVELTE_SMOKE_READOUT = `<script lang="ts">
    import { useChartHover, useChartLegendItem } from "@fragiola/charts-svelte";

    let { seriesId }: { seriesId: string } = $props();
    const hover = useChartHover();
    const item = useChartLegendItem(() => seriesId);
</script>

<button type="button" {...item.props}>{item.state.hidden ? "show" : "hide"} {seriesId}</button>
<output>{hover.current?.target ? hover.current.target.index : ""}</output>
`;

const SVELTE_SMOKE_EXPORTS = `<script lang="ts">
    import { useChartExport } from "@fragiola/charts-svelte/export";

    const exports = useChartExport();
    const run = async () => {
        const [svg, png] = await Promise.all([exports.svg(), exports.png({ pixelRatio: 2 })]);
        console.log(svg.length, png.size, exports.csv().length);
    };
</script>

<button type="button" onclick={run}>Export</button>
`;

const SVELTE_SMOKE_APP = `<script lang="ts">
    import {
        type ChartDocument,
        type ChartState,
        createChartData,
        createChartModel,
        type ChartTableSort,
        typedChart,
        useChartRef,
        useChartSelector,
    } from "@fragiola/charts-svelte";
    import { type CanvasPainter, ChartCanvas, ChartCrosshairCanvas } from "@fragiola/charts-svelte/canvas";
    import { ChartAxisTickLabels, chartFormat } from "@fragiola/charts-svelte/format";
    import { ChartWebgl } from "@fragiola/charts-svelte/webgl";
    import { ChartWorkerCanvas } from "@fragiola/charts-svelte/worker";
    import Exports from "./exports.svelte";
    import Readout from "./readout.svelte";

    type Types = { seriesId: "a" | "b"; axisId: "x" | "y" };
    const Chart = typedChart<Types>();
    const DOCUMENT: ChartDocument<Types> = {
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "linear" },
            { id: "y", dimension: "y", scale: "linear", nice: true },
        ],
        series: [
            { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
            { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
        ],
    };
    const data = createChartData<Types>();
    const x = Float64Array.from({ length: 200 }, (_, index) => index);
    data.set("a", { x, y: x.map((value) => Math.sin(value / 10)) });
    data.set("b", { x, y: x.map((value) => Math.cos(value / 10)) }, { sorted: false });
    const model = createChartModel<Types>(DOCUMENT);

    const format = chartFormat({ locale: "en" });
    const startWorker = () =>
        new Worker(new URL("./paint-worker.ts", import.meta.url), { type: "module" });

    let hiddenSeries: readonly ("a" | "b")[] = $state([]);
    let sort: ChartTableSort<Types> | undefined = $state();
    let painter: CanvasPainter | null = $state(null);
    const chart = useChartRef<Types>();
    const zoomed = useChartSelector(
        (state: ChartState<Types>) => Object.keys(state.viewport).length > 0,
        { chart },
    );
</script>

<Chart.Root {model} {data} {format} bind:hiddenSeries chartRef={chart} insets={{ start: 40, bottom: 24 }} style="height: 240px">
    <ChartCanvas kind="scatter" bind:painter />
    <Chart.Plot aria-label="Two series">
        <Chart.Gridlines axisId="y" />
        <Chart.Series>
            {#snippet children(series)}
                {#if series.kind === "line"}
                    <Chart.Line class="line">
                        {#snippet render({ props, state })}
                            <path {...props} data-kind={state.kind} />
                        {/snippet}
                    </Chart.Line>
                {:else}
                    <Chart.Points />
                {/if}
            {/snippet}
        </Chart.Series>
        <Chart.Axis axisId="x" />
        <Chart.Axis axisId="y">
            <ChartAxisTickLabels locale="en" />
        </Chart.Axis>
        <Chart.Crosshair />
        <Chart.FocusIndicator />
    </Chart.Plot>
    <ChartCrosshairCanvas lines="both" />
    <Chart.Tooltip>
        {#snippet children(target)}{target.index}{/snippet}
    </Chart.Tooltip>
    <Chart.Legend>
        {#snippet children(series)}<Readout seriesId={series.id} />{/snippet}
    </Chart.Legend>
    <Chart.LiveRegion format={(announcement) => announcement.kind} />
    <Chart.DataTable rowHeight={24} caption="Two series" style="height: 120px" bind:sort />
    <Exports />
</Chart.Root>
<Chart.Root document={DOCUMENT} {data} style="height: 240px">
    <ChartWebgl />
    <Chart.Plot aria-label="WebGL" />
</Chart.Root>
<Chart.Root document={DOCUMENT} {data} style="height: 240px">
    <ChartWorkerCanvas worker={startWorker} />
    <Chart.Plot aria-label="Worker" />
</Chart.Root>
<p>{hiddenSeries.length} hidden, sorted {sort?.direction ?? "by x"}</p>
<button type="button" disabled={!zoomed.current} onclick={() => chart.current?.model.run("viewport.reset", {})}>Reset</button>
<button type="button" onclick={() => painter?.run("refresh-tokens")}>Refresh</button>
`;

// The app's worker script: the worker side of the worker painter, from the one package the app
// installs. In a build it is a chunk of its own, with no Svelte in it.
const SVELTE_SMOKE_WORKER = `import { serveWorkerPainter } from "@fragiola/charts-svelte/worker";

serveWorkerPainter(self, {
    now: () => performance.now(),
});
`;

/**
 * A scratch Vite + Svelte 5 app in `dir` that depends on the Svelte tarball only (the core tarball
 * comes as its dependency). Its versions are the Svelte package's pins: svelte, its Vite plugin,
 * svelte-check and the TypeScript 6 it runs on.
 */
function writeSvelteSmokeApp(dir: string, core: string, svelte: string): void {
    const version = (name: string) => smokeVersion("packages/svelte", name);
    const manifest = {
        name: "charts-smoke-svelte",
        private: true,
        type: "module",
        dependencies: {
            "@fragiola/charts-svelte": `file:${svelte}`,
            svelte: version("svelte"),
        },
        devDependencies: {
            "@sveltejs/vite-plugin-svelte": version(
                "@sveltejs/vite-plugin-svelte",
            ),
            "svelte-check": version("svelte-check"),
            typescript: version("typescript"),
            vite: version("vite"),
        },
    };
    writeFileSync(
        join(dir, "package.json"),
        `${JSON.stringify(manifest, null, 4)}\n`,
    );
    writeFileSync(
        join(dir, "pnpm-workspace.yaml"),
        `overrides:\n  "@fragiola/charts": "file:${core}"\n`,
    );
    // the worker is bundled on its own, with `worker.plugins`: its import of the `/worker` entry
    // reaches `ChartWorkerCanvas`'s `.svelte` file, which only the Svelte plugin parses (the
    // component is tree-shaken away: the chunk carries no Svelte)
    writeFileSync(
        join(dir, "vite.config.js"),
        `import { svelte } from "@sveltejs/vite-plugin-svelte";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [svelte()], worker: { plugins: () => [svelte()] } });\n`,
    );
    writeFileSync(
        join(dir, "index.html"),
        `<!doctype html>\n<html lang="en">\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.ts"></script>\n</body>\n</html>\n`,
    );
    // strict, with the published declarations checked too (no skipLibCheck)
    const tsconfig = {
        compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM", "DOM.Iterable"],
            module: "ESNext",
            moduleResolution: "bundler",
            strict: true,
            noUncheckedIndexedAccess: true,
            verbatimModuleSyntax: true,
            noEmit: true,
            types: [],
        },
        include: ["src/**/*.ts", "src/**/*.svelte"],
    };
    writeFileSync(
        join(dir, "tsconfig.json"),
        `${JSON.stringify(tsconfig, null, 4)}\n`,
    );
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/main.ts"), SVELTE_SMOKE_MAIN);
    writeFileSync(join(dir, "src/app.svelte"), SVELTE_SMOKE_APP);
    writeFileSync(join(dir, "src/readout.svelte"), SVELTE_SMOKE_READOUT);
    writeFileSync(join(dir, "src/exports.svelte"), SVELTE_SMOKE_EXPORTS);
    writeFileSync(join(dir, "src/paint-worker.ts"), SVELTE_SMOKE_WORKER);
}

/**
 * The Svelte smoke test: the scratch Vite + Svelte app installs the Svelte tarball, typechecks
 * (svelte-check, warnings failing it), builds (its worker a chunk of its own) and loads its dev
 * server; the core's schema files are read from the adapter's install.
 */
async function svelteSmoke(
    app: string,
    tarballs: { core: string; adapter: string },
): Promise<void> {
    writeSvelteSmokeApp(app, tarballs.core, tarballs.adapter);
    run("pnpm", ["install", "--no-frozen-lockfile"], app);
    run(
        "pnpm",
        [
            "exec",
            "svelte-check",
            "--tsconfig",
            "./tsconfig.json",
            "--fail-on-warnings",
        ],
        app,
    );
    run("pnpm", ["exec", "vite", "build"], app);
    checkBuiltWorker(app, "svelte");
    const fromAdapter = createRequire(
        realpathSync(
            join(app, "node_modules/@fragiola/charts-svelte/package.json"),
        ),
    );
    const schemaProblems = schemaExportProblems((specifier) =>
        fromAdapter(specifier),
    );
    if (schemaProblems.length > 0) throw new Error(schemaProblems.join("\n"));
    await loadThroughDevServer(app, "/src/main.ts");
}

/** Every adapter, one per package under packages/ but the core (`unlistedPackages` checks it). */
export const ADAPTERS: readonly AdapterCheck[] = [
    { dir: "react", framework: "react", smoke: reactSmoke },
    { dir: "vue", framework: "vue", smoke: vueSmoke },
    { dir: "angular", framework: "angular", smoke: angularSmoke },
    { dir: "svelte", framework: "svelte", smoke: svelteSmoke },
];

/** The packages/ directories that are neither the core nor an adapter of `adapters`. */
export function unlistedPackages(
    dirs: readonly string[],
    adapters: readonly Pick<AdapterCheck, "dir">[] = ADAPTERS,
): string[] {
    return dirs.filter(
        (dir) =>
            dir !== "core" && !adapters.some((adapter) => adapter.dir === dir),
    );
}

/**
 * Why an adapter's packed manifest does not pin the core at its exact version, or nothing: one
 * core per page, whatever the adapters a page loads.
 */
export function corePinProblem(
    adapter: { name: string; dependencies?: Record<string, string> },
    coreVersion: string,
): string | undefined {
    const pinned = adapter.dependencies?.["@fragiola/charts"];
    return pinned === coreVersion
        ? undefined
        : `${adapter.name} depends on the core at "${pinned}", not at ${coreVersion}`;
}

/** A tarball's `package.json`. */
function packedManifest(tarball: string): {
    name: string;
    version: string;
    dependencies?: Record<string, string>;
} {
    return JSON.parse(
        execFileSync("tar", ["-xOzf", tarball, "package/package.json"], {
            encoding: "utf8",
        }),
    );
}

/** Whether `packages/<name>` is a private workspace. */
function isPrivate(name: string): boolean {
    const manifest = JSON.parse(
        readFileSync(join(root, "packages", name, "package.json"), "utf8"),
    ) as { private?: boolean };
    return manifest.private === true;
}

/** The name of `packages/<name>/package.json` (`@fragiola/…`). */
function packageName(name: string): string {
    const manifest = JSON.parse(
        readFileSync(join(root, "packages", name, "package.json"), "utf8"),
    ) as { name: string };
    return manifest.name;
}

/**
 * A tarball for each of `packages/*`, by directory name: the one in `given` (`--tarballs`) when
 * there is one, else `pnpm pack` into `packs`. A given tarball of no package of the repo throws.
 */
function tarballsFor(
    names: string[],
    packs: string,
    given: string | undefined,
): Map<string, string> {
    const byPackage = new Map<string, string>();
    if (given !== undefined) {
        const found = findTarballs(resolve(given));
        if (found.length === 0) {
            throw new Error(`--tarballs: no .tgz file under ${given}`);
        }
        for (const tarball of found) {
            byPackage.set(packedManifest(tarball).name, tarball);
        }
    }
    const tarballs = new Map<string, string>();
    for (const name of names) {
        const manifestName = packageName(name);
        const tarball = byPackage.get(manifestName);
        byPackage.delete(manifestName);
        console.log(
            `check-package: ${manifestName} from ${tarball ?? "pnpm pack"}`,
        );
        tarballs.set(name, tarball ?? pack(name, packs));
    }
    if (byPackage.size > 0) {
        throw new Error(
            `--tarballs: no package of the repo is ${[...byPackage.keys()].join(", ")}`,
        );
    }
    return tarballs;
}

async function main(): Promise<void> {
    const given = tarballsOption(process.argv.slice(2));
    const scratch = scratchRoot();
    mkdirSync(scratch, { recursive: true });
    const packs = mkdtempSync(join(scratch, "pack-"));
    const apps: string[] = [];
    try {
        const names = readdirSync(join(root, "packages"), {
            withFileTypes: true,
        })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
            // a private workspace is never published: nothing to check
            .filter((name) => !isPrivate(name));
        const unlisted = unlistedPackages(names);
        if (unlisted.length > 0) {
            throw new Error(
                `packages/${unlisted.join(", packages/")}: not the core and not in ADAPTERS (scripts/check-package.ts)`,
            );
        }
        const tarballs = tarballsFor(names, packs, given);
        const problems = [...tarballs].flatMap(([name, tarball]) =>
            lint(name, tarball, scratch),
        );
        if (problems.length > 0) {
            throw new Error(
                `The packed exports are wrong:\n${problems.join("\n")}`,
            );
        }
        const core = tarballs.get("core");
        if (core === undefined) throw new Error("packages/core is expected");
        const coreVersion = packedManifest(core).version;
        for (const adapter of ADAPTERS) {
            const tarball = tarballs.get(adapter.dir);
            if (tarball === undefined) {
                throw new Error(`packages/${adapter.dir} is expected`);
            }
            const problem = corePinProblem(
                packedManifest(tarball),
                coreVersion,
            );
            if (problem) throw new Error(problem);
            const app = mkdtempSync(join(scratch, `smoke-${adapter.dir}-`));
            apps.push(app);
            await adapter.smoke(app, { core, adapter: tarball });
            console.log(`check-package: ${adapter.dir}: the smoke app passes`);
        }
        console.log("check-package: every package can be published");
    } finally {
        for (const dir of [packs, ...apps]) {
            rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
        }
    }
}

// only when run, not when a test imports it
if (import.meta.main) {
    await main();
}
