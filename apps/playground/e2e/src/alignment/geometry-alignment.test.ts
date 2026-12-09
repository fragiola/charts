// Every v1 mark, the same on the canvas and in SVG (Issue #13): the scenario draws one case per
// page twice from one view (the canvas in reds, SVG in blues over it); each layer is screenshotted
// alone and compared, in device pixels.
//
// The comparison rule ("pixel for pixel" is mark geometry at the same device pixels, within
// anti-aliasing: two rasterizers never agree on the grey of an edge pixel): every solid pixel of
// one layer (ink ≥ 0.5) must have ink of the other (≥ 0.2) within 1 device pixel, and the layers'
// ink centres per column must agree within 1 device pixel at the 95th percentile; at DPR 1 and 2
// here, and at a fractional ratio in `fractional-alignment.test.ts`, at rest and after a zoom (on
// a band axis for the vertical bars).
// The canvas snaps bar edges and square points to device pixels (crisp at any ratio), which moves
// an edge by at most half a device pixel from the SVG's: inside the rule.
// In the stacked cases the middle series is nearly white in both layers, so the inner edges of
// the stack count, not only its outline.
//
// The WebGL and the worker painters are held to the same rule and the same cases, for every mark
// they claim (Issue #14): WebGL every case, the worker every case but the bars.
import { test } from "@playwright/test";
import {
    CASES,
    checkGeometry,
    nameOf,
    type Renderer,
    WORKER_CASES,
} from "./geometry-cases.ts";

const PAINTERS: readonly {
    readonly renderer: Renderer;
    readonly title: string;
    readonly cases: typeof CASES;
}[] = [
    { renderer: "canvas", title: "geometry alignment", cases: CASES },
    { renderer: "webgl", title: "WebGL geometry alignment", cases: CASES },
    {
        renderer: "worker",
        title: "worker geometry alignment",
        cases: WORKER_CASES,
    },
];

for (const { renderer, title, cases } of PAINTERS) {
    for (const deviceScaleFactor of [1, 2]) {
        test.describe(`${title} at DPR ${deviceScaleFactor}`, () => {
            test.use({ deviceScaleFactor, colorScheme: "light" });

            for (const entry of cases) {
                const name = nameOf(entry);
                test(`${name}: ${renderer} and SVG coincide within 1 device pixel, at rest and zoomed`, async ({
                    page,
                }) => {
                    await checkGeometry(
                        page,
                        entry,
                        `${name} ${renderer} DPR ${deviceScaleFactor}`,
                        0,
                        renderer,
                    );
                });
            }
        });
    }
}
