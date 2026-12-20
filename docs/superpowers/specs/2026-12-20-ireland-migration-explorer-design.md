# Ireland Migration Explorer: design

*Working title. Date: 2026-12-20.*

## Intent

A public website where anyone can explore immigration into Ireland and naturalisation (citizenship grants) over roughly 2005–2025, using interactive charts and filters. It should be beautiful and easy to use, and above all **trustworthy**: every number comes from an official source, which is named on every chart.

Decided by the user: a public audience, hosted on GitHub Pages, all nationalities treated equally, English only, and a one-off data snapshot (no automatic refresh).

## Goals

- Show the big picture in seconds: who is arriving, from where, why, and how many become citizens.
- Let people drill down by **nationality, age, sex, occupation or sector, reason for permit ("visa type"), county, education and year**, wherever the source data has that breakdown.
- A **country profile**: pick one nationality and see everything the data says about it, across all sources, on one page.
- Shareable views: the URL stores the current filters.
- Fast and accessible: works on mobile, supports light and dark mode, can be used with a keyboard, and every chart has a "view as table" and CSV download.

## Non-goals

- Data about individuals, or any backend or database.
- Automatic data refresh (the pipeline scripts can be re-run by hand later).
- Forecasts, opinions, or policy commentary beyond neutral notes on events (for example "2020: COVID-19 travel restrictions").
- Northern Ireland, and languages other than English.

## Anti-goals (failure even if it "works")

- **Silently mixing datasets** with different meanings (residence permits are not people arriving, and PPSN allocations are not immigrants). Every chart states what it counts.
- A filter that looks active but does nothing on the chart being viewed.
- Slow first load (data is lazy-loaded per page), or a cluttered "dashboard soup".

## Data (verified available, 2026-12-20)

| Id | Source | Measures | Breakdowns | Years |
|---|---|---|---|---|
| `flows` | CSO PEA03, PEA18, PEA19, PEA23, PEA15 | Immigrants, emigrants, net migration | Age (5 bands), sex, broad origin/citizenship group, education (15+) | 1987–2026 (displayed from 2005) |
| `ppsn` | CSO FNA10, FNA06 | PPSN allocations to foreign nationals (proxy for new arrivals) | ~200 countries; age × sex × broad group | 2002 to ~2018 (check for newer) |
| `permits_first` | Eurostat migr_resfirst | First residence permits | Reason (family / education / employment / other) × citizenship × validity | 2008–2025 |
| `permits_valid` | Eurostat migr_resvalid | All valid permits on 31 Dec | Reason (+ refugee, subsidiary protection) × citizenship | 2008–2025 |
| `citizenship` | Eurostat migr_acq | Citizenships granted | Former citizenship × age × sex | 2005–2024 |
| `asylum` | Eurostat migr_asyappctza | First-time asylum applicants | Citizenship × age × sex | 2008–2025 |
| `census` | CSO F5002 + occupation × nationality tables (2011/2016/2022 equivalents) | Usual residents | Citizenship × age × county; occupation × nationality × sex | 2011, 2016, 2022 |
| `work_permits` | Dept. of Enterprise yearly Excel files | Employment permits issued | By nationality, by sector, by county (three separate tables, not cross-tabulated) | 2009–2026 |
| geo | Ireland county boundaries (data.gov.ie / OSi), world countries (Natural Earth) | – | – | – |

**Nationality crosswalk:** one table maps every source's country label to an ISO-3166 code, a display name, and a broad group (EU14, EU accession, UK, other Europe, Africa, Asia, Americas, Oceania). The global nationality filter uses ISO codes. When a dataset only has broad groups, the filter falls back to the matching group and the chart says so ("showing EU accession countries as a group: this source has no country detail").

## Site structure

