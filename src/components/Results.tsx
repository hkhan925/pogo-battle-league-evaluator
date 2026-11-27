import { useState } from "preact/hooks";
import type { Evaluation, LeagueResult, MemberResult, Settings } from "../lib/evaluate";
import { formatPct } from "../lib/pvp";
import { Sprite } from "./Sprite";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function CopyButton({ text, big = false }: { text: string; big?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      class={`copy ${big ? "big" : ""} ${done ? "done" : ""}`}
      onClick={async (e) => {
        e.stopPropagation();
        if (await copy(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        }
      }}
    >
      <span class="nick">{text}</span>
      <span class="copy-label">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}

const TIER_LABEL = { legend: "Battle Legend", decent: "Close", skip: "" } as const;

export function Verdict({ ev, settings }: { ev: Evaluation; settings: Settings }) {
  const best = ev.best;
  if (!best || !best.result.row) return null;
  const { member, result } = best;
  const legend = result.tier === "legend" && result.usable;
  const others = ev.picks.filter((p) => p !== best).slice(0, 4);
  const row = result.row!;

  let title: string;
  if (legend) title = `Invest: ${member.species.name}, ${result.league.name}`;
  else if (result.tier === "decent" && result.usable) title = `Close, but under ${settings.legendAt}%`;
  else title = "Not worth investing";

  return (
    <section class={`verdict ${legend ? "legend" : result.tier}`}>
      <div class="verdict-top">
        <Sprite species={member.species} size={64} />
        <div>
          <div class="eyebrow">{legend ? "Battle Legend" : "Verdict"}</div>
          <h2>{title}</h2>
          <p class="sub">
            {member.species.name} · {result.league.short} #{row.rank} · {formatPct(row.pct)}%
            {!result.usable && result.note ? ` · ${result.note}` : ""}
          </p>
        </div>
      </div>
      {result.nickname && <CopyButton text={result.nickname} big />}
      {others.length > 0 && (
        <div class="also">
          <span>Also legend:</span>
          {others.map((o) => (
            <span class="chip" key={o.member.species.id + o.result.league.id}>
              <b>{o.result.nickname}</b> {o.member.species.name}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function LeagueRow({ r }: { r: LeagueResult }) {
  if (!r.row) {
    return (
      <div class={`lrow ${r.league.id} off`}>
        <span class="lpill">{r.league.short}</span>
        <span class="lnote">{r.note}</span>
      </div>
    );
  }
  const pct = r.row.pct;
  // Visual bar: map 90–100% onto the full width so small differences are visible.
  const w = Math.max(3, Math.min(100, ((pct - 90) / 10) * 100));
  return (
    <div class={`lrow ${r.league.id} ${r.usable ? "" : "off"} t-${r.tier}`}>
      <span class="lpill">{r.league.short}</span>
      <div class="lmain">
        <div class="lstats">
          <span class="lrank">
            #{r.row.rank}
            <small>/{r.total}</small>
          </span>
          <span class="lpct">{formatPct(pct)}%</span>
        </div>
        <div class="pbar">
          <div style={{ width: `${w}%` }} />
        </div>
        <div class="lmeta">
          {r.usable ? (
            <>
              <span>
                Lv {r.row.level} · CP {r.row.cp}
              </span>
              {r.needsXL && <span class="xl">XL</span>}
              {r.tier !== "skip" && <span class={`tier ${r.tier}`}>{TIER_LABEL[r.tier]}</span>}
              {r.league.id !== "master" && r.nickname && <CopyButton text={r.nickname} />}
            </>
          ) : (
            <span class="warn">{r.note}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function MemberCard({ m }: { m: MemberResult }) {
  return (
    <section class="member">
      <header>
        <Sprite species={m.species} size={44} />
        <div>
          <h3>{m.species.name}</h3>
          <span class="mtag">{m.isSelf ? "This Pokémon" : m.final ? "Final evolution" : "Evolution"}</span>
        </div>
      </header>
      {m.leagues.map((r) => (
        <LeagueRow r={r} key={r.league.id} />
      ))}
    </section>
  );
}
