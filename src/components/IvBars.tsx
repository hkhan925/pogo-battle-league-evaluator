import type { IVs } from "../lib/pvp";

const ROWS: { key: keyof IVs; label: string }[] = [
  { key: "atk", label: "Attack" },
  { key: "def", label: "Defense" },
  { key: "hp", label: "HP" },
];

export function IvBars({ ivs, onChange }: { ivs: IVs; onChange: (v: IVs) => void }) {
  const set = (k: keyof IVs, v: number) => onChange({ ...ivs, [k]: Math.max(0, Math.min(15, v)) });

  const fromPointer = (k: keyof IVs, e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    set(k, Math.round(((e.clientX - r.left) / r.width) * 15));
  };

  return (
    <div class="ivbars">
      {ROWS.map(({ key, label }) => {
        const v = ivs[key];
        return (
          <div class={`ivrow ${v === 15 ? "max" : ""}`} key={key}>
            <div class="ivhead">
              <span class="ivlabel">{label}</span>
              <span class="ivval">{v}</span>
            </div>
            <div class="ivctl">
              <button class="step" aria-label={`Lower ${label}`} onClick={() => set(key, v - 1)}>
                −
              </button>
              <div
                class="track"
                role="slider"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={15}
                aria-valuenow={v}
                tabIndex={0}
                onPointerDown={(e) => {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  fromPointer(key, e);
                }}
                onPointerMove={(e) => e.buttons && fromPointer(key, e)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") set(key, v - 1);
                  if (e.key === "ArrowRight") set(key, v + 1);
                }}
              >
                <div class="fill" style={{ width: `${(v / 15) * 100}%` }} />
                <i style={{ left: "33.333%" }} />
                <i style={{ left: "66.666%" }} />
              </div>
              <button class="step" aria-label={`Raise ${label}`} onClick={() => set(key, v + 1)}>
                +
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
