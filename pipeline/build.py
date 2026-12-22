"""Build every dataset into public/data/<id>.json.

Usage: python -m pipeline.build [ids...]
"""
import json
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

import pycountry

from .crosswalk import display_name, group_of, to_iso
from .datasets.work_permits import file_ok, read_issued

sector_years_ok = file_ok
from .jsonstat import jsonstat_rows
from .sources import RAW, fetch_cso, fetch_eurostat

OUT = Path(__file__).parents[1] / "public" / "data"
DOWNLOADED = date.today().isoformat()


def fetched_on(pattern: str) -> str:
    """Date the cached source files matching `pattern` were downloaded (earliest), not the build date."""
    files = list(RAW.glob(pattern))
    if not files:
        return DOWNLOADED
    return date.fromtimestamp(min(f.stat().st_mtime for f in files)).isoformat()
FIRST_YEAR = 2005
NO_AGE = "Not broken down"
ES_U_NOTE = "Eurostat flags many of Ireland's permit figures as having low reliability."

CSO_LICENCE = "CC BY 4.0, Central Statistics Office"
ES_LICENCE = "Reuse permitted with attribution, © European Union, Eurostat"
DETE_LICENCE = "PSI General Licence / CC BY 4.0, Department of Enterprise, Tourism and Employment"


def cso_source(code: str, name: str) -> dict:
    return {"name": f"CSO {code}: {name}", "licence": CSO_LICENCE, "downloaded": fetched_on(f"cso_{code}.json"),
            "url": f"https://data.cso.ie/table/{code}"}


def es_source(code: str, name: str) -> dict:
    return {"name": f"Eurostat {code}: {name}", "licence": ES_LICENCE, "downloaded": fetched_on(f"es_{code}*.json"),
            "url": f"https://ec.europa.eu/eurostat/databrowser/view/{code}/default/table"}


# ---------- small helpers ----------

def sex_code(label: str) -> str | None:
    l = label.lower()
    if l.startswith(("both", "total", "all")):
        return None  # totals are derived in the app
    if l.startswith("female"):
        return "F"
    if l.startswith("male"):
        return "M"
    if l.startswith("unknown"):
        return "U"
    return None


def age_band(label: str) -> str | None:
    """'25 - 44 years' -> '25-44', 'From 5 to 9 years' -> '5-9', '65 years and over' -> '65+'."""
    l = label.lower()
    if l in ("total", "all ages") or l.startswith("less than 15") or "15 to 64" in l or l.startswith("less than 18"):
        return None
    if l == "unknown":
        return "Unknown"
    m = re.match(r"less than (\d+)", l)
    if m:
        return f"0-{int(m.group(1)) - 1}"
    m = re.match(r"(\d+) years (and|or) over", l)
    if m:
        return f"{m.group(1)}+"
    m = re.search(r"(\d+)\s*(?:-|to)\s*(\d+)", l)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    return None


def dim_by_label(rows: list[dict], d: dict) -> list[dict]:
    """Re-key jsonstat rows by lowercase dimension label (CSO ids are opaque codes)."""
    names = {k: d["dimension"][k]["label"].lower() for k in d["id"]}
    out = []
    for r in rows:
        out.append({**{names[k]: r[k] for k in d["id"]}, **{names[k] + "_code": r[k + "_code"] for k in d["id"]},
                    "value": r["value"]})
    return out


def find(r: dict, *words: str) -> str:
    for k, v in r.items():
        if not k.endswith("_code") and any(w in k for w in words):
            return v
    raise KeyError(words)


def aggregate(rows):
    """Sum duplicate keys (several source categories can map to one of ours)."""
    acc: dict[tuple, float | None] = {}
    for *key, v in rows:
        key = tuple(key)
        if key not in acc:
            acc[key] = v
        elif v is not None:
            acc[key] = (acc[key] or 0) + v
    return [[*k, v] for k, v in acc.items()]


def write(id_: str, title: str, counts: str, source: dict, dims: list[str], rows: list, nat_level: str,
          group_map: dict | None = None, notes: list[str] | None = None, keep_zero: bool = False) -> dict:
    rows = [[*r[:-1], int(round(r[-1])) if isinstance(r[-1], float) else r[-1]] for r in aggregate(rows)]
    rows = [r for r in rows if r[0] >= FIRST_YEAR and r[-1] is not None and (keep_zero or r[-1] != 0)]
    rows.sort(key=lambda r: [str(x) for x in r[:-1]])
    years = [r[0] for r in rows]
    meta = {"id": id_, "title": title, "counts": counts, "source": source,
            "coverage": [min(years), max(years)], "dims": dims, "natLevel": nat_level}
    if group_map:
        meta["groupMap"] = group_map
    if notes:
        meta["notes"] = notes
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{id_}.json").write_text(json.dumps({**meta, "rows": rows}, ensure_ascii=False, separators=(",", ":")),
                                     encoding="utf-8")
    print(f"  {id_}: {len(rows)} rows, {meta['coverage']}")
    return meta


