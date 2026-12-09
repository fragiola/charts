/**
 * How a line joins its points: straight (`linear`), as steps that change at the next point
 * (`step-after`), at the point before (`step-before`) or halfway (`step-middle`), or as a smooth
 * curve that never leaves the range of the two points it joins (`monotone`).
 */
export type Curve =
    | "linear"
    | "step-before"
    | "step-after"
    | "step-middle"
    | "monotone";

/** The curves, as values (the schema's enum). */
export const CURVES: readonly Curve[] = Object.freeze([
    "linear",
    "step-before",
    "step-after",
    "step-middle",
    "monotone",
]);
