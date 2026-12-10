import { Component, computed } from "@angular/core";
import { injectChart } from "@fragiola/charts-angular";
import { Kbd } from "#/components/ui/kbd";
import { announce } from "../_kit/announce";
import { styles } from "./styles";

/**
 * The chart's keys, listed from the engine's own keymap with the app's words for each action: the
 * help cannot drift from what the keys do, and a right-to-left chart lists its mirrored arrows.
 */
@Component({
    selector: "app-keys-help",
    imports: [Kbd],
    host: { class: "contents" },
    template: `
        <details [class]="styles.keys" data-testid="keys-help">
            <summary [class]="styles.keysSummary">Keyboard: Tab to the chart, then</summary>
            <dl [class]="styles.keysList">
                @for (row of rows(); track row.action) {
                    <div [class]="styles.keysRow">
                        <dt [class]="styles.keysTerm">
                            @for (key of row.keys; track key) {
                                <kbd kitKbd>{{ key }}</kbd>
                            }
                        </dt>
                        <dd [class]="styles.keysAction">{{ row.label }}</dd>
                    </div>
                }
            </dl>
        </details>
    `,
})
export class KeysHelp {
    protected readonly styles = styles;
    private readonly chart = injectChart();
    protected readonly rows = computed(() =>
        announce.keyHelp(this.chart.engine.get("keymap")),
    );
}
