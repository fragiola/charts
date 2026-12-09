// The WebGL series painter's programs (GLSL ES 3.00). Values are uploaded once as two floats each
// (a high and a low part of the value less the series' origin), so a zoom far into a time axis
// keeps its precision; a frame sets only uniforms: the domain's start (split the same way), the
// scale in CSS pixels per unit, and the viewport.
//
// - points: sprites, squares or discs with an anti-aliased rim;
// - segments: one instanced capsule per segment (a convex fan: the segment as wide as the line
//   token, a half disc at each end), so joins and ends are round as the canvas and the SVG stroke
//   them; its edges are geometry, anti-aliased by the context's multisampling, never by alpha
//   (thousands of overlapping alpha edges add up: decision 36);
// - fills: an area's strip between its line and its base (a flat pixel, or a base per vertex),
//   one piece per segment, split where the line crosses the base;
// - bars: one instanced rectangle per bar, each edge snapped to a device pixel by the canvas'
//   rule (`canvas/trace-bars.ts`), rounded corners shaded from one device pixel.
//
// A monotone curve is evaluated in the vertex stage: each segment is drawn as `u_subs` pieces
// (instances; the attributes advance once per `u_subs`), from the vertices' tangents.

const PROJECT = `
uniform vec2 u_startHi;
uniform vec2 u_startLo;
uniform vec2 u_scale;
uniform vec2 u_offset;
uniform vec2 u_viewport;
vec2 cssOf(vec2 hi, vec2 lo) {
    return u_offset + ((hi - u_startHi) + (lo - u_startLo)) * u_scale;
}
vec4 clipOf(vec2 css) {
    return vec4(css.x / u_viewport.x * 2.0 - 1.0, 1.0 - css.y / u_viewport.y * 2.0, 0.0, 1.0);
}
const vec4 NOWHERE = vec4(2.0, 2.0, 2.0, 1.0);
`;

// the curve between two vertices at t: y a cubic from its end values and derivatives, x even
const CURVE = `
uniform int u_curve;
uniform int u_subs;
float curveY(float y0, float y1, float d0, float d1, float t) {
    if (t <= 0.0) return y0;
    if (t >= 1.0) return y1;
    float t2 = t * t;
    float t3 = t2 * t;
    return y0 + (3.0 * t2 - 2.0 * t3) * (y1 - y0) + (t3 - 2.0 * t2 + t) * d0 + (t3 - t2) * d1;
}
float curveX(float x0, float x1, float t) {
    return t <= 0.0 ? x0 : t >= 1.0 ? x1 : x0 + (x1 - x0) * t;
}
`;

export const POINT_VERTEX = `#version 300 es
in vec2 a_hi;
in vec2 a_lo;
uniform float u_size;
${PROJECT}
void main() {
    vec2 css = cssOf(a_hi, a_lo);
    gl_Position = (isnan(css.x) || isnan(css.y)) ? NOWHERE : clipOf(css);
    gl_PointSize = u_size;
}
`;

