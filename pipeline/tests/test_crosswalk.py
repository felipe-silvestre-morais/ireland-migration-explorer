import json
from pathlib import Path

import pytest

from pipeline.crosswalk import GROUPS, display_name, group_of, to_iso


@pytest.mark.parametrize("label,iso", [
    ("United Kingdom (1)", "GB"),
    ("United Kingdom of Great Britain and Northern Ireland (the)", "GB"),
    ("UK", "GB"),            # Eurostat code
    ("EL", "GR"),            # Eurostat code for Greece
    ("Czech Republic", "CZ"),
    ("Czechia", "CZ"),
    ("Türkiye", "TR"),
    ("Turkey", "TR"),
    ("Kosovo*", "XK"),
    ("Brazil", "BR"),
    ("United States of America (the)", "US"),
    ("Netherlands (the)", "NL"),
    ("Stateless", "XS"),
    ("STLS", "XS"),
    ("Unknown", "XU"),
])
def test_to_iso(label, iso):
    assert to_iso(label) == iso


@pytest.mark.parametrize("label", [
    "European Union - 27 countries (from 2020)", "Total", "EU27_2020", "Africa(1)",
    "Other EU27 (2020)", "All citizenships", "Ireland - Poland", "Multiple/Dual citizenship",
])
def test_aggregates_are_not_countries(label):
    assert to_iso(label) is None


def test_groups():
    assert group_of("PL") == "EU accession"
    assert group_of("FR") == "EU14"
    assert group_of("GB") == "UK"
    assert group_of("BR") == "Americas"
    assert group_of("NG") == "Africa"
    assert group_of("UA") == "Other Europe"
    assert group_of("XS") == "Stateless/Unknown"
    assert set(GROUPS) >= {group_of(c) for c in ["IN", "AU", "CN", "XK"]}


def test_display_name_is_friendly():
    assert display_name("GB") == "United Kingdom"
    assert display_name("XK") == "Kosovo"
    assert display_name("KR") == "South Korea"


RAW = Path(__file__).parents[1] / "raw"


@pytest.mark.skipif(not (RAW / "es_migr_acq.json").exists(), reason="no raw cache")
def test_all_eurostat_country_codes_resolve():
    d = json.loads((RAW / "es_migr_acq.json").read_text(encoding="utf-8"))
    codes = d["dimension"]["citizen"]["category"]["label"]
    unresolved = [c for c in codes if len(c) == 2 and to_iso(c) is None]
    assert unresolved == []


@pytest.mark.parametrize("label,iso", [
    ("Kosova", "XK"),
    ("Macedonia, The Former Yugoslav Republic of", "MK"),
    ("Korea (Republic of (South))", "KR"),
    ("Korea (the Republic of) South Korea", "KR"),
    ("Korea (Democratic Peoples Republic of (North))", "KP"),
    ("Trinidad & Tobago", "TT"),
    ("Myanmar (Formerly Burma)", "MM"),
    ("Libyan Arab Jamahiriya", "LY"),
    ("Paraquay", "PY"),
    ("Palestinian Territory,Occupied", "PS"),
    ("Malaysian", "MY"),
    ("Timor East", "TL"),
    ("Congo (Democratic Republic of)", "CD"),
    ("Western Samoa", "WS"),
    ("Latvia (Alien)", "LV"),
    ("Estonia (alien)", "EE"),
    ("Iran (Islamic Republic of)", "IR"),
    ("Moldova (the Republic of)", "MD"),
    ("Russian Federation (the)", "RU"),
    ("Taiwan (Province of China)", "TW"),
    ("Venezuela (Bolivarian Republic of)", "VE"),
    ("Philippines (the)", "PH"),
    ("No citizenship", "XS"),
])
def test_source_spellings(label, iso):
    assert to_iso(label) == iso


@pytest.mark.parametrize("label", ["Any country not listed elsewhere", "(Not Categorized)",
                                   "Other Asia(1)", "Citizenship not stated", "No Country Entered"])
def test_more_aggregates(label):
    assert to_iso(label) is None
