import { useState } from "preact/hooks";
import type { Species } from "../lib/pvp";

const url = (dex: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`;

export function Sprite({ species, size = 48 }: { species: Species; size?: number }) {
  const [broken, setBroken] = useState<number | null>(null);
  const style = { width: `${size}px`, height: `${size}px` };
  if (broken === species.dex) {
    return (
      <span class="sprite fallback" style={style}>
        {species.name[0]}
      </span>
    );
  }
  return (
    <img
      class="sprite"
      style={style}
      width={size}
      height={size}
      src={url(species.dex)}
      alt=""
      loading="lazy"
      onError={() => setBroken(species.dex)}
    />
  );
}