// highp in the fragment stages: a uniform both stages declare (`u_size`) must have one precision,
// and the vertex stage's default is highp (a mismatch fails to link)
export const POINT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 u_color;
// the shape of the point, by its place in POINT_SHAPES (geometry/point-shape.ts)
uniform float u_shape;
uniform float u_size;
out vec4 color;
void main() {
    float alpha = u_color.a;
    // the place in the sprite, device pixels from its centre, y growing down
    vec2 d = (gl_PointCoord - vec2(0.5)) * u_size;
    float h = u_size * 0.5;
    if (u_shape > 0.5) {
        // the distance inside the shape's edge, a pixel of it shaded
        float inside;
        if (u_shape < 1.5) {
            inside = h - length(d);
        } else if (u_shape < 2.5) {
            inside = (h - abs(d.x) - abs(d.y)) * 0.7071;
        } else if (u_shape < 3.5) {
            inside = ((d.y + h) * 0.5 - abs(d.x)) * 0.8944;
        } else {
            inside = max(h / 3.0 - abs(d.x), h / 3.0 - abs(d.y));
        }
        alpha *= clamp(inside + 0.5, 0.0, 1.0);
        if (alpha <= 0.0) discard;
    }
    color = vec4(u_color.rgb * alpha, alpha);
}
`;

const SEGMENT_INPUTS = `
in vec2 a_fromHi;
in vec2 a_fromLo;
in vec2 a_toHi;
in vec2 a_toLo;
// per vertex, when the series has them: an area's base (high, low) and the tangents (the line's,
// the base's)
in vec2 a_fromBase;
in vec2 a_toBase;
in vec2 a_fromSlope;
in vec2 a_toSlope;
`;

/** A capsule fan of `2 × (u_arc + 1)` vertices per instance. */
export const SEGMENT_VERTEX = `#version 300 es
${SEGMENT_INPUTS}
uniform float u_halfWidth;
uniform int u_arc;
${PROJECT}
${CURVE}
void main() {
    vec2 from = cssOf(a_fromHi, a_fromLo);
    vec2 to = cssOf(a_toHi, a_toLo);
    if (isnan(from.x) || isnan(from.y) || isnan(to.x) || isnan(to.y)) {
        gl_Position = NOWHERE;
        return;
    }
    if (u_curve == 1) {
        float dx = (a_toHi.x - a_fromHi.x) + (a_toLo.x - a_fromLo.x);
        float d0 = a_fromSlope.x * dx * u_scale.y;
        float d1 = a_toSlope.x * dx * u_scale.y;
        float piece = float(gl_InstanceID % u_subs);
        float t0 = piece / float(u_subs);
        float t1 = (piece + 1.0) / float(u_subs);
        vec2 a = from;
        vec2 b = to;
        from = vec2(curveX(a.x, b.x, t0), curveY(a.y, b.y, d0, d1, t0));
        to = vec2(curveX(a.x, b.x, t1), curveY(a.y, b.y, d0, d1, t1));
    }
    vec2 along = to - from;
    float span = length(along);
    vec2 direction = span > 0.0 ? along / span : vec2(1.0, 0.0);
    vec2 normal = vec2(-direction.y, direction.x);
    // the far end's half disc from one side to the other, then the near end's back
    bool far = gl_VertexID <= u_arc;
    float turn = float(far ? gl_VertexID : gl_VertexID - u_arc - 1) / float(u_arc);
    float angle = (far ? 0.5 : -0.5 ) * 3.141592653589793 - 3.141592653589793 * turn;
    vec2 css = (far ? to : from)
        + (direction * cos(angle) + normal * sin(angle)) * u_halfWidth;
    gl_Position = clipOf(css);
}
`;

export const FLAT_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 u_color;
out vec4 color;
void main() {
    color = vec4(u_color.rgb * u_color.a, u_color.a);
}
`;

