# Star Trek Munchkin Card Database

An LCARS-inspired card search engine and offline card extractor for **Star Trek Munchkin**, inspired by [PkmnCards Advanced Search](https://pkmncards.com/advanced/) and [Limitless TCG Advanced Search](https://limitlesstcg.com/cards/advanced).

The repository indexes **1,056 front cards** across all four decks (**519 Treasure**, **512 Door**, **13 Space Sector**, and **12 Captain / Character** cards) with zero flagged extraction warnings in [`data/audit_report.json`](data/audit_report.json).

---

## Running the Web App

### Prerequisites
- **Node.js** & **npm**

### Commands
```bash
npm install
npm run dev       # Start local Vite dev server
npm test          # Run Vitest unit & UI integration tests
npm run build     # Type-check with tsc -b and build dist/
npm run preview   # Preview the production build locally
```

---

## Search Syntax Reference

Both the top search bar (press `/` to focus) and the **Advanced Filters** panel sync through the same query syntax:

| Field | Aliases | Example | Description |
| :--- | :--- | :--- | :--- |
| Name | `n:`, `name:` | `name:enterprise`, `n:"FUTURE GUY"` | Match card title |
| Rules / Card Text | `x:`, `text:`, `r:`, `rules:` | `x:"no starship"` | Match rules text or full text |
| Bad Stuff | `bs:`, `bad:`, `badstuff:` | `bs:"lose a level"` | Match Bad Stuff penalty text |
| Flavor Quote | `fl:`, `flavor:` | `fl:resistance` | Match bottom flavor text |
| Deck | `d:`, `deck:` | `d:door`, `d:treasure,space` | `door`, `treasure`, `space`, `character` |
| Card Type | `t:`, `type:` | `t:opponent`, `t:alert`, `t:ship` | `opponent`, `equipment`, `alert`, `oneshot`, `ally`, `special`, `ship`, `modifier`, `portal`, `space`, `character`, `allegiance`, `gual` |
| Equipment Slot | `slot:` | `slot:2hands`, `slot:ship_mod` | `hand`, `2hands`, `armor`, `head`, `feet`, `ship_mod`, `none` |
| Faction | `f:`, `faction:`, `allegiance:` | `faction:borg`, `f:fed,kling` | `federation`, `klingon`, `romulan`, `borg`, `cardassian`, `ferengi`, `dominion`, etc. |
| Series / Era | `s:`, `era:`, `series:` | `era:kelvin`, `s:tng` | Series / timeline emblem (`tos`, `tng`, `ds9`, `voy`, `ent`, `kelvin`, `disc`, `pic`, `low`, etc.) |
| Level | `l:`, `lvl:`, `level:` | `level>=15`, `lvl>=5 lvl<=10` | Numeric opponent level comparison (`:`, `=`, `>`, `>=`, `<`, `<=`) |
| Bonus / Modifier | `b:`, `bonus:`, `mod:` | `bonus>=3` | Item/ally bonus or modifier delta |
| Treasures | `tr:`, `treasure:`, `treasures:` | `tr>=3` | Treasure count |
| Latinum Value | `gp:`, `gold:`, `cost:`, `latinum:` | `gp<=500` | Gold/Latinum value (`0` for no value) |
| Play Timing | `timing:` | `timing:during_combat` | `any_time`, `during_combat`, `from_hand` |
| Trait Flags | `is:` | `is:oneshot`, `is:wandering`, `is:wormhole`, `is:not-fed`, `is:free`, `is:side-a`, `is:side-b` | Boolean card attributes |
| Field Presence | `has:` | `has:badstuff`, `has:flavor`, `has:faction`, `has:era` | Filter cards containing a section/icon |
| Negation | `-` prefix | `-era:kelvin`, `-faction:federation` | Exclude matching cards |

### Display Modes
Switch between five viewing modes at any time from the top filter strip:
- **Images** — Responsive card artwork grid with subtle metadata footers
- **Small** — Dense thumbnail archive grid
- **Full** — Artwork side-by-side with complete rules text, headers, Bad Stuff, flavor quotes, and clickable filter tags
- **List** — Compact sortable ledger table (`Name`, `Deck`, `Type`, `Slot`, `Stats`, `Faction / Era`, `Rules Preview`)
- **Text** — Pure text rules reference without thumbnails

---

## Extraction & Asset Pipeline (`extractor/`)

Raw high-resolution PNG card sheets live locally in `STAR TREK MUNCHKIN/` (git-ignored due to size), while the web app serves optimized WebP images from `public/cards/` and structured JSON from `data/cards.json`.

### Python Setup & Commands
Requires Python 3.12+ and **Tesseract OCR** (defaults to `C:\Program Files\Tesseract-OCR\tesseract.exe`, configurable via the `TESSERACT_EXE` environment variable):

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt

# Run extractor unit tests
.venv\Scripts\python.exe -m pytest tests/extractor -q

# Re-extract cards + regenerate data/cards.json, data/audit_report.json, and public/cards/*.webp
.venv\Scripts\python.exe -m extractor.pipeline
```

Useful pipeline CLI flags:
- `--limit N` — Process only the first `N` front cards
- `--workers N` — Set `ProcessPoolExecutor` worker count
- `--skip-webp` — Skip WebP conversion and update JSON/audit outputs only
- `--ids-file PATH` — Re-extract only card IDs listed in a text file and merge them into `data/cards.json`

---

## Repository Structure

```text
├── data/
│   ├── cards.json            # Extracted structured database of 1,056 cards
│   └── audit_report.json     # Deck/type/slot counts & QA audit summary
├── extractor/
│   ├── icons/                # Corner/emblem reference sprites for template matching
│   ├── manual_overrides.json # Deterministic corrections for condensed/special titles
│   ├── ocr.py                # Tesseract TSV wrapper
│   ├── parser.py             # Header/rules/Bad Stuff/flavor parsing & cleanup
│   ├── pipeline.py           # Parallel card OCR & WebP export orchestrator
│   ├── regions.py            # LCARS ribbon detection & zone cropping
│   └── templates.py          # Border RGB classification & sprite matching
├── public/cards/             # 1,056 optimized WebP card images served by Vite
├── src/
│   ├── components/           # AdvancedSearchPanel, ResultsView, CardDetailModal, SyntaxHelpModal
│   ├── lib/searchEngine.ts   # Query parser, evaluator, facet counts, and sorters
│   ├── App.tsx               # Main application shell & URL state synchronization
│   └── index.css             # Tailwind v4 & LCARS dark theme styling
└── tests/
    ├── extractor/            # Pytest suite for parser, regions, templates, overrides
    └── web/                  # Vitest + React Testing Library specs
```
