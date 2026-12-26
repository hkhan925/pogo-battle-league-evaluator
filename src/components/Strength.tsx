import type { SpeciesRank } from "../lib/species-rank";

/** Signal-style bars for how good the species is in a league. */
export function Strength({ rank }: { rank: SpeciesRank | null }) {
  const n = rank?.strength ?? 0;
  return (
    <span class={`strength s${n}`} role="img" aria-label={rank ? `Pokémon rank ${rank.rank} of ${rank.total}` : "Pokémon not ranked"}>
      {[1, 2, 3].map((i) => (
        <i key={i} class={i <= n ? "on" : ""} />
      ))}
    </span>
  );
}
