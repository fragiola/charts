// The app's sentences for what the chart announces and for its keys. The library hands over
// records (`ChartAnnouncement`, `KeymapEntry`) and writes no text: translate these, and the chart
// speaks another language.
import type {
    AnnounceFormatter,
    KeyAction,
    KeymapEntry,
} from "@fragiola/charts-react";

/** How an example names its series and says its values. */
export interface Voice {
    readonly seriesName: (seriesId: string) => string;
    readonly x: (value: number) => string;
    readonly y: (value: number) => string;
}

const COUNT = new Intl.NumberFormat("en");

/** The words for the keys of a line, bar or scatter chart. */
const ACTIONS: Partial<Record<KeyAction, string>> = {
    "next-point": "Next point",
    "previous-point": "Previous point",
    "next-series": "Next series",
    "previous-series": "Previous series",
    "first-point": "First point",
    "last-point": "Last point",
    "page-forward": "Jump forward a tenth of the view",
    "page-back": "Jump back a tenth of the view",
    "zoom-in": "Zoom in around the focused point",
    "zoom-out": "Zoom out",
    "pan-forward": "Pan forward",
    "pan-back": "Pan back",
    select: "Select the focused point",
    "add-to-selection": "Add the focused point to the selection",
    clear: "Clear the brush, then the focus",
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
                    : "Left the points.";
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
        const key = `${entry.shift ? "Shift+" : ""}${KEYS[entry.key] ?? entry.key}`;
        rows.set(entry.action, [...(rows.get(entry.action) ?? []), key]);
    }
    return [...rows].flatMap(([action, keys]) => {
        const label = ACTIONS[action];
        return label === undefined ? [] : [{ action, keys, label }];
    });
}

export const announce = { formatter, keyHelp };
