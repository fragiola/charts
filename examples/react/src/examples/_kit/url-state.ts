// A chart's interaction state as a query string, as app code: `view=day:<start>~<end>
// &hidden=<ids>&select=<series>.<index>,...`. Put it wherever your app keeps a link's state: the
// search, the hash, a router's params. What comes back from a URL is untrusted input: it is
// parsed loosely here, and the model's `dispatch` validates what reaches it.
import type {
    ChartInteraction,
    ChartState,
    PointRef,
    Viewport,
} from "@fragiola/charts-react";

/** The state worth a link: the zoom, the hidden series and the selection. "" when there is none. */
function encode(state: ChartState): string {
    const params = new URLSearchParams();
    const view = Object.entries(state.viewport)
        .map(([axisId, [start, end]]) => `${axisId}:${start}~${end}`)
        .join(",");
    if (view) params.set("view", view);
    const hidden = state.series
        .filter((series) => series.hidden)
        .map((series) => series.id);
    if (hidden.length > 0) params.set("hidden", hidden.join(","));
    if (state.selection.length > 0) {
        params.set(
            "select",
            state.selection
                .map((point) => `${point.seriesId}.${point.index}`)
                .join(","),
        );
    }
    return params.toString();
}

/** What a query string asks for. Anything it does not say is asked back to its default. */
function decode(search: string): ChartInteraction {
    const params = new URLSearchParams(search);
    const viewport: Record<string, [number, number]> = {};
    for (const entry of (params.get("view") ?? "").split(",")) {
        const match = /^([^:]+):(-?[\d.e+-]+)~(-?[\d.e+-]+)$/.exec(entry);
        if (match) {
            viewport[match[1] as string] = [Number(match[2]), Number(match[3])];
        }
    }
    const hidden = (params.get("hidden") ?? "").split(",").filter(Boolean);
    const selection: PointRef[] = [];
    for (const entry of (params.get("select") ?? "").split(",")) {
        const at = entry.lastIndexOf(".");
        if (at > 0) {
            selection.push({
                seriesId: entry.slice(0, at),
                index: Number(entry.slice(at + 1)),
            });
        }
    }
    return {
        viewport: viewport as Viewport,
        hidden,
        selection,
        brush: null,
    };
}

export const urlState = { encode, decode };
