import { SPECIES, type Species } from "./pvp";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/♀/g, " f")
    .replace(/♂/g, " m")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** "Slowpoke (Galarian)" → "slowpoke" */
export const baseName = (s: Species) => norm(s.name.replace(/\s*\(.*\)\s*/g, ""));

function lev(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** Prefer the plain form (e.g. "slowpoke" over "slowpoke_galarian"). */
const formRank = (s: Species) => (s.id.includes("_") ? 1 : 0) + (s.unreleased ? 2 : 0);

/** All species (forms) sharing a base name, plain form first. */
export function formsOf(sp: Species): Species[] {
  const b = baseName(sp);
  return SPECIES.filter((s) => baseName(s) === b).sort((x, y) => formRank(x) - formRank(y) || x.dex - y.dex);
}

/** Best species for a bit of OCR'd text, tolerating a couple of misread letters. */
export function matchSpecies(text: string | null | undefined): Species | null {
  if (!text) return null;
  const q = norm(text).replace(/^shadow /, "").replace(/^purified /, "");
  if (q.length < 3) return null;
  let best: Species | null = null;
  let bestD = Infinity;
  for (const s of SPECIES) {
    const d = lev(q, baseName(s));
    if (d < bestD || (d === bestD && best && formRank(s) < formRank(best))) {
      best = s;
      bestD = d;
    }
  }
  const allowed = q.length <= 5 ? 1 : 2;
  return best && bestD <= allowed ? best : null;
}

/** Search for the species picker. */
export function searchSpecies(query: string, limit = 30): Species[] {
  const q = norm(query);
  if (!q) return [];
  const scored: { s: Species; score: number }[] = [];
  for (const s of SPECIES) {
    const full = norm(s.name);
    let score: number;
    if (full.startsWith(q)) score = 0;
    else if (full.includes(q)) score = 1;
    else if (String(s.dex) === q) score = 0;
    else continue;
    scored.push({ s, score: score * 10 + formRank(s) });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.s.dex - b.s.dex || a.s.name.length - b.s.name.length)
    .slice(0, limit)
    .map((x) => x.s);
}
