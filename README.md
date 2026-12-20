# Ireland Migration Explorer

An interactive website about immigration and naturalisation in Ireland from 2005 to 2025, built from official statistics published by the CSO, Eurostat and the Department of Enterprise, Tourism and Employment.

## Run it locally

```bash
npm install
npm run dev
```

## Publish on GitHub Pages

1. Push this repository to GitHub.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` runs the tests, builds the site and publishes it. The site uses relative paths and hash URLs, so it works at `https://<user>.github.io/<repo>/` with no extra setup.

## Refresh the data

The data is a one-off snapshot committed in `public/data` and `public/geo`. To rebuild it from the sources:

```bash
python -m venv .venv
.venv/Scripts/pip install requests openpyxl xlrd pycountry pycountry-convert pytest   # bin/ on macOS/Linux
rm -rf pipeline/raw          # forces a fresh download
.venv/Scripts/python -m pipeline.build
.venv/Scripts/python -m pipeline.geo
.venv/Scripts/python -m pytest
```

Employment permit Excel files are read from `pipeline/raw/dete/`. Download each year's "by nationality", "by sector" and "by county" files from the Department of Enterprise [statistics page](https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/statistics/) into that folder before building.

## Tests

- `npm test`: filter and query logic, chart builders, components, and a smoke test of every page against the real data.
- `pytest`: data cleaning, country matching, and checks on the built files (totals match Eurostat, no regions counted as countries, values in people rather than thousands).
