import type { Settings } from "../lib/evaluate";

function Seg<T extends number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div class="seg">
      {options.map((o) => (
        <button key={o.v} class={o.v === value ? "on" : ""} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SettingsSheet({
  settings,
  onChange,
  onClose,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
}) {
  const set = (p: Partial<Settings>) => onChange({ ...settings, ...p });
  return (
    <div class="sheet-backdrop" onClick={onClose}>
      <div class="sheet settings" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Settings">
        <div class="sheet-grab" />
        <h2>Settings</h2>

        <label>Level cap</label>
        <Seg
          value={settings.levelCap}
          onChange={(levelCap) => set({ levelCap })}
          options={[
            { v: 40, label: "40" },
            { v: 41, label: "41" },
            { v: 50, label: "50" },
            { v: 51, label: "51" },
          ]}
        />
        <p class="hint">40 = no XL candy. 50 = XL powered. 41 / 51 = with Best Buddy boost.</p>

        <label>Lowest possible IVs</label>
        <Seg
          value={settings.ivFloor}
          onChange={(ivFloor) => set({ ivFloor })}
          options={[
            { v: 0, label: "Wild" },
            { v: 1, label: "Trade" },
            { v: 4, label: "Raid/Egg" },
            { v: 10, label: "Lucky" },
          ]}
        />
        <p class="hint">Ranks are counted among IV spreads that are possible for how you got it. pogostat’s default is Wild.</p>

        <label>Battle Legend at</label>
        <Seg
          value={settings.legendAt}
          onChange={(legendAt) => set({ legendAt })}
          options={[
            { v: 98, label: "98%" },
            { v: 98.5, label: "98.5%" },
            { v: 99, label: "99%" },
            { v: 99.5, label: "99.5%" },
          ]}
        />

        <button class="primary wide" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
