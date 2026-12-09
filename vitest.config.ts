import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";
import { withSourceCondition } from "./scripts/source-condition.ts";

// The repository's own tests (scripts, CI guards, the playground manifest) run as the "repo"
// project; every workspace that has tests brings its own vitest config, picked up by the globs
// (a config file, never a folder: `apps/playground/e2e` holds Playwright's `*.test.ts`).
export default defineConfig({
    test: {
        projects: [
            {
                // the packages from their sources, for the tests that load the playground's
                // scenarios (tests/playground-documents.test.ts): nothing is built first
                resolve: {
                    conditions: withSourceCondition(defaultClientConditions),
                },
                ssr: {
                    resolve: {
                        conditions: withSourceCondition(
                            defaultServerConditions,
                        ),
                    },
                },
                test: {
                    name: "repo",
                    include: ["tests/**/*.test.ts"],
                    environment: "node",
                },
            },
            "packages/*/vitest.config.ts",
            "fixtures/*/vitest.config.ts",
            "apps/*/vitest.config.ts",
            "examples/*/vitest.config.ts",
            // a glob, so the run starts before the site exists
            "site/vitest.config.*",
        ],
    },
});
