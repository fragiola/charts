import { useChart } from "@fragiola/charts-react";
import { Kbd } from "#/components/ui/kbd";
import { announce } from "../_kit/announce";
import { styles } from "./styles";

/**
 * The chart's keys, listed from the engine's own keymap with the app's words for each action: the
 * help cannot drift from what the keys do, and a right-to-left chart lists its mirrored arrows.
 */
export function KeysHelp() {
    const { engine } = useChart();
    const rows = announce.keyHelp(engine.get("keymap"));
    return (
        <details className={styles.keys} data-testid="keys-help">
            <summary className={styles.keysSummary}>
                Keyboard: Tab to the chart, then
            </summary>
            <dl className={styles.keysList}>
                {rows.map((row) => (
                    <div key={row.action} className={styles.keysRow}>
                        <dt className={styles.keysTerm}>
                            {row.keys.map((key) => (
                                <Kbd key={key}>{key}</Kbd>
                            ))}
                        </dt>
                        <dd className={styles.keysAction}>{row.label}</dd>
                    </div>
                ))}
            </dl>
        </details>
    );
}
