import type { ChartTypes } from "@fragiola/charts";
import {
    type ExportCsvOptions,
    type ExportPngOptions,
    type ExportSvgOptions,
    exportCsv,
    exportPng,
    exportSvg,
} from "@fragiola/charts/export";
import * as React from "react";
import { ExportRegistryContext, useChartContext } from "../hooks/internal.ts";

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
 * The exports of the enclosing `Chart.Root` (`@fragiola/charts-react/export`): its SVG, its PNG
 * and its data as CSV, with the painters of its canvases collected for you. They return a string
 * or a `Blob`; saving or sharing it is the app's.
 *
 * ```tsx
 * const exports = useChartExport();
 * <button onClick={async () => download(await exports.png({ pixelRatio: 2 }))}>…</button>
 * ```
 */
export function useChartExport<
    T extends ChartTypes = ChartTypes,
>(): ChartExport<T> {
    const { model, data } = useChartContext<T>();
    const registry = React.useContext(ExportRegistryContext);
    if (!registry) {
        throw new Error("useChartExport must be inside <Chart.Root>");
    }
    return React.useMemo((): ChartExport<T> => {
        const root = () => {
            const element = registry.element.current;
            if (!element) throw new Error("The chart is not mounted");
            return element;
        };
        return {
            svg: async (options = {}) =>
                exportSvg(root(), {
                    ...options,
                    painters: [...registry.painters],
                }),
            png: async (options = {}) =>
                exportPng(root(), {
                    ...options,
                    painters: [...registry.painters],
                }),
            csv: (options) => exportCsv(model, data, options),
        };
    }, [registry, model, data]);
}
