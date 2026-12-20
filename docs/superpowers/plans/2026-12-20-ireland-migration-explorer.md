# Ireland Migration Explorer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, public website on GitHub Pages for exploring Irish immigration and naturalisation (2005–2025) with shared filters and polished charts.

**Architecture:** A Python pipeline fetches official CSO, Eurostat and Department of Enterprise data, maps every country label to ISO codes, and writes compact JSON per dataset to `public/data/`. A Vite + React + TypeScript app lazy-loads those files. One filter store, kept in the URL, drives all pages, and ECharts renders the charts. A GitHub Action builds and deploys the site.

**Tech Stack:** Python 3.11+ (requests, openpyxl, pytest), Node 20+, Vite, React 18, TypeScript, ECharts 5, Zustand, React Router (HashRouter), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-20-ireland-migration-explorer-design.md`

## Global Constraints

- Display years run from 2005 to the latest available year. Each dataset keeps its own coverage, and the UI states it.
- English only. Nationality and country labels use the crosswalk display name.
- Every chart card shows a title, a "What this counts" line, a source name with link, and a menu with Table view / Download CSV / Download PNG.
- A filter the current chart cannot apply is shown dimmed with a reason. It must never silently do nothing.
- Missing values (Eurostat `:`, or flags `c`/`u`) are stored as `null`, never as 0.
- No backend, no tracking or analytics, no third-party runtime CDNs (fonts are self-hosted).
- Light and dark themes. Layout works from 360 px wide. Body text contrast is at least 4.5:1.
- All data comes from the sources listed in the spec. Licences and download dates are shown on the About page.

## Review Focus

1. A nationality that a dataset has no rows for: show an empty state that names the dataset and nationality, not a blank or zero chart. Owned by Task 6 (`query` returns `{status:"empty"}`) and Task 7 (`ChartCard` renders it).
2. Country name variants across sources (Czechia / Czech Republic, UK (1), Türkiye / Turkey, Kosovo, Stateless, Unknown, aggregates like "EU27"): aggregates are never counted as countries. Owned by Task 3.
3. A year range outside a dataset's coverage (for example PPSN after 2018): clamp it and show a "covers 2002–2018" notice. Owned by Task 6.
4. A shared URL with invalid or stale parameters (unknown ISO code, reversed years): ignore the bad parts and keep the valid ones. Owned by Task 6.
5. Eurostat confidential or missing cells: shown as gaps in lines and "n/a" in tables, never 0. Owned by Task 2 and Task 8.

---

### Task 1: Scaffold repo and toolchains

**Files:**
- Create: `package.json`, `vite.config.ts` (`base: './'`), `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`
- Create: `pipeline/pyproject.toml`, `pipeline/__init__.py`, `pipeline/tests/test_smoke.py`
- Create: `.gitignore` (node_modules, dist, `pipeline/raw/`, `.venv`), `README.md`

- [ ] `git init`, create the Vite React-TS project, and add the dependencies `echarts zustand react-router-dom` and the dev dependencies `vitest @testing-library/react jsdom`.
- [ ] Test `App.test.tsx`: renders the text "Ireland Migration Explorer".
- [ ] Run `npm test -- --run`. Expected: PASS. Run `python -m pytest pipeline -q`. Expected: 1 passed.
- [ ] Commit `chore: scaffold app and pipeline`.

### Task 2: JSON-stat and Excel readers

**Files:** Create `pipeline/sources.py`, `pipeline/jsonstat.py`, `pipeline/tests/test_jsonstat.py`, `pipeline/tests/fixtures/mini.json`

**Interfaces – Produces:**
- `fetch_cso(code: str) -> dict` (caches to `pipeline/raw/cso_<code>.json`)
- `fetch_eurostat(code: str, params: dict) -> dict` (caches to `pipeline/raw/es_<code>.json`; always `geo=IE`, `lang=EN`)
- `fetch_file(url: str, name: str) -> Path`
- `jsonstat_rows(d: dict) -> list[dict]`: one dict per cell, with keys = dimension ids mapped to **labels** and codes (`<dim>` and `<dim>_code`) plus `value` (`None` when absent or flagged).

- [ ] Tests: on the fixture (2 dims × 2 cats, one missing cell), `len(rows)==4`; the missing cell has `value is None`; the labels and codes are correct; a sparse `value` dict (Eurostat style) and a dense list (CSO style) both work.
- [ ] Implement, run pytest until it passes, and commit `feat(pipeline): json-stat reader and fetchers`.

### Task 3: Nationality crosswalk

**Files:** Create `pipeline/crosswalk.py`, `pipeline/countries.csv` (`iso2,iso3,name,group,aliases`), `pipeline/tests/test_crosswalk.py`

**Interfaces – Produces:** `to_iso(label: str) -> str | None` (returns `None` for aggregates), `group_of(iso2: str) -> str`, and `GROUPS = ["EU14","EU accession","UK","Other Europe","Africa","Asia","Americas","Oceania","Stateless/Unknown"]`.

- [ ] Tests: `to_iso("United Kingdom (1)")=="GB"`, `to_iso("Czech Republic")==to_iso("Czechia")=="CZ"`, `to_iso("Türkiye")==to_iso("Turkey")=="TR"`, `to_iso("Kosovo*")=="XK"`, `to_iso("European Union - 27 countries (from 2020)") is None`, `to_iso("Total") is None`, `group_of("PL")=="EU accession"`, `group_of("FR")=="EU14"`, `group_of("BR")=="Americas"`.
- [ ] Test `test_all_source_labels_resolve`: every non-aggregate country label in the cached raw files resolves (skipped when there is no raw cache).
- [ ] Implement, run, and commit `feat(pipeline): nationality crosswalk`.

### Task 4: Dataset builders → `public/data/*.json`

**Files:** Create `pipeline/build.py` (CLI `python -m pipeline.build [ids...]`), `pipeline/datasets/{flows,ppsn,permits,citizenship,asylum,census,work_permits}.py`, `pipeline/tests/test_outputs.py`

**Interfaces – Produces** the file format every frontend task relies on:
```json
{ "id": "citizenship", "title": "...", "counts": "Citizenships granted (all routes)",
  "source": {"name": "Eurostat migr_acq", "url": "...", "licence": "...", "downloaded": "2026-12-20"},
  "coverage": [2005, 2024],
  "dims": ["year", "nat", "sex", "age"],
  "natLevel": "country",
  "rows": [[2019, "BR", "F", "25-34", 123], ...] }
```
Allowed dim ids are `year, nat, sex(T|F|M), age, reason, sector, county, edu, occ, flow`. `nat` is ISO2, or a `GROUPS` value when `natLevel == "group"`. Only leaf categories are stored; totals are derived in the frontend. Also write `public/data/manifest.json` = a list of `{id,title,counts,source,coverage,dims,natLevel}`.

Datasets: `flows` (PEA03 + PEA18 + PEA19 + PEA23), `ppsn_country` (FNA10), `ppsn_demo` (FNA06), `permits_first`, `permits_valid`, `citizenship`, `asylum`, `census_res` (F5002 + 2011/2016 equivalents), `census_occ` (occupation × nationality table for 2022 and earlier, found via the CSO search), `work_nat`, `work_sector`, `work_county` (Department of Enterprise xlsx files 2009–2026).

- [ ] Tests (run against the built output): every file parses; `dims` is a subset of the allowed ids; each row has `len(dims)+1` values; no `nat` value is a crosswalk aggregate; for `citizenship`, the sum over all `nat` for one year equals the Eurostat `TOTAL` for that year within 1%; no NaN values; the total size of `public/data` is under 8 MB.
- [ ] Run `python -m pipeline.build`, then pytest. Commit the data and code: `feat(pipeline): build all datasets`.

### Task 5: Geo assets

**Files:** Create `pipeline/datasets/geo.py`, `public/geo/ireland-counties.json`, `public/geo/world.json`

- [ ] Fetch the OSi county boundaries (data.gov.ie) and Natural Earth 110m countries. Simplify both to under 600 KB each, with properties `{name}` for counties (matching the `county` labels in the census and work data) and `{iso2,name}` for the world.
- [ ] Test: every `county` value in `census_res` and `work_county` matches a feature (Dublin LAs are merged or mapped as needed); every `nat` ISO2 with data exists in `world.json` or is listed in `NO_SHAPE` (for example XK, stateless).
- [ ] Commit `feat: geo assets`.

### Task 6: Data layer and filter store

**Files:** Create `src/data/types.ts`, `src/data/load.ts`, `src/data/query.ts`, `src/state/filters.ts`, `src/state/url.ts`, plus tests `src/data/query.test.ts` and `src/state/url.test.ts`

**Interfaces – Produces:**
- `type Filters = { years:[number,number]; nats:string[]; sex:'T'|'F'|'M'; ages:string[]; reason?:string[]; sector?:string[]; county?:string[]; edu?:string[]; occ?:string[] }`
- `useFilters()` (Zustand store with `set(partial)`, `toggleNat(iso)`, `reset()`)
- `loadDataset(id): Promise<Dataset>` (memoised)
- `query(ds: Dataset, f: Filters, groupBy: Dim[]): QueryResult` where `QueryResult = {status:'ok'|'empty', series: {key:string[], value:number|null}[], applied: Dim[], ignored: {dim:Dim, reason:string}[], coverageNote?: string, natFallback?: string[]}`
- `toSearch(f): string` / `fromSearch(s): Filters`

- [ ] Tests for `query`: filtering a `natLevel:"group"` dataset by `["PL"]` filters to the "EU accession" group and sets `natFallback`; a `reason` filter on `citizenship` puts `{dim:'reason'}` into `ignored`; a nationality with no rows gives `status:'empty'`; years outside `coverage` are clamped and set `coverageNote`; summing over `null` values keeps `null` when all inputs are null.
- [ ] Tests for the URL: round-trip of a full Filters object; `fromSearch("?nat=ZZ,BR&y=2025-2005")` gives `nats:["BR"]` and `years:[2005,2025]`.
- [ ] Implement, `npm test`, and commit `feat: data layer and url-synced filters`.

### Task 7: Design system, shell, filter bar, chart card

**Files:** Create `src/styles/tokens.css` (light/dark variables, fonts Fraunces + Inter self-hosted in `public/fonts`), `src/styles/global.css`, `src/components/{AppShell,NavBar,ThemeToggle,FilterBar,FilterChip,NatPicker,YearRange,ChartCard,KpiTile,EmptyState,DataTable}.tsx`, and test `src/components/ChartCard.test.tsx`

**Interfaces – Produces:** `<ChartCard title counts source result={QueryResult} csvRows onPng>{chart}</ChartCard>` (renders `EmptyState` when `result.status==='empty'`, and an `ignored`/`natFallback`/`coverageNote` banner); `<KpiTile label value delta spark />`.

- [ ] Tests: ChartCard shows "No data for Brazil in Asylum applicants" when the result is empty; it shows "Sex filter not available in this source" when `ignored` has sex; the "Table view" menu item renders a table with the "n/a" cell for null.
- [ ] Theme follows `prefers-color-scheme`, with a toggle persisted in localStorage. FilterBar is sticky and collapses into a drawer below 768 px.
- [ ] Commit `feat: design system and shell`.

### Task 8: Chart components

**Files:** Create `src/charts/{useEChart.ts,theme.ts,TimeSeries.tsx,RankBar.tsx,Pyramid.tsx,ChoroplethMap.tsx,StackedShare.tsx,events.ts}`, test `src/charts/TimeSeries.test.tsx`

**Interfaces – Produces:** each chart takes `{result: QueryResult, onSelect?: (dim, key)=>void}`. `events.ts` exports `EVENTS = [{year:2004,label:"EU enlargement"},{year:2008,label:"Financial crash"},{year:2016,label:"Brexit vote"},{year:2020,label:"COVID-19"},{year:2022,label:"War in Ukraine"}]`.

- [ ] Test: TimeSeries builds an ECharts option where null values stay `null` (`connectNulls:false`) and the event markLines lie within the year range.
- [ ] ECharts theme comes from CSS tokens and changes with dark mode. Charts are resize-aware with `aria-label` summaries. Clicking a RankBar, Choropleth or Pyramid element calls `onSelect`, which pages wire to the filters.
- [ ] Commit `feat: chart components`.

### Task 9: Topic pages

**Files:** Create `src/pages/{Overview,Arrivals,Permits,Work,LivingHere,Citizenship,Asylum}.tsx` and routes in `App.tsx` (HashRouter)

Contents, following the spec's "Site structure":
- Overview: 4 KPIs (latest immigrants from `flows`, net migration, citizenships, first permits) plus 3 cards.
- Arrivals: `flows` by age, sex, group and education; `ppsn_country` world map + rank + trend.
- Permits: `permits_first` stacked reason by year, rank by nationality for the selected reason, reason share for selected nationalities; `permits_valid` trend.
- Work: `work_nat` rank/trend, `work_sector` stacked, `work_county` map; `census_occ` occupation × nationality bars.
- Living here: `census_res` county map, pyramid, top citizenships with 2011 → 2016 → 2022 change.
- Citizenship: trend, rank, pyramid, world map.
- Asylum: trend, rank, age × sex.

- [ ] Smoke test `src/pages/pages.test.tsx`: each route renders its h1 with mocked `loadDataset`.
- [ ] Commit `feat: topic pages`.

### Task 10: Countries profile and About

**Files:** Create `src/pages/Country.tsx` (route `/countries/:iso`, with an index page that has a searchable grid), `src/pages/About.tsx`

- [ ] The profile shows one small card per dataset that has data for that ISO code (citizenship, permits by reason, asylum, PPSN, census, work permits), with a group fallback note for group-level sources. Datasets with no rows are listed under "Not in these sources".
- [ ] About is rendered from `manifest.json`: source, definition, coverage, licence and download date, plus caveats from the spec's anti-goals.
- [ ] Test: the profile for `BR` with mocked data renders the cards for datasets containing BR and lists the others under "Not in these sources".
- [ ] Commit `feat: country profiles and about`.

### Task 11: Deploy

**Files:** Create `.github/workflows/deploy.yml` (Node 20, `npm ci && npm test -- --run && npm run build`, upload `dist`, `actions/deploy-pages`), and add deploy steps to `README.md`.

- [ ] `npm run build` succeeds, and `npx vite preview` serves the site from a sub-path correctly.
- [ ] Commit `ci: github pages deploy`.

### Task 12: Browser verification

- [ ] In the preview: every page loads with no console errors; the Brazil + Female filter persists across pages and in the URL; a dimmed filter shows its reason; the empty state shows for a nationality with no asylum data; dark mode works; the layout holds at 375 px; CSV and PNG downloads work.
- [ ] Fix any issues, run all tests, and commit.
