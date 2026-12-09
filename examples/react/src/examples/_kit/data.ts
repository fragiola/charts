// The demo data of the examples: seeded, so every visit draws the same charts. An app's own data
// goes in the same store (`createChartData`): typed arrays keyed by series id, beside the chart's
// document.
import { type ChartData, createChartData } from "@fragiola/charts-react";

const DAY_MS = 86_400_000;
const YEAR_START = Date.UTC(2025, 0, 1);
const DAYS = 365;

/** Numbers in [0, 1) from a seed (mulberry32): the same sequence on every machine. */
function seeded(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
}

/** A value a day through 2025: a yearly wave around `mean`, with noise. */
function daily(options: {
    seed: number;
    mean: number;
    swing: number;
    noise: number;
    /** the day of the year the wave peaks on */
    peak: number;
}): { x: Float64Array; y: Float64Array } {
    const next = seeded(options.seed);
    const x = new Float64Array(DAYS);
    const y = new Float64Array(DAYS);
    let drift = 0;
    for (let day = 0; day < DAYS; day++) {
        drift = drift * 0.9 + (next() - 0.5) * options.noise;
        const wave = Math.cos(((day - options.peak) / DAYS) * 2 * Math.PI);
        x[day] = YEAR_START + day * DAY_MS;
        y[day] = Math.max(0, options.mean + options.swing * wave + drift);
    }
    return { x, y };
}

export const CITY_IDS = ["lisbon", "porto"] as const;
const PRODUCT_IDS = ["core", "cloud", "support"] as const;
const CLUSTER_IDS = ["north", "east", "south", "west"] as const;

/** Two farms' daily output through 2025, in MWh. */
function energy(): ChartData {
    const data = createChartData();
    data.set(
        "solar",
        daily({ seed: 11, mean: 42, swing: 24, noise: 14, peak: 180 }),
    );
    data.set(
        "wind",
        daily({ seed: 23, mean: 38, swing: 14, noise: 26, peak: 20 }),
    );
    return data;
}

/** Two cities' daily mean temperature through 2025, in °C. */
function temperatures(): ChartData {
    const data = createChartData();
    data.set(
        "lisbon",
        daily({ seed: 5, mean: 17.5, swing: 6.5, noise: 3, peak: 210 }),
    );
    data.set(
        "porto",
        daily({ seed: 8, mean: 15, swing: 5.5, noise: 3.5, peak: 205 }),
    );
    return data;
}

/** Three product lines' revenue per month of 2025, in thousands: x is the month's index. */
function revenue(): { data: ChartData; months: readonly string[] } {
    const next = seeded(7);
    const months = Array.from({ length: 12 }, (_, month) => String(month));
    const x = Float64Array.from(months, (_, month) => month);
    const data = createChartData();
    PRODUCT_IDS.forEach((id, line) => {
        const base = 70 - line * 18;
        data.set(id, {
            x,
            y: Float64Array.from(months, (_, month) =>
                Math.round(base + month * (3 - line) + next() * 24),
            ),
        });
    });
    return { data, months };
}

/** `points` measurements in four clusters; a scatter's x is not sorted. */
function clusters(points: number): ChartData {
    const next = seeded(3);
    // Box-Muller: a normally distributed number from two uniform ones
    const normal = () =>
        Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    const centres = [
        { x: 30, y: 72, spread: 9 },
        { x: 70, y: 64, spread: 7 },
        { x: 58, y: 28, spread: 11 },
        { x: 22, y: 30, spread: 6 },
    ];
    const size = Math.floor(points / centres.length);
    const data = createChartData();
    CLUSTER_IDS.forEach((id, index) => {
        const centre = centres[index];
        if (!centre) return;
        const x = new Float64Array(size);
        const y = new Float64Array(size);
        for (let i = 0; i < size; i++) {
            x[i] = centre.x + normal() * centre.spread;
            y[i] = centre.y + normal() * centre.spread;
        }
        data.set(id, { x, y }, { sorted: false });
    });
    return data;
}

export const demo = { energy, temperatures, revenue, clusters };
