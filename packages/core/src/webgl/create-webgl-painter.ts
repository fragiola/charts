// The WebGL renderer: a third renderer of the engine's view (AGENTS.md rule 1), for volumes no 2D
// canvas paints in a frame. Each series' values are uploaded once (`seriesGeometry`,
// `encodeValues`) and a frame is only uniforms: the series' transform (its axes' anchor, scale and
// pixel), so a zoom or a pan costs the CPU next to nothing and never reads the view's projected
// points or downsampled lines (the view computes them lazily). Every v1 mark has a program
// (`webgl-programs.ts`): scatter points are sprites, a line is a capsule per segment (round joins
// and ends), an area is a strip to its base under its line, a bar is a rectangle snapped to device
// pixels. A dense line is drawn from its min-max levels, made at upload (`line-levels.ts`): a
// frame picks the level by the attributes' offset and still uploads nothing. Colours, sizes, widths, opacities, radii and the selection's fade come from the same CSS
// custom properties as the canvas (token mode), read on a theme change only, and reach the
// programs as uniforms. Hover, selection and focus stay DOM marks over it (decision 19), and
// picking stays in the core's index, so accessibility never depends on the renderer. The context
// comes through the host, and a lost context is restored, uploaded again and repainted.

import { snapshotOf } from "../canvas/canvas-host.ts";
import type { Rgba } from "../canvas/raster-points.ts";
import {
    type ChartTokens,
    INHERITED_COLOR,
    readChartTokens,
    type SeriesTokens,
} from "../canvas/read-chart-tokens.ts";
import type { CommandResult } from "../commands/command-types.ts";
import {
    type AxisTransform,
    hasLogSpace,
    logSpaceKey,
    logSpaceTransform,
} from "../coord/view-transform.ts";
import type { ChartData } from "../data/create-chart-data.ts";
import type { ChartEngine } from "../engine/chart-engine.ts";
import type { ChartView, SeriesView } from "../engine/engine-types.ts";
import {
    type BackingStore,
    backingStore,
    type DeviceSize,
} from "../geometry/backing-store.ts";
import { POINT_SHAPES } from "../geometry/point-shape.ts";
import type { MarkBuffers } from "../marks/mark-buffers.ts";
import type { SeriesKind } from "../model/chart-types.ts";
import type { ChartModel } from "../model/create-chart-model.ts";
import {
    createLineLevels,
    extendLineLevels,
    type LineLevels,
    lineLevelAt,
} from "./line-levels.ts";
import { type SeriesGeometry, seriesGeometry } from "./series-geometry.ts";
import { traceDashPath } from "./trace-dash-path.ts";
import { type WebglCanvas, type WebglHost, webglHostOf } from "./webgl-host.ts";
import {
    BAR_FRAGMENT,
    BAR_VERTEX,
    createProgram,
    dashPattern,
    encodeExtras,
    encodeValues,
    FILL_VERTEX,
    FLAT_FRAGMENT,
    POINT_FRAGMENT,
    POINT_VERTEX,
    type Program,
    SEGMENT_FRAGMENT,
    SEGMENT_VERTEX,
    setDash,
    splitValue,
} from "./webgl-programs.ts";

export interface WebglPainterOptions {
    readonly engine: ChartEngine;
    readonly model: ChartModel;
    readonly canvas: WebglCanvas;
    /**
     * the chart's data store. With it an append or an update uploads its tail alone: the
     * store's own slots as they are, and a series the painter derives (a curve, `connectGaps`, a
     * stack, a log axis) from the first slot whose value changed. Without it a change of the
     * data uploads the series again (a big one: its last whole upload is drawn meanwhile)
     */
    readonly data?: ChartData;
    /** default: the canvas' window */
    readonly host?: WebglHost;
    /** only the series of these kinds; default every kind */
    readonly kind?: SeriesKind | readonly SeriesKind[];
}

/**
 * A series this painter cannot draw right on this driver. It never draws one wrong: such a
 * series is left out (`drawn` false) for another renderer of the chart (SVG or the canvas
 * painter draw every one).
 *
 * - `"color"`: a series whose colour is not one the page parses (an invalid value, a gradient's
 *   name): never drawn in a colour it was not given. A `light-dark()` colour is resolved by the
 *   canvas' colour scheme first, and is not listed.
 * - `"point-size"`: a scatter whose points are larger, in device pixels, than the largest point
 *   the driver draws (`ALIASED_POINT_SIZE_RANGE`).
 * - `"dash"`: a line or an area whose `dash` token lists more lengths than the programs take
 *   (`MAX_DASH`, an odd list counting twice): the series is drawn (`drawn` true), solid.
 * - `"rule-ends"`: a rule series whose `cap`, `value-point-size` or `base-point-size` token is set:
 *   its stems are drawn (`drawn` true), its caps and heads are not.
 * - `"size"`: a sized scatter (bubbles, `fields.size`): a radius per point, which no program
 *   draws yet.
 * - `"orientation"`: a horizontal line or area (it runs along y): no program draws one yet.
 */
export interface WebglUnsupported {
    readonly seriesId: string;
    readonly reason:
        | "color"
        | "point-size"
        | "dash"
        | "rule-ends"
        | "size"
        | "orientation";
    /** whether the series is drawn all the same, without the part named */
    readonly drawn: boolean;
}

/** What the last paints cost (a report for the perf harness, never a gate). */
export interface WebglPaintStats {
    /** the last paint's CPU time (uniforms and draw calls), ms */
    readonly paintMs: number;
    readonly paints: number;
    /** series values uploaded so far, and the last upload step's time */
    readonly uploads: number;
    readonly uploadMs: number;
    /** changes that uploaded their tail alone, and the slots they wrote in all */
    readonly tailUploads: number;
    readonly tailSlots: number;
    /** points the last paint drew (fewer than the data while a big series is still uploading) */
    readonly points: number;
    /**
     * line segments the last paint drew: fewer than the points in sight where a dense line was
     * drawn from one of its levels (blocks of at most half a device pixel, their lowest and
     * highest values)
     */
    readonly segments: number;
    /** a big series is still uploading: the frames that follow draw more of it */
    readonly pending: boolean;
    readonly tokenMs: number;
    readonly tokenReads: number;
    readonly contextLosses: number;
    /** false when the page has no WebGL2: nothing is drawn */
    readonly supported: boolean;
}

export interface WebglPainterGetMap {
    tokens: ChartTokens;
    "paint-stats": WebglPaintStats;
    /**
     * the series of the painter's kinds it cannot draw on this driver, as the view is now
     * (empty: it draws every one whole); the same array while nothing about them changes
     */
    unsupported: readonly WebglUnsupported[];
}

export interface WebglPainterActionMap {
    repaint: undefined;
    "refresh-tokens": undefined;
}

export type WebglPainterAction = keyof WebglPainterActionMap;

export interface WebglPainter {
    get<K extends keyof WebglPainterGetMap>(key: K): WebglPainterGetMap[K];
    run(action: WebglPainterAction): CommandResult<null>;
    /**
     * The canvas' picture as it is now, a change not drawn yet drawn first (for
     * `@fragiola/charts/export`); rejects when the host has no `createImageBitmap`.
     */
    snapshot(): Promise<ImageBitmap>;
    /** stops listening and frees the GPU buffers */
    destroy(): void;
}

