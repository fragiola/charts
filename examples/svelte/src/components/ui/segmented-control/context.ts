// What a segmented control's root gives its items.
import { getContext, setContext } from "svelte";

export interface SegmentedControlContext {
    /** the checked value */
    readonly value: string | undefined;
    readonly disabled: boolean;
    select(value: string): void;
}

const KEY = Symbol("segmented-control");

export function setSegmentedControl(context: SegmentedControlContext): void {
    setContext(KEY, context);
}

export function getSegmentedControl(): SegmentedControlContext {
    const context = getContext<SegmentedControlContext | undefined>(KEY);
    if (!context) {
        throw new Error(
            "SegmentedControl.Item must be inside SegmentedControl.Root",
        );
    }
    return context;
}
