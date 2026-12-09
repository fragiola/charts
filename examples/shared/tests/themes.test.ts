// From Pivot Table (fragiola/pivot-table, examples/shared/tests/themes.test.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEMES } from "../src/themes/themes";
import { blend, contrast, oklchToSrgb, parseOklch, type RGB } from "./color";

// The theme contract (guidelines docs/site.md#examples): every palette of every theme declares the six
// roles, every theme declares the same palettes and shape tokens, text
// meets WCAG AA on the surfaces it is drawn on, and a theme only sets values:
// it styles no markup, so everything an example looks like is in its own code.

const DIR = join(import.meta.dirname, "../src/themes");
const ROLES = ["base", "soft", "line", "contrast", "accent", "ring"] as const;
/** The series colours a theme gives, by index. */
const SERIES = [1, 2, 3, 4, 5, 6].map((index) => `series-${index}-color`);
/** The cues beside colour a theme gives its series, by index. */
const DASHES = [1, 2, 3, 4, 5, 6].map((index) => `series-${index}-dash`);
const SHAPES = [1, 2, 3, 4, 5, 6].map((index) => `series-${index}-point-shape`);
const TOKENS = [
    "font",
    "size",
    "radius",
    // read by the canvas painter from its element (token mode) and by the SVG parts' classes
    "line-width",
    "point-size",
    "point-shape",
    "unselected-opacity",
    "point-radius",
    "grid-width",
    "grid-dash",
    "axis-width",
    "crosshair-width",
    "crosshair-dash",
    "bar-radius",
    "bar-opacity",
    "tooltip-radius",
    "tooltip-px",
    "tooltip-py",
    "tooltip-shadow",
    "legend-radius",
    "swatch-radius",
    "focus-width",
    "motion",
    // the series colours by index, a colour per theme on every palette
    ...SERIES,
    // the series' cue beside colour: a dash per index (`none` outside forced colours)
    ...DASHES,
    // a shape per index, set under forced colours only (the chart's `point-shape` otherwise)
    ...SHAPES,
    // per palette: they read the palette the element sits in
    "grid",
    "axis",
    "label",
    "crosshair",
];
/** The theme's own colours (not shapes), set on its selector. */
const COLOURS = [...SERIES, "tooltip-shadow"];
const NEUTRAL = ["surface", "raised"];

type Palettes = Map<string, Map<string, string>>;

function parse(name: string): { palettes: Palettes; tokens: Set<string> } {
    const css = readFileSync(join(DIR, `${name}.css`), "utf-8");
    const palettes: Palettes = new Map();
    const block = new RegExp(
        String.raw`:root \[data-example-theme="${name}"\] \.palette-([a-z-]+),[^{]*\{([^}]*)\}`,
        "g",
    );
    for (const [, palette, body] of css.matchAll(block)) {
        const roles = new Map<string, string>();
        for (const [, role, value] of (body ?? "").matchAll(
            /--palette-([a-z]+):\s*([^;]+);/g,
        )) {
            roles.set(role ?? "", value ?? "");
        }
        palettes.set(palette ?? "", roles);
    }
    const tokens = new Set(
        [...css.matchAll(/--charts-([a-z0-9-]+):/g)].map(
            ([, token]) => token ?? "",
        ),
    );
    return { palettes, tokens };
}

/** Every rule of a theme file: its selectors and the properties it declares. */
function rules(name: string): { selectors: string[]; properties: string[] }[] {
    const css = readFileSync(join(DIR, `${name}.css`), "utf-8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        // the forced-colours block holds rules like the others: its wrapper is not a rule
        .replace(/@media \(forced-colors: active\) \{/, "")
        .replace(/\}\s*$/, "");
    return [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, head, body]) => ({
        selectors: (head ?? "")
            .split(",")
            .map((s) => s.trim().replace(/\s+/g, " ")),
        properties: (body ?? "")
            .split(";")
            .map((declaration) => declaration.split(":")[0]?.trim() ?? "")
            .filter(Boolean),
    }));
}

