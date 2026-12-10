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
import type {
    AnnotationKind,
    AnnotationView,
    ChartTypes,
} from "@fragiola/charts";
import { ChartAnnotation } from "../directives/chart-annotation.ts";
import { engineValue, injectChartInternal } from "../inject/internal.ts";
import { bindAttributes } from "../utils/bind-attributes.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import { injectHost } from "../utils/host.ts";

/** The annotations layer's state. */
export interface ChartAnnotationsState {
    /** how many annotations it draws */
    readonly count: number;
}

/** What the app's template for an annotation is given: `let annotation`. */
export interface ChartAnnotationsContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: AnnotationView<T>;
    readonly annotation: AnnotationView<T>;
}

/**
 * `[chartAnnotationsTemplate]`: the app's template for each annotation, inside
 * `[chartAnnotations]`: its shape (`[chartAnnotation]`) and its own label.
 */
@Directive({ selector: "[chartAnnotationsTemplate]" })
export class ChartAnnotationsTemplate {
    /** @internal */
    readonly template =
        inject<TemplateRef<ChartAnnotationsContext>>(TemplateRef);

    static ngTemplateContextGuard(
        _template: ChartAnnotationsTemplate,
        _context: unknown,
    ): _context is ChartAnnotationsContext {
        return true;
    }
}

/**
 * `[chartAnnotations]`: a `g` (the app's) with one `[chartAnnotation]` (a `line`, a `rect` or a
 * `circle` by its kind) or the app's template per annotation of the document, in its order,
 * placed by the core from the axes (a zoom or a pan places them again). Over or under the series
 * by where it is in the plot; two of them with `kind` put bands under the marks and lines over.
 */
@Component({
    selector: "[chartAnnotations]",
    exportAs: "chartAnnotations",
    imports: [ChartOutlet, ChartAnnotation],
    template: `@for (annotation of annotations(); track annotation.annotationId) {@if (item(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="{ $implicit: annotation, annotation: annotation }" />} @else {@switch (annotation.kind) {@case ("line") {<svg:line [chartAnnotation]="annotation" />} @case ("band") {<svg:rect [chartAnnotation]="annotation" />} @default {<svg:circle [chartAnnotation]="annotation" />}}}}`,
})
export class ChartAnnotations {
    /** only the annotations of this kind (`"line"`, `"band"`, `"point"`) */
    readonly kind = input<AnnotationKind | undefined>();
    /** the layer's state */
    readonly state: Signal<ChartAnnotationsState>;
    /** @internal */
    protected readonly item = contentChild(ChartAnnotationsTemplate);
    /** @internal */
    protected readonly annotations: Signal<readonly AnnotationView[]>;

    constructor() {
        const element = injectHost<SVGGElement>();
        const internal = injectChartInternal();
        const all = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").annotations,
        );
        this.annotations = computed(() => {
            const kind = this.kind();
            return kind === undefined
                ? all()
                : all().filter((annotation) => annotation.kind === kind);
        });
        this.state = computed(() => ({ count: this.annotations().length }));
        bindAttributes(element, () => ({
            "data-charts-part": "annotations",
        }));
    }
}
