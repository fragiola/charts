// From Pivot Table (fragiola/pivot-table, examples/shared/tests/e2e-available.test.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { describe, expect, it } from "vitest";
import {
    COMPLETE_FRAMEWORKS,
    embedBase,
    frameworkOf,
    skipOrFail,
    skipReason,
} from "../e2e/available.ts";

// The shared e2e suite runs against every framework's embed; a spec that opens an example the
// framework does not have is skipped with this reason, unless the framework ships every example
// (e2e/helpers.ts).
describe("the e2e suite's framework", () => {
    it("comes from EXAMPLES_FRAMEWORK, and a missing or unknown one throws", () => {
        expect(frameworkOf("react")).toBe("react");
        expect(frameworkOf("vue")).toBe("vue");
        expect(frameworkOf("angular")).toBe("angular");
        expect(frameworkOf("svelte")).toBe("svelte");
        expect(() => frameworkOf(undefined)).toThrow(/EXAMPLES_FRAMEWORK/);
        expect(() => frameworkOf("solid")).toThrow(
            /one of react, vue, angular, svelte/,
        );
    });

    it("mounts the framework's embed under its own base", () => {
        expect(embedBase("react")).toBe("/charts/embed/react/");
        expect(embedBase("vue")).toBe("/charts/embed/vue/");
        expect(embedBase("angular")).toBe("/charts/embed/angular/");
        expect(embedBase("svelte")).toBe("/charts/embed/svelte/");
    });
});

describe("a spec's examples", () => {
    const available = ["basic-line", "stacked-bars"];

    it("run when the framework has every one", () => {
        expect(skipReason("react", available, ["basic-line"])).toBeUndefined();
        expect(skipReason("react", available, [])).toBeUndefined();
    });

    it("skip, naming the missing ones, when it lacks some", () => {
        expect(
            skipReason("react", available, [
                "stacked-bars",
                "live-feed",
                "candles",
            ]),
        ).toBe("react has no live-feed, candles example");
    });
});

describe("a complete framework", () => {
    const available = ["basic-line"];

    it("is React, Vue and Angular: each ships every example", () => {
        expect(COMPLETE_FRAMEWORKS).toEqual([
            "react",
            "vue",
            "angular",
            "svelte",
        ]);
    });

    it("fails a spec whose example it lacks, instead of skipping it", () => {
        expect(() => skipOrFail("react", available, ["stacked-bars"])).toThrow(
            /react has no stacked-bars example, but every react example is required/,
        );
        expect(skipOrFail("react", available, ["basic-line"])).toBeUndefined();
    });
});
