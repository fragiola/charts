// What a painter part and `injectChartExport` (`/export`) share: the enclosing root's list of the
// painters mounted in it, and its element. Not an app's API: the opt-in entries'
// (`ɵinjectExportRegistry`, `ɵlistPainter`).
import type {
    ChartExportRegistry,
    MountedPainter,
} from "../inject/internal.ts";
import { injectChartInternal } from "../inject/internal.ts";

/** The registry of the enclosing `[chartRoot]`; throws outside one. */
export function injectExportRegistry(): ChartExportRegistry {
    return injectChartInternal().exports;
}

/**
 * Lists a painter in a registry while it is mounted; returns the cleanup.
 */
export function listPainter(
    registry: ChartExportRegistry,
    canvas: Element,
    painter: MountedPainter["painter"],
): () => void {
    const entry = { canvas, painter };
    registry.painters.add(entry);
    return () => {
        registry.painters.delete(entry);
    };
}
