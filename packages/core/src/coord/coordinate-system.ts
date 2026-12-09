// A coordinate system maps a pair of data values to a pixel and back. The cartesian engine
// keeps its own specialised code on its hot paths (zoom, pan, hover over millions of points);
// a layout places its marks through a coordinate system.

export interface CoordinateSystem {
    /** which system it is; v1 has the cartesian one */
    readonly kind: "cartesian";
    /** the pixel of the values `(a, b)`: x and y */
    project(a: number, b: number): readonly [number, number];
    /** the values at a pixel, or null where the system maps nothing */
    invert(x: number, y: number): readonly [number, number] | null;
}
