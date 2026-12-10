<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { cn } from "#/lib/cn";

    let {
        class: className,
        children,
        ...rest
    }: Omit<HTMLAttributes<HTMLElement>, "class"> & {
        class?: string;
        children?: Snippet;
    } = $props();
</script>

<kbd
    data-slot="kbd"
    {...rest}
    class={cn(
        "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1",
        "rounded-sm border border-palette-line bg-palette-soft px-1",
        "font-sans text-xs font-medium text-palette-accent select-none",
        "[&_svg:not([class*='size-'])]:size-icon-xs",
        className,
    )}>{@render children?.()}</kbd
>
