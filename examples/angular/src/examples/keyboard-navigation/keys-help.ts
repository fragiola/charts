import { Component, computed } from "@angular/core";
import { injectChart } from "@fragiola/charts-angular";
import { Kbd } from "#/components/ui/kbd";
import { announce } from "../_kit/announce";
import { styles } from "./styles";

/**
 * The chart's keys, listed from the engine's own keymap (`engine.get("keymap")`) with the app's
 * words for each action. The list cannot drift from what the keys do: a remapped key appears
 * here by itself, and a right-to-left chart lists its mirrored arrows.
 */
@Component({
    selector: "app-keys-help",
    imports: [Kbd],
    host: { class: "contents" },
    template: `
        <section aria-label="Keys" [class]="styles.panel">
            <p [class]="styles.panelTitle">Keys, from the keymap</p>
            <dl data-testid="keys-help" [class]="styles.keysList">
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
        </section>
    `,
})
export class KeysHelp {
    protected readonly styles = styles;
    private readonly chart = injectChart();
    protected readonly rows = computed(() =>
        announce.keyHelp(this.chart.engine.get("keymap")),
    );
}
