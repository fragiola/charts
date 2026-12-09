// The one transform a marks or guides layer follows during a gesture (Epic #43).
import { describe, expect, it } from "vitest";
import { affineTransform } from "../../src/coord/view-transform.ts";
import { createBufferView } from "../../src/marks/create-buffer-view.ts";
import { marksToBuffers } from "../../src/marks/create-mark-buffers-builder.ts";
import { layoutStep } from "../../src/marks/layout-step.ts";
import { layoutViews } from "../fixtures/layout-views.ts";

function views() {
    const [test] = layoutViews();
    if (!test) throw new Error("no layout");
    const buffers = marksToBuffers(test.view.marks);
    const frame = test.view.frame;
    const atRest = createBufferView({
        buffers,
        frame,
        transform: affineTransform(1, 0, 1, 0),
    });
    const zoomed = createBufferView({
        buffers,
        frame,
        transform: affineTransform(2, -10, 1, 0),
    });
    return { atRest, zoomed, marks: test.view };
}

describe("layoutStep", () => {
    it("is the transform from the layout at rest to the one now while a gesture moves it", () => {
        const { atRest, zoomed } = views();
        const step = layoutStep(atRest, zoomed, true);
        expect(step?.x.k).toBe(2);
        expect(step?.x.t).toBe(-10);
        expect(step?.y.k).toBe(1);
    });

    it("is undefined at rest, or for a layout off the render pipeline", () => {
        const { atRest, zoomed, marks } = views();
        expect(layoutStep(atRest, zoomed, false)).toBeUndefined();
        expect(layoutStep(undefined, zoomed, true)).toBeUndefined();
        expect(layoutStep(marks, zoomed, true)).toBeUndefined();
    });
});
