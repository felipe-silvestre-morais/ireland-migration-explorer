"""Employment permits issued (Dept. of Enterprise yearly Excel files)."""
import re
from pathlib import Path

import openpyxl
import xlrd

PRIORITY = ["grand total", "total", "issued"]
SKIP = re.compile(r"total|no county|not entered|no sector|unknown|jan - dec|not categori|^\s*$", re.I)


def _rows(path: Path) -> list[list]:
    if path.suffix == ".xls":
        sheet = xlrd.open_workbook(path).sheet_by_index(0)
        return [sheet.row_values(i) for i in range(sheet.nrows)]
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    return [list(r) for r in wb.worksheets[0].iter_rows(values_only=True)]


def _num(v):
    if v in (None, ""):
        return 0
    try:
        return int(round(float(v)))
    except (TypeError, ValueError):
        return None


def read_total(path: Path) -> int | None:
    """The year total the file states (first total row under the header), if any."""
    return _parse(path)[1]


def file_ok(path: Path, tolerance: float = 0.01) -> bool:
    """Categories add up to the stated year total (some files have shifted rows)."""
    rows, total = _parse(path)
    return not total or abs(sum(v for _, v in rows) - total) <= tolerance * total


def read_issued(path: Path) -> list[tuple[str, int]]:
    """Return (label, permits issued) for each category row, excluding totals."""
    return _parse(path)[0]


def _parse(path: Path) -> tuple[list[tuple[str, int]], int | None]:
    rows = _rows(path)
    header_i, value_col = None, None
    for i, r in enumerate(rows[:10]):
        heads = [str(c).strip().lower() if c is not None else "" for c in r]
        for want in PRIORITY:
            if want in heads:
                header_i, value_col = i, heads.index(want)
                break
        if header_i is not None:
            break
    if header_i is None:
        raise ValueError(f"no Issued/Total column in {path.name}")
    body = rows[header_i + 1:]
    label_col = max(range(value_col), key=lambda c: sum(isinstance(r[c], str) and r[c].strip() != "" for r in body if c < len(r)))
    out, total = [], None
    for r in body:
        lab = r[label_col] if label_col < len(r) else None
        if total is None and value_col < len(r) and _num(r[value_col]) and (
                not isinstance(lab, str) or re.search(r"grand total|jan - dec", lab, re.I)):
            total = _num(r[value_col])
        if not isinstance(lab, str):
            continue
        label = lab.strip()
        if SKIP.search(label):
            continue
        v = _num(r[value_col]) if value_col < len(r) else None
        if v is not None:
            out.append((label, v))
    return out, total
