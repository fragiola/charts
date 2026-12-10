// The adapter ships no colour (AGENTS.md rules 4 and 10; Epic #22, Issue #21): nothing in its
// source names one, and nothing it renders carries one. Every part is styled by the app through
// `data-*`, so a contrast theme (`forced-colors: active`) maps each of them to a system colour.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { chartFormat } from "../src/format.ts";
import { Chart, type ChartContextValue } from "../src/index.ts";
import {
    BARS,
    Capture,
    createData,
    fakeHost,
    LINES,
} from "./fixtures/chart.tsx";

afterEach(cleanup);

const SOURCE = join(import.meta.dirname, "../src");

function files(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? files(join(directory, entry.name))
            : /\.tsx?$/.test(entry.name)
              ? [join(directory, entry.name)]
              : [],
    );
}

/** A file's code: comments left out (they explain colours; they set none). */
function code(path: string): string {
    return readFileSync(path, "utf-8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

// the CSS named colours an adapter could plausibly write, the keywords and the system colours
const NAMES = [
    "black",
    "white",
    "red",
    "green",
    "blue",
    "gray",
    "grey",
    "silver",
    "orange",
    "yellow",
    "purple",
    "pink",
    "brown",
    "cyan",
    "magenta",
    "teal",
    "navy",
    "maroon",
    "olive",
    "lime",
    "aqua",
    "fuchsia",
    "currentcolor",
    "transparent",
    // (`Canvas` and `Mark` are left out: they are also an element's and a part's name)
    "canvastext",
    "linktext",
    "visitedtext",
    "activetext",
    "buttonface",
    "buttontext",
    "buttonborder",
    "field",
    "fieldtext",
    "highlight",
    "highlighttext",
    "selecteditem",
    "selecteditemtext",
    "marktext",
    "graytext",
    "accentcolor",
    "accentcolortext",
];

const COLOURS: readonly RegExp[] = [
    // #rgb, #rgba, #rrggbb, #rrggbbaa, as a value
    /["'`\s:(]#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/i,
    // colour functions
    /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i,
    // a named colour, a keyword or a system colour as a string
    new RegExp(`["'\`](?:${NAMES.join("|")})["'\`]`, "i"),
    // a property or an attribute that takes a colour, given a value
    /\b(?:color|backgroundColor|background|borderColor|outlineColor|stroke|stopColor|floodColor|caretColor|accentColor|fillStyle|strokeStyle|shadowColor)\s*[:=]\s*["'`{]/,
];

describe("the adapter ships no colour", () => {
    it("names none in its source: no value, function, keyword or system colour", () => {
        const found: string[] = [];
        const sources = files(SOURCE);
        expect(sources.length).toBeGreaterThan(50);
        for (const path of sources) {
            code(path)
                .split("\n")
                .forEach((line, index) => {
                    if (COLOURS.some((pattern) => pattern.test(line))) {
                        found.push(
                            `${path.slice(SOURCE.length + 1)}:${index + 1}: ${line.trim()}`,
                        );
                    }
                });
        }
        expect(found).toEqual([]);
        // the one paint attribute it writes is structure: a line and a rule are not filled
        const fills = sources.flatMap((path) =>
            [
                ...code(path).matchAll(/\bfill\s*[:=]\s*["'`]([^"'`]*)["'`]/g),
            ].map(([, value]) => value),
        );
        expect(fills).toEqual(["none", "none"]);
    });

    it("renders none: no paint attribute and no colour in a style, on any part", () => {
        const into: { current: ChartContextValue | null } = { current: null };
        const lines = render(
            <Chart.Root
                document={{
                    ...LINES,
                    series: [
                        { id: "a", kind: "area", xAxisId: "x", yAxisId: "y" },
                        {
                            id: "b",
                            kind: "scatter",
                            xAxisId: "x",
                            yAxisId: "y",
                        },
                    ],
                }}
                data={createData()}
                host={fakeHost()}
                format={chartFormat({ locale: "en-US" })}
                announce={() => "said"}
            >
                <Chart.Plot>
                    <Chart.Gridlines axisId="y" />
                    <Chart.Series />
                    <Chart.Series kind="scatter">
                        {() => <Chart.Points shape="diamond" />}
                    </Chart.Series>
                    <Chart.Axis axisId="x" />
                    <Chart.Axis axisId="y" />
                    <Chart.Crosshair scope="axis" />
                    <Chart.Brush />
                    <Chart.BrushHandle edge="start" />
                    <Chart.BrushHandle edge="end" />
                    <Chart.SelectedPoints />
                    <Chart.FocusIndicator />
                </Chart.Plot>
                <Chart.Tooltip />
                <Chart.Legend />
                <Chart.Empty />
                <Chart.DataTable rowHeight={20} caption="Points" />
                <Capture into={into} />
            </Chart.Root>,
        );
        const bars = render(
            <Chart.Root document={BARS} data={createData()} host={fakeHost()}>
                <Chart.Plot>
                    <Chart.Series />
                    <Chart.FocusIndicator />
                </Chart.Plot>
                <Chart.Legend />
            </Chart.Root>,
        );
        act(() => {
            const chart = into.current;
            chart?.model.run("brush.set", {
                ranges: [{ axisId: "x", range: [200_000, 400_000] }],
            });
            chart?.model.run("selection.set", {
                points: [{ seriesId: "a", index: 500 }],
            });
            chart?.model.run("point.focus", { seriesId: "a", index: 10 });
            chart?.engine.run("hover-at", { x: 500, y: 190 });
        });
        const PAINT = [
            "stroke",
            "color",
            "stop-color",
            "flood-color",
            "lighting-color",
            "bgcolor",
            "class",
        ];
        const STYLED =
            /color|fill|stroke|background|border|shadow|outline|opacity|filter/i;
        const found: string[] = [];
        let parts = 0;
        for (const { container } of [lines, bars]) {
            for (const element of container.querySelectorAll("*")) {
                parts++;
                const part = element.getAttribute("data-charts-part");
                for (const name of PAINT) {
                    if (element.hasAttribute(name))
                        found.push(`${part}@${name}`);
                }
                const fill = element.getAttribute("fill");
                if (fill !== null && !(part === "line" && fill === "none")) {
                    found.push(`${part}@fill=${fill}`);
                }
                const { style } = element as HTMLElement;
                for (let i = 0; i < style.length; i++) {
                    const property = style.item(i);
                    if (STYLED.test(property)) {
                        found.push(`${part}{${property}}`);
                    }
                }
            }
        }
        expect(parts).toBeGreaterThan(100);
        expect(found).toEqual([]);
        // every element is reachable by a `data-*` selector: its part's name
        for (const { container } of [lines, bars]) {
            expect(
                [...container.querySelectorAll("*")].filter(
                    (element) =>
                        !element.hasAttribute("data-charts-part") &&
                        !element.closest("[data-charts-part]"),
                ),
            ).toEqual([]);
        }
        // the series' cue beside colour is data on the marks
        expect(
            lines.container
                .querySelector('path[data-charts-part="point"]')
                ?.getAttribute("data-shape"),
        ).toBe("diamond");
        expect(
            lines.container.querySelectorAll("[data-series-index]").length,
        ).toBeGreaterThan(3);
    });
});
