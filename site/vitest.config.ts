import vue from "@vitejs/plugin-vue";
import { defaultServerConditions } from "vite";
import { defineProject } from "vitest/config";
import { withSourceCondition } from "../scripts/source-condition.ts";

export default defineProject({
    // the pages' Vue modules compile as in an app (tests/snippets.test.ts renders them)
    plugins: [vue()],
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
