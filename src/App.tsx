import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { IvBars } from "./components/IvBars";
import { Results } from "./components/Results";
import { SettingsSheet } from "./components/SettingsSheet";
import { SpeciesPicker } from "./components/SpeciesPicker";
import { Sprite } from "./components/Sprite";
import { evaluate, type Settings } from "./lib/evaluate";
import { fitIVs } from "./lib/fit";
import { scanScreenshot, warmUpOcr } from "./lib/ocr";
import { getSpecies, type IVs } from "./lib/pvp";
import { formsOf } from "./lib/species-match";
import { loadSettings, saveSettings } from "./settings";

interface Entry {
  id: number;
  thumb: string | null;
  status: "scanning" | "ready";
  speciesId: string | null;
  speciesText: string | null;
  ivs: IVs;
  cp: number | null;
  hp: number | null;
  /** what we couldn't read automatically, to nudge the user */
  warnings: string[];
  /** e.g. "Adjusted HP 11 → 13 to match CP and HP" */
  note: string | null;
}

let nextId = 1;

export function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const setSettings = (s: Settings) => {
    setSettingsState(s);
    saveSettings(s);
  };

  const update = (id: number, patch: Partial<Entry>) =>
    setEntries((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const addFiles = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    const fresh: Entry[] = imgs.map((f) => ({
      id: nextId++,
      thumb: URL.createObjectURL(f),
      status: "scanning",
      speciesId: null,
      speciesText: null,
      ivs: { atk: 0, def: 0, hp: 0 },
      cp: null,
      hp: null,
      warnings: [],
      note: null,
    }));
    setEntries((es) => [...es, ...fresh]);
    setSelected(fresh[0].id);
    // One at a time: the OCR engine is single-threaded anyway.
    for (let i = 0; i < imgs.length; i++) {
      const id = fresh[i].id;
      try {
        const r = await scanScreenshot(imgs[i]);
        const warnings: string[] = [];
        if (!r.species) warnings.push("species");
        if (!r.bars) warnings.push("ivs");
        let ivs: IVs = r.bars ? { atk: r.bars.ivs[0], def: r.bars.ivs[1], hp: r.bars.ivs[2] } : { atk: 0, def: 0, hp: 0 };
        let note: string | null = null;
        // CP + HP pin the IVs down exactly; use them to correct a slightly-off bar reading.
        if (r.species && r.bars) {
          const fit = fitIVs(r.species, ivs, r.cp, r.hp);
          if (fit && fit.changed.length) {
            const names = { atk: "Attack", def: "Defense", hp: "HP" } as const;
            note = `Adjusted ${fit.changed.map((k) => `${names[k]} ${ivs[k]} → ${fit.ivs[k]}`).join(", ")} to match CP ${r.cp ?? "?"} / ${r.hp ?? "?"} HP`;
            ivs = fit.ivs;
          }
        }
        update(id, {
          status: "ready",
          speciesId: r.species?.id ?? null,
          speciesText: r.speciesText,
          ivs,
          cp: r.cp,
          hp: r.hp,
          warnings,
          note,
        });
      } catch (e) {
        console.error(e);
        update(id, { status: "ready", warnings: ["species", "ivs"] });
      }
    }
  };

  const addManual = () => {
    const e: Entry = {
      id: nextId++,
      thumb: null,
      status: "ready",
      speciesId: null,
      speciesText: null,
      ivs: { atk: 15, def: 15, hp: 15 },
      cp: null,
      hp: null,
      warnings: [],
      note: null,
    };
    setEntries((es) => [...es, e]);
    setSelected(e.id);
    setPicking(true);
  };

  const remove = (id: number) => {
    setEntries((es) => {
      const i = es.findIndex((e) => e.id === id);
      const gone = es[i];
      if (gone?.thumb) URL.revokeObjectURL(gone.thumb);
      const rest = es.filter((e) => e.id !== id);
      setSelected(rest.length ? rest[Math.min(i, rest.length - 1)].id : null);
      return rest;
    });
  };

  // Paste a screenshot (desktop) and drag & drop anywhere.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) addFiles(files);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      addFiles(Array.from(e.dataTransfer?.files ?? []));
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  const entry = entries.find((e) => e.id === selected) ?? null;
  const species = entry?.speciesId ? getSpecies(entry.speciesId) ?? null : null;
  const ev = useMemo(
    () => (entry && species && entry.status === "ready" ? evaluate(species, entry.ivs, entry, settings) : null),
    [entry, species, settings],
  );
  const idx = entry ? entries.indexOf(entry) : -1;
  const [editing, setEditing] = useState(false);
  useEffect(() => setEditing(false), [selected]);
  const mismatch = !!ev && !!(entry?.cp || entry?.hp) && !ev.currentLevels.length;
  const needsEdit = !!entry && (!entry.thumb || entry.warnings.includes("ivs") || mismatch);

  const openPicker = () => {
    warmUpOcr();
    fileInput.current?.click();
  };

  return (
    <div class={`app ${dragging ? "dragging" : ""}`}>
      <header class="topbar">
        <button class="brand" onClick={() => setSelected(null)} aria-label="Home">
          <img src="/icon.svg" alt="" />
          <span>League Check</span>
        </button>
        <button class="icon-btn" onClick={() => setShowSettings(true)} aria-label="Settings">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const t = e.target as HTMLInputElement;
          addFiles(Array.from(t.files ?? []));
          t.value = "";
        }}
      />

      {entries.length > 1 && (
        <nav class="queue" aria-label="Screenshots">
          {entries.map((e) => {
            const sp = e.speciesId ? getSpecies(e.speciesId) : null;
            return (
              <button key={e.id} class={`qitem ${e.id === selected ? "on" : ""}`} onClick={() => setSelected(e.id)}>
                {e.thumb ? <img src={e.thumb} alt="" /> : sp ? <Sprite species={sp} size={36} /> : <span>?</span>}
                {e.status === "scanning" && <span class="spin" />}
              </button>
            );
          })}
          <button class="qitem add" onClick={openPicker} aria-label="Add screenshots">
            +
          </button>
        </nav>
      )}

      {!entry && (
        <main class="landing">
          <div class="hero">
            <h1>Is it worth keeping?</h1>
            <p>Drop a Pokémon GO appraisal screenshot. You get its PvP rank in every league, for it and every evolution, plus a nickname ready to paste.</p>
          </div>
          <button class="dropzone" onClick={openPicker} onPointerEnter={warmUpOcr}>
            <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-4.5-4.5L7 20" />
            </svg>
            <strong>Choose screenshots</strong>
            <span>Pick one or a whole batch. Or drop / paste them here.</span>
          </button>
          <button class="link" onClick={addManual}>
            Enter IVs by hand instead
          </button>
          <ul class="how">
            <li>
              <b>1</b> Appraise the Pokémon in game and screenshot it
            </li>
            <li>
              <b>2</b> Drop it here. The screenshot is read on your phone and never uploaded
            </li>
            <li>
              <b>3</b> Copy the nickname and paste it in the game
            </li>
          </ul>
        </main>
      )}

      {entry && (
        <main class="detail" key={entry.id}>
          <section class="scan">
            <div class="scan-row">
              {entry.thumb && <img class="thumb" src={entry.thumb} alt="Screenshot" />}
              <div class="scan-body">
                {entry.status === "scanning" ? (
                  <div class="reading">
                    <span class="spin" /> Reading screenshot…
                  </div>
                ) : (
                  <>
                    <button class={`species-btn ${species ? "" : "missing"}`} onClick={() => setPicking(true)}>
                      {species ? (
                        <span>{species.name}</span>
                      ) : (
                        <span>{entry.speciesText ? `“${entry.speciesText}”? Pick Pokémon` : "Pick Pokémon"}</span>
                      )}
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>
                    <div class="facts">
                      <span>CP {entry.cp ?? "?"}</span>
                      <span>{entry.hp ?? "?"} HP</span>
                      <span>Lv {ev?.currentLevels.length ? ev.currentLevels.join(" / ") : "?"}</span>
                    </div>
                    <button class="ivsummary" onClick={() => setEditing(!editing)} aria-expanded={editing}>
                      {(["atk", "def", "hp"] as const).map((k) => (
                        <span class={`ivpill ${entry.ivs[k] === 15 ? "max" : ""}`} key={k}>
                          <i style={{ width: `${(entry.ivs[k] / 15) * 100}%` }} />
                          <b>{entry.ivs[k]}</b>
                        </span>
                      ))}
                      <span class="edit">{editing ? "Done" : "Edit"}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {entry.status === "ready" && entry.note && <p class="note">{entry.note}</p>}
            {entry.status === "ready" && mismatch && (
              <p class="warn small">CP/HP don’t fit these IVs for {species?.name}. Check the numbers, IVs or form.</p>
            )}
            {entry.status === "ready" && (editing || needsEdit) && (
              <div class="editor">
                {species && formsOf(species).length > 1 && (
                  <div class="forms">
                    {formsOf(species).map((f) => (
                      <button key={f.id} class={f.id === species.id ? "on" : ""} onClick={() => update(entry.id, { speciesId: f.id })}>
                        {f.name.match(/\((.*)\)/)?.[1] ?? "Normal"}
                      </button>
                    ))}
                  </div>
                )}
                <div class="nums">
                  <label>
                    <span>CP</span>
                    <input
                      inputMode="numeric"
                      placeholder="—"
                      value={entry.cp ?? ""}
                      onInput={(e) => update(entry.id, { cp: Number((e.target as HTMLInputElement).value) || null, note: null })}
                    />
                  </label>
                  <label>
                    <span>HP</span>
                    <input
                      inputMode="numeric"
                      placeholder="—"
                      value={entry.hp ?? ""}
                      onInput={(e) => update(entry.id, { hp: Number((e.target as HTMLInputElement).value) || null, note: null })}
                    />
                  </label>
                </div>
                <IvBars ivs={entry.ivs} onChange={(ivs) => update(entry.id, { ivs, note: null })} />
              </div>
            )}
          </section>

          {ev && <Results ev={ev} settings={settings} />}

          <div class="detail-actions">
            <button class="ghost" onClick={() => remove(entry.id)}>
              Remove
            </button>
            {idx < entries.length - 1 ? (
              <button class="primary" onClick={() => setSelected(entries[idx + 1].id)}>
                Next ({entries.length - idx - 1} left)
              </button>
            ) : (
              <button class="primary" onClick={openPicker}>
                Add more
              </button>
            )}
          </div>
          <p class="footnote">
            Level cap {settings.levelCap} · {settings.ivFloor ? `IV floor ${settings.ivFloor}` : "wild-catch IV pool"} · ranks by stat product like pogostat
          </p>
        </main>
      )}

      {picking && entry && (
        <SpeciesPicker
          initial={entry.speciesText && !species ? entry.speciesText : ""}
          onClose={() => setPicking(false)}
          onPick={(s) => {
            update(entry.id, { speciesId: s.id, warnings: entry.warnings.filter((w) => w !== "species") });
            setPicking(false);
          }}
        />
      )}
      {showSettings && <SettingsSheet settings={settings} onChange={setSettings} onClose={() => setShowSettings(false)} />}
      {dragging && <div class="drop-overlay">Drop screenshots</div>}
    </div>
  );
}
