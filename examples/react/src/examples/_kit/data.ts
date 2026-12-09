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

/** The two farms' output as rows, one object per day of the first quarter: what an API returns. */
function energyRows(): { day: Date; Solar: number; Wind: number }[] {
    const solar = daily({
        seed: 11,
        mean: 42,
        swing: 24,
        noise: 14,
        peak: 180,
    });
    const wind = daily({ seed: 23, mean: 38, swing: 14, noise: 26, peak: 20 });
    return Array.from({ length: 90 }, (_, day) => ({
        day: new Date(solar.x[day] as number),
        Solar: Math.round((solar.y[day] as number) * 10) / 10,
        Wind: Math.round((wind.y[day] as number) * 10) / 10,
    }));
}

/** Three plans' active users per week of the first half of 2025, as rows. */
function usersRows(): {
    week: Date;
    Free: number;
    Team: number;
    Business: number;
}[] {
    const next = seeded(19);
    return Array.from({ length: 26 }, (_, week) => ({
        week: new Date(YEAR_START + week * 7 * DAY_MS),
        Free: Math.round(900 + week * 22 + next() * 120),
        Team: Math.round(420 + week * 31 + next() * 90),
        Business: Math.round(150 + week * 18 + next() * 60),
    }));
}

/** `count` people's height (cm) and weight (kg), as rows in no order. */
function measurements(count: number): { height: number; weight: number }[] {
    const next = seeded(29);
    const normal = () =>
        Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    return Array.from({ length: count }, () => {
        const height = 170 + normal() * 9;
        const weight = 70 + (height - 170) * 0.9 + normal() * 7;
        return {
            height: Math.round(height * 10) / 10,
            weight: Math.round(weight * 10) / 10,
        };
    });
}

export const demo = {
    energy,
    temperatures,
    revenue,
    clusters,
    energyRows,
    usersRows,
    measurements,
};
