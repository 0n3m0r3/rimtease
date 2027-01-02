# Component-Based Mod Specs (`src/data/mods/`)

Each JSON file in this directory defines one RimTease mod page rendered directly by Astro components in [`src/components/mod/`](../../components/mod/) via [`src/pages/mods/[slug].astro`](../../pages/mods/[slug].astro).

Editing any `.astro` component, any CSS module in `src/styles/`, or shared metadata in `src/data/packs.json` automatically propagates to **every** mod page driven by this directory on the next `npm run build` (or `python3 tools/build.py`).

## Automatically synced from `src/data/packs.json`

- **Game version** (cover badge, Details table, Load order base entry)
- **Package ID** (copiable `rimtease.*` code pill in the right rail)
- **Playstyle spectrum** (`profile.focus` 1..5) and **Profile pills** (`gameplay`, `spice`, `kink`, `weight`, `rp`)
- **Required DLCs** (colored cover bars, heading `Requires <DLC>` chips, Details table)
- **Required mods** (transitive DAG list in `Required items`, optional `compat_box` `autoRequired: true`)
- **Load order** (topological order + copy button payload)
- **Companion / add-on links** (`modId` resolves display name and relative `.html` link)

## Available `accent` palettes

Configured in `src/styles/tokens.css` (dark and light modes): `default`, `burgundy` (`core`), `orchid` (`bdsm`), `crimson`, `amber`, `teal`, `cobalt`, `emerald`, `rose`, `violet`.

## Adding a new mod page

1. Ensure the mod entry exists in `src/data/packs.json`.
2. Create `src/data/mods/<id>.json` (filename stem must match `"id"`).
3. Run `npm run build` (or `python3 tools/build.py`) — Astro automatically routes `mods/<id>.html` through `<ModPage />`.

Classic mods without a JSON spec here continue rendering from `mods/<id>.md` inside `BaseLayout.astro` until individually migrated.
