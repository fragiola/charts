<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { cn } from "#/lib/cn";

    let {
        class: className,
        children,
        ...rest
    }: Omit<HTMLAttributes<HTMLSpanElement>, "class"> & {
        class?: string;
        children?: Snippet;
    } = $props();
</script>

<span data-slot="segmented-control-item-text" {...rest} class={cn("truncate", className)}
    >{@render children?.()}</span
>
