import { matchSpecies } from "./species-match";
import type { Species } from "./pvp";

export interface ParsedText {
  species: Species | null;
  /** what we think the game said, for showing the user */
  speciesText: string | null;
  nickname: string | null;
  cp: number | null;
  hp: number | null;
}

/** Turns the OCR text of the three screenshot regions into structured values. */
export function parseScreenshotText(top: string, middle: string, bottom: string): ParsedText {
  // CP: "CP1497" — the small "CP" is often misread, so take the last 2–4 digit number.
  const cpNums = (top.replace(/[oO]/g, "0").match(/\d{2,4}/g) ?? []).map(Number).filter((n) => n >= 10 && n <= 9999);
  const cp = cpNums.length ? cpNums[cpNums.length - 1] : null;

  // HP: "125 / 125 HP"
  // The slash is often misread ("62/7 62HP"), so take the number right before "HP".
  const hpm = middle.match(/(\d{2,4})\s*H\s*P/);
  const hp = hpm ? Number(hpm[1]) : null;

  // Name line: first non-empty line of the middle crop that isn't the HP line.
  const nameLine =
    middle
      .split("\n")
      .map((l) => l.replace(/[|]/g, "").trim())
      .find((l) => l.length >= 2 && !/HP/.test(l)) ?? null;

  // "This Bisharp was caught on…" / "…was hatched…" / "…was traded…"
  const flat = bottom.replace(/\s+/g, " ");
  const thisM = flat.match(/This\s+(.+?)\s+(?:was|were)\b/i);
  const fromCaught = thisM ? thisM[1] : null;

  let species = matchSpecies(fromCaught);
  let speciesText = fromCaught;
  if (!species && nameLine) {
    species = matchSpecies(nameLine);
    if (species) speciesText = nameLine;
  }

  return {
    species,
    speciesText: speciesText ?? nameLine,
    nickname: nameLine && (!species || matchSpecies(nameLine)?.id !== species.id) ? nameLine : null,
    cp,
    hp,
  };
}
