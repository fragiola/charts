import { describe, expect, it } from "vitest";
import { createCartesian } from "../../src/coord/create-cartesian.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";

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
});