# ---------- CSO ----------

CSO_CIT_GROUP = {
    "eu14": "EU14", "eu15 to eu27": "EU accession", "united kingdom": "UK", "ireland": "IE",
    "all countries excluding ireland": "Rest of world",
}
FLOW_GROUP_MAP = {"IE": "IE", "GB": "UK", "EU14": "EU14", "EU accession": "EU accession", "*": "Rest of world"}


def cso(code):
    d = fetch_cso(code)
    return dim_by_label(jsonstat_rows(d), d)


def cso_group(label: str) -> str | None:
    l = label.lower()
    for k, v in CSO_CIT_GROUP.items():
        if l.startswith(k):
            return v
    return None


def thousands(v):
    """CSO migration estimates are published in thousands."""
    return None if v is None else int(round(v * 1000))


def flow_name(label: str) -> str | None:
    l = label.lower()
    if l.startswith("immigrants"):
        return "Immigrants"
    if l.startswith("emigrants"):
        return "Emigrants"
    return None


def build_flows():
    out = []
    rows = []
    for r in cso("PEA03"):
        f, s, a = flow_name(find(r, "flow")), sex_code(find(r, "sex")), age_band(find(r, "age"))
        if f and s and a:
            rows.append([int(find(r, "year")), f, s, a, thousands(r["value"])])
    out.append(write("flows_age", "Migration by age and sex", "People moving to or from Ireland in each year from May to April",
                     cso_source("PEA03", "Estimated Migration by Age Group, Sex"), ["year", "flow", "sex", "age"], rows, "none"))

    rows = []
    for code, flow in (("PEA24", "Immigrants"), ("PEA23", "Emigrants")):
        for r in cso(code):
            g, s = cso_group(find(r, "citizenship")), sex_code(find(r, "sex"))
            if g and s:
                rows.append([int(find(r, "year")), flow, s, g, thousands(r["value"])])
    out.append(write("flows_cit", "Migration by citizenship group", "People moving to or from Ireland in each year from May to April, by citizenship",
                     cso_source("PEA24", "Estimated Immigration by Citizenship (and PEA23 Emigration)"),
                     ["year", "flow", "sex", "nat"], rows, "group", FLOW_GROUP_MAP,
                     ["The CSO publishes migration by broad citizenship group only, not by individual country."]))

    rows = []
    for r in cso("PEA19"):
        f, s, e = flow_name(find(r, "flow")), sex_code(find(r, "sex")), find(r, "education")
        if f and s and e != "All persons":
            rows.append([int(find(r, "year")), f, s, e, thousands(r["value"])])
    out.append(write("flows_edu", "Migration by education level", "People aged 15+ moving to or from Ireland in each year from May to April",
                     cso_source("PEA19", "Estimated Migration Aged 15+ by Education Level"), ["year", "flow", "sex", "edu"], rows, "none"))
    return out


PPSN_GROUP = {"eu25 to eu28": "EU accession", "eu15 to eu25": "EU accession", "eu15 excluding": "EU14",
              "uk": "UK", "american": "US", "other nationalities": "Rest of world"}


def build_ppsn():
    out = []
    d = fetch_cso("FNA10")
    rows = []
    for r in dim_by_label(jsonstat_rows(d), d):
        iso = to_iso(r["country_code"])
        if iso:
            rows.append([int(find(r, "year")), iso, r["value"]])
    out.append(write("ppsn_country", "New PPS numbers for foreign nationals", "PPS numbers issued to non-Irish nationals (a proxy for new arrivals who work, study or use public services)",
                     cso_source("FNA10", "PPSN Allocations to Foreign Nationals by Country"), ["year", "nat"], rows, "country",
                     notes=["A PPS number is needed to work or use public services, so it approximates new arrivals; not everyone who gets one stays."]))

    rows = []
    for r in cso("FNA06"):
        g = next((v for k, v in PPSN_GROUP.items() if find(r, "nationality").lower().startswith(k)), None)
        s, a = sex_code(find(r, "sex")), age_band(find(r, "age"))
        if g and s and a:
            rows.append([int(find(r, "year")), g, s, a, r["value"]])
    out.append(write("ppsn_demo", "New PPS numbers by age and sex", "PPS numbers issued to non-Irish nationals",
                     cso_source("FNA06", "PPSN Allocations to Foreign Nationals by Age, Sex"), ["year", "nat", "sex", "age"], rows, "group",
                     {"IE": None, "GB": "UK", "US": "US", "EU14": "EU14", "EU accession": "EU accession", "*": "Rest of world"}))
    return out


