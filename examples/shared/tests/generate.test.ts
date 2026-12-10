// From Pivot Table (fragiola/pivot-table, examples/shared/tests/generate.test.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { describe, expect, it } from "vitest";
import { loadersSource } from "../scripts/generate.ts";
import type { ExampleMeta } from "../src/meta-types.ts";

const meta: ExampleMeta = {
    title: "T",
    description: "D",
    category: "data",
    order: 1,
    features: [],
    layout: "flow",
};
const entry = {
    slug: "live-feed",
    meta,
    files: [],
    registry: [],
    packages: [],
};

// The loaders file is text for the framework app: it imports each example by its folder.
describe("the loader generator", () => {
    it("imports a React example by its folder (index.tsx)", () => {
        const source = loadersSource("react", [entry]);
        expect(source).toContain('import type { ComponentType } from "react";');
        expect(source).toContain('import("../examples/live-feed")');
        expect(source).toContain('layout: "flow"');
    });

    it("imports a Vue example by its single-file component (index.vue)", () => {
        const source = loadersSource("vue", [entry]);
        expect(source).toContain('import type { Component } from "vue";');
        expect(source).toContain('import("../examples/live-feed/index.vue")');
    });

    it("imports an Angular example by its entry module (index.ts)", () => {
        const source = loadersSource("angular", [entry]);
        expect(source).toContain('import type { Type } from "@angular/core";');
        expect(source).toContain('import("../examples/live-feed/index")');
    });

    it("imports a Svelte example by its component (index.svelte)", () => {
        const source = loadersSource("svelte", [entry]);
        expect(source).toContain('import type { Component } from "svelte";');
        expect(source).toContain(
            'import("../examples/live-feed/index.svelte")',
        );
    });
});
