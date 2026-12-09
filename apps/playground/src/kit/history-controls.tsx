// Undo, redo and (optionally) the URL for the chart around it, from the app kit (kit/undo,
// kit/url-state): the viewport, the brush and the selection are model state, so the kit rewinds
// and shares them. Ctrl+Z and Ctrl+Shift+Z while the chart has the focus.
import {
    type CommandError,
    restoreCommands,
    useChart,
} from "@fragiola/charts-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createUndo } from "./undo/undo.ts";
import { urlState } from "./url-state/url-state.ts";

const URL_META = { source: "url" } as const;

export function HistoryControls(props: { url?: boolean }) {
    const { model } = useChart();
    const [undo] = useState(() => createUndo(model));
    useEffect(() => () => undo.destroy(), [undo]);
    const snapshot = useSyncExternalStore(undo.subscribe, undo.getSnapshot);
    const [refusal, setRefusal] = useState<CommandError | null>(null);
    const { url } = props;
    useEffect(() => {
        if (!url) return;
        const restore = () => {
            const commands = restoreCommands(
                model.get("chart-state"),
                urlState.decode(window.location.search),
            );
            if (commands.length === 0) return setRefusal(null);
            // the URL is untrusted: `dispatch` validates what it asks for
            const result = model.dispatch(
                { command: "batch", payload: { commands } },
                { meta: URL_META },
            );
            setRefusal(result.ok ? null : result.error);
        };
        restore();
        window.addEventListener("popstate", restore);
        const stop = model.subscribe((event) => {
            if (event.transient || event.meta.source === URL_META.source)
                return;
            const search = urlState.encode(event.after);
            if (search !== window.location.search) {
                window.history.pushState(
                    null,
                    "",
                    `${window.location.pathname}${search}`,
                );
            }
        });
        return () => {
            window.removeEventListener("popstate", restore);
            stop();
        };
    }, [model, url]);
    return (
        <div className="flex items-center gap-2 text-xs">
            <button
                type="button"
                data-testid="undo"
                disabled={!snapshot.canUndo}
                onClick={() => undo.undo()}
                className="rounded border border-line px-2 py-1 hover:bg-soft disabled:opacity-50"
            >
                Undo
            </button>
            <button
                type="button"
                data-testid="redo"
                disabled={!snapshot.canRedo}
                onClick={() => undo.redo()}
                className="rounded border border-line px-2 py-1 hover:bg-soft disabled:opacity-50"
            >
                Redo
            </button>
            <span data-testid="steps" className="text-muted">
                {snapshot.steps} steps
            </span>
            {refusal ? (
                <span data-testid="url-refusal" className="font-medium">
                    The URL's state was refused: {refusal.code}
                </span>
            ) : null}
        </div>
    );
}
