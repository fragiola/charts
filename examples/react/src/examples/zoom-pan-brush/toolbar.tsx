import {
    type ChartState,
    useChart,
    useChartSelector,
} from "@fragiola/charts-react";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// stable selectors: each button re-renders only when its slice of the state changes
const shownDays = (state: ChartState) => state.viewport.day;
const brushedDays = (state: ChartState) =>
    state.brush?.ranges.find((range) => range.axisId === "day")?.range;

const period = (range: readonly [number, number]) =>
    `${format.day(range[0])} to ${format.day(range[1])}`;

/**
 * Your own controls over the chart's model: they read the viewport and the brush, and run
 * commands. A button is enabled by what its command would do, so it cannot drift from it.
 */
export function Toolbar() {
    const { model } = useChart();
    const shown = useChartSelector(shownDays);
    const brushed = useChartSelector(brushedDays);
    return (
        <>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={!brushed}
                onClick={() =>
                    // one step: every brushed axis is fitted, then the brush goes
                    model.run("batch", {
                        commands: [
                            {
                                command: "viewport.fit",
                                payload: { to: "brush" },
                            },
                            { command: "brush.clear" },
                        ],
                    })
                }
            >
                Zoom to brush
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={!shown}
                onClick={() => model.run("viewport.reset", {})}
            >
                Reset zoom
            </Clickable.Button>
            <output data-testid="period" className={styles.period}>
                {brushed
                    ? `Brushed: ${period(brushed)}`
                    : shown
                      ? `Showing ${period(shown)}`
                      : "Showing all of 2025"}
            </output>
        </>
    );
}
