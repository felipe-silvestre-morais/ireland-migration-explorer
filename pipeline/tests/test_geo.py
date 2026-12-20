import json
from pathlib import Path

import pytest

ROOT = Path(__file__).parents[2]
GEO = ROOT / "public" / "geo"
DATA = ROOT / "public" / "data"
pytestmark = pytest.mark.skipif(not (GEO / "ireland-counties.json").exists(), reason="geo not built")

NO_SHAPE = {"XK", "XS", "XU", "AN"}


def names(path, key):
    return {f["properties"][key] for f in json.loads(path.read_text(encoding="utf-8"))["features"]}


def test_every_county_in_data_has_a_shape():
    shapes = names(GEO / "ireland-counties.json", "name")
    assert len(shapes) == 26
    for ds in ("census_res", "work_county"):
        d = json.loads((DATA / f"{ds}.json").read_text(encoding="utf-8"))
        k = d["dims"].index("county")
        assert {r[k] for r in d["rows"]} <= shapes


def test_world_covers_large_countries_and_files_are_small():
    iso = names(GEO / "world.json", "iso2")
    assert {"BR", "IN", "CN", "US", "NG", "PL", "FR", "NO"} <= iso
    for f in GEO.glob("*.json"):
        assert f.stat().st_size < 600 * 1024, f.name


def test_itm_to_wgs84_dublin_spire():
    from pipeline.geo import itm_to_wgs84
    lon, lat = itm_to_wgs84(715830, 734697)
    assert abs(lat - 53.3498) < 0.002 and abs(lon - (-6.2603)) < 0.002


def test_simplify_keeps_closed_ring():
    from pipeline.geo import simplify
    sq = {"type": "Polygon", "coordinates": [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]}
    ring = simplify(sq, 0.01, 3)["coordinates"][0][0]
    assert len(ring) == 5 and ring[0] == ring[-1]


def test_county_shapes_have_points_in_ireland():
    for f in json.loads((GEO / "ireland-counties.json").read_text(encoding="utf-8"))["features"]:
        ring = f["geometry"]["coordinates"][0][0]
        assert len(ring) >= 10, f["properties"]["name"]
        lon, lat = ring[0]
        assert -11 < lon < -5.4 and 51.3 < lat < 55.5
