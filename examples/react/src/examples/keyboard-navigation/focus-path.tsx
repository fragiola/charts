import {
    type ChartState,
    useChart,
    useChartSelector,
} from "@fragiola/charts-react";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// the two fields the focus is made of: a point wins over a series
const focusedPoint = (state: ChartState) => state.focusedPoint;
const focusedSeries = (state: ChartState) => state.focusedSeriesId;

/**
 * Where the focus is, read from the model, and four buttons that move it. The buttons run the
 * commands the keys run (`focus.previous`, `focus.next`, `focus.in`, `focus.out`): the focus is
 * not the keyboard's alone, so a switch device, a voice command or an assistant can walk the
 * chart the same way. `model.can` says whether a move would do anything.
 */
export function FocusPath(props: { nameOf: (seriesId: string) => string }) {
    const { model } = useChart();
    const point = useChartSelector(focusedPoint);
    const seriesId = useChartSelector(focusedSeries) ?? point?.seriesId;
    const level = point ? "point" : seriesId ? "series" : "chart";
    return (
        <div className={styles.path}>
            <output
                data-testid="focus-path"
                data-level={level}
                className={styles.pathText}
            >
                Focus: Chart
                {seriesId ? ` › ${props.nameOf(seriesId)}` : ""}
                {point ? ` › ${format.month(point.index)}` : ""}
            </output>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={!model.can("focus.previous", {})}
                onClick={() => model.run("focus.previous", {})}
            >
                Previous
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={!model.can("focus.next", {})}
                onClick={() => model.run("focus.next", {})}
            >
                Next
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={!model.can("focus.in", {})}
                onClick={() => model.run("focus.in", {})}
            >
                In
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={!model.can("focus.out", {})}
                onClick={() => model.run("focus.out", {})}
            >
                Out
            </Clickable.Button>
        </div>
    );
}
