// The app's sentences for the chart's announcements and keys: the library hands over records
// (`ChartAnnouncement`, `KeymapEntry`) and writes no text (AGENTS.md rule 4).
import type {
    AnnounceFormatter,
    ChartAnnouncement,
    KeyAction,
    KeymapEntry,
} from "@fragiola/charts-react";

/** How a scenario names its series and says its values. */
export interface AnnounceVoice {
    readonly seriesName: (seriesId: string) => string;
    readonly x: (value: number) => string;
    readonly y: (value: number) => string;
}

const COUNT = new Intl.NumberFormat("en");

/**
 * The words for the keys. The focus has three levels (the chart, a series, a point), and a key
 * does the same thing at each: the sentences say both.
 */
const ACTIONS: Record<KeyAction, string> = {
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
    // a key an app binds to a command of its own gets the app's words where it is bound
    command: "",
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

function sentence(
    voice: AnnounceVoice,
    announcement: ChartAnnouncement,
): string {
    switch (announcement.kind) {
        case "series": {
            // the series' summary: where it is among the series, how much it holds, its ends
            const place = `${voice.seriesName(announcement.seriesId)}, series ${COUNT.format(announcement.position)} of ${COUNT.format(announcement.count)}`;
            const points = `${COUNT.format(announcement.points)} points`;
            return announcement.x && announcement.y
                ? `${place}: ${points}, ${voice.x(announcement.x[0])} to ${voice.x(announcement.x[1])}, values ${voice.y(announcement.y[0])} to ${voice.y(announcement.y[1])}.`
                : `${place}: ${points}.`;
        }
        case "keymap":
            return keyHelp(announcement.keymap)
                .map((row) => `${row.keys}: ${row.action}.`)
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
        case "clear":
            return announcement.what === "brush"
                ? "Brush cleared."
                : "Back on the chart.";
        case "data":
            // the newest state of a stream, said at most once per the engine's interval
            return announcement.series
                .map((series) =>
                    series.y === undefined || Number.isNaN(series.y)
                        ? `${voice.seriesName(series.seriesId)}: ${COUNT.format(series.appended)} new points.`
                        : `${voice.seriesName(series.seriesId)}: ${COUNT.format(series.appended)} new points, now ${voice.y(series.y)} at ${voice.x(series.x as number)}.`,
                )
                .join(" ");
    }
}

/** One row of the keymap help: the keys of an action, joined. */
export interface KeyHelp {
    readonly keys: string;
    readonly action: string;
}

function keyHelp(keymap: readonly KeymapEntry[]): KeyHelp[] {
    const byAction = new Map<KeyAction, string[]>();
    for (const entry of keymap) {
        const key = `${entry.ctrl ? "Ctrl+" : ""}${entry.shift ? "Shift+" : ""}${KEYS[entry.key] ?? entry.key}`;
        const keys = byAction.get(entry.action) ?? [];
        keys.push(key);
        byAction.set(entry.action, keys);
    }
    return [...byAction].flatMap(([action, keys]) =>
        ACTIONS[action]
            ? [{ keys: keys.join(" / "), action: ACTIONS[action] }]
            : [],
    );
}

export const announce = {
    /** the formatter `Chart.LiveRegion` takes */
    formatter:
        (voice: AnnounceVoice): AnnounceFormatter =>
        (announcement) =>
            sentence(voice, announcement),
    /** the keymap help, from the engine's keymap */
    keyHelp,
};