/** A strip of 5 vertices per instance: the piece between the line and its base. */
export const FILL_VERTEX = `#version 300 es
${SEGMENT_INPUTS}
uniform int u_baseMode;
uniform float u_basePx;
${PROJECT}
${CURVE}
float baseOf(vec2 base) {
    return u_offset.y + ((base.x - u_startHi.y) + (base.y - u_startLo.y)) * u_scale.y;
}
void main() {
    vec2 from = cssOf(a_fromHi, a_fromLo);
    vec2 to = cssOf(a_toHi, a_toLo);
    float fromBase = u_baseMode == 1 ? baseOf(a_fromBase) : u_basePx;
    float toBase = u_baseMode == 1 ? baseOf(a_toBase) : u_basePx;
    if (isnan(from.x) || isnan(from.y) || isnan(to.x) || isnan(to.y)
        || isnan(fromBase) || isnan(toBase)) {
        gl_Position = NOWHERE;
        return;
    }
    if (u_curve == 1) {
        float dx = (a_toHi.x - a_fromHi.x) + (a_toLo.x - a_fromLo.x);
        float piece = float(gl_InstanceID % u_subs);
        float t0 = piece / float(u_subs);
        float t1 = (piece + 1.0) / float(u_subs);
        vec2 a = from;
        vec2 b = to;
        float d0 = a_fromSlope.x * dx * u_scale.y;
        float d1 = a_toSlope.x * dx * u_scale.y;
        from = vec2(curveX(a.x, b.x, t0), curveY(a.y, b.y, d0, d1, t0));
        to = vec2(curveX(a.x, b.x, t1), curveY(a.y, b.y, d0, d1, t1));
        if (u_baseMode == 1) {
            float e0 = a_fromSlope.y * dx * u_scale.y;
            float e1 = a_toSlope.y * dx * u_scale.y;
            float low = fromBase;
            float high = toBase;
            fromBase = curveY(low, high, e0, e1, t0);
            toBase = curveY(low, high, e0, e1, t1);
        }
    }
    // where the line crosses its base the piece is two triangles that meet there
    float h0 = from.y - fromBase;
    float h1 = to.y - toBase;
    bool crossing = h0 * h1 < 0.0;
    float at = crossing ? h0 / (h0 - h1) : 0.0;
    vec2 meet = vec2(mix(from.x, to.x, at), mix(fromBase, toBase, at));
    vec2 low = vec2(to.x, toBase);
    vec2 css = gl_VertexID == 0 ? from
        : gl_VertexID == 1 ? vec2(from.x, fromBase)
        : gl_VertexID == 2 ? (crossing ? meet : to)
        : gl_VertexID == 3 ? low
        : (crossing ? to : low);
    gl_Position = clipOf(css);
}
`;

/** A strip of 4 vertices per bar: its two corners, snapped to device pixels. */
export const BAR_VERTEX = `#version 300 es
in vec2 a_fromHi;
in vec2 a_fromLo;
in vec2 a_toHi;
in vec2 a_toLo;
uniform vec2 u_device;
uniform float u_radius;
flat out vec2 v_half;
flat out float v_radius;
out vec2 v_local;
${PROJECT}
// both edges on device pixels, at least one pixel apart (the canvas' rule)
vec2 edgesOf(float a, float b) {
    float low = floor(min(a, b) + 0.5);
    float high = floor(max(a, b) + 0.5);
    if (high == low && a != b) {
        low = floor((a + b) * 0.5);
        high = low + 1.0;
    }
    return vec2(low, high);
}
void main() {
    vec2 a = cssOf(a_fromHi, a_fromLo) * u_device;
    vec2 b = cssOf(a_toHi, a_toLo) * u_device;
    if (isnan(a.x) || isnan(a.y) || isnan(b.x) || isnan(b.y)) {
        gl_Position = NOWHERE;
        return;
    }
    vec2 x = edgesOf(a.x, b.x);
    vec2 y = edgesOf(a.y, b.y);
    vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
    vec2 device = vec2(mix(x.x, x.y, corner.x), mix(y.x, y.y, corner.y));
    v_half = vec2(x.y - x.x, y.y - y.x) * 0.5;
    v_local = (corner * 2.0 - 1.0) * v_half;
    float radius = min(u_radius * u_device.x, min(v_half.x, v_half.y));
    v_radius = radius >= 1.0 ? radius : 0.0;
    gl_Position = clipOf(device / u_device);
}
`;

