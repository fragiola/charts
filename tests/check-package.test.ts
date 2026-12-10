import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
    ADAPTERS,
    builtWorkerProblems,
    corePinProblem,
    exportProblems,
    findTarballs,
    publishedExportsProblems,
    SCHEMA_EXPORTS,
    schemaExportProblems,
    scratchRoot,
    svelteAttwProblems,
    tarballsOption,
    unlistedPackages,
} from "../scripts/check-package.ts";

// `pnpm check:package` runs scripts/check-package.ts over the packed tarballs; its rules are
// functions, tested here on what they must refuse.
describe("the package check", () => {
    it("keeps its scratch directories out of /tmp, under the cache unless moved", () => {
        expect(scratchRoot({}, "/home/someone")).toBe(
            "/home/someone/.cache/fragiola-charts/check-package",
        );
        expect(scratchRoot({ CHECK_PACKAGE_DIR: "/mnt/big" }, "/home/x")).toBe(
            "/mnt/big",
        );
    });

    it("refuses a published condition or target that is not dist-only ESM", () => {
        const entry = {
            types: "./dist/index.d.ts",
            import: "./dist/index.js",
            default: "./dist/index.js",
        };
        const files = new Set(["./dist/index.d.ts", "./dist/index.js"]);
        expect(
            exportProblems(
                { ".": entry, "./package.json": "./package.json" },
                files,
            ),
        ).toEqual([]);
        expect(
            exportProblems({ ".": { ...entry, require: "./dist/index.cjs" } }),
        ).toHaveLength(1);
        // the Svelte package's components, under the condition Svelte's tooling reads
        expect(
            exportProblems(
                { ".": { ...entry, svelte: "./dist/index.js" } },
                files,
            ),
        ).toEqual([]);
        expect(exportProblems({ ".": "./src/index.ts" })).toEqual([
            'exports["."]: "./src/index.ts" is not in dist',
        ]);
        // a published schema file is JSON beside `dist`
        expect(
            exportProblems(
                { "./schema/chart.json": "./schema/chart.json" },
                new Set(["./schema/chart.json"]),
            ),
        ).toEqual([]);
        expect(
            exportProblems(
                { "./schema/chart.json": "./schema/chart.json" },
                files,
            ),
        ).toEqual([
            'exports["./schema/chart.json"]: "./schema/chart.json" is not in the tarball',
        ]);
        expect(exportProblems({ "./x": "./schema/chart.ts" })).toHaveLength(1);
        expect(
            exportProblems({ "./canvas": "./dist/canvas.js" }, files),
        ).toEqual([
            'exports["./canvas"]: "./dist/canvas.js" is not in the tarball',
        ]);
    });

    it("wants the published exports to be the repo's without the source condition", () => {
        const published = { ".": { types: "./dist/index.d.ts" } };
        expect(
            publishedExportsProblems(
                {
                    ".": {
                        "@fragiola/source": "./src/index.ts",
                        types: "./dist/index.d.ts",
                    },
                },
                published,
            ),
        ).toEqual([]);
        expect(
            publishedExportsProblems(
                { ".": { types: "./dist/other.d.ts" } },
                published,
            ),
        ).toHaveLength(1);
    });

    it("lists the React, Vue, Angular and Svelte adapters, and refuses a package that is neither", () => {
        expect(ADAPTERS.map((adapter) => adapter.dir)).toEqual([
            "react",
            "vue",
            "angular",
            "svelte",
        ]);
        expect(
            unlistedPackages(["core", "react", "vue", "angular", "svelte"]),
        ).toEqual([]);
        expect(unlistedPackages(["core", "react", "solid"])).toEqual(["solid"]);
    });

    it("accepts of attw, for a Svelte package, only a .svelte import node16 cannot resolve", () => {
        const svelteImport = {
            kind: "InternalResolutionError",
            moduleSpecifier: "./components/chart-root.svelte",
            resolutionOption: "node16",
        };
        expect(svelteAttwProblems([svelteImport])).toEqual([]);
        // what the esm-only profile ignores stays ignored
        expect(
            svelteAttwProblems([
                { kind: "NoResolution", resolutionKind: "node10" },
                { kind: "CJSResolvesToESM", resolutionKind: "node16-cjs" },
            ]),
        ).toEqual([]);
        const kept = [
            { ...svelteImport, resolutionOption: "bundler" },
            { ...svelteImport, moduleSpecifier: "./utils/render.js" },
            { kind: "NoResolution", resolutionKind: "node16-esm" },
            { kind: "FalseCJS", resolutionKind: "bundler" },
        ];
        expect(svelteAttwProblems(kept)).toEqual(kept);
    });

    it("wants an adapter to pin the core at its exact version", () => {
        const adapter = (version: string) => ({
            name: "@fragiola/charts-react",
            dependencies: { "@fragiola/charts": version },
        });
        expect(corePinProblem(adapter("1.2.3"), "1.2.3")).toBeUndefined();
        expect(corePinProblem(adapter("^1.2.3"), "1.2.3")).toContain("^1.2.3");
        expect(corePinProblem(adapter("workspace:*"), "1.2.3")).toBeDefined();
    });

    it("wants the consumer's build to emit the worker alone, without React", () => {
        const worker = (code: string) => ({
            name: "paint-worker-abc123.js",
            code,
        });
        const serving = 'self.addEventListener("message",()=>{});';
        expect(
            builtWorkerProblems([
                { name: "index-abc.js", code: "react" },
                worker(serving),
            ]),
        ).toEqual([]);
        expect(
            builtWorkerProblems([{ name: "index-abc.js", code: "" }]),
        ).toHaveLength(1);
        expect(builtWorkerProblems([worker("")])).toHaveLength(1);
        expect(
            builtWorkerProblems([worker(`${serving}import"react";`)]),
        ).toHaveLength(1);
        // a Vue app's worker: no Vue in it
        expect(builtWorkerProblems([worker(serving)], "vue")).toEqual([]);
        expect(
            builtWorkerProblems([worker(`${serving}import"vue";`)], "vue"),
        ).toHaveLength(1);
    });

    it("reads the core's schema files by their package paths", () => {
        const [chart, commands] = SCHEMA_EXPORTS;
        const files: Record<string, unknown> = {
            [chart]: { properties: { version: { const: 1 } } },
            [commands]: [{ name: "a.b", payloadSchema: {}, resultSchema: {} }],
        };
        const read = (from: Record<string, unknown>) => (specifier: string) => {
            if (!(specifier in from)) throw new Error(`no ${specifier}`);
            return from[specifier];
        };
        expect(schemaExportProblems(read(files))).toEqual([]);
        expect(
            schemaExportProblems(read({ [chart]: files[chart] })),
        ).toHaveLength(1);
        expect(
            schemaExportProblems(read({ ...files, [chart]: {} })),
        ).toHaveLength(1);
        expect(
            schemaExportProblems(read({ ...files, [commands]: [] })),
        ).toHaveLength(1);
        expect(
            schemaExportProblems(
                read({ ...files, [commands]: [{ name: "a" }] }),
            ),
        ).toHaveLength(1);
    });

    it("reads --tarballs <dir>, and refuses any other argument", () => {
        expect(tarballsOption([])).toBeUndefined();
        expect(tarballsOption(["--tarballs", "out"])).toBe("out");
        expect(tarballsOption(["--tarballs=out"])).toBe("out");
        expect(() => tarballsOption(["--tarballs"])).toThrow();
        expect(() => tarballsOption(["--tarballs", "--other"])).toThrow();
        expect(() => tarballsOption(["--tarballs="])).toThrow();
        expect(() => tarballsOption(["out"])).toThrow();
    });

    it("finds the tarballs at any depth of the --tarballs directory", () => {
        mkdirSync(scratchRoot(), { recursive: true });
        const dir = mkdtempSync(join(scratchRoot(), "find-"));
        try {
            mkdirSync(join(dir, "nested"));
            writeFileSync(join(dir, "b.tgz"), "");
            writeFileSync(join(dir, "nested", "a.tgz"), "");
            writeFileSync(join(dir, "notes.txt"), "");
            expect(findTarballs(dir)).toEqual([
                join(dir, "b.tgz"),
                join(dir, "nested", "a.tgz"),
            ]);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