COUNTY_MERGE = {"dublin city": "Dublin", "dún laoghaire-rathdown": "Dublin", "dun laoghaire-rathdown": "Dublin",
                "fingal": "Dublin", "south dublin": "Dublin", "cork city and cork county": "Cork",
                "limerick city and county": "Limerick", "waterford city and county": "Waterford",
                "galway city": "Galway", "galway county": "Galway"}
COUNTIES = ["Carlow", "Cavan", "Clare", "Cork", "Donegal", "Dublin", "Galway", "Kerry", "Kildare", "Kilkenny", "Laois",
            "Leitrim", "Limerick", "Longford", "Louth", "Mayo", "Meath", "Monaghan", "Offaly", "Roscommon", "Sligo",
            "Tipperary", "Waterford", "Westmeath", "Wexford", "Wicklow"]


def county_name(label: str) -> str | None:
    l = label.strip().lower()
    if l in COUNTY_MERGE:
        return COUNTY_MERGE[l]
    for c in COUNTIES:
        if l == c.lower() or l.startswith(c.lower() + " "):
            return c
    return None


def residual(label: str, residuals: dict) -> str | None:
    l = re.sub(r"\(\d+\)", "", label).strip().lower()
    for k, v in residuals.items():
        if l.startswith(k):
            return v
    return None


CENSUS_RES_RESIDUALS = {"other eu27": "Other EU", "rest of europe": "Rest of Europe", "africa": "Africa",
                        "other asia": "Other Asia", "other america": "Other America", "other countries": "Other countries"}
CENSUS_OCC_RESIDUALS = {"other asia": "Other Asia", "other america": "Other America", "rest of europe": "Rest of Europe",
                        "other africa": "Other Africa", "any country not listed": "Other countries"}


def build_census():
    out = []
    rows = []
    for r in cso("F5002"):
        if not find(r, "statistic").startswith("Population"):
            continue
        lab = find(r, "citizenship")
        nat = to_iso(lab) or residual(lab, CENSUS_RES_RESIDUALS)
        a, c = age_band(find(r, "age")), county_name(find(r, "county"))
        if nat and a and c:
            rows.append([int(find(r, "census year")), nat, a, c, r["value"]])
    out.append(write("census_res", "Residents by citizenship (Census)", "People usually living in Ireland on Census night",
                     cso_source("F5002", "Population by Citizenship, Age, County"), ["year", "nat", "age", "county"], rows, "mixed",
                     {"EU14": "Other EU", "EU accession": "Other EU", "Other Europe": "Rest of Europe", "Africa": "Africa",
                      "Asia": "Other Asia", "Americas": "Other America", "*": "Other countries"},
                     ["Census years only: 2011, 2016 and 2022. Smaller countries are grouped by the CSO.",
                      "Dublin, Cork, Galway, Limerick and Waterford local authorities are combined into counties."]))

    rows = []
    for r in cso("F7048"):
        lab = find(r, "citizenship")
        nat = "IE" if lab.startswith("Ireland - ") else to_iso(lab) or residual(lab, CENSUS_OCC_RESIDUALS)
        s, occ = sex_code(find(r, "sex")), find(r, "occupation")
        if nat and s and not occ.startswith("All"):
            rows.append([int(find(r, "year")), nat, s, occ, r["value"]])
    out.append(write("census_occ", "Workers by occupation and citizenship (Census 2022)", "People aged 15+ at work, by occupation",
                     cso_source("F7048", "Population at Work by Citizenship, Occupation, Sex"), ["year", "nat", "sex", "occ"], rows, "mixed",
                     {"Other Europe": "Rest of Europe", "EU14": "Rest of Europe", "EU accession": "Rest of Europe",
                      "Africa": "Other Africa", "Asia": "Other Asia", "Americas": "Other America", "*": "Other countries"},
                     ["Census 2022 only. People with Irish and another citizenship are counted as Irish.",
                      "People with two or more non-Irish citizenships, and those who didn't state one, are left out."]))
    return out


