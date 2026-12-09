// A `light-dark()` token takes its branch by the canvas element's colour scheme (Issue #36): no
// context resolves it, so WebGL and the worker skipped the series and the canvas painted another
// colour.
import { describe, expect, it } from "vitest";
import { canvasHostOf } from "../../src/canvas/canvas-host.ts";
import { readChartTokens } from "../../src/canvas/read-chart-tokens.ts";
import {
    colorSchemeOf,
    resolveLightDark,
} from "../../src/canvas/resolve-light-dark.ts";
import { fakeStyle } from "../fixtures/fake-canvas.ts";

describe("resolveLightDark", () => {
    it("takes the branch of the scheme", () => {
        const value = "light-dark(#102030, rgb(1 2 3))";
        expect(resolveLightDark(value, "light")).toBe("#102030");
        expect(resolveLightDark(value, "dark")).toBe("rgb(1 2 3)");
    });

    it("resolves every call: inside another function, in a branch, in any case", () => {
        expect(
            resolveLightDark(
                "color-mix(in oklch, LIGHT-DARK(red, blue) 40%, light-dark(white, light-dark(gray, black)))",
                "dark",
            ),
        ).toBe("color-mix(in oklch, blue 40%, black)");
        expect(resolveLightDark("oklch(0.7 0.1 200)", "dark")).toBe(
            "oklch(0.7 0.1 200)",
        );
    });

    it("leaves a call it cannot read as it is", () => {
        expect(resolveLightDark("light-dark(red)", "dark")).toBe(
            "light-dark(red)",
        );
        expect(resolveLightDark("light-dark(red, blue", "dark")).toBe(
            "light-dark(red, blue",
        );
    });
});

describe("the colour scheme of an element", () => {
    it("is dark for `dark`, the page's preference for `light dark`, light otherwise", () => {
        const prefersDark = () => true;
        const prefersLight = () => false;
        expect(colorSchemeOf("dark", prefersLight)).toBe("dark");
        expect(colorSchemeOf("only dark", prefersLight)).toBe("dark");
        expect(colorSchemeOf("light dark", prefersDark)).toBe("dark");
        expect(colorSchemeOf("light dark", prefersLight)).toBe("light");
        expect(colorSchemeOf("light", prefersDark)).toBe("light");
        expect(colorSchemeOf("normal", prefersDark)).toBe("light");
        expect(colorSchemeOf("", prefersDark)).toBe("light");
    });

    it("is read from the element's computed `color-scheme` and its window's preference", () => {
        const view = {
            devicePixelRatio: 1,
            matchMedia: (media: string) => ({
                matches: media === "(prefers-color-scheme: dark)",
            }),
            getComputedStyle: () => ({
                getPropertyValue: (name: string) =>
                    name === "color-scheme" ? "light dark" : "",
            }),
        };
        const element = {
            ownerDocument: { defaultView: view, documentElement: {} },
        } as unknown as Element;
        expect(canvasHostOf(element).colorScheme?.(element)).toBe("dark");
    });

    it("picks the tokens' branch: the series' colours, the chart's, a cue's", () => {
        const style = fakeStyle({
            "--charts-color": "light-dark(#111111, #eeeeee)",
            "--charts-series-a-color": "light-dark(red, blue)",
        });
        const light = readChartTokens(style, ["a", "b"]);
        const dark = readChartTokens(style, ["a", "b"], "dark");
        expect([light.series.a?.color, light.series.b?.color]).toEqual([
            "red",
            "#111111",
        ]);
        expect([dark.series.a?.color, dark.series.b?.color]).toEqual([
            "blue",
            "#eeeeee",
        ]);
    });
});
