// The app's sentences for what the chart announces and for its keys. The library hands over
// records (`ChartAnnouncement`, `KeymapEntry`) and writes no text: translate these, and the chart
// speaks another language.
import type {
    AnnounceFormatter,
    KeyAction,
    KeymapEntry,
} from "@fragiola/charts-angular";

/** How an example names its series and says its values. */
export interface Voice {
    readonly seriesName: (seriesId: string) => string;
    readonly x: (value: number) => string;
    readonly y: (value: number) => string;
}

const COUNT = new Intl.NumberFormat("en");

/**
 * The words for the keys. The focus has three levels (the chart, a series, a point), and a key
 * does the same thing at each: the sentences say both.
 */
const ACTIONS: Partial<Record<KeyAction, string>> = {
    next: "Next series, or next point",
    previous: "Previous series, or previous point",
    "across-next": "Next series, at the same place",
    "across-previous": "Previous series, at the same place",
    first: "First series, or first point in view",
    last: "Last series, or last point in view",
    start: "First point of the series",
    end: "Last point of the series",
    "page-forward": "Jump forward a tenth of the view",
    "page-back": "Jump back a tenth of the view",
    select: "Open the series; on a point, select it",
    "add-to-selection": "Open the series; on a point, add it to the selection",
    out: "Clear the brush, then go back up a level",
    "zoom-in": "Zoom in around the focused point",
    "zoom-out": "Zoom out",
    "pan-forward": "Pan forward",
    "pan-back": "Pan back",
    help: "Say these keys",
};

const KEYS: Record<string, string> = {
    ArrowRight: "→",
    ArrowLeft: "←",
    ArrowDown: "↓",
    ArrowUp: "↑",
    " ": "Space",
    Escape: "Esc",
    PageDown: "Page Down",
    PageUp: "Page Up",
};

/** The formatter `Chart.LiveRegion` takes: one sentence per announcement record. */
function formatter(voice: Voice): AnnounceFormatter {
    return (announcement) => {
        switch (announcement.kind) {
            case "series": {
                // the series' summary: its place among the series, its size, its ends
                const place = `${voice.seriesName(announcement.seriesId)}, series ${COUNT.format(announcement.position)} of ${COUNT.format(announcement.count)}`;
                const points = `${COUNT.format(announcement.points)} points`;
                return announcement.x && announcement.y
                    ? `${place}: ${points}, ${voice.x(announcement.x[0])} to ${voice.x(announcement.x[1])}, from ${voice.y(announcement.y[0])} to ${voice.y(announcement.y[1])}.`
                    : `${place}: ${points}.`;
            }
            case "keymap":
                return keyHelp(announcement.keymap)
                    .map((row) => `${row.keys.join(" or ")}: ${row.label}.`)
                    .join(" ");
            case "focus":
                return `${voice.seriesName(announcement.seriesId)}, ${voice.x(announcement.x)}: ${voice.y(announcement.y)}. Point ${COUNT.format(announcement.position)} of ${COUNT.format(announcement.count)}${announcement.selected ? ", selected" : ""}.`;
            case "selection":
                if (announcement.size === 0) return "Selection cleared.";
                return announcement.added
                    ? `Selected ${voice.seriesName(announcement.added.seriesId)}, ${voice.x(announcement.added.x)}. ${COUNT.format(announcement.size)} selected.`
                    : `${COUNT.format(announcement.size)} selected.`;
            case "viewport":
                return announcement.domain
                    ? `Showing ${voice.x(announcement.domain[0])} to ${voice.x(announcement.domain[1])}.`
                    : "Showing everything.";
            case "data":
                // a stream's new points: said at most once per interval, the newest only
                return announcement.series
                    .filter((series) => series.appended > 0)
                    .map((series) =>
                        series.x === undefined || series.y === undefined
                            ? `${voice.seriesName(series.seriesId)}: ${COUNT.format(series.appended)} new points.`
                            : `${voice.seriesName(series.seriesId)}: ${COUNT.format(series.appended)} new points, now ${voice.y(series.y)} at ${voice.x(series.x)}.`,
                    )
                    .join(" ");
            case "clear":
                return announcement.what === "brush"
                    ? "Brush cleared."
                    : "Back on the chart.";
            default:
                // a record of another chart family: these examples say nothing for it
                return "";
        }
    };
}

/** One row of the keys' help: the keys of an action, and the app's words for it. */
export interface KeyHelp {
    readonly action: KeyAction;
    readonly keys: readonly string[];
    readonly label: string;
}

/** The keys' help, from the engine's own keymap (`engine.get("keymap")`): it cannot drift. */
function keyHelp(keymap: readonly KeymapEntry[]): KeyHelp[] {
    const rows = new Map<KeyAction, string[]>();
    for (const entry of keymap) {
        const key = `${entry.ctrl ? "Ctrl+" : ""}${entry.shift ? "Shift+" : ""}${KEYS[entry.key] ?? entry.key}`;
        rows.set(entry.action, [...(rows.get(entry.action) ?? []), key]);
    }
    return [...rows].flatMap(([action, keys]) => {
        const label = ACTIONS[action];
        return label === undefined ? [] : [{ action, keys, label }];
    });
}

export const announce = { formatter, keyHelp };
