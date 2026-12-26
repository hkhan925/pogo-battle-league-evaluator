import { Fragment } from "preact";
import { useState } from "preact/hooks";
import type { Evaluation, LeagueResult, MemberResult } from "../lib/evaluate";
import { hubPvpUrl } from "../lib/hub";
import { formatPct, type Species } from "../lib/pvp";
import { speciesRank } from "../lib/species-rank";
import { Sprite } from "./Sprite";
import { Strength } from "./Strength";

const cpText = (r: [number, number] | null) => (r ? (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`) : "?");

function CopyNick({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      class={`nick ${done ? "done" : ""}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      <span class="nick-text">{text}</span>
      <span class="nick-btn">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}

/** Current form → evolutions, each with the CP it would have at the current level. Tapping picks the form. */
function EvolutionFlow({
  members,
  level,
  selected,
  onSelect,
}: {
  members: MemberResult[];
  level: string;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const self = members.find((m) => m.isSelf)!;
  const byDepth = new Map<number, MemberResult[]>();
  for (const m of members) {
    if (m.isSelf) continue;
    const d = m.stage - self.stage;
    byDepth.set(d, [...(byDepth.get(d) ?? []), m]);
  }
  const columns = [[self], ...[...byDepth.keys()].sort().map((d) => byDepth.get(d)!)];

  const node = (m: MemberResult) => (
    <button
      key={m.species.id}
      class={`evo ${m.species.id === selected ? "on" : ""}`}
      onClick={() => onSelect(m.species.id)}
      aria-pressed={m.species.id === selected}
    >
      <span class="evo-circle">
        <Sprite species={m.species} size={52} />
      </span>
      <span class="evo-name">{m.species.name}</span>
      <span class="evo-cp">
        CP {m.isSelf && m.cpRange === null ? "?" : cpText(m.cpRange)}
        {m.isSelf && <span class="evo-lv"> · Lv {level}</span>}
      </span>
    </button>
  );

  return (
    <div class="flow">
      {columns.map((col, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <span class="flow-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          )}
          <div class={`flow-col ${col.length > 2 ? "many" : ""}`}>{col.map(node)}</div>
        </Fragment>
      ))}
    </div>
  );
}

function LeagueTile({
  species,
  r,
  selected,
  onSelect,
}: {
  species: Species;
  r: LeagueResult;
  selected: boolean;
  onSelect: () => void;
}) {
  const row = r.row;
  const eligible = r.usable && !!row;
  if (!eligible || !row) {
    return (
      <div class={`tile ${r.league.id} off`}>
        <span class="tile-league">{r.league.short}</span>
        <span class="tile-out">{r.note}</span>
      </div>
    );
  }
  return (
    <button class={`tile ${r.league.id} t-${r.tier} ${selected ? "on" : ""}`} onClick={onSelect} aria-pressed={selected}>
      <span class="tile-head">
        <span class="tile-league">{r.league.short}</span>
        <Strength rank={speciesRank(species, r.league.id)} />
      </span>
      <span class="tile-pct">
        {formatPct(row.pct)}
        <small>%</small>
      </span>
      <span class="tile-tags">
        <span class="tile-rank">#{row.rank}</span>
        {r.highIVs && <span class="tile-high">High IVs</span>}
      </span>
      <span class="tile-meta">
        CP {row.cp} · Lv {row.level}
        {r.needsXL && <b class="xl">XL</b>}
      </span>
    </button>
  );
}

export function Results({ ev, level }: { ev: Evaluation; level: string }) {
  const bestForm = ev.best?.member.species.id ?? ev.members[0].species.id;
  const [formId, setFormId] = useState(bestForm);
  const [leagueId, setLeagueId] = useState<string | null>(ev.best?.result.league.id ?? null);

  const member = ev.members.find((m) => m.species.id === formId) ?? ev.members[0];
  const master = member.leagues.find((r) => r.league.id === "master");
  // A league whose cap it never reaches ranks exactly like Master, so it isn't a real option.
  const leagues = member.leagues.map((r) =>
    r.uncapped && r.usable ? { ...r, usable: false, note: `Tops out at CP ${master?.row?.cp ?? "?"}` } : r,
  );
  const usable = leagues.filter((r) => r.usable && r.row);
  const current =
    usable.find((r) => r.league.id === leagueId) ??
    [...usable].sort((a, b) => (b.row!.pct - a.row!.pct) || (a.league.id === "master" ? 1 : -1))[0] ??
    null;

  const spRank = current && speciesRank(member.species, current.league.id);

  const pickForm = (id: string) => {
    setFormId(id);
    setLeagueId(null);
  };

  return (
    <>
      <section class="card">
        <EvolutionFlow members={ev.members} level={level} selected={member.species.id} onSelect={pickForm} />
        <a class="hub-link" href={hubPvpUrl(member.species)} target="_blank" rel="noopener noreferrer">
          {member.species.name} on GO Hub
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M7 17 17 7M9 7h8v8" />
          </svg>
        </a>
      </section>

      {current && current.row && (
        <section class={`card pick ${current.tier === "legend" ? "legend" : ""}`}>
          <div class="pick-head">
            <span class={`league-chip ${current.league.id}`}>{current.league.name}</span>
            {current.tier === "legend" && <span class="legend-chip">Battle Legend</span>}
          </div>
          <div class="species-rank">
            <span>Pokémon rank</span>
            <Strength rank={spRank} />
            {spRank ? (
              <b>
                #{spRank.rank} <small>of {spRank.total}</small>
              </b>
            ) : (
              <b class="none">Not ranked</b>
            )}
          </div>
          <div class="pick-stats">
            <div>
              <span>IV rank</span>
              <b>#{current.row.rank}</b>
            </div>
            <div>
              <span>Perfect</span>
              <b>{formatPct(current.row.pct)}%</b>
            </div>
            <div>
              <span>Level</span>
              <b>{current.row.level}</b>
            </div>
          </div>
          {current.highIVs && (
            <div class="high-ivs">
              <span>Best IVs</span>
              <b>
                {current.highIVs.atk} / {current.highIVs.def} / {current.highIVs.hp}
              </b>
            </div>
          )}
          {current.league.id !== "master" && current.nickname && <CopyNick text={current.nickname} />}
        </section>
      )}

      <div class="tiles">
        {leagues.map((r) => (
          <LeagueTile
            species={member.species}
            r={r}
            key={r.league.id}
            selected={current?.league.id === r.league.id}
            onSelect={() => setLeagueId(r.league.id)}
          />
        ))}
      </div>
    </>
  );
}
