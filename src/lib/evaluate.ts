import {
  LEAGUES,
  cpAt,
  family,
  littleCupEligible,
  nickname,
  possibleLevels,
  rankOf,
  bestIVsAreHigh,
  type IVs,
  type League,
  type RankRow,
  type Species,
} from "./pvp";

export interface Settings {
  /** max level you're willing to power up to: 40 (no XL), 41, 50, 51 (best buddy) */
  levelCap: number;
  /** IV floor for the ranking pool (0 = wild catch, 1 = good friend trade, …) */
  ivFloor: number;
  /** %perfect that counts as "Battle Legend" */
  legendAt: number;
}

export const DEFAULT_SETTINGS: Settings = { levelCap: 50, ivFloor: 0, legendAt: 99 };

export type Tier = "legend" | "decent" | "skip";

export interface LeagueResult {
  league: League;
  row: RankRow | null;
  total: number;
  /** CP this form would have at the Pokémon's current level (if known) */
  cpNow: number | null;
  /** false when the Pokémon is already over the cap at its current level */
  usable: boolean;
  note: string | null;
  tier: Tier;
  nickname: string | null;
  needsXL: boolean;
  /** the cap is never reached at the level cap, so this league ranks exactly like Master */
  uncapped: boolean;
  /** rank 1 spread, set only when it is high across the board and these IVs aren't good enough */
  highIVs: IVs | null;
}

export interface MemberResult {
  /** CP at the current level (a range when the level is ambiguous); null if the level is unknown */
  cpRange: [number, number] | null;
  species: Species;
  isSelf: boolean;
  final: boolean;
  stage: number;
  leagues: LeagueResult[];
}

export interface Evaluation {
  /** possible current levels of the scanned Pokémon */
  currentLevels: number[];
  members: MemberResult[];
  /** best options worth investing in, best first */
  picks: { member: MemberResult; result: LeagueResult }[];
  best: { member: MemberResult; result: LeagueResult } | null;
}

export function tierFor(pct: number, s: Settings): Tier {
  if (pct >= s.legendAt - 1e-9) return "legend";
  if (pct >= s.legendAt - 2) return "decent";
  return "skip";
}

export function evaluate(
  sp: Species,
  ivs: IVs,
  obs: { cp?: number | null; hp?: number | null },
  s: Settings = DEFAULT_SETTINGS,
): Evaluation {
  const currentLevels = possibleLevels(sp, ivs, obs.cp, obs.hp);
  // Lowest consistent level is the most forgiving when it's ambiguous.
  const curLevel = currentLevels.length ? currentLevels[0] : null;

  const members: MemberResult[] = family(sp)
    .filter((m) => m.reachable)
    .map((m) => {
      const leagues = LEAGUES.filter((l) => l.id !== "little" || littleCupEligible(m.species)).map(
        (league): LeagueResult => {
          const { row, total, best } = rankOf(m.species, ivs, league, s.levelCap, s.ivFloor);
          const cpNow = curLevel !== null ? cpAt(m.species, ivs, curLevel) : null;
          let usable = !!row;
          let note: string | null = null;
          if (!row) note = "Over the cap even at level 1";
          else if (m.isSelf && obs.cp && obs.cp > league.cap) {
            usable = false;
            note = `Already CP ${obs.cp}`;
          } else if (cpNow !== null && cpNow > league.cap) {
            usable = false;
            note = m.isSelf ? `Already CP ${cpNow}` : `Would evolve to CP ${cpNow}`;
          } else if (curLevel !== null && row.level < curLevel) {
            usable = false;
            note = `Already past level ${row.level}`;
          }
          const tier = row ? tierFor(row.pct, s) : "skip";
          return {
            league,
            row,
            total,
            cpNow,
            usable,
            note,
            tier,
            nickname: row ? nickname(league, row.rank, row.pct) : null,
            needsXL: !!row && row.level > 40,
            uncapped:
              league.cap !== Infinity && cpAt(m.species, { atk: 15, def: 15, hp: 15 }, s.levelCap) <= league.cap,
            // The best IVs in Master are always 15/15/15, so there it isn't worth flagging.
            highIVs:
              row && tier !== "legend" && league.id !== "master" && bestIVsAreHigh(m.species, league, s.levelCap)
                ? best.iv
                : null,
          };
        },
      );
      const cps = currentLevels.map((l) => cpAt(m.species, ivs, l));
      const cpRange: [number, number] | null = cps.length ? [Math.min(...cps), Math.max(...cps)] : null;
      return { species: m.species, isSelf: m.isSelf, final: m.final, stage: m.stage, leagues, cpRange };
    })
    // Final evolutions first (that's where investment usually goes), then by stage.
    .sort((a, b) => Number(b.final) - Number(a.final) || b.stage - a.stage);

  const all = members.flatMap((member) => member.leagues.map((result) => ({ member, result })));
  const score = (x: (typeof all)[number]) =>
    (x.result.usable ? 1000 : 0) + (x.result.row?.pct ?? 0) - (x.result.league.id === "master" ? 0.001 : 0);
  const sorted = [...all].filter((x) => x.result.row && !x.result.uncapped).sort((a, b) => score(b) - score(a));

  const picks = sorted.filter((x) => x.result.usable && x.result.tier === "legend");
  // "Best" for the headline: prefer Great/Ultra (what nicknames are for), usable, highest %.
  const gu = sorted.filter((x) => x.result.usable && (x.result.league.id === "great" || x.result.league.id === "ultra"));
  const best = picks[0] ?? gu[0] ?? sorted[0] ?? null;

  return { currentLevels, members, picks, best };
}
