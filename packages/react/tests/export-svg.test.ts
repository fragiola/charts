// The core's `exportSvg` in a DOM (jsdom, with boxes given by hand): the chart's layers are its
// outermost svg elements, and an svg inside an HTML part (a legend marker, an icon in the app's
// button, a sort mark in the data table) is content, not a layer, so it is not in the image.
import { exportSvg } from "@fragiola/charts/export";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

describe("exportSvg", () => {
    it("copies the chart's svg layers, never an svg inside an HTML part or a button", async () => {
        vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
            {},
        ] as unknown as DOMRectList);
        vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
            left: 0,
            top: 0,
            width: 100,
            height: 50,
        } as DOMRect);
        document.body.innerHTML = `
            <div data-charts-part="root">
                <div class="frame">
                    <svg data-charts-part="plot"><rect id="plot-mark"/></svg>
                </div>
                <div data-charts-part="legend">
                    <button data-charts-part="legend-item">
                        <span data-charts-part="legend-marker"><svg><rect id="swatch"/></svg></span>
                    </button>
                </div>
                <button type="button"><svg><rect id="icon"/></svg>Export</button>
                <label><svg><rect id="label-icon"/></svg></label>
            </div>`;
        const root = document.querySelector(
            '[data-charts-part="root"]',
        ) as Element;
        const svg = await exportSvg(root);
        expect(svg).toContain('id="plot-mark"');
        expect(svg).not.toContain('id="swatch"');
        expect(svg).not.toContain('id="icon"');
        expect(svg).not.toContain('id="label-icon"');
    });
});
