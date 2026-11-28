// Browser-side screenshot reader. Everything runs on the phone: nothing is uploaded.
import type { Worker as TessWorker } from "tesseract.js";
import { readBars, type BarReading } from "./bars";
import { parseScreenshotText, type ParsedText } from "./parse";
import { REGIONS, binarize } from "./regions";

export interface ScanResult extends ParsedText {
  bars: BarReading | null;
}

let workerPromise: Promise<TessWorker> | null = null;

function getWorker(): Promise<TessWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      const base = new URL("ocr/", document.baseURI).href;
      const w = await createWorker("eng", 1, {
        workerPath: base + "worker.min.js",
        corePath: base,
        langPath: base,
        gzip: true,
      });
      await w.setParameters({ tessedit_pageseg_mode: "11" as never });
      return w;
    })();
    workerPromise.catch(() => (workerPromise = null));
  }
  return workerPromise;
}

/** Start downloading the OCR engine early (e.g. when the picker opens). */
export const warmUpOcr = () => void getWorker().catch(() => {});

export async function loadImageData(file: Blob): Promise<ImageData> {
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close?.();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function toCanvas(img: { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  return c;
}

export async function scanScreenshot(file: Blob): Promise<ScanResult> {
  const img = await loadImageData(file);
  const bars = readBars(img);

  const texts: Record<string, string> = { top: "", middle: "", bottom: "" };
  try {
    const worker = await getWorker();
    for (const r of REGIONS) {
      await worker.setParameters({ tessedit_char_whitelist: r.whitelist ?? "" });
      const bin = binarize(img, r) as { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> };
      const { data } = await worker.recognize(toCanvas(bin));
      texts[r.name] = data.text;
    }
  } catch (e) {
    console.warn("OCR failed", e);
  }
  return { ...parseScreenshotText(texts.top, texts.middle, texts.bottom), bars };
}
