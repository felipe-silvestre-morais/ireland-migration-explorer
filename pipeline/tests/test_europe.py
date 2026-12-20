"""Europe comparison and extra Ireland datasets match their Eurostat sources."""
from collections import defaultdict

from pipeline.build import es_rows
from pipeline.tests.test_outputs import load


def _by(rows, *idx):
    out = defaultdict(float)
    for r in rows:
        out[tuple(r[i] for i in idx)] += r[-1]
    return out


def test_naturalisation_rate_is_grants_per_1000_non_citizens():
    acq = {(int(r["time"]), r["geo_code"]): r["value"] for r in es_rows("migr_acq", {"geo": None, "citizen": "TOTAL", "agedef": "COMPLET", "age": "TOTAL", "sex": "T"}, "_eu") if r["value"]}
    pop = {(int(r["time"]), r["geo_code"]): r["value"] for r in es_rows("migr_pop1ctz", {"geo": None, "citizen": ["FOR_STLS", "TOTAL"], "age": "TOTAL", "sex": "T"}, "_eu")
           if r["value"] and r["citizen_code"] == "FOR_STLS"}
    rate = {(r[0], r[1]): r[-1] for r in load("eu_natrate")["rows"]}
    assert rate[(2024, "IE")] == round(1000 * acq[(2024, "IE")] / pop[(2024, "IE")])
    assert rate[(2024, "EU27")] == round(1000 * acq[(2024, "EU27_2020")] / pop[(2024, "EU27_2020")])
    assert rate[(2024, "GR")]  # Eurostat's EL is Greece


def test_europe_datasets_use_country_codes_and_eu27_only():
    for ds in ("eu_natrate", "eu_acq", "eu_noncit"):
        keys = {r[1] for r in load(ds)["rows"]}
        assert "EU27" in keys and "IE" in keys, ds
        assert all(k == "EU27" or (len(k) == 2 and k.isupper()) for k in keys), (ds, keys)
        assert not {"EU28", "EL", "EA20"} & keys


def test_non_citizen_share_is_per_1000_residents():
    rows = {(r[0], r[1]): r[-1] for r in load("eu_noncit")["rows"]}
    assert 100 < rows[(2024, "IE")] < 250  # Ireland: roughly 13-16% of residents are not citizens


def test_asylum_decisions_add_up_to_eurostat_total():
    tot = {int(r["time"]): r["value"] for r in es_rows("migr_asydcfsta", {"citizen": "TOTAL", "sex": "T", "age": "TOTAL", "decision": "TOTAL"}, "_total") if r["value"]}
    got = _by(load("asylum_decisions")["rows"], 0)
    for y, t in tot.items():
        if y >= 2008:
            assert abs(got[(y,)] - t) <= 0.03 * t + 10, (y, got[(y,)], t)


def test_temporary_protection_is_year_end_stock_with_latest_month_for_current_year():
    d = load("temp_protection")
    years = {r[0] for r in d["rows"]}
    assert {2022, 2023, 2024, 2025, 2026} <= years
    by_year = _by(d["rows"], 0)
    assert by_year[(2025,)] > 50_000  # Ireland hosted well over 50,000 people under temporary protection
    assert any("month" in n.lower() for n in d["notes"])


def test_foreign_born_share_matches_eurostat():
    pop = {(int(r["time"]), r["geo_code"], r["c_birth_code"]): r["value"]
           for r in es_rows("migr_pop3ctb", {"geo": None, "c_birth": ["FOR", "TOTAL"], "age": "TOTAL", "sex": "T"}, "_eu") if r["value"]}
    rows = {(r[0], r[1]): r[-1] for r in load("eu_foreignborn")["rows"]}
    assert rows[(2025, "IE")] == round(1000 * pop[(2025, "IE", "FOR")] / pop[(2025, "IE", "TOTAL")])
    assert 150 < rows[(2025, "IE")] < 300


def test_ireland_born_abroad_vs_non_citizens():
    d = load("ie_birth_cit")
    groups = {r[1] for r in d["rows"]}
    assert groups == {"Born abroad", "Not Irish citizens"}
    by = {(r[0], r[1]): r[-1] for r in d["rows"]}
    assert by[(2025, "Born abroad")] > by[(2025, "Not Irish citizens")]


def test_outcomes_by_citizenship_are_percentages_for_three_groups():
    for ds in ("ie_employment", "ie_unemployment", "ie_poverty"):
        d = load(ds)
        assert {r[2] for r in d["rows"]} == {"Nationals", "Other EU citizens", "Non-EU citizens"}, ds
        assert {r[1] for r in d["rows"]} == {"IE", "EU27"}, ds
        assert all(0 <= r[-1] <= 100 for r in d["rows"]), ds


def test_census_dual_citizens_are_irish_plus_second_citizenship():
    d = load("census_dual")
    nats = {r[1] for r in d["rows"]}
    assert "GB" in nats and "US" in nats and "IE" not in nats
    assert sum(r[-1] for r in d["rows"]) > 50_000  # Irish dual citizens at work, Census 2022