# ---------- Eurostat ----------

def es_rows(code, params, tag=""):
    return jsonstat_rows(fetch_eurostat(code, params, tag))


def es_iso(code: str) -> str | None:
    return to_iso(code) if len(code) == 2 or code in ("STLS", "UNK", "RNC") else None


REASONS = {"FAM": "Family", "EDUC": "Education", "EMP": "Employment", "OTH": "Other",
           "REF": "Refugee status", "SUB_PRO": "Subsidiary protection"}


def reconcile(rows: list, raw: list[dict]) -> None:
    """Eurostat rounds each cell, so age x sex cells can fall short of the published total.
    Add the difference per (year, nationality) so yearly and per-country totals match Eurostat."""
    have = defaultdict(float)
    for r in rows:
        have[(r[0], r[1])] += r[-1] or 0
    for r in raw:
        iso = es_iso(r["citizen_code"])
        if iso and r["sex_code"] == "T" and r["age_code"] == "TOTAL" and r["value"]:
            key = (int(r["time"]), iso)
            rest = r["value"] - have.get(key, 0)
            if rest > 0:
                rows.append([*key, "U", "Unknown", rest])


def build_eurostat():
    out = []
    rows = []
    for r in es_rows("migr_resfirst", {"sinceTimePeriod": "2008"}):
        iso = es_iso(r["citizen_code"])
        if iso and r["duration_code"] == "TOTAL" and r["reason_code"] in REASONS:
            rows.append([int(r["time"]), iso, REASONS[r["reason_code"]], r["value"]])
    out.append(write("permits_first", "First residence permits", "First residence permits issued to non-EU citizens, by reason",
                     es_source("migr_resfirst", "First permits by reason and citizenship"), ["year", "nat", "reason"], rows, "country",
                     notes=["Covers non-EU/EEA citizens only: EU citizens do not need a permit to live in Ireland.", ES_U_NOTE]))

    rows = []
    for r in es_rows("migr_resvalid", {"sinceTimePeriod": "2008"}):
        iso = es_iso(r["citizen_code"])
        reason = REASONS.get(r["reason_code"]) or (r["reason"] if r["reason_code"] not in ("TOTAL",) else None)
        if iso and r["duration_code"] == "TOTAL" and reason:
            rows.append([int(r["time"]), iso, reason, r["value"]])
    out.append(write("permits_valid", "All valid residence permits", "Residence permits valid on 31 December (non-EU citizens)",
                     es_source("migr_resvalid", "All valid permits by reason and citizenship"), ["year", "nat", "reason"], rows, "country", notes=[ES_U_NOTE]))

    rows, totals, banded = [], {}, defaultdict(float)
    acq = es_rows("migr_acq", {"sinceTimePeriod": "2005", "agedef": "COMPLET"})
    for r in acq:
        iso = es_iso(r["citizen_code"])
        if not iso or r["sex_code"] == "T":
            continue
        s, a = sex_code(r["sex"]), age_band(r["age"])
        key = (int(r["time"]), iso, s)
        if r["age_code"] == "TOTAL":
            totals[key] = r["value"]
        elif a and r["value"] is not None and r["age_code"] not in (
                "Y_GE85", "Y70-74", "Y75-79", "Y80-84", "Y85-89", "Y90-94", "Y95-99", "Y_GE100", "Y65-69"):
            rows.append([*key, a, r["value"]])
            banded[key] += r["value"]
    # Where age bands don't add up to the total, keep the rest so totals stay right.
    for key, total in totals.items():
        rest = (total or 0) - banded.get(key, 0)
        if rest > 0:
            rows.append([*key, NO_AGE if not banded.get(key) else "Unknown", rest])
    # Anything still missing (e.g. 2005-2007 have no sex split) is kept as sex/age unknown.
    reconcile(rows, acq)
    out.append(write("citizenship", "Citizenships granted", "People granted Irish citizenship (naturalisation and other routes), by former citizenship",
                     es_source("migr_acq", "Acquisition of citizenship by age, sex and former citizenship"), ["year", "nat", "sex", "age"], rows, "country",
                     notes=["Eurostat has no age breakdown for Ireland in 2005–2007 and 2009–2012, and no sex breakdown in 2005–2007; those figures are left out when you filter by age or sex.",
                            "Where age and sex detail doesn't add up to the published total (Eurostat rounds small figures), the difference is shown as unknown.",
                            "The large rise in 2011–2012 reflects a faster processing system and citizenship ceremonies introduced in 2011."]))

    rows = []
    asy = es_rows("migr_asyappctza", {"sinceTimePeriod": "2008", "applicant": "FRST"})
    for r in asy:
        iso = es_iso(r["citizen_code"])
        s, a = sex_code(r["sex"]), age_band(r["age"])
        if iso and s and a and r["age_code"] != "Y_LT18":
            rows.append([int(r["time"]), iso, s, a, r["value"]])
    reconcile(rows, asy)
    out.append(write("asylum", "First-time asylum applicants", "People applying for international protection for the first time",
                     es_source("migr_asyappctza", "Asylum applicants by citizenship, age and sex"), ["year", "nat", "sex", "age"], rows, "country",
                     notes=["Eurostat rounds figures to the nearest 5. Where age and sex detail doesn't add up to the published total, the difference is shown as unknown age and sex."]))
    return out


