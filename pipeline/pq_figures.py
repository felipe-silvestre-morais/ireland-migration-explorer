"""Official citizenship process figures from Dáil written answers by the Minister for Justice.

Each figure is typed in from an answer and checked by tests against the answer's official XML
(downloaded from the Oireachtas open data service). Where answers disagree, the most recent one is used.
"""
import re
import defusedxml.ElementTree as ET

from .sources import fetch_file

AKN = "https://data.oireachtas.ie/akn/ie/debateRecord/dail/{date}/writtens/mul@/{sect}.xml"

# key: (date, debate section, question number shown on oireachtas.ie)
ANSWERS = {
    "2026-11-24": ("2026-11-24", "dbsect_73", 102),
    "2026-11-03": ("2026-11-03", "dbsect_953", 1270),
    "2026-09-16": ("2026-09-16", "dbsect_601", 891),
    "2026-11-26": ("2026-11-26", "dbsect_299", 307),
    "2026-12-01": ("2026-12-01", "dbsect_528", 700),
    "2026-09-16b": ("2026-09-16", "dbsect_599", 888),
    "2026-09-07": ("2026-09-07", "dbsect_1774", 2397),
}


def answer_url(key: str) -> str:
    date, _sect, q = ANSWERS[key]
    return f"https://www.oireachtas.ie/en/debates/question/{date}/{q}/"


def answer_text(key: str) -> str:
    date, sect, _q = ANSWERS[key]
    path = fetch_file(AKN.format(date=date, sect=sect), f"pq_{date}_{sect}.xml")
    text = " ".join(ET.parse(path).getroot().itertext())
    return re.sub(r"\s+", " ", text)


def _f(dataset, year, measure, value, answer):
    return {"dataset": dataset, "year": year, "measure": measure, "value": value, "answer": answer}


FIGURES = [
    # Applications received, certificates issued, refused: 2021-2025 (answer of 24 Nov 2026)
    *[_f("cit_process", y, "Applications received", v, "2026-11-24") for y, v in
      [(2021, 11_948), (2022, 17_191), (2023, 22_693), (2024, 32_558), (2025, 41_511)]],
    *[_f("cit_process", y, "Certificates issued", v, "2026-11-24") for y, v in
      [(2021, 9_766), (2022, 13_595), (2023, 18_265), (2024, 24_068), (2025, 31_337)]],
    *[_f("cit_process", y, "Refused", v, "2026-11-24") for y, v in
      [(2021, 696), (2022, 404), (2023, 129), (2024, 187), (2025, 377)]],
    # 2018-2020 (answer of 3 Nov 2026)
    *[_f("cit_process", y, "Applications received", v, "2026-11-03") for y, v in [(2018, 12_869), (2019, 12_308), (2020, 10_807)]],
    *[_f("cit_process", y, "Certificates issued", v, "2026-11-03") for y, v in [(2018, 8_208), (2019, 5_778), (2020, 5_465)]],
    # Refusals 2016-2020 (answer of 16 Sep 2026)
    *[_f("cit_process", y, "Refused", v, "2026-09-16") for y, v in
      [(2016, 488), (2017, 522), (2018, 1_252), (2019, 50), (2020, 8)]],
    # Median processing time in months (answer of 3 Nov 2026)
    *[_f("cit_median", y, "Median processing time (months)", v, "2026-11-03") for y, v in
      [(2018, 8), (2019, 10), (2020, 12), (2021, 24), (2022, 19), (2023, 15), (2024, 8), (2025, 7)]],
    # Applications on hand on 1 November 2026, by time in the system (answers of 3 Nov and 1 Dec 2026)
    *[_f("cit_backlog", 2026, m, v, "2026-11-03") for m, v in
      [("Under 1 year", 44_151), ("1–2 years", 12_224), ("2–3 years", 2_039), ("3–4 years", 1_119), ("Over 4 years", 1_858)]],
    # Citizenship granted to people previously granted international protection (answer of 26 Nov 2026)
    *[_f("cit_refugees", y, "Previously granted international protection", v, "2026-11-26") for y, v in
      [(2011, 1_130), (2012, 1_053), (2013, 1_147), (2014, 550), (2015, 315), (2016, 256), (2017, 114), (2018, 51),
       (2019, 77), (2020, 138), (2021, 436), (2022, 1_180), (2023, 1_511), (2024, 1_496), (2025, 1_179)]],
]

# Facts quoted in the text of the site, also checked against their answers.
FACTS = [
    {"text": "61,391", "answer": "2026-12-01"},
    *[{"text": t, "answer": "2026-11-24"} for t in ("37,462", "12,317", "756")],
    {"text": "1,005", "answer": "2026-11-26"},
    {"text": "81 staff", "answer": "2026-09-07"},
    *[{"text": t, "answer": "2026-09-07"} for t in ("27,032",)],
    {"text": "Proficiency in either English or Irish does not form part of the current statutory criteria", "answer": "2026-09-16b"},
    {"text": "almost all nationalities listed are 'less than 10'", "answer": "2026-09-16"},
    {"text": "does not collate statistics on the number of applicants who had reckonable residence in excess of the statutory minimum",
     "answer": "2026-09-16b"},
]
