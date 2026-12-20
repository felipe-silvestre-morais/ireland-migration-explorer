"""Turn a JSON-stat 2.0 dataset into one dict per cell."""
from itertools import product

# Flags meaning "no usable number" (Eurostat: not available, confidential). "u" (low reliability) keeps its value.
NULL_FLAGS = {":", "c"}


def _codes(category: dict) -> list[str]:
    index = category["index"]
    if isinstance(index, list):
        return list(index)
    return [code for code, _ in sorted(index.items(), key=lambda kv: kv[1])]


def _lookup(container, i: int):
    if container is None:
        return None
    if isinstance(container, list):
        return container[i] if i < len(container) else None
    return container.get(str(i))


def jsonstat_rows(d: dict) -> list[dict]:
    dims = d["id"]
    codes = [_codes(d["dimension"][k]["category"]) for k in dims]
    labels = [d["dimension"][k]["category"].get("label", {}) for k in dims]
    values, status = d.get("value"), d.get("status")
    if isinstance(status, str):
        status = None
    rows = []
    for i, combo in enumerate(product(*codes)):
        row = {}
        for k, code, lab in zip(dims, combo, labels):
            row[k] = lab.get(code, code)
            row[f"{k}_code"] = code
        value = _lookup(values, i)
        flag = _lookup(status, i)
        if flag is not None and str(flag).strip().lower() in NULL_FLAGS:
            value = None
        row["value"] = value
        rows.append(row)
    return rows
