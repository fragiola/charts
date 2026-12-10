// From Pivot Table (fragiola/pivot-table, site/tests/e2e-suites.test.ts), same author and licence
// (itself from Query Builder's and Calendar's).
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
    changedPaths,
    e2eSuites,
    examplesFrameworks,
    needOf,
} from "../../scripts/e2e-suites.ts";

// the examples apps the repository has: React's, Vue's and Angular's (an adapter added later brings
// its own)
const EXAMPLES = ["react", "vue", "angular", "svelte"];
const ALL = { playground: true, examples: EXAMPLES };
const NONE = { playground: false, examples: [] };

// CI's `changes` job runs scripts/e2e-suites.ts against the pull request's base.
describe("the E2E suites a change runs", () => {
    it("runs none for docs only", () => {
        expect(
            e2eSuites(
                [
                    "site/docs/getting-started/first-chart.mdx",
                    "AGENTS.md",
                    "README.md",
                    "docs/decisions.md",
                    "packages/core/README.md",
                ],
                EXAMPLES,
            ),
        ).toEqual(NONE);
    });

    it("runs the playground and React's examples for React", () => {
        expect(
            e2eSuites(
                [
                    "packages/react/src/components/chart-root.tsx",
                    "examples/react/src/examples/basic-line/index.tsx",
                ],
                EXAMPLES,
            ),
        ).toEqual({ playground: true, examples: ["react"] });
    });

    it("runs only Vue's examples for Vue: the playground is React's", () => {
        expect(needOf("packages/react/src/index.ts")).toEqual({
            playground: true,
            framework: "react",
        });
        expect(needOf("packages/vue/src/index.ts")).toEqual({
            playground: false,
            framework: "vue",
        });
        expect(
            e2eSuites(
                [
                    "packages/vue/src/components/chart-root.ts",
                    "examples/vue/src/examples/basic-line/index.vue",
                ],
                EXAMPLES,
            ),
        ).toEqual({ playground: false, examples: ["vue"] });
        expect(
            e2eSuites(
                ["packages/vue/src/index.ts", "packages/react/src/index.ts"],
                EXAMPLES,
            ),
        ).toEqual({ playground: true, examples: ["react", "vue"] });
    });

    it("runs only Angular's examples for Angular", () => {
        expect(needOf("packages/angular/src/index.ts")).toEqual({
            playground: false,
            framework: "angular",
        });
        expect(
            e2eSuites(
                [
                    "packages/angular/src/components/chart-root.ts",
                    "examples/angular/src/examples/basic-line/index.ts",
                ],
                EXAMPLES,
            ),
        ).toEqual({ playground: false, examples: ["angular"] });
        expect(
            e2eSuites(
                ["packages/angular/src/index.ts", "packages/vue/src/index.ts"],
                EXAMPLES,
            ),
        ).toEqual({ playground: false, examples: ["vue", "angular"] });
    });

    it("runs only Svelte's examples for Svelte", () => {
        expect(needOf("packages/svelte/src/index.ts")).toEqual({
            playground: false,
            framework: "svelte",
        });
        expect(
            e2eSuites(
                [
                    "packages/svelte/src/components/chart-root.svelte",
                    "examples/svelte/src/examples/basic-line/index.svelte",
                ],
                EXAMPLES,
            ),
        ).toEqual({ playground: false, examples: ["svelte"] });
    });

    it("runs every suite for an unknown path, or anything else that is not known to be safe", () => {
        for (const path of [
            "packages/core/src/scales/linear.ts",
            "packages/datasets/src/index.ts",
            "examples/shared/e2e/smoke.spec.ts",
            "apps/playground/src/app.tsx",
            "apps/perf/src/main.ts",
            "pnpm-lock.yaml",
            "package.json",
            "biome.json",
            ".github/workflows/ci.yml",
            "scripts/e2e-suites.ts",
            "site/export.ts",
            "some/new/folder/file.txt",
        ]) {
            expect(needOf(path), path).toBe("all");
            expect(
                e2eSuites(["packages/react/src/index.ts", path], EXAMPLES),
                path,
            ).toEqual(ALL);
        }
    });

    it("runs none for no change", () => {
        expect(e2eSuites([], EXAMPLES)).toEqual(NONE);
    });

    it("finds the examples apps with a Playwright config, and none in a missing folder", () => {
        // examples/shared has no config: every app runs its specs
        expect(examplesFrameworks()).toEqual([
            "angular",
            "react",
            "svelte",
            "vue",
        ]);
        expect(examplesFrameworks(join(tmpdir(), "no-such-examples"))).toEqual(
            [],
        );
    });
});

describe("the changed paths of a diff", () => {
    let repo: string | undefined;
    afterEach(() => {
        if (repo) rmSync(repo, { recursive: true, force: true });
        repo = undefined;
    });

    const git = (cwd: string, ...args: string[]) =>
        execFileSync(
            "git",
            [
                "-c",
                "user.name=test",
                "-c",
                "user.email=test@example.com",
                "-c",
                "commit.gpgsign=false",
                ...args,
            ],
            { cwd, encoding: "utf8" },
        );

    it("lists a renamed file under both its paths (`--no-renames`)", () => {
        const dir = mkdtempSync(join(tmpdir(), "charts-e2e-suites-"));
        repo = dir;
        git(dir, "init", "--quiet");
        mkdirSync(join(dir, "packages/core/src/scales"), { recursive: true });
        writeFileSync(
            join(dir, "packages/core/src/scales/ticks.ts"),
            "export const ticks = 1;\n".repeat(20),
        );
        git(dir, "add", ".");
        git(dir, "commit", "--quiet", "-m", "first");
        mkdirSync(join(dir, "packages/react/src/utils"), { recursive: true });
        git(
            dir,
            "mv",
            "packages/core/src/scales/ticks.ts",
            "packages/react/src/utils/ticks.ts",
        );
        git(dir, "commit", "--quiet", "-m", "move");

        const paths = changedPaths("HEAD^1", dir);
        expect(paths.sort()).toEqual([
            "packages/core/src/scales/ticks.ts",
            "packages/react/src/utils/ticks.ts",
        ]);
        // the old path is the core's: the move runs every suite, not React's only
        expect(e2eSuites(paths, EXAMPLES)).toEqual(ALL);
    });
});
