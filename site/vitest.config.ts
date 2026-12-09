import { defaultServerConditions } from "vite";
import { defineProject } from "vitest/config";
import { withSourceCondition } from "../scripts/source-condition.ts";

export default defineProject({
    // the packages from their sources: the pages' code runs against them (tests/snippets.test.ts)
    resolve: { conditions: withSourceCondition(defaultServerConditions) },
    ssr: {
        resolve: { conditions: withSourceCondition(defaultServerConditions) },
    },
    test: {
        name: "site",
        environment: "node",
        include: ["tests/**/*.test.ts"],
    },
});
