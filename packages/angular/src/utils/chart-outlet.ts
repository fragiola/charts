// What a collection part does with the app's template for an entity (a series, a mark, a legend
// entry): one view per entity, created with the injector of the place it is rendered in (a
// series' `g`, so the parts inside the app's template find their series), its context updated in
// place when the part's `@for` hands it another entity with the same key.
import {
    Directive,
    type EmbeddedViewRef,
    effect,
    Injector,
    inject,
    input,
    type TemplateRef,
    untracked,
    ViewContainerRef,
} from "@angular/core";

/** @internal Renders `template` with `context` here; another template makes another view. */
@Directive({ selector: "[chartOutlet]" })
export class ChartOutlet<C extends object> {
    readonly chartOutlet = input.required<TemplateRef<C>>();
    readonly chartOutletContext = input.required<C>();

    constructor() {
        const container = inject(ViewContainerRef);
        const injector = inject(Injector);
        let view: EmbeddedViewRef<C> | null = null;
        let rendered: TemplateRef<C> | null = null;
        effect(() => {
            const template = this.chartOutlet();
            const context = this.chartOutletContext();
            untracked(() => {
                if (view && rendered === template) {
                    Object.assign(view.context, context);
                    view.markForCheck();
                    return;
                }
                container.clear();
                rendered = template;
                view = container.createEmbeddedView(
                    template,
                    { ...context },
                    {
                        injector,
                    },
                );
            });
        });
    }
}
