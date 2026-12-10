import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
    parseDash,
    readChartTokens,
    TOKEN_NAMES,
} from "../../src/canvas/read-chart-tokens.ts";
import { fakeStyle } from "../fixtures/fake-canvas.ts";

describe("readChartTokens", () => {
    it("reads each series' tokens, falling back to the chart's, then to the defaults", () => {
        const tokens = readChartTokens(
            fakeStyle({
                color: "rgb(1, 2, 3)",
                "--charts-line-width": "2",
                "--charts-series-a-color": " #ff0000 ",
                "--charts-series-a-point-size": "4",
                "--charts-series-b-point-shape": "circle",
                "--charts-unselected-opacity": "0.3",
            }),
            ["a", "b"],
        );
        expect(tokens.series.a).toEqual({
            color: "#ff0000",
            lineWidth: 2,
            pointSize: 4,
            pointShape: "square",
            dash: [],
            areaOpacity: 0.15,
            barOpacity: 1,
            barRadius: 0,
            cap: 0,
            valuePointSize: 0,
            basePointSize: 0,
        });
        expect(tokens.series.b).toEqual({
            color: "rgb(1, 2, 3)",
            lineWidth: 2,
            pointSize: 2,
            pointShape: "circle",
            dash: [],
            areaOpacity: 0.15,
            barOpacity: 1,
            barRadius: 0,
            // a rule draws no head and no cap unless its tokens ask for them
            cap: 0,
            valuePointSize: 0,
            basePointSize: 0,
        });
        expect(tokens.unselectedOpacity).toBe(0.3);
        expect(Object.isFrozen(tokens.series)).toBe(true);
    });

    it("reads the cues beside colour: a dash and a point shape per series, by id, by index or for the chart", () => {
        const tokens = readChartTokens(
            fakeStyle({
                "--charts-dash": "2 2",
                "--charts-point-shape": "diamond",
                "--charts-series-1-dash": "none",
                "--charts-series-2-dash": "6, 3",
                "--charts-series-2-point-shape": "triangle",
                "--charts-series-c-dash": "8 2 1 2",
                "--charts-series-c-point-shape": "cross",
                "--charts-series-4-point-shape": "star",
            }),
            ["a", "b", "c", "d"],
        );
        // `none` is a solid line, whatever the chart's dash
        expect(tokens.series.a?.dash).toEqual([]);
        expect(tokens.series.a?.pointShape).toBe("diamond");
        expect(tokens.series.b?.dash).toEqual([6, 3]);
        expect(tokens.series.b?.pointShape).toBe("triangle");
        expect(tokens.series.c?.dash).toEqual([8, 2, 1, 2]);
        expect(tokens.series.c?.pointShape).toBe("cross");
        expect(tokens.series.d?.dash).toEqual([2, 2]);
        // a shape the painters do not know is the default
        expect(tokens.series.d?.pointShape).toBe("square");
        expect(parseDash("0 0")).toEqual([]);
        expect(parseDash("dotted")).toEqual([]);
    });

    it("reads a rule's caps and heads, per series or for the chart", () => {
        const tokens = readChartTokens(
            fakeStyle({
                "--charts-cap": "8px",
                "--charts-base-point-size": "5",
                "--charts-series-2-cap": "0",
                "--charts-series-b-value-point-size": "6",
            }),
            ["a", "b"],
        );
        expect(tokens.series.a).toMatchObject({
            cap: 8,
            valuePointSize: 0,
            basePointSize: 5,
        });
        expect(tokens.series.b).toMatchObject({
            cap: 0,
            valuePointSize: 6,
            // a scatter's point size is not a rule's head
            pointSize: 2,
            basePointSize: 5,
        });
    });

    it("reads a bar's opacity and corner radius, per series or for the chart", () => {
        const tokens = readChartTokens(
            fakeStyle({
                "--charts-bar-opacity": "0.8",
                "--charts-bar-radius": "3px",
                "--charts-series-2-bar-opacity": "7",
                "--charts-series-b-bar-radius": "-1",
            }),
            ["a", "b"],
        );
        expect(tokens.series.a?.barOpacity).toBe(0.8);
        expect(tokens.series.a?.barRadius).toBe(3);
        // clamped
        expect(tokens.series.b?.barOpacity).toBe(1);
        expect(tokens.series.b?.barRadius).toBe(0);
    });

    it("ignores values that are not numbers, and clamps the unselected opacity", () => {
        const tokens = readChartTokens(
            fakeStyle({
                "--charts-line-width": "thick",
                "--charts-unselected-opacity": "3",
            }),
            ["a"],
        );
        expect(tokens.series.a?.lineWidth).toBe(1);
        expect(tokens.unselectedOpacity).toBe(1);
    });

    it("has no colour of its own: without a token, the canvas' `color`, as an SVG inherits it", () => {
        expect(
            readChartTokens(fakeStyle({ color: "rgb(1, 2, 3)" }), ["a"]).series
                .a?.color,
        ).toBe("rgb(1, 2, 3)");
        // a style that says nothing (a stand-in): the keyword a canvas resolves to that `color`
        expect(readChartTokens(fakeStyle({}), ["a"]).series.a?.color).toBe(
            "currentColor",
        );
    });

    it("no source file of the core holds a colour literal", () => {
        const src = join(import.meta.dirname, "../../src");
        const files = (dir: string): string[] =>
            readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
                entry.isDirectory()
                    ? files(join(dir, entry.name))
                    : [join(dir, entry.name)],
            );
        const found = files(src).flatMap((file) =>
            // the two sentinels a colour is told from a refusal with are not drawn
            file.endsWith("normalize-color.ts")
                ? []
                : readFileSync(file, "utf-8")
                      .split("\n")
                      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
                      .filter((line) =>
                          /["'`](#[0-9a-fA-F]{3,8}|black|white)["'`]/.test(
                              line,
                          ),
                      )
                      .map((line) => `${file}: ${line.trim()}`),
        );
        expect(found).toEqual([]);
    });

    it("reads a series' tokens by its index (from 1) when it has none by its id", () => {
        const tokens = readChartTokens(
            fakeStyle({
                "--charts-color": "gray",
                "--charts-series-1-color": "red",
                "--charts-series-2-color": "green",
                "--charts-series-2-line-width": "3",
                "--charts-series-north-color": "blue",
            }),
            // the document's series in order: the index counts hidden ones too
            ["south", "north", "east"],
        );
        expect(tokens.series.south?.color).toBe("red");
        // its own token wins over its index's, token by token
        expect(tokens.series.north).toMatchObject({
            color: "blue",
            lineWidth: 3,
        });
        // no token by id or by index: the chart's
        expect(tokens.series.east?.color).toBe("gray");
    });

    it("names a series' property after its id, with characters a name cannot hold as _", () => {
        expect(TOKEN_NAMES.series("walk-1", "color")).toBe(
            "--charts-series-walk-1-color",
        );
        expect(TOKEN_NAMES.series("a b.c", "color")).toBe(
            "--charts-series-a_b_c-color",
        );
    });
});
