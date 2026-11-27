import { useState } from "preact/hooks";
import type { Evaluation, LeagueResult, MemberResult, Settings } from "../lib/evaluate";
import { formatPct } from "../lib/pvp";
import { Sprite } from "./Sprite";

const lcFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export type Pick = { member: MemberResult; result: LeagueResult };
export const pickKey = (p: Pick) => `${p.member.species.id}|${p.result.league.id}`;

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      class={`copy ${done ? "done" : ""}`}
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
      <span class="nick">{text}</span>
      <span class="copy-label">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function Verdict({ pick, isBest, settings }: { pick: Pick; isBest: boolean; settings: Settings }) {
  const { member, result } = pick;
  const row = result.row!;
  const legend = result.tier === "legend" && result.usable;

  let eyebrow: string;
  if (!isBest) eyebrow = "Selected";
  else if (legend) eyebrow = "Battle Legend";
  else if (result.tier === "decent" && result.usable) eyebrow = `Close, under ${settings.legendAt}%`;
  else eyebrow = "Not worth investing";

  return (
    <section class={`verdict ${legend ? "legend" : result.tier}`}>
      <div class="verdict-top">
        <Sprite species={member.species} size={56} />
        <div class="verdict-text">
          <div class="eyebrow">{eyebrow}</div>
          <h2>
            {member.species.name} <span class="in">in</span> {result.league.short}
          </h2>
        </div>
      </div>
      <div class="verdict-stats">
        <div>
          <b>#{row.rank}</b>
          <span>rank</span>
        </div>
        <div>
          <b>{formatPct(row.pct)}%</b>
          <span>perfect</span>
        </div>
        <div>
          <b>{row.level}</b>
          <span>level</span>
        </div>
      </div>
      {result.nickname && result.league.id !== "master" && <CopyButton text={result.nickname} />}
    </section>
  );
}

function LeagueRow({
  r,
  label,
  selected,
  onSelect,
}: {
  r: LeagueResult;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const row = r.row!;
  return (
    <button class={`lrow ${r.league.id} t-${r.tier} ${selected ? "sel" : ""}`} onClick={onSelect}>
      <span class="ldot" />
      <span class="lname">{label}</span>
      <span class="lsub">
        Lv {row.level} · CP {row.cp}
        {r.needsXL && <span class="xl">XL</span>}
      </span>
      <span class="lrank">#{row.rank}</span>
      <span class="lpct">{formatPct(row.pct)}%</span>
    </button>
  );
}

export function MemberCard({
  m,
  selectedKey,
  onSelect,
}: {
  m: MemberResult;
  selectedKey: string | null;
  onSelect: (p: Pick) => void;
}) {
  const ok = m.leagues.filter((r) => r.usable && r.row);
  const out = m.leagues.filter((r) => !(r.usable && r.row));
  // Leagues whose cap this Pokémon never reaches rank exactly like Master: show them as one row.
  const merged = ok.filter((r) => r.uncapped);
  const shown = ok.filter((r) => !r.uncapped);
  const labelFor = (r: LeagueResult) =>
    r.league.id === "master" && merged.length ? [...merged, r].map((x) => x.league.short).join(" · ") : r.league.short;
  return (
    <section class="member">
      <header>
        <Sprite species={m.species} size={40} />
        <div>
          <h3>{m.species.name}</h3>
          <span class="mtag">{m.isSelf ? "As it is now" : m.final ? "Final evolution" : "Evolution"}</span>
        </div>
      </header>
      {shown.map((r) => {
        const p = { member: m, result: r };
        return (
          <LeagueRow
            r={r}
            label={labelFor(r)}
            key={r.league.id}
            selected={pickKey(p) === selectedKey}
            onSelect={() => onSelect(p)}
          />
        );
      })}
      {out.length > 0 && (
        <p class="ineligible">
          Not eligible: {out.map((r) => `${r.league.short} (${lcFirst(r.note ?? "")})`).join(", ")}
        </p>
      )}
    </section>
  );
}

export function Results({ ev, settings }: { ev: Evaluation; settings: Settings }) {
  const [selected, setSelected] = useState<string | null>(null);
  const all: Pick[] = ev.members.flatMap((member) => member.leagues.map((result) => ({ member, result })));
  const best = ev.best;
  const current = all.find((p) => pickKey(p) === selected && p.result.usable && p.result.row) ?? best;
  if (!current || !current.result.row) return null;
  const currentKey = pickKey(current);

  return (
    <>
      <Verdict pick={current} isBest={!!best && currentKey === pickKey(best)} settings={settings} />
      <h4 class="section-label">Every league</h4>
      {ev.members.map((m) => (
        <MemberCard m={m} key={m.species.id} selectedKey={currentKey} onSelect={(p) => setSelected(pickKey(p))} />
      ))}
    </>
  );
}