/** One series' values on the GPU. */
interface Upload {
    /** what was uploaded: the series' buffers (one per stored series: a new `data.set`, new
     * buffers, even over the same arrays), under these axis kinds */
    source: MarkBuffers;
    readonly placeKey: string;
    geometry: SeriesGeometry;
    readonly buffer: WebGLBuffer;
    /** a path's bases and tangents, slot for slot */
    readonly extra?: WebGLBuffer;
    /** slots the buffer holds */
    readonly capacity: number;
    /** the slot of the geometry's first value (a stream's dropped head stays before it) */
    first: number;
    /** the slots on the GPU so far: a big series arrives in chunks, a frame at a time */
    uploaded: number;
    readonly originX: number;
    readonly originY: number;
    /** a path's x is ascending so far: its visible slots are found without reading a value */
    sorted: boolean;
    /** the first slot whose x is below the one before (infinity while sorted) */
    unsortedAt: number;
    lastX: number;
    /** the last x at or before every `SAMPLE`-th slot */
    readonly samples: number[];
    /** the widest step of x between two slots, per `SAMPLE` slots */
    readonly gaps: number[];
    /** the `SAMPLE` blocks with a missing value: a line that breaks there */
    readonly holes: boolean[];
    /** a path's levels of detail and their buffer (`line-levels.ts`) */
    readonly levels?: LineLevels;
    readonly levelBuffer?: WebGLBuffer;
    /** the stored series the slots follow (`data`), and the point slot 0 is */
    lineage?: object | undefined;
    base: number;
    /** the series' last whole upload, drawn while this one arrives (freed when it is whole) */
    previous?: Upload | undefined;
}

const FLOAT = 4;
const STRIDE = 4 * FLOAT;
/**
 * The most slots an attribute may step over: WebGL takes a stride of 255 bytes at most (a wider
 * one is an `INVALID_VALUE`, the attribute keeps no buffer and the draw draws nothing).
 */
const MAX_STRIDE_SLOTS = Math.floor(255 / STRIDE);
/**
 * A big series is uploaded this many points at a time (4 MB): the first frame draws the first
 * chunk of every series and the next frames add chunks within `UPLOAD_BUDGET_MS`, so a 10 M point
 * upload never blocks a frame. The points of a series are in no spatial order, so a first chunk
 * is a thinned picture of the whole cloud.
 */
const UPLOAD_CHUNK = 1 << 18;
const UPLOAD_BUDGET_MS = 8;
/** a path's x is sampled every this many slots (its visible range, by bisection) */
const SAMPLE = 1 << 10;
/**
 * the vertices a dropped head may change the tangents of: a run's end, and the one beside it when
 * the run is two vertices (drawn straight)
 */
const HEAD_TANGENTS = 2;
/** the most pieces a monotone curve's segment is drawn as */
const MAX_SUBS = 64;

function originOf(values: ArrayLike<number>, length: number): number {
    for (let i = 0; i < length; i++) {
        const value = values[i] as number;
        if (Number.isFinite(value)) return value;
    }
    return 0;
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

/** A segment's attributes: its two ends' values, and what a path keeps beside them. */
const FROM = ["a_fromHi", "a_fromLo"] as const;
const TO = ["a_toHi", "a_toLo"] as const;
const FROM_EXTRA = ["a_fromBase", "a_fromSlope"] as const;
const TO_EXTRA = ["a_toBase", "a_toSlope"] as const;
/** a dashed path's vertex: how far along its run it is (`trace-dash-path.ts`) */
const ALONG = ["a_fromAlong", "a_toAlong"] as const;

/** The steps of a capsule's half disc: within a tenth of a device pixel of round. */
function arcSteps(radius: number): number {
    if (!(radius > 0.1)) return 2;
    return Math.min(
        16,
        Math.max(2, Math.ceil(Math.PI / (2 * Math.acos(1 - 0.1 / radius)))),
    );
}

/** The y of zero on a series' value axis, clamped to its domain (an area's base), CSS pixels. */
function baselineOf(view: ChartView, series: SeriesView): number {
    const axis = view.axisBy[series.yAxisId];
    if (!axis || axis.scale.kind === "band")
        return view.plot.y + view.plot.height;
    const [d0, d1] = axis.domain;
    return axis.scale.map(
        Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1)),
    );
}

interface Programs {
    readonly points: Program;
    readonly segments: Program;
    readonly fills: Program;
    readonly bars: Program;
}

/** A horizontal line or area: it runs along y, which no program draws. */
const runsAlongY = (series: SeriesView) =>
    (series.kind === "line" || series.kind === "area") &&
    series.orientation === "horizontal";

