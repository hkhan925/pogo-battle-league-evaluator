import { expect, test } from "vitest";
import { fitIVs } from "../src/lib/fit";
import { getSpecies } from "../src/lib/pvp";

test("Munna CP 883 / 143 HP: a misread HP bar snaps back to 3/15/13 at level 30", () => {
  const r = fitIVs(getSpecies("munna")!, { atk: 3, def: 15, hp: 11 }, 883, 143)!;
  expect(r.ivs).toEqual({ atk: 3, def: 15, hp: 13 });
  expect(r.changed).toEqual(["hp"]);
  expect(r.levels).toEqual([30]);
});

test("a correct reading is kept as is", () => {
  const r = fitIVs(getSpecies("garchomp")!, { atk: 2, def: 14, hp: 12 }, 1497, 125)!;
  expect(r.changed).toEqual([]);
});

test("nothing nearby fits → null", () => {
  expect(fitIVs(getSpecies("garchomp")!, { atk: 2, def: 14, hp: 12 }, 50, 400)).toBeNull();
});
