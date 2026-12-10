import { Component, input } from "@angular/core";
import type { Exchange, Step } from "./assistant";
import { styles } from "./styles";

/** A refused call's code, its path when it has one, and its message. */
function refusal(result: Step["result"]): string {
    if (result.ok) return "";
    const { error } = result;
    const at = "path" in error && error.path ? ` at ${error.path}` : "";
    return `${error.code}${at}: ${error.message}`;
}

/**
 * The conversation, newest first: the request, each tool call as the JSON that was dispatched,
 * what the model answered (applied, or the refusal's code, path and message), and the
 * assistant's reply.
 */
@Component({
    selector: "app-transcript",
    host: { class: "contents" },
    template: `
        @if (exchanges().length === 0) {
            <p data-testid="transcript" [class]="styles.empty">Pick a request: the calls and the chart's answers appear here.</p>
        } @else {
            <ol data-testid="transcript" [class]="styles.transcript">
                @for (exchange of exchanges(); track exchange.id) {
                    <li [class]="styles.exchange">
                        <p [class]="styles.prompt">{{ exchange.prompt }}</p>
                        @for (step of exchange.steps; track step.call) {
                            <div [attr.data-ok]="step.result.ok ? '' : null" [class]="styles.step">
                                <code [class]="styles.call">{{ step.call }}</code>
                                @if (step.result.ok) {
                                    <span [class]="styles.applied">applied</span>
                                } @else {
                                    <span data-testid="refusal" [class]="styles.refused">{{ refusal(step.result) }}</span>
                                }
                            </div>
                        }
                        <p [class]="styles.reply">{{ exchange.reply }}</p>
                    </li>
                }
            </ol>
        }
    `,
})
export class Transcript {
    readonly exchanges = input.required<readonly Exchange[]>();
    protected readonly styles = styles;
    protected readonly refusal = refusal;
}