/** Creates the WebGL painter of one canvas, over a chart's engine and data. */
export function createWebglPainter(options: WebglPainterOptions): WebglPainter {
    const { engine, model, canvas, data } = options;
    const host = options.host ?? webglHostOf(canvas);
    const kinds: readonly SeriesKind[] | undefined =
        options.kind === undefined
            ? undefined
            : typeof options.kind === "string"
              ? [options.kind]
              : options.kind;
    const ofKinds = (kind: SeriesKind) => !kinds || kinds.includes(kind);
    let gl: WebGL2RenderingContext | null = null;
    let programs: Programs | undefined;
    /** a vertex array per program: each keeps its own attributes */
    const arrays = new Map<Program, WebGLVertexArrayObject | null>();
    const use = (context: WebGL2RenderingContext, program: Program) => {
        if (!arrays.has(program)) {
            arrays.set(program, context.createVertexArray());
        }
        context.useProgram(program.program);
        context.bindVertexArray(arrays.get(program) ?? null);
    };
    /** the largest point the driver draws, device pixels */
    let maxPointSize = Number.POSITIVE_INFINITY;
    /** the context has a stencil: a translucent series is blended once per pixel */
    let stencil = false;
    let stencilRef = 0;
    const uploads = new Map<string, Upload>();
    /** the series the last paint drew: only their chunks are worth uploading (and waiting for) */
    let drawnIds = new Set<string>();
    const end = (upload: Upload) => upload.first + upload.geometry.length;
    /** Frees a series' buffers. */
    const release = (context: WebGL2RenderingContext, upload: Upload) => {
        context.deleteBuffer(upload.buffer);
        if (upload.extra) context.deleteBuffer(upload.extra);
        if (upload.levelBuffer) context.deleteBuffer(upload.levelBuffer);
        if (upload.previous) release(context, upload.previous);
    };
    /**
     * the drawn series' uploads still arriving (one whose values changed meanwhile too: it
     * arrives whole before they are uploaded)
     */
    const arriving = (): Upload[] =>
        [...uploads.entries()]
            .filter(
                ([seriesId, upload]) =>
                    drawnIds.has(seriesId) && upload.uploaded < end(upload),
            )
            .map(([, upload]) => upload);
    let tokens: ChartTokens | undefined;
    let tokenIds = "";
    const colors = new Map<string, Rgba | null>();
    let painted: readonly unknown[] = [];
    let force = 0;
    let lost = false;
    /** the canvas' size in device pixels, as the browser laid it out (where it tells) */
    let device: DeviceSize | undefined;
    let stats: WebglPaintStats = {
        paintMs: 0,
        paints: 0,
        uploads: 0,
        uploadMs: 0,
        tailUploads: 0,
        tailSlots: 0,
        tokenMs: 0,
        tokenReads: 0,
        contextLosses: 0,
        supported: true,
        points: 0,
        segments: 0,
        pending: false,
    };
    /** the reused staging buffer of one chunk */
    let staging: Float32Array | undefined;
    /** the line segments of the paint under way */
    let drawnSegments = 0;

    const setUp = (): boolean => {
        // no WebGL2, or programs the driver cannot build: not tried again on every view
        if (lost || !stats.supported) return false;
        if (gl && programs) return true;
        gl = host.context(canvas);
        if (!gl) {
            stats = { ...stats, supported: false };
            return false;
        }
        try {
            programs = {
                points: createProgram(gl, POINT_VERTEX, POINT_FRAGMENT),
                segments: createProgram(gl, SEGMENT_VERTEX, SEGMENT_FRAGMENT),
                fills: createProgram(gl, FILL_VERTEX, FLAT_FRAGMENT),
                bars: createProgram(gl, BAR_VERTEX, BAR_FRAGMENT),
            };
        } catch {
            // a driver that cannot build the programs draws nothing, as one without WebGL2
            gl = null;
            stats = { ...stats, supported: false };
            return false;
        }
        arrays.clear();
        const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as
            | ArrayLike<number>
            | null
            | undefined;
        maxPointSize = range?.[1] ?? Number.POSITIVE_INFINITY;
        stencil = gl.getContextAttributes()?.stencil === true;
        uploads.clear();
        return true;
    };

    const seriesIds = () =>
        model.get("chart-state").series.map((entry) => entry.id);

    const readTokens = (ids: readonly string[]) => {
        const started = host.now();
        tokens = readChartTokens(
            host.readStyle(canvas),
            ids,
            host.colorScheme?.(canvas),
        );
        tokenIds = ids.join("\u0000");
        colors.clear();
        stats = {
            ...stats,
            tokenMs: host.now() - started,
            tokenReads: stats.tokenReads + 1,
        };
        return tokens;
    };
    const currentTokens = () => {
        const ids = seriesIds();
        return tokens && tokenIds === ids.join("\u0000")
            ? tokens
            : readTokens(ids);
    };

    const colorOf = (current: ChartTokens, seriesId: string) => {
        let color = colors.get(seriesId);
        if (color === undefined) {
            color =
                host.parseColor(
                    current.series[seriesId]?.color ?? INHERITED_COLOR,
                ) ?? null;
            colors.set(seriesId, color);
        }
        return color ?? undefined;
    };

    /**
     * A path's levels of detail after its slots `[from, to)` arrived: the blocks they are in,
     * picked again and written to the levels' buffer (a chunk: an eighth of its slots; an
     * append: its tail's blocks and one block a level above).
     */
    const uploadLevels = (
        context: WebGL2RenderingContext,
        upload: Upload,
        from: number,
        to: number,
    ) => {
        const { levels, levelBuffer, geometry, first } = upload;
        // (the blocks of a path that turns back are no stretch of x: never drawn)
        if (!levels || !levelBuffer || !upload.sorted) return;
        staging ??= new Float32Array(UPLOAD_CHUNK * 4);
        const into = staging;
        const changed = extendLineLevels(levels, geometry.y, first, from, to);
        context.bindBuffer(context.ARRAY_BUFFER, levelBuffer);
        changed.forEach(([b0, b1], level) => {
            const picks = levels.picks[level] as Uint32Array;
            const count = (b1 - b0) * 2;
            for (let i = 0; i < count; i++) {
                const slot = (picks[b0 * 2 + i] as number) - first;
                const dx = (geometry.x[slot] as number) - upload.originX;
                const dy = (geometry.y[slot] as number) - upload.originY;
                const hx = Math.fround(dx);
                const hy = Math.fround(dy);
                into[i * 4] = hx;
                into[i * 4 + 1] = hy;
                into[i * 4 + 2] = dx - hx;
                into[i * 4 + 3] = dy - hy;
            }
            context.bufferSubData(
                context.ARRAY_BUFFER,
                ((levels.offsets[level] as number) + b0 * 2) * STRIDE,
                into,
                0,
                count * 4,
            );
        });
    };

    /** Writes a path's bases and tangents of the slots `[from, from + count)`. */
    const writeExtras = (
        context: WebGL2RenderingContext,
        upload: Upload,
        from: number,
        count: number,
    ) => {
        if (!upload.extra) return;
        staging ??= new Float32Array(UPLOAD_CHUNK * 4);
        const { geometry } = upload;
        const extras = encodeExtras(
            geometry.base,
            geometry.slope,
            geometry.baseSlope,
            from - upload.first,
            count,
            upload.originY,
            staging,
        );
        context.bindBuffer(context.ARRAY_BUFFER, upload.extra);
        context.bufferSubData(
            context.ARRAY_BUFFER,
            from * STRIDE,
            extras,
            0,
            count * 4,
        );
    };

    /** Uploads the next chunk of a series: the slots after those it has. */
    const uploadChunk = (context: WebGL2RenderingContext, upload: Upload) => {
        const from = upload.uploaded;
        const count = Math.min(UPLOAD_CHUNK, end(upload) - from);
        if (count <= 0) return;
        staging ??= new Float32Array(UPLOAD_CHUNK * 4);
        const { geometry } = upload;
        const at = from - upload.first;
        const chunk = encodeValues(
            geometry.x.subarray(at, at + count),
            geometry.y.subarray(at, at + count),
            count,
            upload.originX,
            upload.originY,
            staging,
        );
        context.bindBuffer(context.ARRAY_BUFFER, upload.buffer);
        context.bufferSubData(
            context.ARRAY_BUFFER,
            from * STRIDE,
            chunk,
            0,
            count * 4,
        );
        writeExtras(context, upload, from, count);
        if (geometry.kind === "path") {
            // the painter's own index of the path's x: a step never reads the values for it
            const { x, y } = geometry;
            for (let slot = from; slot < from + count; slot++) {
                const value = x[slot - upload.first] as number;
                if (
                    !Number.isFinite(value) ||
                    !Number.isFinite(y[slot - upload.first] as number)
                ) {
                    upload.holes[Math.floor(slot / SAMPLE)] = true;
                }
                if (value < upload.lastX) {
                    upload.sorted = false;
                    if (slot < upload.unsortedAt) upload.unsortedAt = slot;
                } else if (value >= upload.lastX) {
                    // the step from the slot before: a step of both their blocks
                    const gap = value - upload.lastX;
                    if (gap < Number.POSITIVE_INFINITY) {
                        const { gaps } = upload;
                        const block = Math.floor(slot / SAMPLE);
                        const before = Math.floor((slot - 1) / SAMPLE);
                        if (!(gap <= (gaps[block] ?? 0))) gaps[block] = gap;
                        if (before >= 0 && !(gap <= (gaps[before] ?? 0))) {
                            gaps[before] = gap;
                        }
                    }
                    upload.lastX = value;
                }
                if (slot % SAMPLE === 0) {
                    upload.samples[slot / SAMPLE] = upload.lastX;
                }
            }
            uploadLevels(context, upload, from, from + count);
        }
        upload.uploaded = from + count;
        if (upload.previous && upload.uploaded >= end(upload)) {
            release(context, upload.previous);
            upload.previous = undefined;
        }
    };

    /**
     * The slots from `slot` on are to be written again: the path's own index goes back to what
     * the slots before it made (an x that is not ascending after it is forgotten; a block's widest
     * step and hole are kept, which only draws more of it).
     */
    const rewind = (upload: Upload, slot: number) => {
        upload.uploaded = slot;
        if (upload.unsortedAt >= slot) {
            upload.unsortedAt = Number.POSITIVE_INFINITY;
            upload.sorted = true;
        }
        const { x } = upload.geometry;
        let lastX = Number.NEGATIVE_INFINITY;
        for (let at = slot - 1; at >= upload.first; at--) {
            const value = x[at - upload.first] as number;
            if (!Number.isNaN(value)) {
                lastX = value;
                break;
            }
        }
        upload.lastX = lastX;
        const block = Math.floor(slot / SAMPLE);
        if (upload.samples.length > Math.ceil(slot / SAMPLE)) {
            upload.samples.length = Math.ceil(slot / SAMPLE);
        }
        if (upload.gaps.length > block + 1) upload.gaps.length = block + 1;
        if (upload.holes.length > block + 1) upload.holes.length = block + 1;
    };

    /** An append to a series the GPU has: its tail alone, where the buffer has room for it. */
    const uploadTail = (
        context: WebGL2RenderingContext,
        series: SeriesView,
        known: Upload,
        geometry: SeriesGeometry,
    ): boolean => {
        const stored = data?.get(series.seriesId);
        if (
            !stored ||
            known.lineage !== stored.lineage ||
            // the slots it has are the store's own too, of the same kind (a series that was
            // drawn through `connectGaps`, or as points, has other slots and no path index)
            !known.geometry.direct ||
            known.geometry.kind !== geometry.kind ||
            !geometry.direct ||
            geometry.base ||
            geometry.x !== stored.x ||
            geometry.y !== stored.y
        ) {
            return false;
        }
        const first = stored.first - known.base;
        if (first < 0 || first + geometry.length > known.capacity) return false;
        if (first + geometry.length < known.uploaded) return false;
        const started = host.now();
        // a big series still arriving: its chunks go on, up to the new end (uploaded again
        // from its start at every append, a feed's series would never be whole)
        const arrivingStill = known.uploaded < end(known);
        // from the last point it has: an update rewrites that one in place
        const from = Math.max(
            first,
            arrivingStill ? known.uploaded : known.uploaded - 1,
        );
        known.source = series.buffers;
        known.geometry = geometry;
        known.first = first;
        rewind(known, from);
        if (arrivingStill) {
            scheduleUploads();
            return true;
        }
        while (known.uploaded < end(known)) uploadChunk(context, known);
        stats = {
            ...stats,
            tailUploads: stats.tailUploads + 1,
            tailSlots: stats.tailSlots + (known.uploaded - from),
            uploadMs: host.now() - started,
        };
        return true;
    };

    /**
     * New values of a series the GPU has that are not the store's own tail (a curve, `connectGaps`,
     * a stack, a log axis, or no data store): they begin as the slots it has, the same or with a
     * head dropped, so the slots from the first that differs are written again, into its buffer, as
     * a tail. A slot is compared only where its old value cannot have changed since it was
     * uploaded: a column the painter derived is its own; one of the store's (shared memory) only
     * while the store's series is the same one, and never its last point (an update rewrites it in
     * place). Without that proof it is `"unproven"`; with no slot the same, it is not resumed.
     */
    const resume = (
        context: WebGL2RenderingContext,
        series: SeriesView,
        known: Upload,
        geometry: SeriesGeometry,
    ): boolean | "unproven" => {
        const old = known.geometry;
        if (
            old.kind !== geometry.kind ||
            !known.extra !== !(geometry.base || geometry.slope) ||
            !old.base !== !geometry.base ||
            !old.slope !== !geometry.slope ||
            geometry.length === 0
        ) {
            return false;
        }
        const stored = data?.get(series.seriesId);
        const sameSeries =
            stored !== undefined &&
            known.lineage !== undefined &&
            known.lineage === stored.lineage;
        const pairs = [
            [old.x, geometry.x],
            [old.y, geometry.y],
            [old.base, geometry.base],
        ] as const;
        // a column shared with the new values is the store's: its old slots hold what they did
        // only while the store's series is the one they were uploaded from
        if (
            !sameSeries &&
            pairs.some(
                ([before, now]) =>
                    before !== undefined && before.buffer === now?.buffer,
            )
        ) {
            return "unproven";
        }
        // the old slots that are on the GPU, less the last one
        const kept = Math.min(old.length - 1, known.uploaded - known.first);
        /** the same place: x, y and base */
        const samePlace = (from: number, to: number) =>
            Object.is(old.x[from], geometry.x[to]) &&
            Object.is(old.y[from], geometry.y[to]) &&
            (!old.base || Object.is(old.base[from], geometry.base?.[to]));
        /** the same place and tangents */
        const sameSlot = (from: number, to: number) =>
            samePlace(from, to) &&
            (!old.slope || Object.is(old.slope[from], geometry.slope?.[to])) &&
            (!old.baseSlope ||
                Object.is(old.baseSlope[from], geometry.baseSlope?.[to]));
        // where the new first value was among the old ones: the head the store dropped, or its
        // place by x (a path's x is ascending)
        const candidates = [0];
        if (sameSeries) {
            candidates.push(stored.first - known.base - known.first);
        }
        if (old.kind === "path" && known.sorted && kept > 0) {
            const value = geometry.x[0] as number;
            let low = 0;
            let high = kept;
            while (low < high) {
                const middle = (low + high) >> 1;
                if ((old.x[middle] as number) < value) low = middle + 1;
                else high = middle;
            }
            candidates.push(low, low + 1, low + 2);
        }
        const shift =
            candidates.find((at) => at >= 0 && at < kept && samePlace(at, 0)) ??
            0;
        const first = known.first + shift;
        if (first + geometry.length > known.capacity) return false;
        const have = Math.max(0, Math.min(kept - shift, geometry.length));
        // (a curve's first vertices after a dropped head are its run's end: their tangents alone
        // may differ, written below)
        let same = 0;
        while (
            same < have &&
            (same < HEAD_TANGENTS ? samePlace : sameSlot)(shift + same, same)
        ) {
            same++;
        }
        let head = 0;
        for (let i = 0; i < Math.min(same, HEAD_TANGENTS); i++) {
            if (!sameSlot(shift + i, i)) head = i + 1;
        }
        // nothing the same (new values): a new upload
        if (same === 0 && shift === 0) return false;
        const started = host.now();
        known.source = series.buffers;
        known.geometry = geometry;
        known.first = first;
        known.lineage = stored?.lineage;
        known.base = (stored?.first ?? 0) - first;
        rewind(known, first + same);
        if (head > 0) writeExtras(context, known, first, head);
        const from = known.uploaded;
        uploadChunk(context, known);
        if (known.uploaded < end(known)) scheduleUploads();
        stats = {
            ...stats,
            tailUploads: stats.tailUploads + 1,
            tailSlots: stats.tailSlots + (known.uploaded - from),
            uploadMs: host.now() - started,
        };
        return true;
    };

    /**
     * The series' values on the GPU, uploaded on first use and when its data is replaced; a big
     * series only its first chunk (the rest follows on the next frames: `continueUploads`).
     */
    const uploadOf = (
        context: WebGL2RenderingContext,
        series: SeriesView,
    ): Upload | undefined => {
        const { seriesId } = series;
        const placeKey = logSpaceKey(series.transform);
        const known = uploads.get(seriesId);
        if (known?.source === series.buffers && known.placeKey === placeKey) {
            // drawn again after a pause (hidden meanwhile): the rest of it follows
            if (known.uploaded < end(known)) scheduleUploads();
            return known;
        }
        const geometry = seriesGeometry(series.buffers, series.transform);
        if (!geometry) return undefined;
        let unproven = false;
        if (known && known.placeKey === placeKey) {
            if (uploadTail(context, series, known, geometry)) return known;
            const resumed = resume(context, series, known, geometry);
            if (resumed === true) return known;
            unproven = resumed === "unproven";
        }
        if (unproven && known && known.uploaded < end(known)) {
            // Values it cannot compare with the slots it has (the store's, without the store),
            // while those still arrive: they arrive whole first, then the new ones are uploaded
            // (started over at every change, a fed series would never be whole). Meanwhile the
            // last whole upload is drawn, when there is one.
            scheduleUploads();
            return known;
        }
        // an unproven change of a big series: its last whole upload is drawn until the new one
        // is whole (the same series, never a thinned picture of it)
        const previous =
            unproven && known && geometry.length > UPLOAD_CHUNK
                ? known
                : undefined;
        const started = host.now();
        const stored = data?.get(seriesId);
        // a series that grew has room for as much again: its next changes are tails
        const grew =
            known !== undefined &&
            ((known.lineage !== undefined &&
                known.lineage === stored?.lineage) ||
                geometry.length > known.geometry.length);
        if (known && !previous) release(context, known);
        const buffer = context.createBuffer();
        const extra =
            geometry.base || geometry.slope ? context.createBuffer() : null;
        if (!buffer) return undefined;
        const { length } = geometry;
        const capacity = grew ? length * 2 : length;
        const levels =
            geometry.kind === "path" ? createLineLevels(capacity) : undefined;
        const levelBuffer = levels ? context.createBuffer() : null;
        const upload: Upload = {
            source: series.buffers,
            placeKey,
            geometry,
            buffer,
            ...(extra ? { extra } : {}),
            capacity,
            first: 0,
            uploaded: 0,
            originX: originOf(geometry.x, length),
            originY: originOf(geometry.y, length),
            sorted: true,
            unsortedAt: Number.POSITIVE_INFINITY,
            lastX: Number.NEGATIVE_INFINITY,
            samples: [],
            gaps: [],
            holes: [],
            ...(levels && levelBuffer ? { levels, levelBuffer } : {}),
            ...(stored ? { lineage: stored.lineage } : {}),
            base: stored?.first ?? 0,
            ...(previous ? { previous } : {}),
        };
        // the whole buffers now, their values a chunk at a time
        for (const [target, slots] of [
            [buffer, capacity],
            [extra, capacity],
            [upload.levelBuffer, levels?.slots ?? 0],
        ] as const) {
            if (!target) continue;
            context.bindBuffer(context.ARRAY_BUFFER, target);
            context.bufferData(
                context.ARRAY_BUFFER,
                slots * STRIDE,
                grew ? context.DYNAMIC_DRAW : context.STATIC_DRAW,
            );
        }
        uploadChunk(context, upload);
        if (upload.uploaded < length) scheduleUploads();
        uploads.set(seriesId, upload);
        stats = {
            ...stats,
            uploads: stats.uploads + 1,
            uploadMs: host.now() - started,
        };
        return upload;
    };

    /** Uploads chunks of the big series, a series after another, within a frame's budget. */
    let uploadFrame: number | undefined;
    const continueUploads = () => {
        uploadFrame = undefined;
        const context = gl;
        if (!context || lost) return;
        const started = host.now();
        let left = arriving();
        while (left.length > 0) {
            for (const upload of left) uploadChunk(context, upload);
            left = left.filter((upload) => upload.uploaded < end(upload));
            if (host.now() - started >= UPLOAD_BUDGET_MS) break;
        }
        stats = { ...stats, uploadMs: host.now() - started };
        force += 1;
        paintIfChanged();
        if (left.length > 0) scheduleUploads();
    };
    const scheduleUploads = () => {
        uploadFrame ??= host.requestFrame(continueUploads);
    };

    /** A series' two axes as the programs take them: straight, over log space where one is log. */
    const axesOf = (series: SeriesView) => {
        if (!hasLogSpace(series.transform)) return undefined;
        const { x, y } = logSpaceTransform(series.transform);
        return x.k !== 0 && y.k !== 0 ? { x, y } : undefined;
    };

    /** Sets the projection uniforms of one series (its axes, less its origin). */
    const project = (
        context: WebGL2RenderingContext,
        program: Program,
        upload: Upload,
        x: AxisTransform,
        y: AxisTransform,
        view: ChartView,
    ) => {
        const [startXHi, startXLo] = splitValue(x.anchor - upload.originX);
        const [startYHi, startYLo] = splitValue(y.anchor - upload.originY);
        context.uniform2f(program.uniform("u_startHi"), startXHi, startYHi);
        context.uniform2f(program.uniform("u_startLo"), startXLo, startYLo);
        context.uniform2f(program.uniform("u_scale"), x.k, y.k);
        context.uniform2f(program.uniform("u_offset"), x.pixel, y.pixel);
        context.uniform2f(
            program.uniform("u_viewport"),
            view.width,
            view.height,
        );
    };

    /** Points an attribute pair (two floats each) at a buffer's slots, or turns it off. */
    const bind = (
        context: WebGL2RenderingContext,
        program: Program,
        buffer: WebGLBuffer | undefined,
        names: readonly [string, string],
        slot: number,
        divisor: number,
        stride = STRIDE,
    ) => {
        names.forEach((name, part) => {
            const location = program.attribute(name);
            if (location < 0) return;
            if (!buffer) {
                context.disableVertexAttribArray(location);
                return;
            }
            context.bindBuffer(context.ARRAY_BUFFER, buffer);
            context.enableVertexAttribArray(location);
            context.vertexAttribPointer(
                location,
                2,
                context.FLOAT,
                false,
                stride,
                part * 2 * FLOAT + slot * STRIDE,
            );
            context.vertexAttribDivisor(location, divisor);
        });
    };

    const setColor = (
        context: WebGL2RenderingContext,
        program: Program,
        color: Rgba,
        alpha: number,
    ) => {
        context.uniform4f(
            program.uniform("u_color"),
            color[0] / 255,
            color[1] / 255,
            color[2] / 255,
            alpha,
        );
    };

    /**
     * A translucent series is blended once per pixel, as a canvas fills or strokes one path once
     * (the segments of a line overlap at its joins, thin bars on one pixel column): each of its
     * draws passes only where the stencil has not its number yet.
     */
    const once = (
        context: WebGL2RenderingContext,
        alpha: number,
        draw: () => void,
    ) => {
        if (!stencil || alpha >= 1) {
            draw();
            return;
        }
        if (stencilRef >= 255) {
            context.clear(context.STENCIL_BUFFER_BIT);
            stencilRef = 0;
        }
        stencilRef += 1;
        context.enable(context.STENCIL_TEST);
        context.stencilFunc(context.NOTEQUAL, stencilRef, 0xff);
        context.stencilOp(context.KEEP, context.KEEP, context.REPLACE);
        draw();
        context.disable(context.STENCIL_TEST);
    };

    /** The slots of a path the plot shows, a sample each side (found in the painter's samples). */
    const visibleSlots = (
        upload: Upload,
        x: AxisTransform,
        view: ChartView,
    ): readonly [number, number] => {
        const all = [upload.first, upload.uploaded] as const;
        const { samples } = upload;
        if (!upload.sorted || samples.length < 4) return all;
        const a = x.anchor + (view.plot.x - x.pixel) / x.k;
        const b = x.anchor + (view.plot.x + view.plot.width - x.pixel) / x.k;
        const low = Math.min(a, b);
        const high = Math.max(a, b);
        // the samples below `value`
        const below = (value: number) => {
            let from = 0;
            let to = samples.length;
            while (from < to) {
                const middle = (from + to) >> 1;
                if ((samples[middle] as number) < value) from = middle + 1;
                else to = middle;
            }
            return from;
        };
        // every slot before sample `below(low) - 1` is left of the plot, every slot from the
        // first sample right of it on is right of it: a sample more each side, for the segment
        // that enters and the one that leaves
        const start = Math.max(0, below(low) - 2) * SAMPLE;
        let stop = below(high);
        while (stop < samples.length && (samples[stop] as number) <= high) {
            stop++;
        }
        return [Math.max(all[0], start), Math.min(all[1], (stop + 1) * SAMPLE)];
    };

    /** the buffer a dashed line's vertices are written to, each paint */
    let dashBuffer: WebGLBuffer | undefined;

    /**
     * A dashed line (or an area's dashed edge): the view's own pixel points traced as the canvas
     * strokes them, written each paint with how far along its run each vertex is, and drawn as
     * the same capsules, kept within half the line's width of a dash.
     */
    const drawDashed = (
        context: WebGL2RenderingContext,
        view: ChartView,
        series: SeriesView,
        own: SeriesTokens,
        color: Rgba,
        alpha: number,
        list: Programs,
        pattern: readonly number[],
    ): number => {
        const path = traceDashPath(series.points, series.length, {
            curve: series.downsampled ? "linear" : series.curve,
            connectGaps: series.connectGaps,
        });
        const instances = path.length / 4 - 1;
        if (instances < 1) return 0;
        dashBuffer ??= context.createBuffer() ?? undefined;
        if (!dashBuffer) return 0;
        context.bindBuffer(context.ARRAY_BUFFER, dashBuffer);
        context.bufferData(context.ARRAY_BUFFER, path, context.STREAM_DRAW);
        const program = list.segments;
        use(context, program);
        // its vertices are CSS pixels already: the identity, as uniforms
        context.uniform2f(program.uniform("u_startHi"), 0, 0);
        context.uniform2f(program.uniform("u_startLo"), 0, 0);
        context.uniform2f(program.uniform("u_scale"), 1, 1);
        context.uniform2f(program.uniform("u_offset"), 0, 0);
        context.uniform2f(
            program.uniform("u_viewport"),
            view.width,
            view.height,
        );
        context.uniform1i(program.uniform("u_curve"), 0);
        context.uniform1i(program.uniform("u_subs"), 1);
        // `[x, y, along, 0]` a vertex: a place, and how far along its run
        for (const [name, offset] of [
            ["a_fromHi", 0],
            ["a_toHi", STRIDE],
            ["a_fromAlong", 2 * FLOAT],
            ["a_toAlong", STRIDE + 2 * FLOAT],
        ] as const) {
            const location = program.attribute(name);
            if (location < 0) continue;
            context.enableVertexAttribArray(location);
            context.vertexAttribPointer(
                location,
                2,
                context.FLOAT,
                false,
                STRIDE,
                offset,
            );
            context.vertexAttribDivisor(location, 1);
        }
        for (const name of [
            "a_fromLo",
            "a_toLo",
            ...FROM_EXTRA,
            ...TO_EXTRA,
        ] as const) {
            const location = program.attribute(name);
            if (location >= 0) context.disableVertexAttribArray(location);
        }
        setDash(context, program, pattern);
        const arc = arcSteps((own.lineWidth / 2) * host.pixelRatio());
        context.uniform1f(program.uniform("u_halfWidth"), own.lineWidth / 2);
        context.uniform1i(program.uniform("u_arc"), arc);
        setColor(context, program, color, alpha);
        once(context, alpha, () =>
            context.drawArraysInstanced(
                context.TRIANGLE_FAN,
                0,
                2 * (arc + 1),
                instances,
            ),
        );
        drawnSegments += instances;
        return series.length;
    };

    /** A line's or an area's path: its fill, then its segments. */
    const drawPath = (
        context: WebGL2RenderingContext,
        view: ChartView,
        series: SeriesView,
        upload: Upload,
        axes: { x: AxisTransform; y: AxisTransform },
        own: SeriesTokens,
        color: Rgba,
        alpha: number,
        list: Programs,
        /** device pixels per CSS pixel along x */
        deviceScale: number,
    ): number => {
        const [from, to] = visibleSlots(upload, axes.x, view);
        const segments = to - from - 1;
        if (segments < 1) return 0;
        const { geometry } = upload;
        const curved = geometry.slope !== undefined;
        // a curve's pieces: about one per pixel along x, fewer where it hardly climbs
        const subs = curved
            ? Math.max(
                  1,
                  Math.min(
                      MAX_SUBS,
                      Math.ceil(geometry.maxDx * Math.abs(axes.x.k)),
                      Math.ceil(
                          Math.sqrt(8 * geometry.maxDy * Math.abs(axes.y.k)),
                      ),
                  ),
              )
            : 1;
        /** The program's uniforms and attributes, taking one vertex in `stride`. */
        const set = (program: Program, stride = 1) => {
            const pieces = stride > 1 ? 1 : subs;
            use(context, program);
            project(context, program, upload, axes.x, axes.y, view);
            context.uniform1i(
                program.uniform("u_curve"),
                curved && stride === 1 ? 1 : 0,
            );
            context.uniform1i(program.uniform("u_subs"), pieces);
            const { buffer, extra } = upload;
            const span = stride * STRIDE;
            const next = from + stride;
            bind(context, program, buffer, FROM, from, pieces, span);
            bind(context, program, buffer, TO, next, pieces, span);
            bind(context, program, extra, FROM_EXTRA, from, pieces, span);
            bind(context, program, extra, TO_EXTRA, next, pieces, span);
            bind(context, program, undefined, ALONG, 0, pieces);
            setDash(context, program, undefined);
        };
        // the widest step of x between two slots in sight, in device pixels (the painter's own
        // index: no value is read), and whether the line breaks there
        let slotPixels = Number.POSITIVE_INFINITY;
        let broken = false;
        if (upload.sorted) {
            let widest = 0;
            const last = Math.floor((to - 1) / SAMPLE);
            for (
                let block = Math.floor(from / SAMPLE);
                block <= last;
                block++
            ) {
                const gap = upload.gaps[block] ?? 0;
                if (gap > widest) widest = gap;
                if (upload.holes[block]) broken = true;
            }
            slotPixels = widest * Math.abs(axes.x.k) * deviceScale;
        }
        if (series.kind === "area") {
            // Vertices closer than a device pixel: the fill takes one vertex in `stride` (the
            // attributes' stride, no upload), as many as the widest step of x in sight keeps
            // within a pixel, so its pieces are about a pixel wide and each pixel is filled
            // once, not once per vertex. Its upper edge then runs inside the band the line
            // covers in every pixel column; and, like every renderer's downsampled series, it
            // is straight between the vertices it takes. (No more than the widest stride WebGL
            // takes: a denser fill has several pieces a pixel, each pixel still filled once.)
            const stride =
                slotPixels > 0 && slotPixels < 1
                    ? Math.min(
                          MAX_STRIDE_SLOTS,
                          Math.max(1, Math.floor(1 / slotPixels)),
                      )
                    : 1;
            const program = list.fills;
            set(program, stride);
            context.uniform1i(
                program.uniform("u_baseMode"),
                geometry.base ? 1 : 0,
            );
            context.uniform1f(
                program.uniform("u_basePx"),
                baselineOf(view, series),
            );
            setColor(context, program, color, alpha * own.areaOpacity);
            context.drawArraysInstanced(
                context.TRIANGLE_STRIP,
                0,
                5,
                stride > 1 ? Math.floor(segments / stride) : segments * subs,
            );
        }
        // (a rule's stems take no dash, as on the canvas)
        const pattern =
            series.kind === "rule" ? undefined : dashPattern(own.dash);
        if (pattern) {
            return drawDashed(
                context,
                view,
                series,
                own,
                color,
                alpha,
                list,
                pattern,
            );
        }
        const program = list.segments;
        set(program);
        // A dense line: the coarsest level whose blocks are at most half a device pixel wide
        // stands for its segments (each block's lowest and highest value, a polyline of its
        // own in the levels' buffer), straight between its vertices as every renderer's
        // downsampled series. A line that breaks in sight, or whose x turns back, is drawn
        // whole: a level has no gaps.
        const { levels, levelBuffer } = upload;
        const level =
            levels && levelBuffer && !broken
                ? lineLevelAt(levels, slotPixels)
                : -1;
        let instances = segments * subs;
        if (levels && levelBuffer && level >= 0) {
            const size = levels.sizes[level] as number;
            // (the block the stream's head left a part of is not drawn)
            const b0 = Math.ceil(
                Math.max(from - size + 1, upload.first) / size,
            );
            const b1 = Math.ceil(to / size);
            const at = (levels.offsets[level] as number) + b0 * 2;
            instances = (b1 - b0) * 2 - 1;
            context.uniform1i(program.uniform("u_curve"), 0);
            context.uniform1i(program.uniform("u_subs"), 1);
            bind(context, program, levelBuffer, FROM, at, 1);
            bind(context, program, levelBuffer, TO, at + 1, 1);
            bind(context, program, undefined, FROM_EXTRA, 0, 1);
            bind(context, program, undefined, TO_EXTRA, 0, 1);
        }
        if (instances < 1) return 0;
        const arc = arcSteps((own.lineWidth / 2) * host.pixelRatio());
        context.uniform1f(program.uniform("u_halfWidth"), own.lineWidth / 2);
        context.uniform1i(program.uniform("u_arc"), arc);
        setColor(context, program, color, alpha);
        once(context, alpha, () =>
            context.drawArraysInstanced(
                context.TRIANGLE_FAN,
                0,
                2 * (arc + 1),
                instances,
            ),
        );
        drawnSegments += instances;
        return to - from;
    };

    const draw = (
        context: WebGL2RenderingContext,
        view: ChartView,
        current: ChartTokens,
        store: BackingStore,
        opacityOf: (seriesId: string) => number,
    ): number => {
        let drawn = 0;
        const list = programs;
        if (!list) return drawn;
        for (const series of view.series) {
            const own = current.series[series.seriesId];
            const color = colorOf(current, series.seriesId);
            const axes = axesOf(series);
            if (!own || !color || !axes || runsAlongY(series)) continue;
            const latest = uploadOf(context, series);
            // (a series still arriving after a change it could not resume: its last whole one)
            const upload = latest?.previous ?? latest;
            if (!upload || upload.uploaded <= upload.first) continue;
            const count = upload.uploaded - upload.first;
            const alpha = color[3] * opacityOf(series.seriesId);
            const { kind } = upload.geometry;
            if (kind === "points") {
                const program = list.points;
                use(context, program);
                project(context, program, upload, axes.x, axes.y, view);
                const size = Math.max(
                    1,
                    Math.round(own.pointSize * host.pixelRatio()),
                );
                context.uniform1f(program.uniform("u_size"), size);
                context.uniform1f(
                    program.uniform("u_shape"),
                    POINT_SHAPES.indexOf(own.pointShape),
                );
                setColor(context, program, color, alpha);
                bind(context, program, upload.buffer, ["a_hi", "a_lo"], 0, 0);
                context.drawArrays(context.POINTS, upload.first, count);
                drawn += count;
            } else if (kind === "bars") {
                const program = list.bars;
                use(context, program);
                project(context, program, upload, axes.x, axes.y, view);
                context.uniform2f(
                    program.uniform("u_device"),
                    store.scaleX,
                    store.scaleY,
                );
                context.uniform1f(program.uniform("u_radius"), own.barRadius);
                const fill = alpha * own.barOpacity;
                setColor(context, program, color, fill);
                // a bar is two slots: its corners
                bind(
                    context,
                    program,
                    upload.buffer,
                    ["a_fromHi", "a_fromLo"],
                    0,
                    1,
                    2 * STRIDE,
                );
                bind(
                    context,
                    program,
                    upload.buffer,
                    ["a_toHi", "a_toLo"],
                    1,
                    1,
                    2 * STRIDE,
                );
                once(context, fill, () =>
                    context.drawArraysInstanced(
                        context.TRIANGLE_STRIP,
                        0,
                        4,
                        count / 2,
                    ),
                );
                drawn += count / 2;
            } else if (count >= 2) {
                drawn += drawPath(
                    context,
                    view,
                    series,
                    upload,
                    axes,
                    own,
                    color,
                    alpha,
                    list,
                    store.scaleX,
                );
            }
        }
        return drawn;
    };

    let unsupported: readonly WebglUnsupported[] = Object.freeze([]);
    /** The series of the painter's kinds it cannot draw on this driver, as the view is now. */
    const readUnsupported = () => {
        const next: WebglUnsupported[] = [];
        const current = currentTokens();
        const ratio = host.pixelRatio();
        for (const entry of engine.get("view").series) {
            if (!ofKinds(entry.kind)) continue;
            if (!colorOf(current, entry.seriesId)) {
                next.push({
                    seriesId: entry.seriesId,
                    reason: "color",
                    drawn: false,
                });
                continue;
            }
            if (runsAlongY(entry)) {
                // a horizontal line or area: no program for it (`unsupported`, never drawn wrong)
                next.push({
                    seriesId: entry.seriesId,
                    reason: "orientation",
                    drawn: false,
                });
                continue;
            }
            if (entry.kind === "line" || entry.kind === "area") {
                // a dash list longer than the programs take is drawn solid: said, never silent
                const dash = current.series[entry.seriesId]?.dash ?? [];
                if (dash.length > 0 && !dashPattern(dash)) {
                    next.push({
                        seriesId: entry.seriesId,
                        reason: "dash",
                        drawn: true,
                    });
                }
                continue;
            }
            if (entry.kind === "rule") {
                // the stems are drawn by the line program; caps and heads have none: said only
                // when the tokens ask for them
                const own = current.series[entry.seriesId];
                if (
                    own &&
                    (own.cap > 0 ||
                        own.valuePointSize > 0 ||
                        own.basePointSize > 0)
                ) {
                    next.push({
                        seriesId: entry.seriesId,
                        reason: "rule-ends",
                        drawn: true,
                    });
                }
                continue;
            }
            if (entry.kind !== "scatter") continue;
            if (entry.sizeRange) {
                // a radius per point: no program for it yet (a per-vertex size, a follow-up)
                next.push({
                    seriesId: entry.seriesId,
                    reason: "size",
                    drawn: false,
                });
                continue;
            }
            const size = current.series[entry.seriesId]?.pointSize ?? 0;
            if (Math.round(size * ratio) > maxPointSize) {
                next.push({
                    seriesId: entry.seriesId,
                    reason: "point-size",
                    drawn: false,
                });
            }
        }
        const same =
            next.length === unsupported.length &&
            next.every((entry, i) => {
                const known = unsupported[i];
                return (
                    known?.seriesId === entry.seriesId &&
                    known.reason === entry.reason &&
                    known.drawn === entry.drawn
                );
            });
        if (!same) {
            unsupported = Object.freeze(
                next.map((entry) => Object.freeze(entry)),
            );
        }
        return unsupported;
    };

    /** Paints when anything drawn changed since the last paint. */
    const paintIfChanged = () => {
        // (the driver's limits are known from here on: what it cannot draw is left out)
        if (!setUp() || !gl) return;
        // a series that left the chart takes its buffers with it (a hidden one keeps them: it
        // is drawn again without an upload)
        if (uploads.size > 0) {
            const ids = new Set(seriesIds());
            for (const [seriesId, upload] of uploads) {
                if (ids.has(seriesId)) continue;
                release(gl, upload);
                uploads.delete(seriesId);
            }
        }
        const all = engine.get("view");
        const current = currentTokens();
        const skipped = new Set(
            readUnsupported()
                .filter((entry) => !entry.drawn)
                .map((entry) => entry.seriesId),
        );
        // never a series drawn wrong: one this driver cannot draw is another renderer's
        const series = all.series.filter(
            (entry) => ofKinds(entry.kind) && !skipped.has(entry.seriesId),
        );
        const selection = model.get("selection");
        const selectedIds = [
            ...new Set(selection.map((point) => point.seriesId)),
        ].join("\u0000");
        const pixelRatio = host.pixelRatio();
        const store = backingStore(all.width, all.height, pixelRatio, device);
        const key = [
            ...series.flatMap((entry: SeriesView) => [
                entry.seriesId,
                all.axisBy[entry.xAxisId],
                all.axisBy[entry.yAxisId],
                entry.buffers,
            ]),
            all.plot,
            all.width,
            all.height,
            pixelRatio,
            store.width,
            store.height,
            current,
            selectedIds,
            selection.length > 0,
            force,
        ];
        if (sameKey(key, painted)) return;
        painted = key;
        const context = gl;
        const started = host.now();
        if (canvas.width !== store.width) canvas.width = store.width;
        if (canvas.height !== store.height) canvas.height = store.height;
        context.viewport(0, 0, store.width, store.height);
        context.disable(context.SCISSOR_TEST);
        context.clearColor(0, 0, 0, 0);
        context.clearStencil(0);
        context.clear(context.COLOR_BUFFER_BIT | context.STENCIL_BUFFER_BIT);
        stencilRef = 0;
        if (all.width <= 0 || all.height <= 0) return;
        const { plot } = all;
        // the plot, in device pixels from the bottom
        const left = Math.round(plot.x * store.scaleX);
        const right = Math.round((plot.x + plot.width) * store.scaleX);
        const top = Math.round(plot.y * store.scaleY);
        const bottom = Math.round((plot.y + plot.height) * store.scaleY);
        context.enable(context.SCISSOR_TEST);
        context.scissor(
            left,
            store.height - bottom,
            right - left,
            bottom - top,
        );
        context.enable(context.BLEND);
        context.blendFunc(context.ONE, context.ONE_MINUS_SRC_ALPHA);
        const selecting = selection.length > 0;
        const selected = new Set(selection.map((point) => point.seriesId));
        drawnIds = new Set(series.map((entry) => entry.seriesId));
        drawnSegments = 0;
        const drawn = draw(
            context,
            { ...all, series },
            current,
            store,
            (seriesId) =>
                selecting && !selected.has(seriesId)
                    ? current.unselectedOpacity
                    : 1,
        );
        context.bindVertexArray(null);
        stats = {
            ...stats,
            paintMs: host.now() - started,
            paints: stats.paints + 1,
            points: drawn,
            segments: drawnSegments,
            pending: arriving().length > 0,
        };
    };

    const stopEngine = engine.subscribe((change) => {
        if (change === "view") paintIfChanged();
    });
    let frame: number | undefined;
    const schedule = () => {
        frame ??= host.requestFrame(() => {
            frame = undefined;
            paintIfChanged();
        });
    };
    const stopRatio = host.observePixelRatio(schedule);
    // the canvas' own device size (a fractional ratio): painted in the observer's turn, before
    // the browser draws the frame, when it changes the backing store
    const stopDevice = host.observeDeviceSize?.(canvas, (width, height) => {
        if (device?.width === width && device.height === height) return;
        device = { width, height };
        paintIfChanged();
    });
    const stopTheme = host.observeTheme(() => {
        tokens = undefined;
        schedule();
    });
    const stopContext = host.observeContext(
        canvas,
        () => {
            lost = true;
            gl = null;
            programs = undefined;
            arrays.clear();
            uploads.clear();
            dashBuffer = undefined;
            stats = { ...stats, contextLosses: stats.contextLosses + 1 };
        },
        () => {
            lost = false;
            force += 1;
            paintIfChanged();
        },
    );
    paintIfChanged();

    return {
        get: ((key: keyof WebglPainterGetMap) => {
            switch (key) {
                case "tokens":
                    return currentTokens();
                case "unsupported":
                    return readUnsupported();
                case "paint-stats":
                    return stats;
                default:
                    return undefined;
            }
        }) as WebglPainter["get"],
        run: (action) => {
            switch (action) {
                case "refresh-tokens":
                    tokens = undefined;
                    force += 1;
                    paintIfChanged();
                    return { ok: true, value: null };
                case "repaint":
                    force += 1;
                    paintIfChanged();
                    return { ok: true, value: null };
                default:
                    return {
                        ok: false,
                        error: {
                            code: "unknown_command",
                            message: `No painter action "${action as string}"`,
                        },
                    };
            }
        },
        // the drawing buffer is not preserved (no `preserveDrawingBuffer`): drawn again and read
        // in this task, before the browser composites and clears it
        snapshot: () => {
            force += 1;
            paintIfChanged();
            return snapshotOf(host, canvas);
        },
        destroy: () => {
            stopEngine();
            stopRatio();
            stopDevice?.();
            stopTheme();
            stopContext();
            if (frame !== undefined) host.cancelFrame(frame);
            frame = undefined;
            if (uploadFrame !== undefined) host.cancelFrame(uploadFrame);
            uploadFrame = undefined;
            if (gl && !lost) {
                for (const upload of uploads.values()) release(gl, upload);
                if (dashBuffer) gl.deleteBuffer(dashBuffer);
                for (const array of arrays.values())
                    gl.deleteVertexArray(array);
                if (programs) {
                    for (const program of Object.values(programs) as Program[])
                        gl.deleteProgram(program.program);
                }
            }
            programs = undefined;
            uploads.clear();
        },
    };
}
