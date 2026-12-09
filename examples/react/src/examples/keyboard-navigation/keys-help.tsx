import { useChart } from "@fragiola/charts-react";
import { Kbd } from "#/components/ui/kbd";
import { announce } from "../_kit/announce";
import { styles } from "./styles";

/**
 * The chart's keys, listed from the engine's own keymap (`engine.get("keymap")`) with the app's
 * words for each action. The list cannot drift from what the keys do: a remapped key appears
 * here by itself, and a right-to-left chart lists its mirrored arrows.
 */
export function KeysHelp() {
    const { engine } = useChart();
    const rows = announce.keyHelp(engine.get("keymap"));
    return (
        <section aria-label="Keys" className={styles.panel}>
            <p className={styles.panelTitle}>Keys, from the keymap</p>
            <dl data-testid="keys-help" className={styles.keysList}>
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
        </section>
    );
}