function color(roles: Map<string, string>, role: string): RGB {
    return oklchToSrgb(parseOklch(roles.get(role) ?? ""));
}

const parsed = THEMES.map((theme) => ({ theme, ...parse(theme.name) }));
const reference = parsed[0];

describe.each(parsed)("theme $theme.name", ({ theme, palettes, tokens }) => {
    it("only sets values: custom properties on the theme and on its palettes", () => {
        const scope = `[data-example-theme="${theme.name}"]`;
        const allowed = [
            scope,
            new RegExp(
                String.raw`^:root \[data-example-theme="${theme.name}"\] ?(\.palette-[a-z-]+|\[class\*="palette-"\])$`,
            ),
        ];
        for (const rule of rules(theme.name)) {
            for (const selector of rule.selectors) {
                expect(
                    allowed.some((pattern) =>
                        typeof pattern === "string"
                            ? pattern === selector
                            : pattern.test(selector),
                    ),
                    selector,
                ).toBe(true);
            }
            for (const property of rule.properties) {
                expect(
                    property.startsWith("--") || property === "color-scheme",
                    `${rule.selectors[0]}: ${property}`,
                ).toBe(true);
            }
        }
    });

    it("declares the same palettes as the others", () => {
        expect([...palettes.keys()].sort()).toEqual(
            [...(reference?.palettes.keys() ?? [])].sort(),
        );
        expect(palettes.size).toBeGreaterThanOrEqual(7);
    });

    it("declares all six roles in every palette", () => {
        for (const [palette, roles] of palettes) {
            expect([...roles.keys()].sort(), palette).toEqual(
                [...ROLES].sort(),
            );
        }
    });

    it("declares every shape token", () => {
        expect([...tokens].sort()).toEqual([...TOKENS].sort());
    });

    it("draws contrast text on base at AA (4.5:1) in every palette", () => {
        for (const [palette, roles] of palettes) {
            const ratio = contrast(
                color(roles, "contrast"),
                color(roles, "base"),
            );
            expect(
                ratio,
                `${palette}: contrast on base`,
            ).toBeGreaterThanOrEqual(4.5);
        }
    });

    it("draws every series colour at 3:1 on the neutral surfaces (WCAG 1.4.11)", () => {
        const own = values(theme.name);
        for (const palette of NEUTRAL) {
            const roles = palettes.get(palette);
            expect(roles, palette).toBeDefined();
            if (!roles) continue;
            const bg = color(roles, "base");
            for (const token of SERIES) {
                const mark = oklchToSrgb(parseOklch(own.get(token) ?? ""));
                expect(
                    contrast(mark, bg),
                    `${token} on ${palette}`,
                ).toBeGreaterThanOrEqual(3);
            }
        }
    });

    it("draws secondary text and tick labels (accent/85) at AA on the neutral surfaces", () => {
        for (const palette of NEUTRAL) {
            const roles = palettes.get(palette);
            expect(roles, palette).toBeDefined();
            if (!roles) continue;
            for (const background of ["base", "soft"]) {
                const bg = color(roles, background);
                const text = blend(color(roles, "accent"), bg, 0.85);
                expect(
                    contrast(text, bg),
                    `${palette}: accent/85 on ${background}`,
                ).toBeGreaterThanOrEqual(4.5);
            }
        }
    });
});

/** The values a theme sets on its own selector (not on its palettes). */
function values(name: string): Map<string, string> {
    const css = readFileSync(join(DIR, `${name}.css`), "utf-8");
    const body =
        css.match(
            new RegExp(
                String.raw`\n\[data-example-theme="${name}"\] \{([^}]*)\}`,
            ),
        )?.[1] ?? "";
    return new Map(
        [...body.matchAll(/--charts-([a-z0-9-]+):\s*([^;]+);/g)].map(
            ([, token, value]) => [token ?? "", (value ?? "").trim()],
        ),
    );
}

/** The values a theme sets under forced colours, by token. */
function forced(name: string): Map<string, string> {
    const css = readFileSync(join(DIR, `${name}.css`), "utf-8");
    const body = css.split("@media (forced-colors: active) {")[1] ?? "";
    return new Map(
        [...body.matchAll(/--charts-([a-z0-9-]+):\s*([^;]+);/g)].map(
            ([, token, value]) => [token ?? "", (value ?? "").trim()],
        ),
    );
}

