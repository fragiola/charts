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
    type ChartContextValue,
    useChartInternal,
} from "../composables/internal.ts";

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
 * The exports of the enclosing `Chart.Root` (`@fragiola/charts-vue/export`): its SVG, its PNG and
 * its data as CSV, with the painters of its canvases collected for you. Call it in `setup`. They
 * return a string or a `Blob`; saving or sharing it is the app's.
 */
export function useChartExport<
    T extends ChartTypes = ChartTypes,
>(): ChartExport<T> {
    const internal = useChartInternal();
    const { exports } = internal;
    const root = () => {
        const element = exports.element.current;
        if (!element) throw new Error("The chart is not mounted");
        return element;
    };
    return {
        svg: async (options = {}) =>
            exportSvg(root(), { ...options, painters: [...exports.painters] }),
        png: async (options = {}) =>
            exportPng(root(), { ...options, painters: [...exports.painters] }),
        csv: (options) => {
            // the registry is the app's word for its own ids: nothing differs at run time
            const { model, data } = internal.current
                .value as unknown as ChartContextValue<T>;
            return exportCsv(model, data, options);
        },
    };
}
