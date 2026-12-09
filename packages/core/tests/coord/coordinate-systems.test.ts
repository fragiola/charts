import { describe, expect, it } from "vitest";
import { createCartesian } from "../../src/coord/create-cartesian.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { createLogScale } from "../../src/scale/create-log-scale.ts";

describe("createCartesian", () => {
    it("projects through its two scales and inverts back", () => {
        const system = createCartesian(
            createLinearScale({ domain: [0, 10], range: [0, 100] }),
            createLinearScale({ domain: [0, 1], range: [50, 0] }),
        );
        expect(system.kind).toBe("cartesian");
        expect(system.project(5, 0.5)).toEqual([50, 25]);
        expect(system.invert(50, 25)).toEqual([5, 0.5]);
    });

    it("maps a band to its middle and inverts outside the bands to null", () => {
        const system = createCartesian(
            createBandScale({ domain: ["a", "b"], range: [0, 100] }),
            createLinearScale({ domain: [0, 1], range: [100, 0] }),
        );
        expect(system.project(1, 0)).toEqual([75, 100]);
        expect(system.invert(10, 50)?.[0]).toBe(0);
        expect(system.invert(-5, 50)).toBeNull();
    });

    it("takes a log scale: equal ratios at equal distances, no place for zero", () => {
        const system = createCartesian(
            createLogScale({ domain: [1, 1000], range: [0, 300] }),
            createLinearScale({ domain: [0, 1], range: [100, 0] }),
        );
        const [x, y] = system.project(10, 1);
        expect(x).toBeCloseTo(100, 9);
        expect(y).toBe(0);
        expect(system.invert(200, 100)?.[0]).toBeCloseTo(100, 9);
        expect(Number.isNaN(system.project(0, 0)[0])).toBe(true);
    });
});
