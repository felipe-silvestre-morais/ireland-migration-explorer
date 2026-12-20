"""Download helpers. Raw responses are cached in pipeline/raw/ so builds are reproducible."""
import json
from pathlib import Path

import requests

RAW = Path(__file__).parent / "raw"
UA = {"User-Agent": "ireland-migration-explorer/0.1 (data pipeline)"}
CSO_URL = "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/{code}/JSON-stat/2.0/en"
ES_URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{code}"


def _cached_json(path: Path, url: str, params: dict | None = None) -> dict:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    RAW.mkdir(exist_ok=True)
    r = requests.get(url, params=params, headers=UA, timeout=300)
    r.raise_for_status()
    path.write_text(r.text, encoding="utf-8")
    return r.json()


def fetch_cso(code: str) -> dict:
    return _cached_json(RAW / f"cso_{code}.json", CSO_URL.format(code=code))


def fetch_eurostat(code: str, params: dict | None = None, tag: str = "") -> dict:
    p = {"geo": "IE", "lang": "EN", **(params or {})}
    return _cached_json(RAW / f"es_{code}{tag}.json", ES_URL.format(code=code), p)


def fetch_file(url: str, name: str) -> Path:
    path = RAW / name
    if not path.exists():
        RAW.mkdir(exist_ok=True)
        r = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=300)
        r.raise_for_status()
        path.write_bytes(r.content)
    return path
