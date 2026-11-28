// End-to-end: real appraisal screenshots → species, CP, HP, IVs → nickname.
import path from "node:path";
import sharp from "sharp";
import { createWorker, type Worker } from "tesseract.js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readBars } from "../src/lib/bars";
import { parseScreenshotText } from "../src/lib/parse";
import { REGIONS, binarize } from "../src/lib/regions";
import { evaluate } from "../src/lib/evaluate";
import { loadImage } from "./helpers";

let worker: Worker;
beforeAll(async () => {
  worker = await createWorker("eng", 1, {
    langPath: path.resolve("node_modules/@tesseract.js-data/eng/4.0.0_best_int"),
    cacheMethod: "none",
    gzip: true,
  });
  await worker.setParameters({ tessedit_pageseg_mode: "11" as never });
}, 60_000);
afterAll(() => worker?.terminate());

async function scan(file: string) {
  const img = await loadImage(`tests/fixtures/${file}`);
  const bars = readBars(img)!;
  const t: Record<string, string> = {};
  for (const r of REGIONS) {
    await worker.setParameters({ tessedit_char_whitelist: r.whitelist ?? "" });
    const b = binarize(img, r);
    const png = await sharp(Buffer.from(b.data as Uint8ClampedArray), { raw: { width: b.width, height: b.height, channels: 4 } }).png().toBuffer();
    t[r.name] = (await worker.recognize(png)).data.text;
  }
  return { bars, ...parseScreenshotText(t.top, t.middle, t.bottom) };
}

describe("screenshots", () => {
  test("Bisharp → Kingambit G1-100", async () => {
    const s = await scan("bisharp.png");
    expect(s.species!.id).toBe("bisharp");
    expect(s.cp).toBe(37);
    expect(s.hp).toBe(16);
    expect(s.bars.ivs).toEqual([0, 15, 13]);
    const [atk, def, hp] = s.bars.ivs;
    const ev = evaluate(s.species!, { atk, def, hp }, s);
    expect(ev.best!.member.species.id).toBe("kingambit");
    expect(ev.best!.result.nickname).toBe("G1-100");
  }, 30_000);

  test("Garchomp (nicknamed) → G9-99.486", async () => {
    const s = await scan("garchomp.png");
    expect(s.species!.id).toBe("garchomp");
    expect(s.cp).toBe(1497);
    expect(s.hp).toBe(125);
    expect(s.bars.ivs).toEqual([2, 14, 12]);
    const [atk, def, hp] = s.bars.ivs;
    expect(evaluate(s.species!, { atk, def, hp }, s).best!.result.nickname).toBe("G9-99.486");
  }, 30_000);

  test("Munna (shadow) CP 883 / 143 HP → 3/15/13 at level 30, Little Cup ineligible", async () => {
    const s = await scan("munna.png");
    expect(s.species!.id).toBe("munna");
    expect(s.cp).toBe(883);
    expect(s.hp).toBe(143);
    expect(s.bars.ivs).toEqual([3, 15, 13]);
    const [atk, def, hp] = s.bars.ivs;
    const ev = evaluate(s.species!, { atk, def, hp }, s);
    expect(ev.currentLevels).toEqual([30]);
    const lc = ev.members.find((m) => m.isSelf)!.leagues.find((l) => l.league.id === "little")!;
    expect(lc.usable).toBe(false);
  }, 30_000);

  test("Munna CP 172 / 62 HP (thin CP digits, misread slash)", async () => {
    const s = await scan("munna2.png");
    expect(s.species!.id).toBe("munna");
    expect(s.cp).toBe(172);
    expect(s.hp).toBe(62);
    expect(s.bars.ivs).toEqual([5, 14, 13]);
    const [atk, def, hp] = s.bars.ivs;
    expect(evaluate(s.species!, { atk, def, hp }, s).currentLevels.length).toBeGreaterThan(0);
  }, 30_000);

  test("Wailmer (CP scrolled off) still reads species, HP and IVs", async () => {
    const s = await scan("wailmer.png");
    expect(s.species!.id).toBe("wailmer");
    expect(s.cp).toBeNull();
    expect(s.hp).toBe(209);
    expect(s.bars.ivs).toEqual([11, 9, 14]);
    const [atk, def, hp] = s.bars.ivs;
    const ev = evaluate(s.species!, { atk, def, hp }, s);
    expect(ev.currentLevels.length).toBeGreaterThan(0);
  }, 30_000);
});
