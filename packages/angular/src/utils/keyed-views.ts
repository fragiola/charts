// A structural part's views (`*chartBars`, `*chartPoints`, `*chartAxisTicks`): one view of the
// app's template per entity, kept by key. The core keeps an unchanged bar, point or tick the same
// object, so a view whose context holds the same values is not touched (packages/react's
// `MemoCall`): a frame renders only what changed.
import {
    type EmbeddedViewRef,
    effect,
    inject,
    TemplateRef,
    untracked,
    ViewContainerRef,
} from "@angular/core";

const sameContext = (a: object, b: object) => {
    const before = a as Record<string, unknown>;
    return Object.entries(b).every(([key, value]) =>
        Object.is(before[key], value),
    );
};

/** @internal Renders the structural directive's template once per item, by key, in order. */
export function bindKeyedViews<E, C extends object>(
    items: () => readonly E[],
    key: (item: E) => unknown,
    context: (item: E) => C,
): void {
    const container = inject(ViewContainerRef);
    const template = inject<TemplateRef<C>>(TemplateRef);
    let views = new Map<unknown, EmbeddedViewRef<C>>();
    effect(() => {
        const list = items();
        untracked(() => {
            const next = new Map<unknown, EmbeddedViewRef<C>>();
            list.forEach((item, index) => {
                const id = key(item);
                const made = context(item);
                let view = views.get(id);
                if (view) {
                    views.delete(id);
                    if (!sameContext(view.context, made)) {
                        Object.assign(view.context, made);
                        view.markForCheck();
                    }
                    if (container.indexOf(view) !== index) {
                        container.move(view, index);
                    }
                } else {
                    view = container.createEmbeddedView(template, made, index);
                }
                next.set(id, view);
            });
            for (const view of views.values()) view.destroy();
            views = next;
        });
    });
}
