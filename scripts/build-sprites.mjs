// Regenerates public/sprites/<dex>.webp from PokeAPI's official artwork.
// Only downloads the ones that are missing; delete the folder to redo them all.
// Usage: npm run sprites
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const SRC = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";
// The largest sprite is 52 CSS px, and iPhones draw 3 pixels per CSS px.
const SIZE = 156;

const out = new URL("../public/sprites/", import.meta.url);
await mkdir(out, { recursive: true });
const have = new Set(await readdir(out));
const species = JSON.parse(await readFile(new URL("../src/data/pokemon.json", import.meta.url), "utf8"));
const todo = [...new Set(species.map((p) => p.dex))].filter((dex) => !have.has(`${dex}.webp`));
const total = todo.length;
const failed = [];

async function build(dex) {
  const res = await fetch(`${SRC}/${dex}.png`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const webp = await sharp(Buffer.from(await res.arrayBuffer()))
    .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80, effort: 6 })
    .toBuffer();
  await writeFile(new URL(`${dex}.webp`, out), webp);
}

await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (let dex = todo.pop(); dex !== undefined; dex = todo.pop()) {
      await build(dex).catch((e) => failed.push(`#${dex}: ${e.message}`));
    }
  }),
);
console.log(`wrote ${total - failed.length} sprites`);
if (failed.length) {
  console.error(failed.join("\n"));
  process.exitCode = 1;
}
