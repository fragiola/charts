import { describe, expect, it } from "vitest";
import {
    ADAPTERS,
    builtWorkerProblems,
    corePinProblem,
    exportProblems,
    publishedExportsProblems,
    scratchRoot,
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
        expect(exportProblems({ ".": "./src/index.ts" })).toEqual([
            'exports["."]: "./src/index.ts" is not in dist',
        ]);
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

    it("lists React as the only adapter, and refuses a package that is neither", () => {
        expect(ADAPTERS.map((adapter) => adapter.dir)).toEqual(["react"]);
        expect(unlistedPackages(["core", "react"])).toEqual([]);
        expect(unlistedPackages(["core", "react", "vue"])).toEqual(["vue"]);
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
    });
});
