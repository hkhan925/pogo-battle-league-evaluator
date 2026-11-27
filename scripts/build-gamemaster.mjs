// Regenerates src/data/pokemon.json from PvPoke's open game master.
// Usage: npm run gamemaster [-- path/to/pokemon.json]
import { readFile, writeFile } from "node:fs/promises";

const SRC = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json";
const local = process.argv[2];
const raw = local ? JSON.parse(await readFile(local, "utf8")) : await (await fetch(SRC)).json();

const skip = (p) =>
  p.speciesId.endsWith("_shadow") ||
  (p.tags || []).includes("shadow") ||
  (p.tags || []).includes("mega") ||
  /_mega(_[xy])?$|_primal$/.test(p.speciesId);

const kept = raw.filter((p) => !skip(p));
const ids = new Set(kept.map((p) => p.speciesId));

const out = kept.map((p) => {
  const e = {
    id: p.speciesId,
    name: p.speciesName,
    dex: p.dex,
    s: [p.baseStats.atk, p.baseStats.def, p.baseStats.hp],
  };
  const parent = p.family?.parent;
  if (parent && ids.has(parent)) e.parent = parent;
  const evos = (p.family?.evolutions || []).filter((x) => ids.has(x));
  if (evos.length) e.evos = evos;
  if (!p.released) e.unreleased = 1;
  return e;
});

await writeFile(new URL("../src/data/pokemon.json", import.meta.url), JSON.stringify(out));
console.log(`wrote ${out.length} pokemon`);
