import {
    Component,
    computed,
    contentChild,
    Directive,
    inject,
    input,
    type Signal,
    TemplateRef,
} from "@angular/core";
import { type Guide, type LayoutView, layoutStep } from "@fragiola/charts";
import { ChartGuide } from "../directives/chart-guide.ts";
import { chartGesture } from "../inject/inject-chart-gesture.ts";
import { chartLayout } from "../inject/inject-chart-layout.ts";
import { injectChartInternal } from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import { injectHost } from "../utils/host.ts";

/** The guides layer's state. */
export interface ChartGuidesState {
    readonly count: number;
}

/** What the app's template for a guide is given: `let guide`. */
export interface ChartGuidesContext {
    readonly $implicit: Guide;
    readonly guide: Guide;
}

/** `[chartGuidesTemplate]`: the app's template for each guide, inside `[chartGuides]`; its labels are the app's. */
@Directive({ selector: "[chartGuidesTemplate]" })
export class ChartGuidesTemplate {
    /** @internal */
    readonly template = inject<TemplateRef<ChartGuidesContext>>(TemplateRef);

    static ngTemplateContextGuard(
        _template: ChartGuidesTemplate,
        _context: unknown,
    ): _context is ChartGuidesContext {
        return true;
    }
}

/** `[chartGuides]`: a `g` (the app's) with one `[chartGuide]` path (or the app's template) per guide of the layout. */
@Component({
    selector: "[chartGuides]",
    exportAs: "chartGuides",
    imports: [ChartOutlet, ChartGuide],
    template: `@for (guide of guides(); track key(guide)) {@if (item(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="{ $implicit: guide, guide: guide }" />} @else {<svg:path [chartGuide]="guide" />}}`,
})
export class ChartGuides {
    /** only the guides of this kind (`"ring"`, `"spoke"`, ...) */
    readonly kind = input<string | undefined>();
    /** the layer's state */
    readonly state: Signal<ChartGuidesState>;
    /** @internal */
    protected readonly key = (guide: Guide) =>
        `${guide.kind}\u0000${guide.index}\u0000${guide.seriesId ?? ""}`;
    /** @internal */
    protected readonly item = contentChild(ChartGuidesTemplate);
    /** @internal */
    protected readonly guides: Signal<readonly Guide[]>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const internal = injectChartInternal();
        const current = chartLayout(internal);
        const gesture = chartGesture(internal);
        // as `[chartMarks]`: during a gesture the guides drawn at rest follow one transform
        let atRest: LayoutView | undefined;
        const drawn = computed(() => {
            const { zooming, panning, pressing } = gesture();
            const step = layoutStep(
                atRest,
                current(),
                zooming || panning || pressing,
            );
            if (!step) atRest = current();
            return { step, layout: step ? atRest : current() };
        });
        this.guides = computed(() => {
            const kind = this.kind();
            return (drawn().layout?.guides ?? []).filter(
                (guide) => kind === undefined || guide.kind === kind,
            );
        });
        this.state = computed(() => ({ count: this.guides().length }));
        bindAttributes(element, () => {
            const { step } = drawn();
            return {
                "data-charts-part": "guides",
                transform: step
                    ? `matrix(${step.x.k} 0 0 ${step.y.k} ${step.x.t} ${step.y.t})`
                    : undefined,
            };
        });
    }
}
