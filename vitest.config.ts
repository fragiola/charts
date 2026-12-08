import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        // the packages, the apps and examples (from the adapters' Epics), and the site (the
        // repository's script tests)
        projects: ["packages/*", "apps/*", "examples/*", "site"],
    },
});