```
┌───────────────────────────────────────────────────────────────────┐
│ Ireland Migration Explorer   Overview Arrivals Permits Work       │
│                              Living here Citizenship Asylum       │
│                              Countries  About        ☀/☾          │
├───────────────────────────────────────────────────────────────────┤
│ FILTER BAR (sticky): Years [2005 ━━━━━●━━ 2025]  Nationality [+]  │
│ Sex [All|F|M]  Age [▾]  ·  page filters (Reason ▾ / Sector ▾ …)  │
│ Chips: "Brazil ×"  "Female ×"  (filters a page can't use are      │
│ dimmed, with a tooltip saying why)                                │
├───────────────────────────────────────────────────────────────────┤
│ KPI tiles: Immigrants 2025 · Net migration · Citizenships 2024 ·  │
│            First permits 2025 (each with a sparkline and a change │
│            from the previous year)                                │
│ ┌───────────── main chart ─────────────┐ ┌── side chart ──┐       │
│ │ line / stacked area over time        │ │ top 10 bar     │       │
│ │ with event notes (2008, 2016, 2020,  │ │ (click a bar   │       │
│ │ 2022)                                │ │  = filter)     │       │
│ └──────────────────────────────────────┘ └────────────────┘       │
│ ┌──── age/sex pyramid ────┐ ┌──── map (county or world) ───┐      │
│ Each card: title · "what this counts" · source link ·             │
│            ⋯ menu (table view, CSV, PNG)                          │
└───────────────────────────────────────────────────────────────────┘
```

Pages:

1. **Overview:** KPIs; immigrants, emigrants and net migration since 2005; citizenship grants over time; first permits by reason; short plain-language notes.
2. **Arrivals:** CSO flows by age, sex, origin group and education; PPSN allocations by country (world map plus ranking with a year scrubber).
3. **Permits ("visa type"):** first and valid residence permits by reason × nationality; share of each reason by nationality.
4. **Work:** employment permits by nationality, sector and county; Census occupation by nationality.
5. **Living here:** Census residents by citizenship, age pyramid, county map, change 2011 → 2016 → 2022.
6. **Citizenship:** grants by former nationality, age and sex; rankings; trend per nationality.
7. **Asylum:** applicants by nationality, age and sex.
8. **Countries:** pick a nationality to get a profile combining every source that has it.
9. **About the data:** each source, its definition, caveats, licence and the date it was downloaded.

Interaction: clicking a chart element (a bar, a country or a county) adds it as a filter. Hovering shows exact values. Filters persist across pages and are kept in the URL.

## Visual style (my call)

An editorial, calm look rather than a "corporate BI" one. Warm off-white and deep navy in dark mode. One accent colour (deep teal), with a validated categorical palette for series and a sequential palette for maps; no shamrock clichés. A serif for headings (Fraunces) and Inter for body text, both self-hosted. Generous whitespace, cards with soft borders, and subtle animation on filter changes.

## Approaches considered

- **A. Plain HTML/JS:** the simplest hosting, but it gets messy with many shared filters and pages.
- **B. Vite + React + TypeScript + ECharts, with a Python data pipeline (chosen by the user).** Good room for a polished design, the filter state is shared and kept in the URL, and it builds to static files for GitHub Pages.
- **C. Observable Framework:** quickest for dashboards, but it looks like a notebook and gives less control over the UI.

## How it's built

- `pipeline/` (Python): fetch the raw data, then clean it into tidy rows using the crosswalk, and write `public/data/<id>.json` (long format, compact keys). Raw downloads are kept in `pipeline/raw/` for reproducibility. pytest tests cover the cleaning and the crosswalk.
- `src/` (React + TS): a filter store kept in sync with the URL; one data hook per dataset (lazy fetch plus memoised filtering); chart components wrapping ECharts; page components. Vitest tests cover the filter and aggregation logic.
- `.github/workflows/deploy.yml`: build and publish to GitHub Pages.
- Licence notes: CSO (CC BY 4.0), Eurostat (reuse allowed with attribution) and Irish government data (PSI / CC BY), all credited on the About page.

## Left to the builder

The exact chart types per card, the breakpoints, the colour values (checked for contrast), the JSON shape per dataset, and how to label broad nationality groups.

## Open items for the user later (don't block the design)

- The GitHub account and repository name for publishing (needed only at deploy time).
- The final site name.
