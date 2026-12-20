"""Map every source's nationality label or code to ISO 3166-1 alpha-2, and to a broad group.

Aggregates (totals, regions, "Other ...", dual citizenships) map to None so they are never
counted as countries. Special codes: XK Kosovo, XS stateless, XU unknown.
"""
import re
import unicodedata

import pycountry
import pycountry_convert as pcc

GROUPS = ["EU14", "EU accession", "UK", "Other Europe", "Africa", "Asia",
          "Americas", "Oceania", "Stateless/Unknown"]

EU14 = {"AT", "BE", "DK", "FI", "FR", "DE", "GR", "IT", "LU", "NL", "PT", "ES", "SE"}
EU_ACCESSION = {"CY", "CZ", "EE", "HU", "LV", "LT", "MT", "PL", "SK", "SI", "BG", "RO", "HR"}

SPECIAL = {"XK": "Kosovo", "XS": "Stateless", "XU": "Unknown", "AN": "Netherlands Antilles"}

# Source codes that differ from ISO.
CODE_FIX = {"UK": "GB", "EL": "GR", "STLS": "XS", "UNK": "XU", "RNC": "XS"}

FRIENDLY = {
    "GB": "United Kingdom", "US": "United States", "KR": "South Korea", "KP": "North Korea",
    "RU": "Russia", "IR": "Iran", "SY": "Syria", "VN": "Vietnam", "LA": "Laos", "BO": "Bolivia",
    "VE": "Venezuela", "TZ": "Tanzania", "MD": "Moldova", "CD": "DR Congo", "CG": "Congo",
    "PS": "Palestine", "TW": "Taiwan", "BN": "Brunei", "FM": "Micronesia", "CZ": "Czechia",
    "TR": "Türkiye", "CV": "Cabo Verde", "SZ": "Eswatini", "MK": "North Macedonia",
    "CI": "Côte d'Ivoire", "VA": "Vatican City", "KN": "St Kitts and Nevis", "LC": "St Lucia",
    "VC": "St Vincent and the Grenadines", "HK": "Hong Kong", "MO": "Macao",
}

ALIASES = {
    "united kingdom": "GB", "uk": "GB", "great britain": "GB", "england": "GB",
    "united states": "US", "usa": "US", "america": "US", "american": "US",
    "czech republic": "CZ", "turkey": "TR", "turkiye": "TR", "kosovo": "XK",
    "russia": "RU", "russian federation": "RU", "south korea": "KR", "korea south": "KR",
    "korea republic of": "KR", "republic of korea": "KR", "north korea": "KP",
    "iran": "IR", "syria": "SY", "vietnam": "VN", "viet nam": "VN", "laos": "LA",
    "moldova": "MD", "tanzania": "TZ", "bolivia": "BO", "venezuela": "VE",
    "democratic republic of the congo": "CD", "dr congo": "CD", "congo democratic republic": "CD",
    "congo": "CG", "republic of the congo": "CG", "palestine": "PS", "taiwan": "TW",
    "macedonia": "MK", "north macedonia": "MK", "fyrom": "MK", "ivory coast": "CI",
    "cote divoire": "CI", "cape verde": "CV", "swaziland": "SZ", "burma": "MM", "myanmar": "MM",
    "hong kong": "HK", "macau": "MO", "macao": "MO", "brunei": "BN", "vatican": "VA",
    "holy see": "VA", "stateless": "XS", "no citizenship": "XS", "unknown": "XU",
    "bosnia": "BA", "bosnia herzegovina": "BA", "micronesia": "FM", "gambia": "GM",
    "bahamas": "BS", "east timor": "TL", "timor leste": "TL", "st lucia": "LC",
    "saint lucia": "LC", "st kitts and nevis": "KN", "st vincent and the grenadines": "VC",
    "the netherlands": "NL", "holland": "NL", "philipines": "PH", "phillipines": "PH",
    "british": "GB", "irish": "IE", "brazilian": "BR", "indian": "IN", "chinese": "CN",
    "pakistani": "PK", "filipino": "PH", "nigerian": "NG", "south african": "ZA",
    "eswatini": "SZ", "cabo verde": "CV", "sao tome and principe": "ST",
    # Department of Enterprise / Census spellings
    "kosova": "XK", "macedonia former yugoslav republic of": "MK", "macedonia fyr": "MK",
    "korea republic of south": "KR", "korea republic of south korea": "KR",
    "korea democratic peoples republic of north": "KP", "trinidad tobago": "TT",
    "myanmar formerly burma": "MM", "libyan arab jamahiriya": "LY", "paraquay": "PY",
    "palestinian territory occupied": "PS", "malaysian": "MY", "timor east": "TL",
    "congo democratic republic of": "CD", "western samoa": "WS", "latvia alien": "LV",
    "estonia alien": "EE", "moldova republic of": "MD", "samoa usa": "AS",
    "british national overseas": "GB", "serbia and montenegro": "RS",
    "yugoslavia federal republic of": "RS", "tibet": "CN", "channel islands": "JE",
}

