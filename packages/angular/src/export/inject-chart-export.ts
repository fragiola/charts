import type { ChartTypes } from "@fragiola/charts";
import {
    type ExportCsvOptions,
    type ExportPngOptions,
    type ExportSvgOptions,
    exportCsv,
    exportPng,
    exportSvg,
} from "@fragiola/charts/export";
import {
    injectChart,
    ɵinjectExportRegistry as injectExportRegistry,
} from "@fragiola/charts-angular";

/** A chart's exports, bound to its root and the painters mounted in it. */
export interface ChartExport<T extends ChartTypes = ChartTypes> {
    /** the chart as an SVG document's text (`exportSvg`) */
    svg(options?: Omit<ExportSvgOptions, "painters">): Promise<string>;
    /** the chart as a PNG image (`exportPng`) */
    png(options?: Omit<ExportPngOptions, "painters">): Promise<Blob>;
    /** the chart's data as CSV text (`exportCsv`) */
    csv(options?: ExportCsvOptions<T>): string;
}

/**
 * The exports of the enclosing `[chartRoot]` (`@fragiola/charts-angular/export`): its SVG, its
 * PNG and its data as CSV, with the painters of its canvases collected for you. Call it in an
 * injection context (a field or a constructor). They return a string or a `Blob`; saving or
 * sharing it is the app's.
 */
export function injectChartExport<
    T extends ChartTypes = ChartTypes,
>(): ChartExport<T> {
    const chart = injectChart<T>();
    const registry = injectExportRegistry();
    const root = () => {
        const element = registry.element.current;
        if (!element?.isConnected) throw new Error("The chart is not mounted");
        return element;
    };
    return {
        svg: async (options = {}) =>
            exportSvg(root(), { ...options, painters: [...registry.painters] }),
        png: async (options = {}) =>
            exportPng(root(), { ...options, painters: [...registry.painters] }),
        csv: (options) => exportCsv(chart.model, chart.data, options),
    };
}
