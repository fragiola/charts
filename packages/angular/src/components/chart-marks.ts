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
import {
    isBufferView,
    type LayoutView,
    layoutStep,
    type Mark,
} from "@fragiola/charts";
import { ChartMark } from "../directives/chart-mark.ts";
import { chartGesture } from "../inject/inject-chart-gesture.ts";
import { chartLayout } from "../inject/inject-chart-layout.ts";
import {
    engineValue,
    injectChartInternal,
    modelValue,
} from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import { injectHost, optionalBoolean } from "../utils/host.ts";

/** The marks layer's state. */
export interface ChartMarksState {
    readonly count: number;
}

/** What the app's template for a mark is given: `let mark`. */
export interface ChartMarksContext {
    readonly $implicit: Mark;
    readonly mark: Mark;
}

/** `[chartMarksTemplate]`: the app's template for each mark, inside `[chartMarks]`. */
@Directive({ selector: "[chartMarksTemplate]" })
export class ChartMarksTemplate {
    /** @internal */
    readonly template = inject<TemplateRef<ChartMarksContext>>(TemplateRef);

    static ngTemplateContextGuard(
        _template: ChartMarksTemplate,
        _context: unknown,
    ): _context is ChartMarksContext {
        return true;
    }
}

/**
 * `[chartMarks]`: a `g` (the app's) with one `[chartMark]` path (or the app's
 * `[chartMarksTemplate]`) per mark of the chart's layout, in drawing order. During a zoom, a pan or
 * a layout's drag the marks drawn at rest stay, and one transform on the layer follows the
 * viewport (`layoutStep`); they are drawn again at rest.
 */
@Component({
    selector: "[chartMarks]",
    exportAs: "chartMarks",
    imports: [ChartOutlet, ChartMark],
    template: `@for (mark of marks(); track key(mark)) {@if (item(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="{ $implicit: mark, mark: mark }" />} @else {<svg:path [chartMark]="mark" />}}`,
})
export class ChartMarks {
    /** only this series' marks */
    readonly seriesId = input<string | undefined>();
    /** only the marks of this part (`"stem"`, `"head"`); `null`: only those of none */
    readonly part = input<string | null | undefined>();
    /** only the selected marks: a canvas-drawn layout's selection in the DOM */
    readonly selected = input<boolean | undefined, unknown>(undefined, {
        transform: optionalBoolean,
    });
    /** only the hovered mark: a canvas-drawn layout's hover in the DOM */
    readonly hovered = input<boolean | undefined, unknown>(undefined, {
        transform: optionalBoolean,
    });
    /** the layer's state */
    readonly state: Signal<ChartMarksState>;
    /** @internal */
    protected readonly key = (mark: Mark) =>
        `${mark.seriesId}\u0000${mark.index}\u0000${mark.part ?? ""}`;
    /** @internal */
    protected readonly item = contentChild(ChartMarksTemplate);
    /** @internal */
    protected readonly marks: Signal<readonly Mark[]>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const internal = injectChartInternal();
        const current = chartLayout(internal);
        const gesture = chartGesture(internal);
        let atRest: LayoutView | undefined;
        const drawn = computed(() => {
            const { zooming, panning, pressing } = gesture();
            const step = layoutStep(
                atRest,
                current(),
                (zooming || panning || pressing) &&
                    this.hovered() === undefined &&
                    this.selected() === undefined,
                true,
            );
            if (!step) atRest = current();
            return { step, layout: step ? atRest : current() };
        });
        const hover = engineValue(internal, ["hover"], (engine) =>
            this.hovered() ? (engine.get("hover")?.target ?? null) : undefined,
        );
        const selection = modelValue(internal, (state) =>
            this.selected() ? state.selection : undefined,
        );
        this.marks = computed((): readonly Mark[] => {
            const { layout } = drawn();
            // the hovered and selected marks are made on their own: a layout on the render
            // pipeline makes every mark as an object only when all of them are read
            const hovered = hover();
            if (hovered !== undefined) {
                const mark = hovered ? layout?.markOf(hovered) : undefined;
                return mark ? [mark] : [];
            }
            const selected = selection();
            if (selected) {
                return selected.flatMap((point) => {
                    const mark = layout?.markOf(point);
                    return mark ? [mark] : [];
                });
            }
            const all =
                (layout && isBufferView(layout)
                    ? layout.allMarks
                    : layout?.marks) ?? [];
            const seriesId = this.seriesId();
            const part = this.part();
            if (seriesId === undefined && part === undefined) return all;
            return all.filter(
                (mark) =>
                    (seriesId === undefined || mark.seriesId === seriesId) &&
                    (part === undefined || (mark.part ?? null) === part),
            );
        });
        this.state = computed(() => ({ count: this.marks().length }));
        bindAttributes(element, () => {
            const { step } = drawn();
            return {
                "data-charts-part": "marks",
                transform: step
                    ? `matrix(${step.x.k} 0 0 ${step.y.k} ${step.x.t} ${step.y.t})`
                    : undefined,
            };
        });
    }
}
