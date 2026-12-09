import { expect, test } from "vitest";
import { hubPvpUrl } from "../src/lib/hub";
import { getSpecies } from "../src/lib/pvp";

const url = (id: string) => hubPvpUrl(getSpecies(id)!);

test("Hub PvP links follow its URL scheme", () => {
  expect(url("brionne")).toBe("https://db.pokemongohub.net/pokemon/729/pvp");
  expect(url("ninetales_alolan")).toBe("https://db.pokemongohub.net/pokemon/38-Alola/pvp");
  expect(url("slowking_galarian")).toBe("https://db.pokemongohub.net/pokemon/199-Galarian/pvp");
  expect(url("growlithe_hisuian")).toBe("https://db.pokemongohub.net/pokemon/58-Hisuian/pvp");
  expect(url("wooper_paldean")).toBe("https://db.pokemongohub.net/pokemon/194-Paldea/pvp");
  expect(url("tauros_combat")).toBe("https://db.pokemongohub.net/pokemon/128-Paldean_Combat_Breed/pvp");
  expect(url("giratina_origin")).toBe("https://db.pokemongohub.net/pokemon/487-Origin/pvp");
  expect(url("landorus_therian")).toBe("https://db.pokemongohub.net/pokemon/645-Therian/pvp");
  expect(url("mr_mime")).toBe("https://db.pokemongohub.net/pokemon/122/pvp");
  expect(url("pikachu_libre")).toBe("https://db.pokemongohub.net/pokemon/25/pvp");
});