export const BAR_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 u_color;
flat in vec2 v_half;
flat in float v_radius;
in vec2 v_local;
out vec4 color;
void main() {
    float alpha = u_color.a;
    if (v_radius > 0.0) {
        // the distance to a rounded rectangle's edge, device pixels
        vec2 q = abs(v_local) - (v_half - v_radius);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - v_radius;
        alpha *= clamp(0.5 - d, 0.0, 1.0);
        if (alpha <= 0.0) discard;
    }
    color = vec4(u_color.rgb * alpha, alpha);
}
`;

/** A linked program and where its inputs are. */
export interface Program {
    readonly program: WebGLProgram;
    readonly uniform: (name: string) => WebGLUniformLocation | null;
    readonly attribute: (name: string) => number;
}

function compile(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
): WebGLShader {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("WebGL could not create a shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`WebGL shader: ${gl.getShaderInfoLog(shader) ?? ""}`);
    }
    return shader;
}

/** Compiles and links a program, its locations looked up once each. */
export function createProgram(
    gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
): Program {
    const program = gl.createProgram();
    if (!program) throw new Error("WebGL could not create a program");
    const shaders = [
        compile(gl, gl.VERTEX_SHADER, vertex),
        compile(gl, gl.FRAGMENT_SHADER, fragment),
    ];
    for (const shader of shaders) gl.attachShader(program, shader);
    gl.linkProgram(program);
    // linked (or not), the shaders are not needed: they go with the program
    for (const shader of shaders) gl.deleteShader(shader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        throw new Error(
            `WebGL program: ${gl.getProgramInfoLog(program) ?? ""}`,
        );
    }
    const uniforms = new Map<string, WebGLUniformLocation | null>();
    const attributes = new Map<string, number>();
    return {
        program,
        uniform: (name) => {
            if (!uniforms.has(name))
                uniforms.set(name, gl.getUniformLocation(program, name));
            return uniforms.get(name) ?? null;
        },
        attribute: (name) => {
            let location = attributes.get(name);
            if (location === undefined) {
                location = gl.getAttribLocation(program, name);
                attributes.set(name, location);
            }
            return location;
        },
    };
}

/**
 * A series' values as the shaders read them: per point `[xHi, yHi, xLo, yLo]` (float32), each
 * value less the origin, split so that hi + lo is the float64 difference to ~1e-14.
 */
export function encodeValues(
    x: Float64Array | Float32Array,
    y: Float64Array | Float32Array,
    length: number,
    originX: number,
    originY: number,
    /** a buffer to write into (at least `length × 4` floats); default a new one */
    into?: Float32Array,
): Float32Array {
    const out =
        into && into.length >= length * 4 ? into : new Float32Array(length * 4);
    for (let i = 0; i < length; i++) {
        const dx = (x[i] as number) - originX;
        const dy = (y[i] as number) - originY;
        const hx = Math.fround(dx);
        const hy = Math.fround(dy);
        out[i * 4] = hx;
        out[i * 4 + 1] = hy;
        out[i * 4 + 2] = dx - hx;
        out[i * 4 + 3] = dy - hy;
    }
    return out;
}

/**
 * A path's values beside its points, per slot `[baseHi, baseLo, slope, baseSlope]`: an area's
 * lower edge less the y origin, split as the values are, and a monotone curve's tangents.
 */
export function encodeExtras(
    base: ArrayLike<number> | undefined,
    slope: ArrayLike<number> | undefined,
    baseSlope: ArrayLike<number> | undefined,
    from: number,
    length: number,
    originY: number,
    into?: Float32Array,
): Float32Array {
    const out =
        into && into.length >= length * 4 ? into : new Float32Array(length * 4);
    for (let i = 0; i < length; i++) {
        const value = base ? (base[from + i] as number) - originY : 0;
        const hi = Math.fround(value);
        out[i * 4] = hi;
        out[i * 4 + 1] = value - hi;
        out[i * 4 + 2] = slope ? (slope[from + i] as number) : 0;
        out[i * 4 + 3] = baseSlope ? (baseSlope[from + i] as number) : 0;
    }
    return out;
}

/** A float64 split the same way: `[hi, lo]`. */
export function splitValue(value: number): readonly [number, number] {
    const hi = Math.fround(value);
    return [hi, value - hi];
}
