import { Component, computed, input } from "@angular/core";
import { injectChartHoverPoints } from "@fragiola/charts-angular";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A series' value at the pointer's week; a dash while nothing is hovered or it is hidden.

@Component({
    selector: "span[appValueAtPointer]",
    host: { "[class]": "styles.value" },
    template: "{{ point() ? format.number(point()!.y) : '–' }}",
})
export class ValueAtPointer {
    readonly seriesId = input.required<string>();
    protected readonly styles = styles;
    protected readonly format = format;
    private readonly points = injectChartHoverPoints();
    protected readonly point = computed(() =>
        this.points().find((one) => one.seriesId === this.seriesId()),
    );
}
