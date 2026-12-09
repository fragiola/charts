/** `Intl.NumberFormat` takes up to this many fraction digits everywhere. */
const MAX_DIGITS = 20;

/**
 * The fraction digits that write a tick step exactly, so two ticks a step apart never read the
 * same: 0 for a step of 1 or 500, 1 for 0.5, 2 for 0.25, 3 for 0.001. At most 20.
 */
export function tickFractionDigits(step: number): number {
    if (!Number.isFinite(step) || step === 0) return 0;
    // the shortest decimal that is this number, as mantissa and exponent: 0.25 is "2.5e-1"
    const [mantissa = "", exponent = "0"] = Math.abs(step)
        .toExponential()
        .split("e");
    const digits = (mantissa.split(".")[1]?.length ?? 0) - Number(exponent);
    return Math.min(MAX_DIGITS, Math.max(0, digits));
}
