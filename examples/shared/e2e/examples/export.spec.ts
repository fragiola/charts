import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openExample } from "../helpers";

// export: the annotated chart saved as an SVG document, a PNG image and CSV text by the three
// buttons inside the root; the line is painted on a canvas, so the SVG carries it as an image.

/** Clicks a button and reads the file it downloads. */
async function save(page: Page, stage: Locator, name: string) {
    const download = page.waitForEvent("download");
    await stage.getByRole("button", { name, exact: true }).click();
    const file = await download;
    const path = await file.path();
    return { name: file.suggestedFilename(), bytes: await readFile(path) };
}

test("the SVG holds the axes, the annotations, their labels and the painted line", async ({
    page,
}) => {
    const stage = await openExample(page, "export");
    const { name, bytes } = await save(page, stage, "SVG");
    expect(name).toBe("visits.svg");
    const svg = bytes.toString("utf8");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    // the three annotation parts, as the page draws them
    expect(svg.match(/data-charts-part="annotation"/g)).toHaveLength(3);
    for (const label of ["Forecast", "Target", "Launch"])
        expect(svg).toContain(`>${label}<`);
    expect(svg).toContain('data-charts-part="axis-tick"');
    // the canvas's line, copied as a PNG image
    expect(svg).toMatch(/<image[^>]+href="data:image\/png;base64,/);
    // no HTML: the buttons and the tooltip are not in the image
    expect(svg).not.toContain("<button");
    expect(svg).not.toContain("foreignObject");
});

test("the PNG is an image of the chart", async ({ page }) => {
    const stage = await openExample(page, "export");
    const { name, bytes } = await save(page, stage, "PNG");
    expect(name).toBe("visits.png");
    // the PNG signature
    expect([...bytes.subarray(0, 8)]).toEqual([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    // the IHDR's size: the root's, at a pixel ratio of 2
    const box = await stage.locator('[data-charts-part="root"]').boundingBox();
    if (!box) throw new Error("no bounding box");
    expect(bytes.readUInt32BE(16)).toBe(Math.round(box.width * 2));
    expect(bytes.readUInt32BE(20)).toBe(Math.round(box.height * 2));
});

test("the CSV is the data table's rows, the time in ISO 8601", async ({
    page,
}) => {
    const stage = await openExample(page, "export");
    const { name, bytes } = await save(page, stage, "CSV");
    expect(name).toBe("visits.csv");
    const text = bytes.toString("utf8");
    // RFC 4180: every line ends with CRLF, the last one too
    expect(text.endsWith("\r\n")).toBe(true);
    const lines = text.slice(0, -2).split("\r\n");
    expect(lines[0]).toBe("Week,Visits");
    expect(lines.slice(1)).toHaveLength(12);
    expect(lines[1]).toBe("2025-01-06T00:00:00+00:00,3120");
    expect(lines[12]).toBe("2025-03-24T00:00:00+00:00,4810");
});