# ---------- Employment permits ----------

def sector_name(label: str, year: int) -> str:
    l = re.sub(r"\s+", " ", label).strip()
    m = re.match(r"([A-Z]) ?- ?(.*)", l)
    if not m:
        return l  # pre-2020 classification
    letter, rest = m.groups()
    if letter == "C":
        for kw, name in (("chemical", "Chemicals & pharmaceuticals"), ("computer", "Computers & electronics"),
                         ("food", "Food, drink & tobacco"), ("medical", "Medical devices")):
            if kw in rest.lower():
                return f"C · Manufacturing: {name}"
        return "C · Manufacturing: other"
    names = {"A": "Agriculture, forestry & fishing", "B": "Mining & quarrying", "D": "Energy supply",
             "E": "Water & waste", "F": "Construction", "G": "Wholesale & retail", "H": "Transport & storage",
             "I": "Accommodation & food", "J": "Information & communication", "K": "Finance & insurance",
             "L": "Real estate", "M": "Professional, scientific & technical", "N": "Administrative & support",
             "O": "Public administration", "P": "Education", "Q": "Health & social work",
             "R": "Arts & recreation", "S": "Other services", "T": "Domestic work"}
    return f"{letter} · {names.get(letter, rest)}"


def build_work():
    files = sorted((RAW / "dete").iterdir())
    by_kind = defaultdict(list)
    skipped_sector: list[int] = []
    for f in files:
        year = int(re.search(r"(20\d\d)", f.name).group(1))
        if year >= 2026:
            continue  # partial year
        kind = "nat" if "national" in f.name else "sector" if "sector" in f.name else "county"
        if kind == "sector" and not file_ok(f):
            skipped_sector.append(year)
            continue
        for label, v in read_issued(f):
            if kind == "nat":
                iso = to_iso(label)
                if iso:
                    by_kind[kind].append([year, iso, v])
            elif kind == "sector":
                if label.lower() not in ("economic sector",):
                    by_kind[kind].append([year, sector_name(label, year), v])
            else:
                c = county_name(label)
                if c:
                    by_kind[kind].append([year, c, v])
    src = {"name": "Department of Enterprise, Tourism and Employment: Employment permit statistics", "licence": DETE_LICENCE,
           "downloaded": fetched_on("dete/*"), "url": "https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/statistics/"}
    gap = "No breakdown files are published for 2013."
    return [
        write("work_nat", "Employment permits by nationality", "Employment permits issued (new and renewals)", src, ["year", "nat"],
              by_kind["nat"], "country", notes=[gap, "EU/EEA citizens don't need an employment permit."]),
        write("work_sector", "Employment permits by sector", "Employment permits issued (new and renewals)", src, ["year", "sector"],
              by_kind["sector"], "none", notes=[gap, "Sector categories changed in 2020 (to the NACE classification), so sectors before and after 2020 aren't directly comparable."]
              + ([f"Left out because the published sector table doesn't add up to its own total: {', '.join(map(str, sorted(set(skipped_sector))))}."] if skipped_sector else [])),
        write("work_county", "Employment permits by county", "Employment permits issued, by employer's county", src, ["year", "county"],
              by_kind["county"], "none", notes=[gap, "Permits for employers outside the State or with no county are left out."]),
    ]


# ---------- main ----------

# ---------- Europe comparison and extra Ireland data ----------

def es_geo(code: str) -> str | None:
    """Eurostat reporting country -> ISO2 ('EU27' for the EU average); other aggregates dropped."""
    if code == "EU27_2020":
        return "EU27"
    return to_iso(code) if len(code) == 2 else None


