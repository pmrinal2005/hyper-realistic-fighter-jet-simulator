import { P } from "./env";
import { wrapD } from "./math";

/** Pinhole projection matching the renderer's camera block. Results land in sx, sy, z. */
export class Proj {
  sx = 0; sy = 0;
  /** Depth along the view axis in metres. */
  z = 0;
  /** Horizontal distance, comparable with the renderer's occlusion grid. */
  hd = 0;
  foc = 1; cx = 0; cy = 0; W = 1; H = 1;
  readonly c = new Float64Array(3);
  /** Right, up, forward. */
  readonly b = new Float64Array(9);

  set(p: Float64Array, W: number, H: number): void {
    for (let i = 0; i < 3; i++) this.c[i] = p[i];
    for (let i = 0; i < 9; i++) this.b[i] = p[3 + i];
    this.foc = (p[P.FOC] * W) / p[P.W]; this.W = W; this.H = H; this.cx = W / 2; this.cy = H / 2;
  }
  /** World point; false when it is behind the lens. */
  pt(x: number, y: number, z: number): boolean {
    const dx = wrapD(x - this.c[0]), dz = wrapD(z - this.c[2]);
    this.hd = Math.sqrt(dx * dx + dz * dz);
    return this.rel(dx, y - this.c[1], dz);
  }
  /** Camera-relative vector or direction. */
  rel(dx: number, dy: number, dz: number): boolean {
    const b = this.b, w = dx * b[6] + dy * b[7] + dz * b[8];
    this.z = w;
    if (w < 1e-3) return false;
    const k = this.foc / w;
    this.sx = this.cx + (dx * b[0] + dy * b[1] + dz * b[2]) * k;
    this.sy = this.cy - (dx * b[3] + dy * b[4] + dz * b[5]) * k;
    return true;
  }
  /** Line widths in device pixels. */
  dprScale(dpr: number): number { return Math.max(1, dpr); }
  on(m = 0): boolean { return this.sx > -m && this.sy > -m && this.sx < this.W + m && this.sy < this.H + m; }
}
