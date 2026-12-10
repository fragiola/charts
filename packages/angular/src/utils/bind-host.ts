import { ElementRef, inject } from "@angular/core";
import { type AttributeRecord, bindAttributes } from "./bind-attributes.ts";
import { onDestroy } from "./host.ts";

/**
 * @internal What an injection function of a part does with its `props`: binds them on the host
 * element of the directive or component it is called in (its attributes, and its click), as the
 * part's own directive does. Outside a directive or a component it binds nothing.
 */
export function bindOnHost(
    props: () => AttributeRecord,
    onClick?: () => void,
): void {
    const host = inject<ElementRef<Element>>(ElementRef, {
        optional: true,
    })?.nativeElement;
    if (!host || typeof host.setAttribute !== "function") return;
    bindAttributes(host, props);
    if (onClick) {
        host.addEventListener("click", onClick);
        onDestroy(() => host.removeEventListener("click", onClick));
    }
}
