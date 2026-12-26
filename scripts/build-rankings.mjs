// Regenerates src/data/rankings.json from PvPoke's published league rankings.
// Usage: npm run rankings
import { readFile, writeFile } from "node:fs/promises";

const BASE = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/rankings";
// Same order as LEAGUES in src/lib/pvp.ts. Little Cup has its own list: "all" at 500 CP
// also covers fully evolved Pokémon, which can't enter it.
const LISTS = ["little/overall/rankings-500", "all/overall/rankings-1500", "all/overall/rankings-2500", "all/overall/rankings-10000"];

const species = JSON.parse(await readFile(new URL("../src/data/pokemon.json", import.meta.url), "utf8"));
const known = new Set(species.map((s) => s.id));

const lists = await Promise.all(
  LISTS.map(async (path) => {
    const res = await fetch(`${BASE}/${path}.json`);
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    const list = await res.json();
    // A truncated or reshaped file must not replace good data.
    if (!Array.isArray(list) || list.length < 200 || list.filter((e) => known.has(e.speciesId)).length < 150)
      throw new Error(`${path}: doesn't look like a ranking`);
    return list.sort((a, b) => b.score - a.score);
  }),
);

// Shadows keep their place in the count, so numbers match PvPoke and GO Hub.
const ranks = {};
lists.forEach((list, league) =>
  list.forEach((e, i) => {
    if (known.has(e.speciesId)) (ranks[e.speciesId] ??= [0, 0, 0, 0])[league] = i + 1;
  }),
);

const out = { totals: lists.map((l) => l.length), ranks };
await writeFile(new URL("../src/data/rankings.json", import.meta.url), JSON.stringify(out));
console.log(`wrote ranks for ${Object.keys(ranks).length} pokemon`);
