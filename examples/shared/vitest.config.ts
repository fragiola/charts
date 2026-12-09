// From Pivot Table (fragiola/pivot-table, examples/shared/vitest.config.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        name: "examples-shared",
        environment: "node",
        include: ["tests/**/*.test.ts"],
    },
});
