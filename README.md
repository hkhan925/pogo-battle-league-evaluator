# League Check: Pokémon GO Battle League evaluator

Drop an appraisal screenshot and see, for the Pokémon **and every evolution it can become**
(including branching lines like Eevee), its PvP IV rank and %perfect in Little Cup (500),
Great (1500), Ultra (2500) and Master League. It also suggests a nickname in the form
`G9-99.486` / `U1-100` and flags anything at 99%+ as **Battle Legend**.

Everything runs in the browser. Screenshots are never uploaded.

## How it works

| Step | How |
| --- | --- |
| IVs | Read straight from the pixels of the three appraisal bars (orange fill, red when 15, grey track). Exact on the test screenshots, resolution-independent. |
| Species, CP, HP | On-device OCR (Tesseract, self-hosted under `/ocr/`). Species comes from “This Bisharp was caught…”, so nicknamed Pokémon still work; falls back to the name line. |
| Corrections | Species picker (with form chips like Galarian/Alolan), CP/HP fields and draggable IV bars. |
| Rank | Same method as pogostat/PvPoke: for each of the 4096 IV spreads, take the highest level (≤ level cap) that stays under the CP cap, rank by stat product (Atk × Def × floor(HP)). %perfect = stat product / rank 1. |
| High IVs | In capped leagues the best IVs are usually low Attack with high Defense and HP. When no spread with 0–5 Attack reaches 99% (it only just gets to the CP cap at your level cap, like Tinkaton in Ultra), the league is tagged **High IVs** and shows the rank 1 Attack / Defense / HP, unless yours is already a Battle Legend. |
| Pokémon rank | How good the species is in each league, whatever its IVs: its place in PvPoke’s overall ranking, which GO Hub’s tier lists also use. PvPoke simulates every Pokémon against every other and scores the results. Bars: three = top 10% of the league, two = top 30%, one = the rest. Shadows count towards the places, but a shadow is shown its normal form’s rank because the app can’t tell them apart. “Not ranked” means PvPoke leaves it out, usually because it can’t fit under the cap or is too weak. |
| “Can I still use it?” | Current level is worked out from CP and/or HP. If an evolution would already be over the cap at that level, the league is marked unusable (e.g. “Would evolve to CP 1792”). |

Settings (gear icon): level cap 40 / 41 / 50 / 51, IV floor (wild, trade, raid/egg, lucky), and the Battle Legend threshold.

Pokémon data comes from PvPoke’s open game master. Refresh it with `npm run gamemaster`.
Pictures are PokeAPI's official artwork, shrunk and bundled in `public/sprites/`; run
`npm run sprites` after a refresh to add any new ones.

The league rankings are PvPoke’s too. CI fetches the latest on every deploy and once a week; `npm run rankings`
refreshes the committed copy, which development and tests use.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # engine + real-screenshot tests
npm run build      # → dist/
```

## Deploy (Cloudflare Pages)

`.github/workflows/ci.yml` tests and builds every push and pull request. A push to `main`
publishes the live site at https://pogo-battle-league-evaluator.pages.dev (the Pages project is
created on the first deploy). Running the workflow by hand on another branch publishes a preview.

It needs two repository secrets (Settings → Secrets and variables → Actions):
`CLOUDFLARE_API_TOKEN` (a token with *Cloudflare Pages: Edit*) and `CLOUDFLARE_ACCOUNT_ID`.
Without them CI still runs, it just skips the upload.

No app secrets or API keys are needed.
