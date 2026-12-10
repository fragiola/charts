"use client";

import { Chart } from "@fragiola/charts-react";
import { styles } from "./styles";

// Sparklines: a small line in each row of a table, a recipe rather than a kind. Each is a whole
// chart with no axis part, no gridline and zero `insets`, so its line fills the cell. The row's
// header names it (`aria-label`), and the row's own numbers, which the app writes, describe it
// (`aria-describedby`): a reader hears the city, then its range and its last value. The plot
// is still one tab stop whose arrows walk the days.

/** A month of daily values: a repeatable wave, no random source. */
const month = (base: number, swing: number, phase: number) =>
    Array.from({ length: 30 }, (_, index) => ({
        day: index + 1,
        value:
            Math.round(
                (base +
                    swing *
                        (Math.sin(index / 3 + phase) +
                            Math.sin(index / 7 + phase * 2) / 2)) *
                    10,
            ) / 10,
    }));

const cities = [
    { id: "lisbon", name: "Lisbon", days: month(19, 2.5, 0.3) },
    { id: "porto", name: "Porto", days: month(16, 2, 1.4) },
    { id: "faro", name: "Faro", days: month(22, 1.5, 2.6) },
].map((city) => {
    const values = city.days.map((day) => day.value);
    return {
        ...city,
        low: Math.min(...values),
        high: Math.max(...values),
        last: values[values.length - 1] ?? 0,
    };
});
const series = [{ kind: "line", x: "day", y: "value" }] as const;
/** no room around the plot: the line reaches the cell's edges */
const insets = { top: 0, bottom: 0, start: 0, end: 0 };

export default function Sparkline() {
    return (
        <figure className={styles.figure}>
            <table className={styles.table}>
                <caption className={styles.caption}>
                    Daily highs over the last 30 days, °C
                </caption>
                <thead>
                    <tr>
                        <th scope="col" className={styles.head}>
                            City
                        </th>
                        <th scope="col" className={styles.head}>
                            Last 30 days
                        </th>
                        <th scope="col" className={styles.head}>
                            Range and last
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {cities.map((city) => (
                        <tr key={city.id} className={styles.row}>
                            <th scope="row" className={styles.name}>
                                {city.name}
                            </th>
                            <td className={styles.cell}>
                                <Chart.Root
                                    rows={city.days}
                                    series={series}
                                    insets={insets}
                                    className={styles.root}
                                >
                                    <Chart.Plot
                                        aria-label={`${city.name}, daily highs over the last 30 days`}
                                        aria-describedby={`${city.id}-summary`}
                                        aria-roledescription="sparkline"
                                        className={styles.plot}
                                    >
                                        <Chart.Series
                                            className={styles.series}
                                        />
                                    </Chart.Plot>
                                </Chart.Root>
                            </td>
                            <td
                                id={`${city.id}-summary`}
                                className={styles.numbers}
                            >
                                {city.low} to {city.high}, last {city.last}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}
