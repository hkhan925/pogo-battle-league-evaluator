import type { RGBAImage } from "./bars";

export type Ink = "light" | "dark";

export interface Region {
  name: "top" | "middle" | "bottom";
  y0: number;
  y1: number;
  x0: number;
  x1: number;
  ink: Ink;
  /** restrict OCR to these characters (the thin CP digits misread as l and / otherwise) */
  whitelist?: string;
}

/**
 * Where text lives on an appraisal screenshot, as fractions of the image.
 * top: white "CP 1497" over the Pokémon; middle: name + "125 / 125 HP";
 * bottom: "This Garchomp was caught on…".
 */
export const REGIONS: Region[] = [
  { name: "top", y0: 0.035, y1: 0.1, x0: 0.2, x1: 0.72, ink: "light", whitelist: "CP0123456789" },
  { name: "middle", y0: 0.37, y1: 0.5, x0: 0.1, x1: 0.9, ink: "dark" },
  { name: "bottom", y0: 0.84, y1: 1, x0: 0, x1: 1, ink: "dark" },
];

/** Crop + binarise a region into black text on white, which OCR reads far more reliably. */
export function binarize(img: RGBAImage, r: Region): RGBAImage {
  const X0 = Math.round(img.width * r.x0);
  const X1 = Math.round(img.width * r.x1);
  const Y0 = Math.round(img.height * r.y0);
  const Y1 = Math.min(img.height, Math.round(img.height * r.y1));
  const w = X1 - X0;
  const h = Y1 - Y0;
  const out = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = ((y + Y0) * img.width + (x + X0)) * 4;
      const R = img.data[i];
      const G = img.data[i + 1];
      const B = img.data[i + 2];
      const ink = r.ink === "light" ? Math.min(R, G, B) > 225 : Math.max(R, G, B) < 140;
      const v = ink ? 0 : 255;
      const o = (y * w + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = v;
      out[o + 3] = 255;
    }
  }
  return { width: w, height: h, data: out };
}
