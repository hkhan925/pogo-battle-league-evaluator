import { useEffect, useRef, useState } from "preact/hooks";
import { searchSpecies } from "../lib/species-match";
import type { Species } from "../lib/pvp";
import { Sprite } from "./Sprite";

export function SpeciesPicker({
  initial,
  onPick,
  onClose,
}: {
  initial: string;
  onPick: (s: Species) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const results = searchSpecies(q);

  return (
    <div class="sheet-backdrop" onClick={onClose}>
      <div class="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Choose Pokémon">
        <div class="sheet-grab" />
        <input
          ref={input}
          class="search"
          type="search"
          placeholder="Search Pokémon"
          value={q}
          autoComplete="off"
          autoCorrect="off"
          spellcheck={false}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === "Enter" && results[0] && onPick(results[0])}
        />
        <ul class="results">
          {results.map((s) => (
            <li key={s.id}>
              <button onClick={() => onPick(s)}>
                <Sprite species={s} size={40} />
                <span class="rname">{s.name}</span>
                <span class="rdex">#{s.dex}</span>
              </button>
            </li>
          ))}
          {q && !results.length && <li class="empty">No Pokémon called “{q}”</li>}
        </ul>
      </div>
    </div>
  );
}
