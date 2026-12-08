import { defineConfig } from "vitest/config";

// The repository's own tests (scripts, CI guards, the playground manifest) run as the "repo"
// project; every workspace that has tests brings its own vitest config, picked up by the globs
// (a config file, never a folder: `apps/playground/e2e` holds Playwright's `*.test.ts`).
export default defineConfig({
    test: {
        projects: [
            {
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
