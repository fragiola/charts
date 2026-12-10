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

<kbd data-slot="kbd-group" {...rest} class={cn("inline-flex items-center gap-1 font-sans", className)}
    >{@render children?.()}</kbd
>
