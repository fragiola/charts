// Sync between charts, as app code: copy it and change which charts follow which. Nothing here
// is a library feature beyond `subscribe`, `run` and two engine keys.
import type { ChartEngine, ChartModel } from "@fragiola/charts-angular";

/**
 * Copies each model's zoom on `axisId` to the others; returns the cleanup. A gesture's steps stay
 * transient on the copies, so an undo stack or a URL writer on any chart still sees one step, and
 * the copies are tagged so they are not echoed back.
 */
export function syncViewports(
    models: readonly ChartModel[],
    axisId: string,
): () => void {
    const stops = models.map((model, from) =>
        model.subscribe((event) => {
            if (event.meta.sync !== undefined) return;
            if (event.before.viewport === event.after.viewport) return;
            const domain = event.after.viewport[axisId];
            const options = {
                transient: event.transient,
                meta: { sync: from },
            };
            models.forEach((other, to) => {
                if (to === from) return;
                if (domain) {
                    other.run("viewport.zoom", { axisId, domain }, options);
                } else {
                    other.run("viewport.reset", { axisId }, options);
                }
            });
        }),
    );
    return () => {
        for (const stop of stops) stop();
    };
}

/**
 * Copies the hover between engines by value: the value under one chart's pointer on `axisId` is
 * hovered on the others, wherever that value is in each of them (outside a chart's plot, that
 * chart shows no crosshair). Returns the cleanup.
 */
export function syncHover(
    engines: readonly ChartEngine[],
    axisId: string,
): () => void {
    let forwarding = false;
    const stops = engines.map((engine) =>
        engine.subscribe((change) => {
            if (change !== "hover" || forwarding) return;
            const value = engine.get("hover-values")?.[axisId];
            forwarding = true;
            for (const other of engines) {
                if (other === engine) continue;
                if (value === undefined) other.run("clear-hover");
                else {
                    other.run("hover-at-value", {
                        values: { [axisId]: value },
                    });
                }
            }
            forwarding = false;
        }),
    );
    return () => {
        for (const stop of stops) stop();
    };
}
