<!-- Counts, under `name`, every new `value` it is given (an effect that reads it). Renders nothing. -->
<script lang="ts">
    import { untrack } from "svelte";

    let {
        name,
        value,
        counted,
    }: { name: string; value: unknown; counted: (name: string) => void } = $props();

    $effect(() => {
        value;
        untrack(() => counted(name));
    });
</script>
