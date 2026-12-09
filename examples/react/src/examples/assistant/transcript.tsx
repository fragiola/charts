import type { Exchange } from "./assistant";
import { styles } from "./styles";

/**
 * The conversation, newest first: the request, each tool call as the JSON that was dispatched,
 * what the model answered (applied, or the refusal's code, path and message), and the
 * assistant's reply.
 */
export function Transcript(props: { exchanges: readonly Exchange[] }) {
    if (props.exchanges.length === 0) {
        return (
            <p data-testid="transcript" className={styles.empty}>
                Pick a request: the calls and the chart's answers appear here.
            </p>
        );
    }
    return (
        <ol data-testid="transcript" className={styles.transcript}>
            {props.exchanges.map((exchange) => (
                <li key={exchange.id} className={styles.exchange}>
                    <p className={styles.prompt}>{exchange.prompt}</p>
                    {exchange.steps.map((step) => (
                        <div
                            key={step.call}
                            data-ok={step.result.ok ? "" : undefined}
                            className={styles.step}
                        >
                            <code className={styles.call}>{step.call}</code>
                            {step.result.ok ? (
                                <span className={styles.applied}>applied</span>
                            ) : (
                                <span
                                    data-testid="refusal"
                                    className={styles.refused}
                                >
                                    {step.result.error.code}
                                    {"path" in step.result.error &&
                                    step.result.error.path
                                        ? ` at ${step.result.error.path}`
                                        : ""}
                                    : {step.result.error.message}
                                </span>
                            )}
                        </div>
                    ))}
                    <p className={styles.reply}>{exchange.reply}</p>
                </li>
            ))}
        </ol>
    );
}
