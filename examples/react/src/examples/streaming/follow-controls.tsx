import { useChart } from "@fragiola/charts-react";
import { useSyncExternalStore } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { styles } from "./styles";

const MINUTE_MS = 60_000;
/** the span "Last 6 hours" zooms to: six hours of one reading a minute */
const TAIL_MS = 360 * MINUTE_MS;

/**
 * Whether the time axis shows the feed's newest point as it grows, and two ways to it. Follow is
 * model state: `model.is("axis-following")` answers, `viewport.follow` asks for it, and a zoom
 * that ends at the newest point follows from then on.
 */
export function FollowControls() {
    const { model, data } = useChart();
    const following = useSyncExternalStore(model.subscribe, () =>
        model.is("axis-following", { axisId: "time" }),
    );
    const zoomToTail = () => {
        const feed = data.get("feed");
        const newest = feed?.x[feed.length - 1];
        if (newest === undefined) return;
        model.run("viewport.zoom", {
            axisId: "time",
            domain: [newest - TAIL_MS, newest],
        });
    };
    return (
        <>
            <Clickable.Button variant="outline" size="sm" onClick={zoomToTail}>
                Last 6 hours
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={following}
                onClick={() => model.run("viewport.follow", { axisId: "time" })}
            >
                Go live
            </Clickable.Button>
            <span
                data-testid="follow"
                data-following={following ? "" : undefined}
                className={styles.follow}
            >
                {following ? "Live" : "Scrolled back"}
            </span>
        </>
    );
}
