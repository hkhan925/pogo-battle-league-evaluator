import { CPM, cpmAt } from "./cpm";
import raw from "../data/pokemon.json";

export interface Species {
  id: string;
  name: string;
  dex: number;
  /** base stats: [attack, defense, stamina] */
  s: [number, number, number];
  parent?: string;
  evos?: string[];
  unreleased?: 1;
}

export interface IVs {
  atk: number;
  def: number;
  hp: number;
}

export type LeagueId = "little" | "great" | "ultra" | "master";

export interface League {
  id: LeagueId;
  name: string;
  short: string;
  cap: number;
  /** letter used in the nickname, e.g. "G" in G9-99.486 */
  tag: string;
}

export const LEAGUES: League[] = [
  { id: "little", name: "Little Cup", short: "Little", cap: 500, tag: "L" },
  { id: "great", name: "Great League", short: "Great", cap: 1500, tag: "G" },
  { id: "ultra", name: "Ultra League", short: "Ultra", cap: 2500, tag: "U" },
  { id: "master", name: "Master League", short: "Master", cap: Infinity, tag: "M" },
];

export const SPECIES: Species[] = raw as Species[];
const BY_ID = new Map(SPECIES.map((s) => [s.id, s]));
export const getSpecies = (id: string): Species | undefined => BY_ID.get(id);

// ---------------------------------------------------------------------------
// Core formulas
// ---------------------------------------------------------------------------

const lvlIndex = (level: number) => Math.round((level - 1) * 2);

export function cpAt(sp: Species, iv: IVs, level: number): number {
  const m = cpmAt(level);
  const a = sp.s[0] + iv.atk;
  const d = sp.s[1] + iv.def;
  const h = sp.s[2] + iv.hp;
  return Math.max(10, Math.floor((a * Math.sqrt(d) * Math.sqrt(h) * m * m) / 10));
}

export function hpAt(sp: Species, iv: IVs, level: number): number {
  return Math.max(10, Math.floor(cpmAt(level) * (sp.s[2] + iv.hp)));
}

export interface Stats {
  atk: number;
  def: number;
  hp: number;
  product: number;
}

export function statsAt(sp: Species, iv: IVs, level: number): Stats {
  const m = cpmAt(level);
  const atk = m * (sp.s[0] + iv.atk);
  const def = m * (sp.s[1] + iv.def);
  const hp = Math.max(10, Math.floor(m * (sp.s[2] + iv.hp)));
  return { atk, def, hp, product: atk * def * hp };
}

/** Highest level (≤ levelCap) where CP stays at or under the cap. Null if even level 1 is over. */
export function bestLevel(sp: Species, iv: IVs, cap: number, levelCap: number): number | null {
  const maxIdx = lvlIndex(levelCap);
  if (cap === Infinity) return levelCap;
  // CP is monotonic in level, so binary search over CPM indices.
  let lo = 0;
  let hi = Math.min(maxIdx, CPM.length - 1);
  if (cpAt(sp, iv, 1) > cap) return null;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cpAt(sp, iv, 1 + mid / 2) <= cap) lo = mid;
    else hi = mid - 1;
  }
  return 1 + lo / 2;
}

// ---------------------------------------------------------------------------
// Rank tables (all 4096 IV spreads, like pogostat / PvPoke)
// ---------------------------------------------------------------------------

export interface RankRow {
  iv: IVs;
  level: number;
  cp: number;
  stats: Stats;
  rank: number;
  /** stat product relative to rank 1, in % */
  pct: number;
}

export interface RankTable {
  rows: RankRow[];
  byKey: Map<number, RankRow>;
}

const key = (iv: IVs) => (iv.atk << 8) | (iv.def << 4) | iv.hp;
const tableCache = new Map<string, RankTable>();

export function rankTable(sp: Species, league: League, levelCap: number, ivFloor = 0): RankTable {
  const ck = `${sp.id}|${league.cap}|${levelCap}|${ivFloor}`;
  const hit = tableCache.get(ck);
  if (hit) return hit;

  const rows: RankRow[] = [];
  for (let a = ivFloor; a <= 15; a++)
    for (let d = ivFloor; d <= 15; d++)
      for (let h = ivFloor; h <= 15; h++) {
        const iv = { atk: a, def: d, hp: h };
        const level = bestLevel(sp, iv, league.cap, levelCap);
        if (level === null) continue;
        rows.push({ iv, level, cp: cpAt(sp, iv, level), stats: statsAt(sp, iv, level), rank: 0, pct: 0 });
      }

  // Highest stat product first. Ties: higher CP... no — pogostat lists the lower CP first.
  rows.sort((x, y) => y.stats.product - x.stats.product || x.cp - y.cp);
  const top = rows[0]?.stats.product ?? 1;
  const byKey = new Map<number, RankRow>();
  rows.forEach((r, i) => {
    r.rank = i + 1;
    r.pct = (r.stats.product / top) * 100;
    byKey.set(key(r.iv), r);
  });

  const t = { rows, byKey };
  tableCache.set(ck, t);
  return t;
}

