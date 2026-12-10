// An axis' ticks on another axis' gridlines (Issue #66, `alignTicks`).
import { describe, expect, it } from "vitest";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { alignedTicks } from "../../src/tick/aligned-ticks.ts";
import { linearTicks } from "../../src/tick/linear-ticks.ts";

/** The pixels of a nice linear axis' ticks over `domain` along `range`. */
function target(domain: [number, number], range: [number, number]) {
    const scale = createLinearScale({ domain, range }).nice(5);
    return linearTicks(scale.domain[0], scale.domain[1], 5).map((value) =>
        scale.map(value),
    );
}

describe("alignedTicks", () => {
    const range: [number, number] = [400, 0];

    it.each([
        [
            [0, 100],
            [0, 7],
        ],
        [
            [0, 100],
            [-3, 2500],
        ],
        [
            [-40, 60],
            [-0.2, 0.7],
        ],
        [
            [3, 97],
            [-8000, -120],
        ],
        [
            [0, 1],
            [1e6, 1.0004e6],
        ],
    ] as [number, number][][])(
        "puts its ticks on the other axis' (%j and %j), covering its data",
        (other, data) => {
            const positions = target(other as [number, number], range);
            const aligned = alignedTicks(
                positions,
                range,
                data as [number, number],
            );
            if (!aligned) throw new Error("not aligned");
            const scale = createLinearScale({
                domain: aligned.domain,
                range,
            });
            expect(aligned.values).toHaveLength(positions.length);
            aligned.values.forEach((value, i) => {
                expect(scale.map(value)).toBeCloseTo(positions[i] as number, 6);
            });
            // the data is inside, on even steps
            expect(aligned.domain[0]).toBeLessThanOrEqual(data[0] as number);
            expect(aligned.domain[1]).toBeGreaterThanOrEqual(data[1] as number);
            const steps = aligned.values
                .slice(1)
                .map((value, i) => value - (aligned.values[i] as number));
            for (const step of steps) {
                expect(step).toBeCloseTo(steps[0] as number, 9);
            }
        },
    );

    it("keeps zero a tick when its data crosses it, and writes decimals exactly", () => {
        const aligned = alignedTicks(
            [400, 300, 200, 100, 0],
            range,
            [-0.3, 0.5],
        );
        // 0.2 a step would end at 0.4: the next round step, 0.25, covers 0.5
        expect(aligned).toEqual({
            domain: [-0.5, 0.5],
            values: [-0.5, -0.25, 0, 0.25, 0.5],
        });
        expect(alignedTicks([400, 0], range, [0.1, 0.3])?.values).toEqual([
            0, 0.5,
        ]);
    });

    it("aligns to ticks that do not reach the range's ends", () => {
        // the other axis is not nice: its ticks start 50 px in
        const aligned = alignedTicks([350, 250, 150, 50], range, [0, 30]);
        if (!aligned) throw new Error("not aligned");
        const scale = createLinearScale({ domain: aligned.domain, range });
        expect(aligned.values.map((value) => scale.map(value))).toEqual(
            [350, 250, 150, 50].map((value) => expect.closeTo(value, 6)),
        );
        expect(aligned.domain[0]).toBeLessThanOrEqual(0);
        expect(aligned.domain[1]).toBeGreaterThanOrEqual(30);
    });

    it("has nothing to align to with under two ticks or no range", () => {
        expect(alignedTicks([200], range, [0, 1])).toBeUndefined();
        expect(alignedTicks([0, 0], [0, 0], [0, 1])).toBeUndefined();
        expect(alignedTicks([0, 100], range, [Number.NaN, 1])).toBeUndefined();
    });
});
