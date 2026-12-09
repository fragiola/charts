// The lowest and highest value of a window that slides: points join at the end and leave at the
// start (a stream that keeps its last `maxLength` points). Two queues of candidates, each point
// entering and leaving a queue at most once, so a step costs in proportion to the points that
// joined and left, whatever the window holds. Written fresh from the textbook method (a
// monotonic queue).
import { streamWork } from "./stream-work.ts";

/** A queue of (index, value) pairs in a ring, growing by doubling. */
function createQueue() {
    let indexes = new Float64Array(16);
    let values = new Float64Array(16);
    let head = 0;
    let size = 0;
    const at = (place: number) => (head + place) & (indexes.length - 1);
    return {
        get size() {
            return size;
        },
        frontIndex: () => indexes[head] as number,
        frontValue: () => values[head] as number,
        backValue: () => values[at(size - 1)] as number,
        popFront() {
            head = at(1);
            size -= 1;
        },
        popBack() {
            size -= 1;
        },
        push(index: number, value: number) {
            if (size === indexes.length) {
                const grownIndexes = new Float64Array(size * 2);
                const grownValues = new Float64Array(size * 2);
                for (let i = 0; i < size; i++) {
                    grownIndexes[i] = indexes[at(i)] as number;
                    grownValues[i] = values[at(i)] as number;
                }
                streamWork.read += size * 2;
                streamWork.written += size * 2;
                indexes = grownIndexes;
                values = grownValues;
                head = 0;
            }
            const place = at(size);
            indexes[place] = index;
            values[place] = value;
            size += 1;
            streamWork.written += 2;
        },
    };
}

/** The extremes of the points pushed and not dropped yet. */
export interface ExtentWindow {
    /** a point joins the end: its place in the stream (ascending) and its value (never `NaN`) */
    push(index: number, value: number): void;
    /** the points whose place is before `index` leave */
    dropBefore(index: number): void;
    /** the lowest value in the window (`Infinity` when it is empty) */
    low(): number;
    /** the highest value in the window (`-Infinity` when it is empty) */
    high(): number;
}

/** Creates an empty window. */
export function createExtentWindow(): ExtentWindow {
    // the candidates for the lowest value ascend, those for the highest descend: a point that
    // joins removes every candidate it beats, which could never win again
    const lows = createQueue();
    const highs = createQueue();
    return {
        push(index, value) {
            while (lows.size > 0 && lows.backValue() >= value) lows.popBack();
            lows.push(index, value);
            while (highs.size > 0 && highs.backValue() <= value)
                highs.popBack();
            highs.push(index, value);
        },
        dropBefore(index) {
            while (lows.size > 0 && lows.frontIndex() < index) lows.popFront();
            while (highs.size > 0 && highs.frontIndex() < index)
                highs.popFront();
        },
        low: () =>
            lows.size > 0 ? lows.frontValue() : Number.POSITIVE_INFINITY,
        high: () =>
            highs.size > 0 ? highs.frontValue() : Number.NEGATIVE_INFINITY,
    };
}