EU_NOTE = "Eurostat figures as reported by each country. The UK stopped reporting after leaving the EU."


def build_europe():
    acq, pop, tot = {}, {}, {}
    for r in es_rows("migr_acq", {"geo": None, "citizen": "TOTAL", "agedef": "COMPLET", "age": "TOTAL", "sex": "T"}, "_eu"):
        g = es_geo(r["geo_code"])
        if g and r["value"]:
            acq[(int(r["time"]), g)] = r["value"]
    for r in es_rows("migr_pop1ctz", {"geo": None, "citizen": ["FOR_STLS", "TOTAL"], "age": "TOTAL", "sex": "T"}, "_eu"):
        g = es_geo(r["geo_code"])
        if g and r["value"]:
            (pop if r["citizen_code"] == "FOR_STLS" else tot)[(int(r["time"]), g)] = r["value"]
    rate = [[y, g, 1000 * v / pop[(y, g)]] for (y, g), v in acq.items() if pop.get((y, g))]
    share = [[y, g, 1000 * v / tot[(y, g)]] for (y, g), v in pop.items() if tot.get((y, g))]
    src_acq = es_source("migr_acq", "Acquisition of citizenship by age, sex and former citizenship")
    src_pop = es_source("migr_pop1ctz", "Population on 1 January by citizenship")
    both = {**src_acq, "name": src_acq["name"] + "; " + src_pop["name"]}
    return [
        write("eu_natrate", "Naturalisation rate across Europe", "Citizenships granted per 1,000 non-citizen residents",
              both, ["year", "geo"], rate, "none",
              notes=["Citizenships granted during the year divided by the number of residents who were not citizens on 1 January of that year.",
                     "A common measure of how often settled residents become citizens; it doesn't show how long people waited.",
                     "Eurostat's EU average (27 countries) starts in 2014.", EU_NOTE]),
        write("eu_acq", "Citizenships granted across Europe", "Citizenships granted each year", src_acq, ["year", "geo"],
              [[y, g, v] for (y, g), v in acq.items()], "none", notes=[EU_NOTE]),
        write("eu_noncit", "Non-citizen residents across Europe", "Residents who are not citizens, per 1,000 residents (1 January)",
              src_pop, ["year", "geo"], share, "none", notes=[EU_NOTE]),
    ]


DECISIONS = {"POS_RFG": "Refugee status", "POS_SPROT": "Subsidiary protection", "POS_HUM": "Humanitarian status", "NEG": "Refused"}


def build_protection():
    rows, totals, have = [], {}, defaultdict(float)
    for r in es_rows("migr_asydcfsta", {"sinceTimePeriod": "2008", "sex": "T", "age": "TOTAL", "decision": list(DECISIONS)}):
        if not r["value"]:
            continue
        key = (int(r["time"]), DECISIONS[r["decision_code"]])
        if r["citizen_code"] == "TOTAL":
            totals[key] = r["value"]
        elif iso := es_iso(r["citizen_code"]):
            rows.append([key[0], iso, key[1], r["value"]])
            have[key] += r["value"]
    # Eurostat rounds each nationality's figure; keep the difference so yearly totals match.
    for (y, dec), t in totals.items():
        if t - have[(y, dec)] > 0:
            rows.append([y, "XU", dec, t - have[(y, dec)]])
    out = [write("asylum_decisions", "Asylum decisions", "First-instance decisions on asylum applications",
                 es_source("migr_asydcfsta", "First instance decisions on applications by citizenship, age and sex"),
                 ["year", "nat", "decision"], rows, "country",
                 notes=["First-instance decisions only: appeals and later decisions aren't included.",
                        "Eurostat rounds figures to the nearest 5; the difference between nationalities and the published total is shown as unknown nationality.",
                        "People granted refugee status can apply for citizenship after three years' residence, rather than five."])]
    last = {}
    for r in es_rows("migr_asytpsm", {"sex": "T", "age": "TOTAL"}):
        iso = es_iso(r["citizen_code"])
        if iso and r["value"] is not None:
            y, m = map(int, r["time"].split("-"))
            if (y, iso) not in last or m > last[(y, iso)][0]:
                last[(y, iso)] = (m, r["value"])
    latest = max(last.values(), key=lambda v: v[0])
    cur_year = max(y for y, _ in last)
    cur_month = max(m for (y, _), (m, _v) in last.items() if y == cur_year)
    month = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][cur_month - 1]
    out.append(write("temp_protection", "Temporary protection", "People under temporary protection at the end of the year",
                     es_source("migr_asytpsm", "Beneficiaries of temporary protection at the end of the month by citizenship"),
                     ["year", "nat"], [[y, iso, v] for (y, iso), (_m, v) in last.items()], "country",
                     notes=[f"End-of-year figures; for {cur_year}, the latest month available ({month}).",
                            "Temporary protection began in March 2022 for people fleeing the war in Ukraine.",
                            "Under the proposed citizenship bill, time spent under temporary protection would not count towards naturalisation."]))
    return out


