// The clip path of a `Chart.Plot` or a `Chart.Layer`: the plot area's rectangle, which re-renders
// when the plot moves only (packages/react's `PlotClip`).
import { defineComponent, h } from "vue";
import { useEngineValue } from "../composables/internal.ts";

/** @internal the plot area's rectangle in a clip path of the given id */
export const PlotClip = defineComponent(
    (props: { id: string }) => {
        const plot = useEngineValue(
            ["view"],
            (engine) => engine.get("view").plot,
        );
        return () =>
            h("defs", { "data-charts-part": "defs" }, [
                h(
                    "clipPath",
                    { id: props.id, "data-charts-part": "plot-clip" },
                    [
                        h("rect", {
                            "data-charts-part": "plot-clip-rect",
                            x: plot.value.x,
                            y: plot.value.y,
                            width: Math.max(0, plot.value.width),
                            height: Math.max(0, plot.value.height),
                        }),
                    ],
                ),
            ]);
    },
    { name: "ChartPlotClip", props: ["id"] },
);
