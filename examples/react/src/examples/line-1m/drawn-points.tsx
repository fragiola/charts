import { useChartView } from "@fragiola/charts-react";
import { format } from "../_kit/format";
import { styles } from "./styles";

/**
 * How many points the lines are drawn from now, out of how many the store holds: the view's
 * series are already downsampled, and `points` is their pixels (x and y, interleaved).
 */
export function DrawnPoints(props: { total: number }) {
    const view = useChartView();
    const drawn = view.series.reduce(
        (sum, series) => sum + series.points.length / 2,
        0,
    );
    return (
        <output data-testid="drawn" data-drawn={drawn} className={styles.drawn}>
            Drawing {format.number(drawn)} of {format.number(props.total)}{" "}
            points
        </output>
    );
}
