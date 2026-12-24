import { expect, test } from "vitest";
import rankings from "../src/data/rankings.json";
import { LEAGUES, getSpecies } from "../src/lib/pvp";
import { speciesRank } from "../src/lib/species-rank";

const { totals, ranks } = rankings as { totals: number[]; ranks: Record<string, number[]> };

test("Every ranked Pokémon is in the app and inside its league's count", () => {
  for (const [id, row] of Object.entries(ranks)) {
    expect(getSpecies(id), id).toBeDefined();
    row.forEach((r, i) => expect(r).toBeLessThanOrEqual(totals[i]));
  }
});

test("Ranks are read from the right league", () => {
  LEAGUES.forEach((league, i) => {
    const [id, row] = Object.entries(ranks).find(([, r]) => r[i] > 0)!;
    expect(speciesRank(getSpecies(id)!, league.id)).toMatchObject({ rank: row[i], total: totals[i] });
  });
});

test("Strength follows the share of the league", () => {
  const at = (from: number, to: number) => {
    const [id] = Object.entries(ranks).find(([, r]) => r[1] / totals[1] > from && r[1] / totals[1] <= to)!;
    return speciesRank(getSpecies(id)!, "great")!.strength;
  };
  expect([at(0, 0.1), at(0.1, 0.3), at(0.3, 1)]).toEqual([3, 2, 1]);
});

test("Unranked Pokémon have no rank", () => {
  // Mewtwo can't be brought under 1500 CP.
  expect(speciesRank(getSpecies("mewtwo")!, "great")).toBeNull();
});
