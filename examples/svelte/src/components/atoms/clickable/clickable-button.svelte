<!-- `Clickable.Button`: a native `<button>` with the clickable's classes (index.ts). -->
<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLButtonAttributes } from "svelte/elements";
    import { cn } from "#/lib/cn";
    import { type ClickableVariants, clickable } from "./clickable";

    type Props = Omit<HTMLButtonAttributes, "class" | "disabled"> & {
        variant?: ClickableVariants["variant"];
        size?: ClickableVariants["size"];
        shape?: ClickableVariants["shape"];
        disabled?: boolean;
        class?: string;
        ref?: HTMLButtonElement | null;
        children?: Snippet;
    };

    let {
        variant,
        size,
        shape,
        disabled = false,
        class: className,
        ref = $bindable(null),
        children,
        ...rest
    }: Props = $props();
</script>

<button
    bind:this={ref}
    type="button"
    data-slot="clickable-button"
    {...rest}
    {disabled}
    class={cn(clickable({ variant, size, shape, disabled: disabled || undefined }), className)}
>
    {@render children?.()}
</button>