/** CSS system colours: the ones a contrast theme sets. */
const SYSTEM = [
    "CanvasText",
    "LinkText",
    "VisitedText",
    "ActiveText",
    "Highlight",
    "ButtonText",
    "GrayText",
];

describe("the five themes", () => {
    it("map every colour a chart draws to a system colour under forced colours", () => {
        for (const theme of THEMES) {
            const mapped = forced(theme.name);
            const colours = [...SERIES, "grid", "axis", "label", "crosshair"];
            expect([...mapped.keys()].sort(), theme.name).toEqual(
                [...colours, ...DASHES, ...SHAPES, "point-size"].sort(),
            );
            for (const token of colours) {
                expect(SYSTEM, `${theme.name}: ${token}`).toContain(
                    mapped.get(token),
                );
            }
        }
    });

    // A contrast theme has four or five colours: six series cannot all differ by colour, so
    // under forced colours each gets a dash for its line and a shape for its points.
    it("give every series a cue beside colour under forced colours: its own dash, a known shape", () => {
        // the shapes the painters and `Chart.Point` draw (`POINT_SHAPES` of the core)
        const shapes = ["square", "circle", "diamond", "triangle", "cross"];
        for (const theme of THEMES) {
            const mapped = forced(theme.name);
            const dashes = DASHES.map((token) => mapped.get(token));
            expect(new Set(dashes).size, theme.name).toBe(DASHES.length);
            for (const dash of dashes) {
                expect(dash, theme.name).toMatch(/^(none|\d+( \d+)+)$/);
            }
            const cues = SHAPES.map((token, index) => {
                expect(shapes, `${theme.name}: ${token}`).toContain(
                    mapped.get(token),
                );
                return `${dashes[index]}|${mapped.get(token)}`;
            });
            expect(new Set(cues).size, theme.name).toBe(SHAPES.length);
            // at least as many shapes as a contrast theme has colours
            expect(new Set(SHAPES.map((token) => mapped.get(token))).size).toBe(
                shapes.length,
            );
            // a shape is read at a size: the points grow
            expect(Number(mapped.get("point-size"))).toBeGreaterThanOrEqual(6);
            // outside forced colours every line is solid: the cue is the contrast theme's
            const own = values(theme.name);
            for (const token of DASHES) {
                expect(own.get(token), `${theme.name}: ${token}`).toBe("none");
            }
        }
    });

    it("are light, dark, ide, paper and terminal, in Dockable's order", () => {
        expect(THEMES.map((theme) => theme.name)).toEqual([
            "light",
            "dark",
            "ide",
            "paper",
            "terminal",
        ]);
    });

    it("keep light's shapes in dark: only the colours change", () => {
        const shapes = (name: string) =>
            [...values(name)].filter(([token]) => !COLOURS.includes(token));
        expect(shapes("dark")).toEqual(shapes("light"));
    });

    // The examples show that the package is headless: a theme changes the chart's shape, not
    // only its colours.
    it.each(["ide", "paper", "terminal"])(
        "%s differs from light in shape, and in the charts' own shapes",
        (name) => {
            const light = values("light");
            const theme = values(name);
            for (const token of ["size", "radius", "line-width"]) {
                expect(theme.get(token), token).not.toBe(light.get(token));
            }
            expect(
                [
                    "grid-dash",
                    "point-shape",
                    "bar-radius",
                    "swatch-radius",
                ].filter((token) => theme.get(token) !== light.get(token))
                    .length,
            ).toBeGreaterThanOrEqual(2);
        },
    );

    it("label the tick text with the palette's secondary text colour", () => {
        for (const theme of THEMES) {
            const css = readFileSync(join(DIR, `${theme.name}.css`), "utf-8");
            expect(css, theme.name).toContain(
                "--charts-label: oklch(from var(--palette-accent) l c h / 0.85);",
            );
        }
    });
});
