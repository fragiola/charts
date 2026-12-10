import { type Guide, markPath } from "@fragiola/charts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

/** A guide's state. */
export interface ChartGuideState {
    readonly guide: Guide;
}

export interface ChartGuideProps extends PrimitiveProps {
    guide: Guide;
}

export type ChartGuideSlots = RenderSlot<ChartGuideState>;

/**
 * `Chart.Guide`: one guide of the chart's layout as a `path` (a ring, a spoke, a band, a tick, a
 * radar's area, a needle, a 3D axis), `data-kind` naming it.
 */
export const ChartGuide: ChartComponent<ChartGuideProps, ChartGuideSlots> =
    definePrimitive<ChartGuideProps, ChartGuideSlots>(
        "Guide",
        ["guide", "as"],
        (props, { attrs, slots }) =>
            () => {
                const { guide } = props;
                return renderElement({
                    tag: "path",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: { guide },
                    props: {
                        ...dataAttributes({
                            "charts-part": "guide",
                            kind: guide.kind,
                            index: guide.index,
                            "series-id": guide.seriesId,
                        }),
                        d: markPath(guide.shape),
                    },
                });
            },
    );
