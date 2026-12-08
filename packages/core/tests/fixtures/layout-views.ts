// The layout views the pipeline's buffers, index and painters are checked against: the test
// layout's (run by the engine over a small data set, one series and two) and a view with one mark
// of every shape kind.
import { createChartData } from "../../src/data/create-chart-data.ts";
import type { SeriesData } from "../../src/data/series-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartLayout } from "../../src/marks/chart-layout.ts";
import type { LayoutView } from "../../src/marks/layout-view.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { everyShapeMarks } from "./every-shape-marks.ts";
import { createFakeHost, fakeElement } from "./fake-host.ts";
import { referenceView } from "./reference-marks.ts";
import { createTestLayout } from "./test-layout.ts";

export interface NamedView {
    readonly name: string;
    readonly view: LayoutView;
    /** the slop the view hits with */
    readonly slop: number;
}

/** A chart of the test layout over series named in order, with its engine attached. */
export function testChart(
    series: Record<string, SeriesData>,
    layout: ChartLayout = createTestLayout(),
) {
    const data = createChartData();
    for (const [id, values] of Object.entries(series)) data.set(id, values);
    const document: ChartDocument = {
        version: 1,
        axes: [],
        // a kind that names no axes: the layout places the series (decision 41)
        series: Object.keys(series).map((id) => ({ id, kind: "calendar" })),
    };
    const model = createChartModel(document, { commands: layout.commands });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host, layout });
    const element = fakeElement();
    engine.adapter.attach(element);
    return { engine, model, data, fake, element };
}

export const values = (...list: number[]): SeriesData => ({
    x: Float64Array.from(list, (_, index) => index),
    y: Float64Array.from(list),
});

function viewOf(series: Record<string, SeriesData>): LayoutView {
    const view = testChart(series).engine.get("view").layout;
    if (!view) throw new Error("no layout view");
    return view;
}

/** The test layout's views and the view of every shape kind. */
export function layoutViews(): NamedView[] {
    return [
        {
            name: "test layout",
            view: viewOf({ a: values(1, 2, 3, 0.2) }),
            slop: 4,
        },
        {
            name: "test layout, two series",
            view: viewOf({
                a: values(10, 5, 10, 5, 8, 2),
                b: values(2, 4, 6, 8),
            }),
            slop: 4,
        },
        {
            name: "every shape",
            view: referenceView({
                marks: everyShapeMarks(),
                frame: {
                    x: 0,
                    y: 0,
                    width: 600,
                    height: 340,
                    cx: 300,
                    cy: 170,
                    radius: 170,
                    innerRadius: 0,
                },
            }),
            slop: 4,
        },
    ];
}
