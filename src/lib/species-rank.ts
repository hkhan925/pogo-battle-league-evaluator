import raw from "../data/rankings.json";
import { LEAGUES, type LeagueId, type Species } from "./pvp";

/** How good the species itself is in a league, whatever its IVs (PvPoke's overall ranking). */
export interface SpeciesRank {
  rank: number;
  total: number;
  /** 3 = top 10% of the league, 2 = top 30%, 1 = the rest */
  strength: 1 | 2 | 3;
}

const { totals, ranks } = raw as { totals: number[]; ranks: Record<string, number[]> };

/** Null when PvPoke doesn't rank it there: it can't fit the league, or is too weak to simulate. */
export function speciesRank(sp: Species, league: LeagueId): SpeciesRank | null {
  const i = LEAGUES.findIndex((l) => l.id === league);
  const rank = ranks[sp.id]?.[i];
  if (!rank) return null;
  const total = totals[i];
  const share = rank / total;
  return { rank, total, strength: share <= 0.1 ? 3 : share <= 0.3 ? 2 : 1 };
}
