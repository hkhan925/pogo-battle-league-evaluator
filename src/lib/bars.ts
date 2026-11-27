// Reads the three appraisal bars (Attack / Defense / HP) straight from the screenshot pixels.
// Works at any resolution: it looks for three stacked, equally wide horizontal bars made of
// the appraisal colours (orange fill, red/pink fill for a 15, light-grey track).

export interface RGBAImage {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

export interface BarReading {
  ivs: [number, number, number];
  /** fill fraction per bar, 0..1, before rounding */
  raw: [number, number, number];
  /** bounding boxes (px) of each detected bar */
  boxes: { x0: number; x1: number; y0: number; y1: number }[];
  confidence: number;
}

const enum C {
  None = 0,
  Orange = 1,
  Red = 2,
  Grey = 3,
}

const near = (r: number, g: number, b: number, R: number, G: number, B: number, tol: number) =>
  Math.abs(r - R) <= tol && Math.abs(g - G) <= tol && Math.abs(b - B) <= tol;

function classify(r: number, g: number, b: number): C {
  if (near(r, g, b, 242, 166, 76, 34)) return C.Orange;
  if (near(r, g, b, 224, 126, 132, 30)) return C.Red;
  if (near(r, g, b, 226, 226, 228, 9)) return C.Grey;
  return C.None;
}

interface RowRun {
  y: number;
  x0: number;
  x1: number;
  fillEnd: number; // last coloured (orange/red) px, or x0-1 if none
  red: number;
  orange: number;
}

function scanRow(img: RGBAImage, y: number, minLen: number, maxGap: number): RowRun | null {
  const { width, data } = img;
  let best: RowRun | null = null;
  let start = -1;
  let last = -1;
  let fillEnd = -1;
  let red = 0;
  let orange = 0;
  let hits = 0;

  const close = () => {
    if (start >= 0) {
      const len = last - start + 1;
      if (len >= minLen && hits / len > 0.85 && (!best || len > best.x1 - best.x0 + 1)) {
        best = { y, x0: start, x1: last, fillEnd: fillEnd >= 0 ? fillEnd : start - 1, red, orange };
      }
    }
    start = -1;
    fillEnd = -1;
    red = orange = hits = 0;
  };

  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const c = classify(data[i], data[i + 1], data[i + 2]);
    if (c === C.None) {
      if (start >= 0 && x - last > maxGap) close();
      continue;
    }
    if (start < 0) start = x;
    last = x;
    hits++;
    if (c === C.Orange) {
      orange++;
      fillEnd = x;
    } else if (c === C.Red) {
      red++;
      fillEnd = x;
    }
  }
  close();
  return best;
}

export function readBars(img: RGBAImage): BarReading | null {
  const { width, height } = img;
  const minLen = Math.round(width * 0.22);
  const maxGap = Math.max(3, Math.round(width * 0.012));

  // 1. Find rows that look like part of a bar, then group consecutive rows into bands.
  const bands: RowRun[][] = [];
  let cur: RowRun[] = [];
  let lastY = -10;
  for (let y = Math.floor(height * 0.35); y < height; y++) {
    const run = scanRow(img, y, minLen, maxGap);
    if (run && (cur.length === 0 || (y - lastY <= 2 && Math.abs(run.x0 - cur[0].x0) < width * 0.02))) {
      cur.push(run);
      lastY = y;
    } else {
      if (cur.length) bands.push(cur);
      cur = run ? [run] : [];
      if (run) lastY = y;
    }
  }
  if (cur.length) bands.push(cur);

  const minThick = Math.max(3, Math.round(height * 0.004));
  const candidates = bands
    .filter((b) => b.length >= minThick && b.length < height * 0.03)
    .map((b) => {
      const mid = b[b.length >> 1];
      const x0 = Math.min(...b.map((r) => r.x0));
      const x1 = Math.max(...b.map((r) => r.x1));
      return { mid, x0, x1, y0: b[0].y, y1: b[b.length - 1].y };
    });

  // 2. Pick three bands of the same width, roughly evenly spaced, top to bottom.
  let bestTriple: typeof candidates | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < candidates.length; i++)
    for (let j = i + 1; j < candidates.length; j++)
      for (let k = j + 1; k < candidates.length; k++) {
        const t = [candidates[i], candidates[j], candidates[k]];
        const w = t.map((c) => c.x1 - c.x0);
        const widthSpread = (Math.max(...w) - Math.min(...w)) / Math.max(...w);
        const x0Spread = (Math.max(...t.map((c) => c.x0)) - Math.min(...t.map((c) => c.x0))) / width;
        const g1 = t[1].mid.y - t[0].mid.y;
        const g2 = t[2].mid.y - t[1].mid.y;
        const gapSpread = Math.abs(g1 - g2) / Math.max(g1, g2);
        if (widthSpread > 0.06 || x0Spread > 0.02 || gapSpread > 0.2 || g1 > height * 0.12) continue;
        const score = widthSpread + x0Spread + gapSpread;
        if (score < bestScore) {
          bestScore = score;
          bestTriple = t;
        }
      }
  if (!bestTriple) return null;

  // 3. Fill fraction per bar, measured on the middle row.
  const raw = bestTriple.map((b) => {
    const len = b.x1 - b.x0 + 1;
    return Math.min(1, Math.max(0, (b.mid.fillEnd - b.x0 + 1) / len));
  }) as [number, number, number];

  const ivs = bestTriple.map((b, i) => {
    // A 15 is drawn in red/pink.
    if (b.mid.red > b.mid.orange && b.mid.red > 0) return 15;
    return Math.min(14, Math.round(raw[i] * 15));
  }) as [number, number, number];

  // Confidence: how close each reading sits to a whole IV step.
  const off = raw.map((r, i) => (ivs[i] === 15 ? 0 : Math.abs(r * 15 - ivs[i])));
  const confidence = Math.max(0, 1 - Math.max(...off) * 2) * (1 - bestScore);

  return {
    ivs,
    raw,
    boxes: bestTriple.map((b) => ({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 })),
    confidence,
  };
}
