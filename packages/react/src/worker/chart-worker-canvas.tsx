import type { SeriesKind } from "@fragiola/charts";
import {
    createWorkerPainter,
    type WorkerPainter,
    type WorkerPainterHost,
    type WorkerPort,
} from "@fragiola/charts/worker";
import * as React from "react";
import { useChartContext, usePainterRegistry } from "../hooks/internal.ts";
import {
    type ChartGesture,
    useChartGesture,
} from "../hooks/use-chart-gesture.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The worker canvas' state: the gesture under way. */
export type ChartWorkerCanvasState = ChartGesture;

interface ChartWorkerCanvasOwnProps {
    /**
     * Starts the worker, a script calling `serveWorkerPainter(self)` (read on mount); undefined:
     * the canvas painter paints on the main thread
     */
    worker: () => WorkerPort | undefined;
    /** only the series of these kinds (read on mount); default every kind (bars are never drawn) */
    kind?: SeriesKind | readonly SeriesKind[];
    /** frames, pixel ratio, theme, style and colours; default: the canvas' window */
    host?: WorkerPainterHost;
    /** receives the painter (its `paint-stats`, `run("refresh-tokens")`), and null on unmount */
    painterRef?: React.Ref<WorkerPainter | null>;
}

export type ChartWorkerCanvasProps = ChartWorkerCanvasOwnProps &
    HtmlPartProps<
        ChartWorkerCanvasState,
        HTMLCanvasElement,
        keyof ChartWorkerCanvasOwnProps
    >;

function setRef<T>(ref: React.Ref<T | null> | undefined, value: T | null) {
    if (typeof ref === "function") ref(value);
    else if (ref) ref.current = value;
}

/**
 * `ChartWorkerCanvas` (`@fragiola/charts-react/worker`, the opt-in entry): a `canvas` over the whole root
 * handed to a worker that paints the scatter, line and area series (the core's worker painter),
 * so the main thread keeps only the engine, the DOM marks and one small message per frame. A bar
 * series is not drawn: `painter.get("unsupported")` lists it, for another renderer. Like
 * `ChartCanvas` it takes no input and has no accessible content. Styled by the canvas' token mode.
 * A canvas is handed to a worker once: when React detaches and attaches the same element again
 * in the same task (Strict Mode), the painter is kept. When `Chart.Root` makes another engine
 * (another document, model, data or gesture option), the part renders another canvas for another
 * worker and the old worker is stopped: no `key` is needed.
 */
export function ChartWorkerCanvas(
    props: ChartWorkerCanvasProps,
): React.ReactElement {
    const { engine } = useChartContext();
    return <WorkerCanvas key={engineKey(engine)} {...props} />;
}

/** A number per engine: the key of the canvas handed to that engine's worker. */
const engineKeys = new WeakMap<object, number>();
let lastEngineKey = 0;
function engineKey(engine: object): number {
    let key = engineKeys.get(engine);
    if (key === undefined) {
        key = ++lastEngineKey;
        engineKeys.set(engine, key);
    }
    return key;
}

/** The canvas of one engine: mounted once per engine, so its element is transferred once. */
function WorkerCanvas(props: ChartWorkerCanvasProps): React.ReactElement {
    const { host, painterRef, worker, kind, ...rest } = props;
    const { engine, model, data } = useChartContext();
    const optionsRef = React.useRef({ host, painterRef, worker, kind });
    optionsRef.current = { host, painterRef, worker, kind };
    const mounted = React.useRef<
        | {
              element: HTMLCanvasElement;
              painter: WorkerPainter;
              release?: ReturnType<typeof setTimeout>;
          }
        | undefined
    >(undefined);

    const register = usePainterRegistry();
    const attach = React.useCallback(
        (element: HTMLCanvasElement | null) => {
            if (!element) return;
            const options = optionsRef.current;
            const kept = mounted.current;
            if (kept?.element === element && kept.release !== undefined) {
                clearTimeout(kept.release);
                kept.release = undefined;
            } else {
                kept?.painter.destroy();
                mounted.current = {
                    element,
                    painter: createWorkerPainter({
                        engine,
                        model,
                        data,
                        canvas: element,
                        worker: options.worker,
                        ...(options.host ? { host: options.host } : {}),
                        ...(options.kind !== undefined
                            ? { kind: options.kind }
                            : {}),
                    }),
                };
            }
            const current = mounted.current;
            setRef(options.painterRef, current?.painter ?? null);
            const unlist = current
                ? register(element, current.painter)
                : () => {};
            return () => {
                unlist();
                setRef(optionsRef.current.painterRef, null);
                if (!current) return;
                current.release = setTimeout(() => {
                    current.painter.destroy();
                    if (mounted.current === current)
                        mounted.current = undefined;
                });
            };
        },
        [engine, model, data, register],
    );

    const gesture = useChartGesture();
    return useRenderElement("canvas", rest, {
        state: gesture,
        ref: attach as React.Ref<Element>,
        props: {
            ...dataAttributes({ "charts-part": "worker-canvas" }),
            "aria-hidden": true,
        },
        style: {
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
        },
    });
}
