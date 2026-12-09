import { pointsInBrush, useChart } from "@fragiola/charts-react";
import { useEffect, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

interface Count {
    readonly seriesId: string;
    readonly points: number;
}

/**
 * What the brushed rectangle holds, counted when a brush gesture ends (its last commit is the
 * one that is not transient), and two things to do with it. The brush only marks a region: the
 * counting, the zoom and the words are the app's.
 */
export function BrushSummary(props: { nameOf: (seriesId: string) => string }) {
    const { model, data } = useChart();
    const [counts, setCounts] = useState<readonly Count[] | null>(null);

    useEffect(
        () =>
            model.subscribe((event) => {
                if (event.transient) return;
                if (event.before.brush === event.after.brush) return;
                if (!event.after.brush) return setCounts(null);
                const bySeries = new Map<string, number>();
                for (const point of pointsInBrush(event.after, data)) {
                    bySeries.set(
                        point.seriesId,
                        (bySeries.get(point.seriesId) ?? 0) + 1,
                    );
                }
                setCounts(
                    [...bySeries].map(([seriesId, points]) => ({
                        seriesId,
                        points,
                    })),
                );
            }),
        [model, data],
    );

    const total = counts?.reduce((sum, count) => sum + count.points, 0) ?? 0;
    return (
        <div className={styles.bar}>
            <output data-testid="brushed" className={styles.brushed}>
                {counts === null
                    ? "Shift + drag to brush a region"
                    : `${format.number(total)} points in the region${
                          counts.length > 0
                              ? `: ${counts
                                    .map(
                                        (count) =>
                                            `${props.nameOf(count.seriesId)} ${format.number(count.points)}`,
                                    )
                                    .join(", ")}`
                              : ""
                      }`}
            </output>
            <Clickable.Button
                variant="outline"
                size="sm"
                disabled={counts === null}
                onClick={() =>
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
                Zoom to region
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                onClick={() =>
                    model.run("batch", {
                        commands: [
                            { command: "brush.clear" },
                            { command: "viewport.reset" },
                        ],
                    })
                }
            >
                Reset
            </Clickable.Button>
        </div>
    );
}
