/**
 * What a curve is traced into: the path calls of a 2D canvas context (which is one), or of the
 * SVG path data builder (`createPathData`).
 */
export interface PathSink {
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    bezierCurveTo(
        c1x: number,
        c1y: number,
        c2x: number,
        c2y: number,
        x: number,
        y: number,
    ): void;
    closePath(): void;
}
