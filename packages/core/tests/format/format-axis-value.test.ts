// One value of an axis, as a default tooltip writes it (Issue #18).
import { describe, expect, it } from "vitest";
import type { AxisView } from "../../src/engine/engine-types.ts";
import { formatAxisValue } from "../../src/format/format-axis-value.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { createTimeScale } from "../../src/scale/create-time-scale.ts";

const plain = (text: string) => text.replace(/[  ]/g, " ");

const axis = (scale: AxisView["scale"]): AxisView => ({
    axisId: "a",
    dimension: "x",
    scale,
    domain: [0, 1],
    zoomed: false,
    ticks: [],
});

describe("formatAxisValue", () => {
    it("a band axis' value is its category, the app's own string", () => {
        const band = axis(
            createBandScale({ domain: ["jan", "feb"], range: [0, 100] }),
        );
        const categories = ["January", "February"];
        expect(formatAxisValue(band, 1, { categories })).toBe("February");
        expect(formatAxisValue(band, 5, { categories })).toBe("");
        expect(formatAxisValue(band, 0)).toBe("");
    });

    it("a number in the locale; a gap is empty", () => {
        const linear = axis(
            createLinearScale({ domain: [0, 10], range: [0, 100] }),
        );
        expect(formatAxisValue(linear, 1234.5, { locale: "en-US" })).toBe(
            "1,234.5",
        );
        expect(formatAxisValue(linear, 1234.5, { locale: "pt-BR" })).toBe(
            "1.234,5",
        );
        expect(
            formatAxisValue(linear, 0.25, {
                locale: "en-US",
                notation: "percent",
            }),
        ).toBe("25%");
        expect(formatAxisValue(linear, Number.NaN)).toBe("");
    });

    it("an instant as fine as it is, in the axis' zone", () => {
        const start = Date.UTC(2026, 0, 5);
        const utc = axis(
            createTimeScale({
                domain: [start, start + 86_400_000],
                range: [0, 100],
                timeZone: "UTC",
            }),
        );
        const options = { locale: "en-US" };
        expect(formatAxisValue(utc, start, options)).toBe("Jan 5, 2026");
        expect(
            plain(formatAxisValue(utc, start + 9.5 * 3_600_000, options)),
        ).toBe("Jan 5, 2026, 9:30 AM");
        expect(
            plain(
                formatAxisValue(utc, start + 9.5 * 3_600_000 + 7000, options),
            ),
        ).toBe("Jan 5, 2026, 9:30:07 AM");
        // midnight in UTC is the evening before in São Paulo: not a whole day there
        const local = axis(
            createTimeScale({
                domain: [start, start + 86_400_000],
                range: [0, 100],
                timeZone: "America/Sao_Paulo",
            }),
        );
        expect(plain(formatAxisValue(local, start, options))).toBe(
            "Jan 4, 2026, 9:00 PM",
        );
        expect(formatAxisValue(local, start + 3 * 3_600_000, options)).toBe(
            "Jan 5, 2026",
        );
        expect(
            formatAxisValue(local, start, { ...options, unit: "month" }),
        ).toBe("Jan 2026");
    });
});
