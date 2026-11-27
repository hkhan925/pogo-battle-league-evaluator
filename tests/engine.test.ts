import { describe, expect, test } from "vitest";
import { getSpecies, LEAGUES, rankOf, family, nickname, possibleLevels, formatPct } from "../src/lib/pvp";
import { evaluate } from "../src/lib/evaluate";

const [LITTLE, GREAT, ULTRA, MASTER] = LEAGUES;
const sp = (id: string) => getSpecies(id)!;

describe("rank engine matches pogostat", () => {
  test("Chimecho 4/11/12, Ultra, level cap 40 → rank 1210, 90.976%", () => {
    const { row } = rankOf(sp("chimecho"), { atk: 4, def: 11, hp: 12 }, ULTRA, 40);
    expect(row!.rank).toBe(1210);
    expect(formatPct(row!.pct)).toBe("90.976");
    expect(row!.cp).toBe(2089);
  });

  test("Chimecho Ultra top of table (cap 40)", () => {
    expect(rankOf(sp("chimecho"), { atk: 15, def: 15, hp: 14 }, ULTRA, 40).row!.rank).toBe(1);
    expect(rankOf(sp("chimecho"), { atk: 15, def: 15, hp: 15 }, ULTRA, 40).row!.rank).toBe(2);
    expect(formatPct(rankOf(sp("chimecho"), { atk: 14, def: 15, hp: 14 }, ULTRA, 40).row!.pct)).toBe("99.474");
  });

  test("Kingambit 0/15/13 is Great League rank 1 → G1-100", () => {
    const { row } = rankOf(sp("kingambit"), { atk: 0, def: 15, hp: 13 }, GREAT, 50);
    expect(nickname(GREAT, row!.rank, row!.pct)).toBe("G1-100");
  });

  test("Garchomp 2/14/12 at CP 1497 → G9-99.486", () => {
    const { row } = rankOf(sp("garchomp"), { atk: 2, def: 14, hp: 12 }, GREAT, 50);
    expect(row!.cp).toBe(1497);
    expect(nickname(GREAT, row!.rank, row!.pct)).toBe("G9-99.486");
  });

  test("Master League: 15/15/15 is rank 1", () => {
    expect(rankOf(sp("garchomp"), { atk: 15, def: 15, hp: 15 }, MASTER, 50).row!.rank).toBe(1);
  });
});

describe("evolution lines", () => {
  test("Eevee branches to all eeveelutions", () => {
    const ids = family(sp("eevee")).map((m) => m.species.id);
    for (const e of ["vaporeon", "jolteon", "flareon", "espeon", "umbreon", "leafeon", "glaceon", "sylveon"]) expect(ids).toContain(e);
  });

  test("Bisharp → Kingambit, and Pawniard is not reachable", () => {
    const f = family(sp("bisharp"));
    expect(f.find((m) => m.species.id === "kingambit")!.reachable).toBe(true);
    expect(f.find((m) => m.species.id === "pawniard")!.reachable).toBe(false);
  });

  test("current level from CP + HP (Bisharp CP 37, 16 HP)", () => {
    expect(possibleLevels(sp("bisharp"), { atk: 0, def: 15, hp: 13 }, 37, 16)).toEqual([1]);
  });
});

describe("evaluate", () => {
  test("Bisharp 0/15/13 headline is Kingambit G1-100 Battle Legend", () => {
    const ev = evaluate(sp("bisharp"), { atk: 0, def: 15, hp: 13 }, { cp: 37, hp: 16 });
    expect(ev.best!.member.species.id).toBe("kingambit");
    expect(ev.best!.result.nickname).toBe("G1-100");
    expect(ev.best!.result.tier).toBe("legend");
    // Little Cup is not offered for an already-evolved Pokémon
    expect(ev.members.every((m) => m.leagues.every((l) => l.league.id !== "little"))).toBe(true);
  });

  test("Garchomp CP 1497 headline", () => {
    const ev = evaluate(sp("garchomp"), { atk: 2, def: 14, hp: 12 }, { cp: 1497, hp: 125 });
    expect(ev.best!.result.nickname).toBe("G9-99.486");
  });

  test("a Pokémon already over the cap is flagged as not usable", () => {
    const ev = evaluate(sp("garchomp"), { atk: 2, def: 14, hp: 12 }, { cp: 2600 });
    const g = ev.members[0].leagues.find((l) => l.league.id === "great")!;
    expect(ev.currentLevels.length).toBe(0); // CP 2600 doesn't exist for these IVs, but it's still over 1500
    expect(g.usable).toBe(false);
    const ev2 = evaluate(sp("garchomp"), { atk: 2, def: 14, hp: 12 }, { cp: 1600, hp: null });
    if (ev2.currentLevels.length) expect(ev2.members[0].leagues.find((l) => l.league.id === "great")!.usable).toBe(false);
  });

  test("Little Cup shows for an unevolved base stage", () => {
    const ev = evaluate(sp("wailmer"), { atk: 11, def: 9, hp: 14 }, { hp: 209 });
    const self = ev.members.find((m) => m.isSelf)!;
    expect(self.leagues.some((l) => l.league.id === "little")).toBe(true);
    expect(ev.members.map((m) => m.species.id)).toEqual(["wailord", "wailmer"]);
  });
});
