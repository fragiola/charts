import { Component, signal } from "@angular/core";
import { injectChart } from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import type { Types } from "./chart";
import { styles } from "./styles";
import { type Typo, typos } from "./typos";

/** Runs the three typos and lists what the model answered to each. */
@Component({
    selector: "app-typo-list",
    // no box of its own: its content is the root's child, as in React
    host: { class: "contents" },
    imports: [Button],
    template: `
        <div [class]="styles.typos">
            <button kitButton variant="outline" size="sm" (click)="run()">Run three typos the compiler refuses</button>
            <ul data-testid="typos" [class]="styles.typoList">
                @for (typo of answers(); track typo.code) {
                    <li [class]="styles.typo">
                        <code [class]="styles.code">{{ typo.code }}</code>
                        <span [class]="styles.answer">{{ typo.answer }}</span>
                    </li>
                }
            </ul>
        </div>
    `,
})
export class TypoList {
    protected readonly styles = styles;
    protected readonly answers = signal<readonly Typo[]>([]);
    private readonly chart = injectChart<Types>();

    protected run() {
        this.answers.set(typos(this.chart.model));
    }
}
