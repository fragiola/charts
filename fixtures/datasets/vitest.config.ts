import { defineProject } from "vitest/config";

export default defineProject({
    test: {
        name: "datasets",
        environment: "node",
        include: ["tests/**/*.test.ts"],
    },
});
