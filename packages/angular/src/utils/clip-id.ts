let count = 0;

/** @internal A clip path id of its own for each plot and layer of the page. */
export function clipId(): string {
    count += 1;
    return `chart-plot-clip-${count}`;
}
