import { Component, computed, input } from "@angular/core";
import {
    type ChartState,
    injectChart,
    injectChartSelector,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// the two fields the focus is made of: a point wins over a series
const focusedPoint = (state: ChartState) => state.focusedPoint;
const focusedSeries = (state: ChartState) => state.focusedSeriesId;
const wholeState = (state: ChartState) => state;

const MOVES = [
    { command: "focus.previous", label: "Previous" },
    { command: "focus.next", label: "Next" },
    { command: "focus.in", label: "In" },
    { command: "focus.out", label: "Out" },
] as const;

/**
 * Where the focus is, read from the model, and four buttons that move it. The buttons run the
 * commands the keys run (`focus.previous`, `focus.next`, `focus.in`, `focus.out`): the focus is
 * not the keyboard's alone, so a switch device, a voice command or an assistant can walk the
 * chart the same way. `model.can` says whether a move would do anything.
 */
@Component({
    selector: "app-focus-path",
    imports: [Button],
    host: { class: "contents" },
    template: `
        <div [class]="styles.path">
            <output data-testid="focus-path" [attr.data-level]="level()" [class]="styles.pathText">{{ text() }}</output>
            @for (move of moves; track move.command; let index = $index) {
                <button
                    kitButton
                    variant="outline"
                    size="sm"
                    [disabled]="!can()[index]"
                    (click)="run(move.command)"
                >{{ move.label }}</button>
            }
        </div>
    `,
})
export class FocusPath {
    readonly nameOf = input.required<(seriesId: string) => string>();
    protected readonly styles = styles;
    protected readonly moves = MOVES;
    private readonly chart = injectChart();
    private readonly point = injectChartSelector(focusedPoint);
    private readonly series = injectChartSelector(focusedSeries);
    private readonly seriesId = computed(
        () => this.series() ?? this.point()?.seriesId,
    );
    protected readonly level = computed(() =>
        this.point() ? "point" : this.seriesId() ? "series" : "chart",
    );
    protected readonly text = computed(() => {
        const seriesId = this.seriesId();
        const point = this.point();
        return `Focus: Chart${seriesId ? ` › ${this.nameOf()(seriesId)}` : ""}${point ? ` › ${format.month(point.index)}` : ""}`;
    });
    // whether each move would do anything, asked again whenever the chart's state changes
    private readonly state = injectChartSelector(wholeState);
    protected readonly can = computed(() => {
        this.state();
        return MOVES.map(({ command }) => this.chart.model.can(command, {}));
    });

    protected run(command: (typeof MOVES)[number]["command"]) {
        this.chart.model.run(command, {});
    }
}
