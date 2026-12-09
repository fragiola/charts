import { LOCAL_TIME_ZONE } from "./resolve-time-zone.ts";

/** The names already asked, so a zone is tried once (constructing a formatter is slow). */
const known = new Map<string, boolean>([
    ["UTC", true],
    [LOCAL_TIME_ZONE, true],
]);

/**
 * Whether a zone setting is one the chart can use: `"UTC"`, `"local"`, or an IANA name the
 * runtime's `Intl` knows (`"America/Sao_Paulo"`).
 */
export function isTimeZone(timeZone: string): boolean {
    let valid = known.get(timeZone);
    if (valid === undefined) {
        try {
            new Intl.DateTimeFormat("en-US", { timeZone });
            valid = true;
        } catch {
            valid = false;
        }
        known.set(timeZone, valid);
    }
    return valid;
}