export function rankOf(sp: Species, iv: IVs, league: League, levelCap: number, ivFloor = 0) {
  const t = rankTable(sp, league, levelCap, ivFloor);
  return { row: t.byKey.get(key(iv)) ?? null, total: t.rows.length, best: t.rows[0] };
}

/** The game's `0attack` and `1attack` search filters together cover attack IVs 0–5. */
const LOW_ATTACK_MAX = 5;
const GOOD_PCT = 99;

/**
 * True when no low-attack spread gets close to rank 1, so the usual "low attack, high bulk" advice
 * is wrong. Happens when a Pokémon only just reaches the CP cap at the level cap.
 * Always judged on the full 0–15 pool: an IV floor would leave no low-attack spreads to compare.
 */
export function bestIVsAreHigh(sp: Species, league: League, levelCap: number): boolean {
  const low = rankTable(sp, league, levelCap).rows.find((r) => r.iv.atk <= LOW_ATTACK_MAX);
  return !low || low.pct < GOOD_PCT;
}

// ---------------------------------------------------------------------------
// Evolution lines
// ---------------------------------------------------------------------------

export interface FamilyMember {
  species: Species;
  /** 0 = base stage */
  stage: number;
  final: boolean;
  /** members you can get to from the scanned Pokémon (itself + descendants) */
  reachable: boolean;
  isSelf: boolean;
}

export function family(sp: Species): FamilyMember[] {
  let root = sp;
  const seen = new Set<string>();
  while (root.parent && !seen.has(root.id)) {
    seen.add(root.id);
    const p = getSpecies(root.parent);
    if (!p) break;
    root = p;
  }

  const descendants = new Set<string>();
  const walkDesc = (s: Species) => {
    for (const e of s.evos ?? []) {
      if (descendants.has(e)) continue;
      descendants.add(e);
      const n = getSpecies(e);
      if (n) walkDesc(n);
    }
  };
  walkDesc(sp);

  const out: FamilyMember[] = [];
  const visit = (s: Species, stage: number) => {
    if (out.some((m) => m.species.id === s.id)) return;
    const evos = (s.evos ?? []).map(getSpecies).filter(Boolean) as Species[];
    out.push({
      species: s,
      stage,
      final: evos.length === 0,
      reachable: s.id === sp.id || descendants.has(s.id),
      isSelf: s.id === sp.id,
    });
    evos.forEach((e) => visit(e, stage + 1));
  };
  visit(root, 0);
  // The scanned species might not be linked from the root (data quirk) — make sure it's present.
  if (!out.some((m) => m.isSelf)) out.unshift({ species: sp, stage: 0, final: !sp.evos?.length, reachable: true, isSelf: true });
  return out;
}

/** Little Cup is only meaningful for Pokémon that can still evolve and haven't evolved. */
export const littleCupEligible = (sp: Species) => !sp.parent && !!sp.evos?.length;

// ---------------------------------------------------------------------------
// Current level from CP / HP
// ---------------------------------------------------------------------------

/** Levels (1–51) consistent with the observed CP and/or HP. Empty array if nothing fits. */
export function possibleLevels(sp: Species, iv: IVs, cp?: number | null, hp?: number | null): number[] {
  const out: number[] = [];
  if (!cp && !hp) return out;
  for (let i = 0; i < 101; i++) {
    const lvl = 1 + i / 2;
    if (cp && cpAt(sp, iv, lvl) !== cp) continue;
    if (hp && hpAt(sp, iv, lvl) !== hp) continue;
    out.push(lvl);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Nicknames
// ---------------------------------------------------------------------------

export function formatPct(pct: number): string {
  // pogostat shows 3 decimals and drops trailing zeros (100, 99.486, 98.9)
  return (Math.round(pct * 1000) / 1000).toFixed(3).replace(/\.?0+$/, "");
}

export function nickname(league: League, rank: number, pct: number): string {
  return `${league.tag}${rank}-${formatPct(pct)}`;
}
