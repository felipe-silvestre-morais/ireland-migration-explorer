"""Checks on the built files in public/data (run `python -m pipeline.build` first)."""
import json
import math
from pathlib import Path

import pytest

from pipeline.crosswalk import to_iso

OUT = Path(__file__).parents[2] / "public" / "data"
ALLOWED = {"year", "nat", "sex", "age", "reason", "sector", "county", "edu", "occ", "flow", "geo", "decision", "cit", "measure"}
EXPECTED = {"flows_age", "flows_cit", "flows_edu", "ppsn_country", "ppsn_demo", "permits_first",
            "permits_valid", "citizenship", "asylum", "census_res", "census_occ", "work_nat",
            "work_sector", "work_county", "eu_natrate", "eu_acq", "eu_noncit", "asylum_decisions", "temp_protection", "eu_foreignborn", "ie_birth_cit", "ie_employment", "ie_unemployment", "ie_poverty", "census_dual", "cit_process", "cit_median", "cit_backlog", "cit_refugees"}

pytestmark = pytest.mark.skipif(not (OUT / "manifest.json").exists(), reason="not built")


def load(i):
    return json.loads((OUT / f"{i}.json").read_text(encoding="utf-8"))


def test_manifest_lists_every_dataset():
    ids = {m["id"] for m in json.loads((OUT / "manifest.json").read_text(encoding="utf-8"))}
    assert ids == EXPECTED


@pytest.mark.parametrize("i", sorted(EXPECTED))
def test_dataset_shape(i):
    d = load(i)
    assert d["dims"][0] == "year" and set(d["dims"]) <= ALLOWED
    assert d["natLevel"] in ("country", "group", "mixed", "none")
    assert d["source"]["url"].startswith("https://") and d["source"]["downloaded"]
    lo, hi = d["coverage"]
    assert 2000 <= lo <= hi <= 2026
    assert d["rows"], "no rows"
    for r in d["rows"]:
        assert len(r) == len(d["dims"]) + 1
        v = r[-1]
        assert v is None or (isinstance(v, (int, float)) and not math.isnan(v))
        assert lo <= r[0] <= hi


@pytest.mark.parametrize("i", sorted(EXPECTED))
def test_no_aggregate_counted_as_country(i):
    d = load(i)
    if "nat" not in d["dims"] or d["natLevel"] == "group":
        return
    k = d["dims"].index("nat")
    residuals = set((d.get("groupMap") or {}).values())
    for r in d["rows"]:
        assert r[k] in residuals or (len(r[k]) == 2 and r[k].isupper()), r


def test_citizenship_sum_matches_eurostat_total():
    d = load("citizenship")
    raw = json.loads((Path(__file__).parents[1] / "raw" / "es_migr_acq.json").read_text(encoding="utf-8"))
    from pipeline.jsonstat import jsonstat_rows
    totals = {int(r["time"]): r["value"] for r in jsonstat_rows(raw)
              if r["citizen_code"] == "TOTAL" and r["age_code"] == "TOTAL" and r["sex_code"] == "T"}
    for year in (2010, 2019, 2023):
        s = sum(r[-1] or 0 for r in d["rows"] if r[0] == year)
        assert abs(s - totals[year]) <= 0.01 * totals[year], (year, s, totals[year])


def test_countries_file():
    c = json.loads((OUT / "countries.json").read_text(encoding="utf-8"))
    by = {x["iso"]: x for x in c}
    assert by["BR"]["name"] == "Brazil" and by["BR"]["group"] == "Americas"


def test_total_size_under_8mb():
    assert sum(p.stat().st_size for p in OUT.glob("*.json")) < 8 * 1024 * 1024


def test_cso_migration_estimates_are_people_not_thousands():
    rows = load("flows_age")["rows"]
    total_2025 = sum(r[-1] for r in rows if r[0] == 2025 and r[1] == "Immigrants")
    assert 50_000 < total_2025 < 300_000
    assert all(isinstance(r[-1], int) for r in rows)


def _es_totals(name):
    """Per year: the sum of Eurostat's per-country totals (in 2008 these fall short of the headline total)."""
    from collections import defaultdict
    from pipeline.build import es_iso
    from pipeline.jsonstat import jsonstat_rows
    raw = json.loads((Path(__file__).parents[1] / "raw" / f"{name}.json").read_text(encoding="utf-8"))
    out = defaultdict(float)
    for r in jsonstat_rows(raw):
        if es_iso(r["citizen_code"]) and r["age_code"] == "TOTAL" and r["sex_code"] == "T" and r["value"]:
            out[int(r["time"])] += r["value"]
    return out


@pytest.mark.parametrize("ds,raw", [("asylum", "es_migr_asyappctza"), ("citizenship", "es_migr_acq")])
def test_every_year_matches_eurostat_total(ds, raw):
    totals = _es_totals(raw)
    rows = load(ds)["rows"]
    for year, total in totals.items():
        if not total or year < 2005:
            continue
        s = sum(r[-1] for r in rows if r[0] == year)
        # cells are rounded to 5 by Eurostat, so detail can slightly exceed a country's total
        assert abs(s - total) <= 0.025 * total + 5, (ds, year, s, total)


def test_census_occ_keeps_irish_dual_citizens():
    from pipeline.build import cso
    raw = cso("F7048")
    def get(lab):
        return sum(r["value"] for r in raw if r["citizenship"] == lab and r["sex"] == "Both sexes"
                   and r["intermediate occupational group"] == "All occupational groups")
    expected = get("All citizenships") - get("Multiple/Dual citizenship") - get("Citizenship not stated")
    s = sum(r[-1] for r in load("census_occ")["rows"])
    assert abs(s - expected) <= 0.001 * expected, (s, expected)


def test_ppsn_demo_has_no_fallback_for_irish():
    assert load("ppsn_demo")["groupMap"]["IE"] is None
