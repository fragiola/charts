// What every painter part shares (`ChartCanvas`, `ChartCrosshairCanvas`, `ChartMarksCanvas`,
// `ChartWebgl`, `ChartMarksWebgl`, `ChartWorkerCanvas`): a `canvas` over the whole root that a
// painter of the core draws on, made when the element mounts, made again for another engine, and
// destroyed with the element. The painter draws on the engine's changes itself, never through a
// Vue render (packages/react's painter components, one shape each).
import { type CSSProperties, watch } from "vue";
import {
    type ChartContextValue,
    useChartInternal,
} from "../composables/internal.ts";
import { useChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "./primitive.ts";
import {
    dataAttributes,
    elementRef,
    type RenderSlot,
    renderElement,
} from "./render.ts";

/**
 * Where a painter part hands its painter: a function called with it and then with `null`, or a
 * ref (its `value` is set). A template unwraps a ref of its setup: give a function there
 * (`:painter-ref="(painter) => (canvasPainter = painter)"`).
 */
export type ChartPainterRef<P> =
    | ((painter: P | null) => void)
    | { value: P | null };

/** @internal hands a painter (or `null`) to the app's `painterRef` */
export function setPainterRef<P>(
    ref: ChartPainterRef<P> | undefined,
    painter: P | null,
): void {
    if (typeof ref === "function") ref(painter);
    else if (ref) ref.value = painter;
}

/** The structural style of a painted layer: over the whole root, taking no pointer input. */
const LAYER: CSSProperties = {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
};

const NO_STATE = Object.freeze({});

/** A number per engine: the key of a canvas that belongs to one engine only. */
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

interface PainterPartOptions<Props, P> {
    /** the component's name, after `Chart` */
    name: string;
    /** its `data-charts-part` */
    part: string;
    /** its own props, besides `painterRef` and `as` */
    props: readonly (keyof Props & string)[];
    /** those of its props that take a bare attribute as `true` */
    booleans?: readonly (keyof Props & string)[];
    /** makes the painter on the mounted canvas (the props read then are read on mount) */
    create: (
        chart: ChartContextValue,
        canvas: HTMLCanvasElement,
        props: Props,
    ) => P;
    /** what else makes another painter, besides another engine */
    deps?: (props: Props) => readonly unknown[];
    /** a prop the painter follows (a paint or style function), and what it does when it changes */
    follow?: {
        read: (props: Props) => unknown;
        run: (painter: P, props: Props) => void;
    };
    /** its state is the gesture under way (else it has none) */
    gesture?: boolean;
    /** its other `data-*` attributes */
    data?: (props: Props) => Record<string, string | undefined>;
    /**
     * a canvas of its own per engine (a canvas handed to a worker is handed once): another
     * engine renders another element
     */
    perEngine?: boolean;
}

/** @internal defines a painter part */
export function definePainterPart<
    Props extends PrimitiveProps & {
        painterRef?: ChartPainterRef<P> | undefined;
    },
    P extends { destroy(): void; snapshot(): Promise<ImageBitmap> },
    State extends object,
>(
    options: PainterPartOptions<Props, P>,
): ChartComponent<Props, RenderSlot<State>> {
    return definePrimitive<Props, RenderSlot<State>>(
        options.name,
        [...options.props, "painterRef", "as"],
        (props, { attrs, slots }) => {
            const internal = useChartInternal();
            let painter: P | null = null;
            const attach = elementRef(
                (element) => {
                    const ref = props.painterRef;
                    const made = options.create(
                        internal.current.value,
                        element as HTMLCanvasElement,
                        props,
                    );
                    painter = made;
                    setPainterRef(ref, made);
                    // listed for the root's exports while it is mounted
                    const listed = { canvas: element, painter: made };
                    internal.exports.painters.add(listed);
                    return () => {
                        internal.exports.painters.delete(listed);
                        made.destroy();
                        if (painter === made) painter = null;
                        setPainterRef(ref, null);
                    };
                },
                () => [
                    internal.current.value.engine,
                    ...(options.deps?.(props) ?? []),
                ],
            );
            const { follow } = options;
            if (follow) {
                // a new function draws at once; a stable one never repaints
                watch(
                    () => follow.read(props),
                    () => {
                        if (painter) follow.run(painter, props);
                    },
                );
            }
            const gesture = options.gesture ? useChartGesture() : undefined;
            return () => {
                // read so that another engine renders again, and attaches again
                const { engine } = internal.current.value;
                // read so that a change of what makes the painter attaches again
                options.deps?.(props);
                return renderElement({
                    tag: "canvas",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: (gesture?.value ?? NO_STATE) as State,
                    ref: attach,
                    props: {
                        ...(options.perEngine
                            ? { key: engineKey(engine) }
                            : {}),
                        ...dataAttributes({
                            "charts-part": options.part,
                            ...options.data?.(props),
                        }),
                        "aria-hidden": "true",
                    },
                    style: LAYER,
                });
            };
        },
        { booleans: options.booleans ?? [] },
    );
}
