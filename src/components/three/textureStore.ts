import * as THREE from "three";

/**
 * Every picture drawn in code goes through here, so its memory is kept in check.
 *
 * Phones allow all canvases of a page only a few hundred MB together. Past that, Safari hands out no
 * more pens, or the system closes the tab, and the 3D map never appears. So a canvas is given back the
 * moment the graphics chip has its copy, and on phones and tablets big pictures are stored smaller.
 */

export type TextureDetail = "full" | "compact" | "small";

/** Most dots one picture may keep */
const LIMIT: Record<TextureDetail, number> = { full: Infinity, compact: 1024 * 1024, small: 512 * 512 };

let detail: TextureDetail = "full";
const alive = new Set<THREE.CanvasTexture>();

/** Call before a scene is built. */
export function setTextureDetail(next: TextureDetail): void {
  detail = next;
}

/** True on phones and tablets, where memory is short. */
export const savesMemory = () => detail !== "full";

/** Gives the memory behind a canvas back at once, rather than whenever the browser gets round to it. */
export function freeCanvas(c: HTMLCanvasElement): void {
  c.width = c.height = 1;
}

function fitted(c: HTMLCanvasElement, most: number): HTMLCanvasElement {
  const k = Math.sqrt(most / (c.width * c.height));
  if (k >= 1) return c;
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(c.width * k));
  out.height = Math.max(1, Math.round(c.height * k));
  const g = out.getContext("2d");
  if (!g) return c;
  g.imageSmoothingQuality = "high";
  g.drawImage(c, 0, 0, out.width, out.height);
  freeCanvas(c);
  return out;
}

interface TextureOptions {
  /** Pictures shared between scenes keep their canvas, to be sent to the next scene as well */
  shared?: boolean;
  /** Most dots to keep on phones, when it should differ from the usual */
  most?: number;
  /** The picture is still being drawn on: leave its size alone */
  open?: boolean;
}

/** A texture from a finished canvas. The canvas must not be used again afterwards. */
export function canvasTexture(c: HTMLCanvasElement, { shared, most, open }: TextureOptions = {}): THREE.CanvasTexture {
  const limit = detail === "full" ? Infinity : Math.min(most ?? LIMIT[detail], detail === "small" ? LIMIT.small * 4 : Infinity);
  const picture = open ? c : fitted(c, limit);
  const t = new THREE.CanvasTexture(picture);
  if (shared) return t;
  alive.add(t);
  t.onUpdate = () => freeCanvas(picture);
  t.addEventListener("dispose", () => {
    freeCanvas(picture);
    alive.delete(t);
  });
  return t;
}

let arriving: Promise<void>[] = [];

/** A photograph from the site, stored smaller where memory is short. `most` is the number of dots to keep then. */
export function photoTexture(url: string, most: number): THREE.Texture {
  const limit = detail === "full" ? Infinity : most;
  const t = new THREE.Texture();
  arriving.push(
    new THREE.ImageLoader().loadAsync(url).then(
      (img) => {
        let picture: HTMLImageElement | HTMLCanvasElement = img;
        const k = Math.sqrt(limit / (img.width * img.height));
        if (k < 1) {
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          const g = c.getContext("2d");
          if (g) {
            g.imageSmoothingQuality = "high";
            g.drawImage(img, 0, 0, c.width, c.height);
            picture = c;
            t.onUpdate = () => freeCanvas(c);
          }
        }
        t.image = picture;
        t.needsUpdate = true;
      },
      (e: unknown) => console.warn("Photo did not load", url, e)
    )
  );
  return t;
}

/** Settles once all photographs asked for so far are here. */
export function photosIn(): Promise<unknown> {
  const all = Promise.all(arriving);
  arriving = [];
  return all;
}

/** Sends all finished pictures to the graphics chip now, which frees their canvases before more are drawn. */
export function sendPictures(renderer: THREE.WebGLRenderer): void {
  alive.forEach((t) => t.image && (t.image as HTMLCanvasElement).width > 1 && renderer.initTexture(t));
}

/** Lets go of every picture of a scene that is being taken down. */
export function disposeTextures(): void {
  [...alive].forEach((t) => t.dispose());
}
