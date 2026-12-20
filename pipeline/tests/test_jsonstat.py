import json
from pathlib import Path

from pipeline.jsonstat import jsonstat_rows

FIX = json.loads((Path(__file__).parent / "fixtures" / "mini.json").read_text())


def test_sparse_values_expand_to_every_cell():
    rows = jsonstat_rows(FIX)
    assert len(rows) == 4


def test_missing_cell_is_none_not_zero():
    rows = jsonstat_rows(FIX)
    cell = next(r for r in rows if r["sex_code"] == "F" and r["time"] == "2020")
    assert cell["value"] is None


def test_labels_and_codes():
    rows = jsonstat_rows(FIX)
    assert rows[0] == {"sex": "Males", "sex_code": "M", "time": "2020", "time_code": "2020", "value": 10}
    assert rows[3]["value"] == 13


def test_dense_list_values_and_list_index():
    d = dict(FIX, value=[1, None, 3, 4])
    d.pop("status")
    assert [r["value"] for r in jsonstat_rows(d)] == [1, None, 3, 4]


def test_flagged_value_becomes_none():
    d = dict(FIX, value={"0": 10, "1": 11, "2": 0, "3": 13}, status={"2": "c"})
    assert jsonstat_rows(d)[2]["value"] is None


def test_low_reliability_flag_keeps_value():
    d = dict(FIX, value={"0": 10, "1": 11, "2": 7, "3": 13}, status={"2": "u"})
    assert jsonstat_rows(d)[2]["value"] == 7
