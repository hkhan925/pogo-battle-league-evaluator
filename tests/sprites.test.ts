import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import species from "../src/data/pokemon.json";

it("bundles a sprite for every Pokémon (run `npm run sprites` if this fails)", () => {
  const missing = species.filter((p) => !existsSync(new URL(`../public/sprites/${p.dex}.webp`, import.meta.url)));
  expect(missing.map((p) => p.name)).toEqual([]);
});