CIT_GROUPS = {"NAT": "Nationals", "EU27_2020_FOR": "Other EU citizens", "NEU27_2020_FOR": "Non-EU citizens"}
OUTCOME_NOTE = ("'Nationals' means each country's own citizens: Irish citizens for Ireland. Survey-based estimates, "
                "rounded to whole percentages; small groups can move a lot from year to year.")


def build_integration():
    out = []
    born, tot, noncit = {}, {}, {}
    for r in es_rows("migr_pop3ctb", {"geo": None, "c_birth": ["FOR", "TOTAL"], "age": "TOTAL", "sex": "T"}, "_eu"):
        g = es_geo(r["geo_code"])
        if g and r["value"]:
            (born if r["c_birth_code"] == "FOR" else tot)[(int(r["time"]), g)] = r["value"]
    out.append(write("eu_foreignborn", "Residents born abroad across Europe", "Residents born in another country, per 1,000 residents (1 January)",
                     es_source("migr_pop3ctb", "Population on 1 January by country of birth"), ["year", "geo"],
                     [[y, g, 1000 * v / tot[(y, g)]] for (y, g), v in born.items() if tot.get((y, g))], "none", notes=[EU_NOTE]))
    for r in es_rows("migr_pop1ctz", {"geo": None, "citizen": ["FOR_STLS", "TOTAL"], "age": "TOTAL", "sex": "T"}, "_eu"):
        if r["geo_code"] == "IE" and r["citizen_code"] == "FOR_STLS" and r["value"]:
            noncit[int(r["time"])] = r["value"]
    rows = [[y, "Born abroad", v] for (y, g), v in born.items() if g == "IE"] + [[y, "Not Irish citizens", v] for y, v in noncit.items()]
    out.append(write("ie_birth_cit", "Born abroad and not Irish citizens", "Residents of Ireland on 1 January",
                     es_source("migr_pop3ctb", "Population on 1 January by country of birth; migr_pop1ctz by citizenship"), ["year", "flow"], rows, "none",
                     notes=["The gap between the two lines is roughly the number of people born abroad who are Irish citizens: by naturalisation, "
                            "by descent (for example children of Irish parents born in the UK) or from birth. It's an approximation: "
                            "a small number of people born in Ireland are not Irish citizens."]))
    specs = [("ie_employment", "lfsa_ergan", "Employment rates by citizenship", "Employment rate", "Share of people aged 20–64 in work", {"age": "Y20-64", "sex": "T"}),
             ("ie_unemployment", "lfsa_urgan", "Unemployment rates by citizenship", "Unemployment rate", "Share of the labour force aged 20–64 without work and looking for it", {"age": "Y20-64", "sex": "T"}),
             ("ie_poverty", "ilc_li31", "At-risk-of-poverty rate by group of citizenship", "At risk of poverty",
              "Share of adults (18+) living on less than 60% of the national median income", {"age": "Y_GE18", "sex": "T", "unit": "PC"})]
    for id_, code, name, title, counts, params in specs:
        rows = []
        for r in es_rows(code, {"geo": ["IE", "EU27_2020"], "citizen": list(CIT_GROUPS), **params}, "_cmp"):
            if r["value"] is not None:
                rows.append([int(r["time"]), es_geo(r["geo_code"]), CIT_GROUPS[r["citizen_code"]], r["value"]])
        out.append(write(id_, title, counts, es_source(code, name), ["year", "geo", "cit"], rows, "none", notes=[OUTCOME_NOTE]))
    return out


