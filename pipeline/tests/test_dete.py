from pathlib import Path

import pytest

from pipeline.datasets.work_permits import read_issued

D = Path(__file__).parents[1] / "raw" / "dete"
pytestmark = pytest.mark.skipif(not D.exists(), reason="no raw cache")


def test_2024_nationality_sums_to_grand_total():
    rows = read_issued(D / "permits-by-nationality-2024.xlsx")
    assert sum(v for _, v in rows) == 39390
    assert all("total" not in k.lower() for k, _ in rows)


def test_2009_xls_uses_issued_column():
    rows = dict(read_issued(D / "permits-issued-by-nationality-2009.xls"))
    assert rows["Australia"] == 193


def test_2016_uses_total_column():
    rows = dict(read_issued(D / "permits-issued-by-nationality-2016.xlsx"))
    assert rows["Argentina"] == 37


def test_2024_sector_uses_grand_total_not_january():
    rows = dict(read_issued(D / "permits-by-sector-2024.xlsx"))
    assert rows["A - Agriculture, Forestry & Fishing"] == 3625


def test_county_skips_no_county():
    rows = dict(read_issued(D / "permits-by-county-2024.xlsx"))
    assert rows["Cork"] == 3293 and "No County Entered" not in rows


def test_2019_year_total_row_not_counted_as_category():
    rows = read_issued(D / "permits-by-sector-2019.xlsx")
    assert "Jan - Dec" not in dict(rows)
    assert abs(sum(v for _, v in rows) - 16383) <= 16  # monthly sums differ slightly from the stated year total
