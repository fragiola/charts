// Q5: the viewport, hidden series and selection live in the URL. Each finished commit pushes a
// history entry; a load, or back and forward, dispatches the URL's state as one batch (the URL is
// untrusted input: a refusal is shown, never thrown).
import type { ChartDocument } from "@fragiola/charts-react";
import {
    type CommandError,
    createChartModel,
    dataExtentOf,
    restoreCommands,
} from "@fragiola/charts-react";
import { useEffect, useState } from "react";
import { dataset } from "../../kit/dataset/dataset.ts";
import { DaysChart } from "../../kit/days-chart.tsx";
import { urlState } from "../../kit/url-state/url-state.ts";

const URL_META = { source: "url" } as const;

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [dataset.daysDocument];

export default function UrlStateScenario() {
    const [data] = useState(() => dataset.days());
    const [model] = useState(() =>
        createChartModel(dataset.daysDocument, {
            extentOf: dataExtentOf(data),
        }),
    );
    const [refusal, setRefusal] = useState<CommandError | null>(null);

    useEffect(() => {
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
    }, [model]);

    return (
        <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
                Zoom, hide a series, select a point: the URL follows. Reload, or
                go back and forward, and the chart follows the URL.
            </p>
            {refusal ? (
                <p
                    data-testid="url-refusal"
                    className="text-sm font-medium text-contrast"
                >
                    The URL's state was refused: {refusal.code}
                    {refusal.path ? ` at ${refusal.path}` : ""}.
                </p>
            ) : null}
            <DaysChart
                model={model}
                data={data}
                label="Daily values, in the URL"
            />
        </div>
    );
}
