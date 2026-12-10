// examples/vue/tests/vendored.test.ts for the Svelte app (from Pivot Table, fragiola/pivot-table, same
// author and licence, itself from Query Builder's and Calendar's).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The Fragiola UI theme (the palettes, the base stylesheet), `cn` and the class families
// (framework-neutral `tv` strings) are vendored into examples/react by its
// scripts/vendor-fragiola.ts; this app copies them, so the Svelte kit (src/components, Fragiola
// UI's pieces written in Svelte) wears the React kit's classes. A copy is the original with its first line
// (the vendoring header) replaced.

const here = join(import.meta.dirname, "..");
const react = join(here, "..", "react");

function listFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? listFiles(path) : [path];
    });
}

const FAMILIES = ["foundation"];

const COPIES = [
    ...listFiles(join(here, "src/styles")),
    join(here, "src/lib/cn.ts"),
    ...FAMILIES.map((name) => join(here, `src/components/families/${name}.ts`)),
];

/** The original of a copy: the same path. */
const originalOf = (file: string) => file;

/**
 * Each Svelte kit piece (a folder), its React original and the class strings (or family calls) it
 * must wear as React's does: compared with the whitespace collapsed, so a multi-line class template
 * matches.
 */
const KIT: [svelte: string, react: string, classes: string[]][] = [
    [
        "atoms/clickable",
        "atoms/clickable/index.tsx",
        [
            "foundation.focus()",
            "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-medium transition-colors duration-150 [&_svg:not([class*='size-'])]:size-icon",
            'solid: "bg-palette-base text-palette-contrast hover:bg-palette-base-hover"',
            'ghost: ["bg-transparent text-palette-accent", foundation.hover()]',
            "outline: [foundation.box(), foundation.hover()]",
            'md: "h-control px-4"',
            'square: "px-0 aspect-square"',
            "pointer-events-none opacity-50 **:pointer-events-none",
        ],
    ],
    [
        "ui/kbd",
        "ui/kbd.tsx",
        [
            "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1",
            "rounded-sm border border-palette-line bg-palette-soft px-1",
            "font-sans text-xs font-medium text-palette-accent select-none",
            "inline-flex items-center gap-1 font-sans",
        ],
    ],
    [
        "ui/segmented-control",
        "ui/segmented-control.tsx",
        [
            "rounded-[max(0px,calc(var(--radius-control)-2px))]",
            "relative isolate inline-flex min-h-control w-fit items-stretch gap-0.5 rounded-control p-0.5 data-[orientation=vertical]:flex-col",
            "absolute -z-10 inset-s-(--segment-indicator-inset-inline-start) top-(--segment-indicator-inset-block-start) w-(--segment-indicator-inline-size) h-(--segment-indicator-block-size) transition-[inset-inline-start,top,width,height] duration-200 ease-out motion-reduce:transition-none",
            "current:bg-transparent inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap px-3 text-sm text-palette-accent/85 select-none transition-colors duration-150 [&_svg:not([class*='size-'])]:size-icon",
        ],
    ],
];

const body = (source: string) => source.slice(source.indexOf("\n") + 1);

describe("the files copied from examples/react", () => {
    it.each(COPIES.map((file) => relative(here, file)))("%s", (file) => {
        const copy = readFileSync(join(here, file), "utf8");
        const original = readFileSync(join(react, originalOf(file)), "utf8");
        expect(copy.split("\n")[0]).toContain(
            `Copied from examples/react/${originalOf(file)}`,
        );
        expect(body(copy)).toBe(body(original));
    });

    it("cover every palette examples/react vendors", () => {
        const names = (dir: string) => readdirSync(dir).sort();
        expect(names(join(here, "src/styles/palettes"))).toEqual(
            names(join(react, "src/styles/palettes")),
        );
    });
});

describe("the Svelte kit", () => {
    const flat = (source: string) => source.replace(/\s+/g, " ");
    /** A React kit file, or a Svelte kit piece: every file of its folder. */
    const read = (root: string, path: string) => {
        const full = join(root, "src/components", path);
        const files = root === here ? listFiles(full) : [full];
        return flat(files.map((file) => readFileSync(file, "utf8")).join("\n"));
    };

    it.each(KIT)(
        "%s wears the classes of React's %s",
        (svelte, original, wanted) => {
            const mine = read(here, svelte);
            const theirs = read(react, original);
            for (const name of wanted) {
                expect(theirs, `${original}: ${name}`).toContain(name);
                expect(mine, `${svelte}: ${name}`).toContain(name);
            }
        },
    );

    it("keeps the React kit's data-slot names", () => {
        for (const [svelte, original] of KIT) {
            const mine = read(here, svelte);
            const theirs = read(react, original).matchAll(
                /data-slot="([a-z-]+)"/g,
            );
            for (const [, name] of theirs) {
                expect(mine, `${svelte}: data-slot ${name}`).toContain(
                    `"${name}"`,
                );
            }
        }
    });
});
