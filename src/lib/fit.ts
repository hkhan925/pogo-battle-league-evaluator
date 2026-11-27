import { possibleLevels, type IVs, type Species } from "./pvp";

export interface FitResult {
  ivs: IVs;
  /** stats that were changed from the bar reading */
  changed: (keyof IVs)[];
  levels: number[];
}

const KEYS: (keyof IVs)[] = ["atk", "def", "hp"];

/**
 * The bars give IVs to within a step or two; CP and HP pin them down exactly.
 * Returns the IVs closest to the bar reading that match the observed CP/HP,
 * or null when nothing nearby fits (wrong species/form, or a misread number).
 */
export function fitIVs(sp: Species, read: IVs, cp: number | null, hp: number | null, maxDelta = 3): FitResult | null {
  if (!cp && !hp) return null;
  const exact = possibleLevels(sp, read, cp, hp);
  if (exact.length) return { ivs: read, changed: [], levels: exact };

  let best: FitResult | null = null;
  let bestCost = Infinity;
  const range = (v: number) => {
    const out: number[] = [];
    for (let x = Math.max(0, v - maxDelta); x <= Math.min(15, v + maxDelta); x++) out.push(x);
    return out;
  };
  for (const atk of range(read.atk))
    for (const def of range(read.def))
      for (const hpIv of range(read.hp)) {
        const iv = { atk, def, hp: hpIv };
        // A red bar means exactly 15; never move it.
        if (KEYS.some((k) => read[k] === 15 && iv[k] !== 15)) continue;
        const cost = KEYS.reduce((n, k) => n + Math.abs(iv[k] - read[k]) ** 2, 0);
        if (cost >= bestCost) continue;
        const levels = possibleLevels(sp, iv, cp, hp);
        if (!levels.length) continue;
        bestCost = cost;
        best = { ivs: iv, changed: KEYS.filter((k) => iv[k] !== read[k]), levels };
      }
  return best;
}
