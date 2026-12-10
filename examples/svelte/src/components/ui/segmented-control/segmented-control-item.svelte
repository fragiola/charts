<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLButtonAttributes } from "svelte/elements";
    import { foundation } from "#/components/families/foundation";
    import { cn } from "#/lib/cn";
    import { getSegmentedControl } from "./context";

    type Props = Omit<HTMLButtonAttributes, "class" | "value" | "disabled"> & {
        value: string;
        disabled?: boolean;
        class?: string;
        children?: Snippet;
    };

    let { value, disabled = false, class: className, children, onclick, ...rest }: Props = $props();

    const INNER_RADIUS = "rounded-[max(0px,calc(var(--radius-control)-2px))]";

    const group = getSegmentedControl();
    const checked = $derived(group.value === value);
    const off = $derived(disabled || group.disabled);
</script>

<!-- one tab stop: the checked item (any enabled one when none is checked) -->
<button
    type="button"
    role="radio"
    data-slot="segmented-control-item"
    aria-checked={checked}
    tabindex={checked || group.value === undefined ? 0 : -1}
    disabled={off}
    data-disabled={off ? "" : undefined}
    data-checked={checked ? "" : undefined}
    data-unchecked={checked ? undefined : ""}
    data-active={checked ? "" : undefined}
    {...rest}
    onclick={(event) => {
        group.select(value);
        onclick?.(event);
    }}
    class={cn(
        foundation.hover(),
        foundation.current(),
        foundation.focusInset(),
        foundation.disabled(),
        INNER_RADIUS,
        `
        current:bg-transparent
        inline-flex flex-1 cursor-pointer items-center justify-center
        gap-2 whitespace-nowrap px-3 text-sm text-palette-accent/85
        select-none transition-colors duration-150
        [&_svg:not([class*='size-'])]:size-icon
        `,
        className,
    )}
>
    {@render children?.()}
</button>
