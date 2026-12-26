import * as THREE from "three";
import { canvasTexture, savesMemory } from "./textureStore";

export interface SignLine {
  text: string;
  /** Height of the letters, as a share of the sign's height */
  size: number;
  color: string;
  /** Centre of the line: 0 is the top of the sign, 1 the bottom */
  y: number;
  /** Centre across the sign; middle when left out */
  x?: number;
  italic?: boolean;
  serif?: boolean;
}

export interface SignSpec {
  w: number;
  h: number;
  bg: string;
  lines: SignLine[];
  border?: string;
  /** Tells apart two pictures that carry the same words */
  id?: string;
  /** Extra shapes under the letters; the pen works in a w by h box measured in metres */
  art?: (pen: CanvasRenderingContext2D, w: number, h: number) => void;
}

/** All shop signs share one picture, so a whole street of them costs one draw call. */
export class SignSheet {
  private pen: CanvasRenderingContext2D | null = null;
  private picture: THREE.CanvasTexture | null = null;
  private readonly size: number;
  private readonly known = new Map<string, [number, number, number, number]>();
  /** Rows of pictures: top edge, height, and how far along each is filled */
  private readonly rows: Array<{ y: number; h: number; x: number }> = [];

  /** `size` is the picture's width on a big screen; phones get half */
  constructor(size: number) {
    this.size = savesMemory() ? size / 2 : size;
  }

  /** The canvas is made for the first sign, so a sheet without any costs nothing. */
  private open(): CanvasRenderingContext2D {
    if (this.pen) return this.pen;
    const c = document.createElement("canvas");
    c.width = c.height = this.size;
    this.pen = c.getContext("2d")!;
    this.picture = canvasTexture(c, { open: true });
    this.picture.colorSpace = THREE.SRGBColorSpace;
    this.picture.anisotropy = 8;
    return this.pen;
  }

  get texture(): THREE.CanvasTexture {
    this.open();
    return this.picture!;
  }

  /** Share of the picture in use */
  get used(): number {
    const last = this.rows[this.rows.length - 1];
    return last ? (last.y + last.h) / this.size : 0;
  }

  /** Draws the sign once and returns a flat panel showing it, facing +z and centred on 0. */
  panel(spec: SignSpec, density = 1): THREE.BufferGeometry {
    const key = JSON.stringify([spec.w, spec.h, spec.bg, spec.lines, spec.border, spec.id, density]);
    let box = this.known.get(key);
    if (!box) this.known.set(key, (box = this.draw(spec, density)));
    const [x, y, w, h] = box;
    const geo = new THREE.PlaneGeometry(spec.w, spec.h).toNonIndexed();
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    const s = this.size;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + 1.5 + uv.getX(i) * (w - 3)) / s, 1 - (y + 1.5 + (1 - uv.getY(i)) * (h - 3)) / s);
    }
    return geo;
  }

  private draw({ w, h, bg, lines, border, art }: SignSpec, density: number): [number, number, number, number] {
    const g = this.open();
    const scale = (this.size / 4096) * density * Math.min(110, 760 / w, 420 / h);
    const pw = Math.ceil(w * scale);
    const ph = Math.ceil(h * scale);
    // the tightest row with room, else a new one
    let row = this.rows
      .filter((r) => r.h >= ph && r.h < ph * 1.35 && r.x + pw <= this.size)
      .sort((p, q) => p.h - q.h)[0];
    if (!row) {
      const last = this.rows[this.rows.length - 1];
      row = { y: last ? last.y + last.h + 2 : 0, h: Math.ceil(ph * 1.08), x: 0 };
      if (row.y + row.h > this.size) throw new Error("Sign sheet is full");
      this.rows.push(row);
    }
    const at: [number, number, number, number] = [row.x, row.y, pw, ph];
    row.x += pw + 2;
    g.save();
    g.translate(at[0], at[1]);
    g.beginPath();
    g.rect(0, 0, pw, ph);
    g.clip();
    g.fillStyle = bg;
    g.fillRect(0, 0, pw, ph);
    if (art) {
      g.save();
      g.scale(pw / w, ph / h);
      art(g, w, h);
      g.restore();
    }
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = Math.max(2, ph * 0.05);
      g.strokeRect(g.lineWidth, g.lineWidth, pw - g.lineWidth * 2, ph - g.lineWidth * 2);
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((l) => {
      g.fillStyle = l.color;
      g.font = `${l.italic ? "italic " : ""}bold ${ph * l.size}px ${l.serif ? "Georgia, serif" : "system-ui, 'Noto Sans Gujarati', sans-serif"}`;
      const mid = l.x ?? 0.5;
      g.fillText(l.text, pw * mid, ph * l.y, pw * 1.86 * Math.min(mid, 1 - mid));
    });
    g.restore();
    return at;
  }
}
