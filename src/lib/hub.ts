import type { Species } from "./pvp";

// Pokémon GO Hub form slugs, checked against its live URLs. Hub spells regions
// inconsistently (Alola but Galarian, Hisuian, Paldea).
const FORM_SLUGS: Record<string, string> = {
  alolan: "Alola",
  galarian: "Galarian",
  galarian_standard: "Galarian",
  hisuian: "Hisuian",
  paldean: "Paldea",
  aqua: "Paldean_Aqua_Breed",
  blaze: "Paldean_Blaze_Breed",
  combat: "Paldean_Combat_Breed",
  origin: "Origin",
  altered: "Altered",
  therian: "Therian",
  incarnate: "Incarnate",
};

/** Hub's PvP page for a species. Forms without a known slug fall back to the base page. */
export function hubPvpUrl(sp: Species): string {
  const base = sp.id.split("_")[0];
  const suffix = sp.id.slice(base.length + 1);
  const slug = FORM_SLUGS[suffix];
  return `https://db.pokemongohub.net/pokemon/${sp.dex}${slug ? `-${slug}` : ""}/pvp`;
}
