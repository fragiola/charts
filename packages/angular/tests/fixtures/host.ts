// A test chart in Angular terms (packages/vue's tests/parts.test.ts `chart`): a root over the
// fixtures' document, data and host with the plot's insets, the test's parts inside the plot and
// after it, compiled at run time (the setup loads the JIT compiler) and settled.
import { Component, type Type } from "@angular/core";
import {
    CHART,
    type ChartContextValue,
    type ChartDocument,
    type ChartFormat,
} from "../../src/index.ts";
import { createData, fakeHost, LINES } from "./chart.ts";
import { type Rendered, render } from "./render.ts";

export interface ChartOptions {
    /** The parts inside `<svg chartPlot>`. */
    readonly plot?: string;
    /** The parts after the plot, inside the root. */
    readonly outside?: string;
    /** More bindings on the root's element, read from the fields. */
    readonly root?: string;
    /** Fields of the test component the templates read. */
    readonly fields?: Record<string, unknown>;
    readonly document?: ChartDocument;
    readonly data?: unknown;
    readonly format?: ChartFormat;
    /** More standalone classes the templates use. */
    readonly imports?: readonly Type<unknown>[];
}

export interface ChartFields {
    chart: ChartContextValue | null;
    [field: string]: unknown;
}

/** Compiles a test component from templates, so each test writes only its parts. */
export function hostOf(
    template: string,
    fields: Record<string, unknown> = {},
    imports: readonly Type<unknown>[] = [],
): Type<ChartFields> {
    class Host {
        chart: ChartContextValue | null = null;
        readonly capture = (chart: ChartContextValue | null) => {
            this.chart = chart;
        };
        constructor() {
            Object.assign(this, fields);
        }
    }
    Component({ imports: [CHART, ...imports], template })(Host);
    return Host as unknown as Type<ChartFields>;
}

/** Renders a chart over the fixtures with the given parts. */
export function chart(
    options: ChartOptions = {},
): Promise<Rendered<ChartFields>> {
    const template = `
        <div chartRoot [document]="document" [data]="data" [host]="host" [insets]="insets"
            [format]="format" [chartRef]="capture" ${options.root ?? ""}>
            <svg chartPlot>${options.plot ?? ""}</svg>
            ${options.outside ?? ""}
        </div>`;
    return render(
        hostOf(
            template,
            {
                document: options.document ?? LINES,
                data: options.data ?? createData(),
                host: fakeHost(),
                insets: { start: 40, bottom: 20 },
                format: options.format,
                ...options.fields,
            },
            options.imports,
        ),
    );
}

/** Every element of a part, in document order. */
export const part = (container: Element, name: string): Element[] => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];
