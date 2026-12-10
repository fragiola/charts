import { computed, Directive, input, type Signal } from "@angular/core";
import { type Guide, markPath } from "@fragiola/charts";
import { bindAttributes, dataAttributes } from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** A guide's state. */
export interface ChartGuideState {
    readonly guide: Guide;
}

/**
 * `[chartGuide]="guide"`: one guide of the chart's layout on the app's `path` (a ring, a spoke, a
 * band, a tick, a radar's area, a needle, a 3D axis), `data-kind` naming it.
 */
@Directive({ selector: "[chartGuide]", exportAs: "chartGuide" })
export class ChartGuide {
    /** the guide (`[chartGuide]="guide"`) */
    readonly guide = input.required<Guide>({ alias: "chartGuide" });
    /** the guide's state */
    readonly state: Signal<ChartGuideState>;

    constructor() {
        const element = injectHost<SVGPathElement>();
        this.state = computed(() => ({ guide: this.guide() }));
        bindAttributes(element, () => {
            const guide = this.guide();
            return {
                ...dataAttributes({
                    "charts-part": "guide",
                    kind: guide.kind,
                    index: guide.index,
                    "series-id": guide.seriesId,
                }),
                d: markPath(guide.shape),
            };
        });
    }
}
