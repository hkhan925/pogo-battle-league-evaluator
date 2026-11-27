// Self-host the OCR engine (Tesseract) so the app needs no third-party CDN at runtime.
import { cp, mkdir, readdir } from "node:fs/promises";

const out = new URL("../public/ocr/", import.meta.url);
await mkdir(out, { recursive: true });
const nm = new URL("../node_modules/", import.meta.url);

await cp(new URL("tesseract.js/dist/worker.min.js", nm), new URL("worker.min.js", out));
for (const f of await readdir(new URL("tesseract.js-core/", nm))) {
  if (f.includes("lstm")) await cp(new URL(`tesseract.js-core/${f}`, nm), new URL(f, out));
}
await cp(new URL("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", nm), new URL("eng.traineddata.gz", out));
console.log("OCR assets copied to public/ocr/");
