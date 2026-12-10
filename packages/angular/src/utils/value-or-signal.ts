import type { Signal } from "@angular/core";

/**
 * An argument of an injection function that may change: a value, a signal or a getter (read
 * where it is used, so a computed that reads it follows it).
 */
export type ValueOrSignal<V> = V | Signal<V> | (() => V);

/** @internal The value now of a {@link ValueOrSignal}. */
export function readValue<V>(given: ValueOrSignal<V>): V {
    return typeof given === "function" ? (given as () => V)() : given;
}
