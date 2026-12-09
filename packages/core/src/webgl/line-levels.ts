// A dense line's level of detail on the GPU (Epic #16, Issue #15). The WebGL painter draws a line
// as one capsule per segment, so a million points were a million capsules a frame however many
// pixels they shared. The levels are the line's min-max downsampling, made once at upload and
// never at a zoom or pan step: level `j` splits the slots in blocks of `LEVEL_BASE × LEVEL_FACTOR^j`
// and keeps, per block, the slot of its lowest and of its highest value, in slot order. The picks
// of a level are themselves a polyline (two vertices a block), uploaded in the values' own layout
// to one buffer beside the series', and a frame draws the coarsest level whose blocks are at most
// half a device pixel wide (`lineLevelAt`), by the attributes' offset: nothing is uploaded, no
// value is read.
//
// Why half a device pixel: within a block the line covers every y from its lowest to its highest
// value, and so does the segment between the two picks; between two blocks both the line and the
// picks run on from one block's values to the next's. So every pixel one of them inks has ink of
// the other within the two blocks' width, one device pixel.
//
// The first level is an eighth of the series' own buffer and each next one a quarter of the one
// below: all of them together take a sixth of it. Only the picks' slots are kept on the CPU (8
// bytes a block). A level is picked from the level below it, so an append reads its tail and four
// blocks a level.

type Values = Float64Array | Float32Array;

/** slots in a block of the first level */
export const LEVEL_BASE = 16;
/** blocks of a level in a block of the next */
export const LEVEL_FACTOR = 4;
/** a level with fewer blocks than this is not kept: no plot is that narrow */
export const LEVEL_MIN_BLOCKS = 64;
/** the widest a block may be to stand for its slots, in device pixels */
export const LEVEL_BLOCK_PIXELS = 0.5;

export interface LineLevels {
    /** per level, the slots of each block's lowest and highest value, the earlier first */
    readonly picks: readonly Uint32Array[];
    /** per level, the slots in a block */
    readonly sizes: readonly number[];
    /** per level, where its vertices start in the levels' buffer, in slots */
    readonly offsets: readonly number[];
    /** the slots of the levels' buffer */
    readonly slots: number;
}

/** The levels of a buffer of `capacity` slots, empty; undefined when it is too short for one. */
export function createLineLevels(capacity: number): LineLevels | undefined {
    const picks: Uint32Array[] = [];
    const sizes: number[] = [];
    const offsets: number[] = [];
    let slots = 0;
    for (let size = LEVEL_BASE; ; size *= LEVEL_FACTOR) {
        const blocks = Math.ceil(capacity / size);
        if (blocks < LEVEL_MIN_BLOCKS) break;
        picks.push(new Uint32Array(blocks * 2));
        sizes.push(size);
        offsets.push(slots);
        slots += blocks * 2;
    }
    return picks.length > 0 ? { picks, sizes, offsets, slots } : undefined;
}

/**
 * Brings the levels up to date with the slots `[from, to)` (a chunk that arrived, an append's
 * tail), `to` being the end of the slots there are. `y` holds the values from slot `first` on (a
 * stream's dropped head is before it, and is never read). Returns, per level, the blocks
 * `[from, to)` whose picks may have changed.
 */
export function extendLineLevels(
    levels: LineLevels,
    y: Values,
    first: number,
    from: number,
    to: number,
): readonly (readonly [number, number])[] {
    const changed: (readonly [number, number])[] = [];
    const size = levels.sizes[0] as number;
    const base = levels.picks[0] as Uint32Array;
    let b0 = Math.floor(from / size);
    let b1 = Math.ceil(to / size);
    for (let block = b0; block < b1; block++) {
        const start = Math.max(block * size, first);
        const stop = Math.min((block + 1) * size, to);
        let low = start;
        let high = start;
        let min = Number.POSITIVE_INFINITY;
        let max = Number.NEGATIVE_INFINITY;
        for (let slot = start; slot < stop; slot++) {
            const value = y[slot - first] as number;
            if (value < min) {
                min = value;
                low = slot;
            }
            if (value > max) {
                max = value;
                high = slot;
            }
        }
        base[block * 2] = Math.min(low, high);
        base[block * 2 + 1] = Math.max(low, high);
    }
    changed.push([b0, b1]);
    for (let level = 1; level < levels.picks.length; level++) {
        const below = levels.picks[level - 1] as Uint32Array;
        const own = levels.picks[level] as Uint32Array;
        const p0 = Math.floor(b0 / LEVEL_FACTOR);
        const p1 = Math.ceil(b1 / LEVEL_FACTOR);
        for (let block = p0; block < p1; block++) {
            const start = block * LEVEL_FACTOR * 2;
            const stop = Math.min((block + 1) * LEVEL_FACTOR, b1) * 2;
            let low = -1;
            let high = -1;
            let min = Number.POSITIVE_INFINITY;
            let max = Number.NEGATIVE_INFINITY;
            for (let pick = start; pick < stop; pick++) {
                const slot = below[pick] as number;
                // a pick of a block the head left: its value is gone
                if (slot < first) continue;
                const value = y[slot - first] as number;
                if (value < min) {
                    min = value;
                    low = slot;
                }
                if (value > max) {
                    max = value;
                    high = slot;
                }
            }
            if (low < 0 || high < 0) {
                // no value among them: any slot there is (a missing value breaks the line)
                low = high = Math.max(first, below[stop - 1] as number);
            }
            own[block * 2] = Math.min(low, high);
            own[block * 2 + 1] = Math.max(low, high);
        }
        changed.push([p0, p1]);
        b0 = p0;
        b1 = p1;
    }
    return changed;
}

/**
 * The coarsest level whose blocks are at most half a device pixel wide when a slot is
 * `slotPixels` device pixels from the next at most; -1 when every segment is to be drawn.
 */
export function lineLevelAt(levels: LineLevels, slotPixels: number): number {
    let level = -1;
    for (let at = 0; at < levels.sizes.length; at++) {
        if ((levels.sizes[at] as number) * slotPixels > LEVEL_BLOCK_PIXELS)
            break;
        level = at;
    }
    return level;
}