AGGREGATE_WORDS = re.compile(
    r"\b(total|all|other|others|rest of|eu\d|eu|europe|africa|asia|america|oceania|countries|"
    r"union|candidate|efta|aggregate|multiple|dual|not stated|nationalities|citizenships|"
    r"melanesia|micronesia region|polynesia|caribbean|territories|developed|soviet|yugoslavia|"
    r"czechoslovakia|serbia and montenegro|not listed|not entered|not stated|not categori\w*)\b", re.I)


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"\(\d+\)|\*", "", s)              # footnote markers: "UK (1)", "Kosovo*"
    s = re.sub(r"\((the)\)", "", s, flags=re.I)  # "Netherlands (the)"
    s = re.sub(r"[^a-z ]", " ", s.lower())
    s = re.sub(r"\bthe\b", " ", s)
    return re.sub(r"\s+", " ", s).strip()


_NAME_INDEX: dict[str, str] = {}
for c in pycountry.countries:
    for attr in ("name", "official_name", "common_name"):
        v = getattr(c, attr, None)
        if v:
            _NAME_INDEX[_norm(v)] = c.alpha_2


def to_iso(label: str) -> str | None:
    if label is None:
        return None
    raw = str(label).strip()
    if raw in CODE_FIX:
        return CODE_FIX[raw]
    if re.fullmatch(r"[A-Z]{2}", raw):
        if raw in SPECIAL or pycountry.countries.get(alpha_2=raw):
            return raw
        return None
    if re.fullmatch(r"[A-Z0-9_]+", raw):          # other source codes are aggregates
        return None
    if " - " in raw:                               # "Ireland - Poland" dual citizenship
        return None
    n = _norm(raw)
    if n in ALIASES:
        return ALIASES[n]
    if n in _NAME_INDEX:
        return _NAME_INDEX[n]
    if AGGREGATE_WORDS.search(n) or "(" in raw:
        return None
    try:
        return pycountry.countries.search_fuzzy(n)[0].alpha_2 if len(n) > 3 else None
    except LookupError:
        return None


def display_name(iso: str) -> str:
    if iso in SPECIAL:
        return SPECIAL[iso]
    if iso in FRIENDLY:
        return FRIENDLY[iso]
    c = pycountry.countries.get(alpha_2=iso)
    if c is None:
        return iso
    return getattr(c, "common_name", None) or c.name


def group_of(iso: str) -> str:
    if iso == "GB":
        return "UK"
    if iso in EU14:
        return "EU14"
    if iso in EU_ACCESSION:
        return "EU accession"
    if iso in ("XS", "XU"):
        return "Stateless/Unknown"
    if iso == "AN":
        return "Americas"
    if iso == "XK":
        return "Other Europe"
    try:
        cont = pcc.country_alpha2_to_continent_code(iso)
    except (KeyError, TypeError):
        return "Stateless/Unknown"
    return {"EU": "Other Europe", "AF": "Africa", "AS": "Asia", "NA": "Americas",
            "SA": "Americas", "OC": "Oceania", "AN": "Oceania"}.get(cont, "Stateless/Unknown")