def build_dual():
    rows = []
    for r in cso("F7048"):
        lab = find(r, "citizenship")
        if not lab.startswith("Ireland - ") or find(r, "sex") != "Both sexes" or not find(r, "occupation").startswith("All"):
            continue
        second = lab[len("Ireland - "):]
        nat = to_iso(second) or residual(second, CENSUS_OCC_RESIDUALS)
        if nat:
            rows.append([int(find(r, "year")), nat, r["value"]])
    return [write("census_dual", "Irish dual citizens at work (Census 2022)", "People aged 15+ at work who hold Irish and another citizenship",
                  cso_source("F7048", "Population at Work by Citizenship, Occupation, Sex"), ["year", "nat"], rows, "mixed",
                  {"Other Europe": "Rest of Europe", "EU14": "Rest of Europe", "EU accession": "Rest of Europe",
                   "Africa": "Other Africa", "Asia": "Other Asia", "Americas": "Other America", "*": "Other countries"},
                  ["Census 2022. Only people at work are published by second citizenship, so this undercounts all dual citizens.",
                   "Includes people born Irish who also hold another citizenship, not only those who naturalised."])]


def build_process():
    from .pq_figures import FIGURES, answer_url
    PQ_LICENCE = "Oireachtas (Open Data) PSI Licence"

    def src(key, label):
        return {"name": f"Dáil written answer, Minister for Justice ({label})", "url": answer_url(key),
                "licence": PQ_LICENCE, "downloaded": fetched_on("pq_*.xml")}

    rows = lambda ds: [[f["year"], f["measure"], f["value"]] for f in FIGURES if f["dataset"] == ds]
    revised = "Figures are as given in the Minister's answers and 'may be subject to data cleansing': where answers differ, the most recent is used."
    return [
        write("cit_process", "Citizenship applications and decisions", "Naturalisation applications received, certificates issued and refusals each year",
              src("2026-11-24", "24 November 2026"), ["year", "measure"], rows("cit_process"), "none",
              notes=["2021–2025 from the answer of 24 November 2026; 2018–2020 applications and certificates from the answer of 3 November 2026; "
                     "2016–2020 refusals from the answer of 16 September 2026.",
                     "Certificates issued is the Department's measure of people actually granted citizenship; decisions in a year can relate to applications from earlier years.",
                     "In 2026, up to 30 October: 37,462 applications received, 12,317 certificates issued, 756 refused (part-year, so not charted).",
                     revised]),
        write("cit_median", "Citizenship processing time", "Median time to process a naturalisation application, in months",
              src("2026-11-03", "3 November 2026"), ["year", "measure"], rows("cit_median"), "none", notes=[revised]),
        write("cit_backlog", "Citizenship applications waiting", "Naturalisation applications on hand on 1 November 2026, by time in the system",
              src("2026-11-03", "3 November 2026"), ["year", "measure"], rows("cit_backlog"), "none",
              notes=["61,391 applications on 1 November 2026 (answer of 1 December 2026).", revised]),
        write("cit_refugees", "Former refugees granted citizenship", "People granted citizenship who had previously been granted international protection",
              src("2026-11-26", "26 November 2026"), ["year", "measure"], rows("cit_refugees"), "none",
              notes=["Includes adults and minors. 2026 to date: 1,005.", revised]),
    ]


BUILDERS = {"flows": build_flows, "ppsn": build_ppsn, "census": build_census, "eurostat": build_eurostat, "work": build_work, "europe": build_europe, "protection": build_protection, "integration": build_integration, "dual": build_dual, "process": build_process}


def write_countries():
    isos = set()
    for p in OUT.glob("*.json"):
        if p.name in ("manifest.json", "countries.json"):
            continue
        d = json.loads(p.read_text(encoding="utf-8"))
        if "nat" in d["dims"] and d["natLevel"] in ("country", "mixed"):
            k = d["dims"].index("nat")
            isos |= {r[k] for r in d["rows"] if len(r[k]) == 2 and r[k].isupper()}
        if "geo" in d["dims"]:
            k = d["dims"].index("geo")
            isos |= {r[k] for r in d["rows"] if len(r[k]) == 2 and r[k].isupper()}
    countries = []
    for iso in sorted(isos):
        c = pycountry.countries.get(alpha_2=iso)
        countries.append({"iso": iso, "iso3": c.alpha_3 if c else None, "name": display_name(iso), "group": group_of(iso)})
    countries.sort(key=lambda x: x["name"])
    (OUT / "countries.json").write_text(json.dumps(countries, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  countries: {len(countries)}")


def main(argv):
    wanted = argv or list(BUILDERS)
    for name in wanted:
        print(name)
        BUILDERS[name]()
    manifest = []
    for p in sorted(OUT.glob("*.json")):
        if p.name in ("manifest.json", "countries.json"):
            continue
        d = json.loads(p.read_text(encoding="utf-8"))
        d.pop("rows")
        manifest.append(d)
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    write_countries()


if __name__ == "__main__":
    main(sys.argv[1:])
