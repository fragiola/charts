<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { foundation } from "#/components/families/foundation";
    import { cn } from "#/lib/cn";
    import { setSegmentedControl } from "./context";

    type Props = Omit<HTMLAttributes<HTMLDivElement>, "class" | "dir"> & {
        value?: string;
        onvaluechange?: (value: string) => void;
        orientation?: "horizontal" | "vertical";
        disabled?: boolean;
        class?: string;
        children?: Snippet;
    };

    let {
        value = $bindable(),
        onvaluechange,
        orientation = "horizontal",
        disabled = false,
        class: className,
        children,
        ...rest
    }: Props = $props();

    const INNER_RADIUS = "rounded-[max(0px,calc(var(--radius-control)-2px))]";

    let root = $state<HTMLDivElement>();
    let box = $state.raw<string | undefined>();

    setSegmentedControl({
        get value() {
            return value;
        },
        get disabled() {
            return disabled;
        },
        select(next) {
            if (next === value) return;
            value = next;
            onvaluechange?.(next);
        },
    });

    const radios = () =>
        [...(root?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])].filter(
            (radio) => !radio.disabled,
        );

    /**
     * Down and Right check the next item, Up and Left the previous one (Right and Left swapped in
     * RTL), Home and End the ends; the focus moves with the check.
     */
    function onkeydown(event: KeyboardEvent): void {
        const all = radios();
        const at = all.indexOf(event.target as HTMLButtonElement);
        if (at < 0) return;
        const rtl = root !== undefined && getComputedStyle(root).direction === "rtl";
        const step: Record<string, number> = {
            ArrowDown: 1,
            ArrowUp: -1,
            ArrowRight: rtl ? -1 : 1,
            ArrowLeft: rtl ? 1 : -1,
        };
        let next: number;
        if (event.key in step) next = (at + (step[event.key] ?? 0) + all.length) % all.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = all.length - 1;
        else return;
        event.preventDefault();
        all[next]?.focus();
        all[next]?.click();
    }

    /** The checked item's box from the root's padding box, as the indicator's CSS variables. */
    function indicatorBox(el: HTMLElement, item: HTMLElement): string {
        const rtl = getComputedStyle(el).direction === "rtl";
        const rootRect = el.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        const left = itemRect.left - rootRect.left - el.clientLeft;
        const top = itemRect.top - rootRect.top - el.clientTop;
        const right = el.clientWidth - left - itemRect.width;
        const bottom = el.clientHeight - top - itemRect.height;
        return Object.entries({
            "--segment-indicator-inset-inline-start": `${rtl ? right : left}px`,
            "--segment-indicator-inset-block-start": `${top}px`,
            "--segment-indicator-inline-size": `${itemRect.width}px`,
            "--segment-indicator-block-size": `${itemRect.height}px`,
            "--segment-indicator-left": `${left}px`,
            "--segment-indicator-right": `${right}px`,
            "--segment-indicator-top": `${top}px`,
            "--segment-indicator-bottom": `${bottom}px`,
            "--segment-indicator-width": `${itemRect.width}px`,
            "--segment-indicator-height": `${itemRect.height}px`,
        })
            .map(([name, length]) => `${name}: ${length}`)
            .join("; ");
    }

    $effect(() => {
        const el = root;
        if (!el) return;
        let observed: HTMLElement | null = null;
        const measure = () => {
            const checked = el.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
            box = checked ? indicatorBox(el, checked) : undefined;
            if (checked !== observed) {
                if (observed) resize.unobserve(observed);
                if (checked) resize.observe(checked);
                observed = checked;
            }
        };
        const resize = new ResizeObserver(measure);
        resize.observe(el);
        const mutation = new MutationObserver(measure);
        mutation.observe(el, {
            subtree: true,
            attributes: true,
            attributeFilter: ["aria-checked"],
        });
        measure();
        return () => {
            resize.disconnect();
            mutation.disconnect();
        };
    });
</script>

<div
    bind:this={root}
    role="radiogroup"
    data-slot="segmented-control"
    data-orientation={orientation}
    aria-orientation={orientation}
    data-disabled={disabled ? "" : undefined}
    aria-disabled={disabled || undefined}
    {...rest}
    {onkeydown}
    class={cn(
        foundation.box(),
        foundation.disabled(),
        `
        relative isolate inline-flex min-h-control w-fit
        items-stretch gap-0.5 rounded-control p-0.5
        data-[orientation=vertical]:flex-col
        `,
        className,
    )}
>
    {@render children?.()}
    {#if box}
        <span
            aria-hidden="true"
            data-slot="segmented-control-indicator"
            data-active=""
            style={box}
            class={cn(
                foundation.current(),
                INNER_RADIUS,
                `
                absolute -z-10
                inset-s-(--segment-indicator-inset-inline-start)
                top-(--segment-indicator-inset-block-start)
                w-(--segment-indicator-inline-size)
                h-(--segment-indicator-block-size)
                transition-[inset-inline-start,top,width,height]
                duration-200 ease-out motion-reduce:transition-none
                `,
            )}
        ></span>
    {/if}
</div>
