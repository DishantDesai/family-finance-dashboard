/**
 * Minimal pure-JS 2D `DOMMatrix` for Node.
 *
 * pdf-parse (pdfjs-dist) creates a `DOMMatrix` when its module loads, even for
 * text-only extraction, and Node has no such global. We used to borrow the one
 * from `@napi-rs/canvas`, but that is a native binary that differs per OS:
 * deploying from a Mac shipped no Linux binary, and every import failed on
 * Lambda (FFD-39). Text extraction only needs basic 2D affine maths, so this
 * small class covers it with no native code.
 *
 * Matrix layout (same as the DOM spec, 2D only):
 *   | a c e |
 *   | b d f |
 *   | 0 0 1 |
 */

type MatrixInit = ArrayLike<number> | { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number };

export class DOMMatrix2D {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  readonly is2D = true;

  constructor(init?: MatrixInit) {
    if (init === undefined) return;
    if ("length" in init) {
      const v = Array.from(init);
      if (v.length === 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = v;
      } else if (v.length === 16) {
        // 4x4 column-major: take the 2D parts.
        [this.a, this.b, this.c, this.d, this.e, this.f] = [v[0], v[1], v[4], v[5], v[12], v[13]];
      } else {
        throw new TypeError("DOMMatrix init array must have 6 or 16 values");
      }
    } else {
      this.a = init.a ?? 1;
      this.b = init.b ?? 0;
      this.c = init.c ?? 0;
      this.d = init.d ?? 1;
      this.e = init.e ?? 0;
      this.f = init.f ?? 0;
    }
  }

  // DOM aliases
  get m11() { return this.a; }
  get m12() { return this.b; }
  get m21() { return this.c; }
  get m22() { return this.d; }
  get m41() { return this.e; }
  get m42() { return this.f; }

  get isIdentity(): boolean {
    return this.a === 1 && this.b === 0 && this.c === 0 && this.d === 1 && this.e === 0 && this.f === 0;
  }

  private set(a: number, b: number, c: number, d: number, e: number, f: number): this {
    this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f;
    return this;
  }

  /** this = this × other */
  multiplySelf(other?: MatrixInit): this {
    const o = other instanceof DOMMatrix2D ? other : new DOMMatrix2D(other);
    return this.set(
      this.a * o.a + this.c * o.b,
      this.b * o.a + this.d * o.b,
      this.a * o.c + this.c * o.d,
      this.b * o.c + this.d * o.d,
      this.a * o.e + this.c * o.f + this.e,
      this.b * o.e + this.d * o.f + this.f,
    );
  }

  /** this = other × this */
  preMultiplySelf(other?: MatrixInit): this {
    const o = other instanceof DOMMatrix2D ? other : new DOMMatrix2D(other);
    const m = new DOMMatrix2D(o).multiplySelf(this);
    return this.set(m.a, m.b, m.c, m.d, m.e, m.f);
  }

  translateSelf(tx = 0, ty = 0): this {
    return this.multiplySelf([1, 0, 0, 1, tx, ty]);
  }

  scaleSelf(sx = 1, sy = sx): this {
    return this.multiplySelf([sx, 0, 0, sy, 0, 0]);
  }

  invertSelf(): this {
    const det = this.a * this.d - this.b * this.c;
    if (det === 0) return this.set(NaN, NaN, NaN, NaN, NaN, NaN);
    return this.set(
      this.d / det,
      -this.b / det,
      -this.c / det,
      this.a / det,
      (this.c * this.f - this.d * this.e) / det,
      (this.b * this.e - this.a * this.f) / det,
    );
  }

  multiply(other?: MatrixInit): DOMMatrix2D { return new DOMMatrix2D(this).multiplySelf(other); }
  translate(tx?: number, ty?: number): DOMMatrix2D { return new DOMMatrix2D(this).translateSelf(tx, ty); }
  scale(sx?: number, sy?: number): DOMMatrix2D { return new DOMMatrix2D(this).scaleSelf(sx, sy); }
  inverse(): DOMMatrix2D { return new DOMMatrix2D(this).invertSelf(); }

  transformPoint(p: { x?: number; y?: number } = {}): { x: number; y: number; z: number; w: number } {
    const x = p.x ?? 0;
    const y = p.y ?? 0;
    return { x: this.a * x + this.c * y + this.e, y: this.b * x + this.d * y + this.f, z: 0, w: 1 };
  }

  toFloat32Array(): Float32Array {
    return new Float32Array([this.a, this.b, 0, 0, this.c, this.d, 0, 0, 0, 0, 1, 0, this.e, this.f, 0, 1]);
  }
}

/** Installs the polyfill unless the runtime already has a real DOMMatrix. */
export function installDOMMatrixPolyfill(): void {
  if (!("DOMMatrix" in globalThis)) {
    (globalThis as unknown as { DOMMatrix: typeof DOMMatrix2D }).DOMMatrix = DOMMatrix2D;
  }
}
