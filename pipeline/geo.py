"""Simplify the OSi county boundaries and Natural Earth countries for the web.

Usage: python -m pipeline.geo
"""
import json
import math
from pathlib import Path

from .sources import RAW, fetch_file

OUT = Path(__file__).parents[1] / "public" / "geo"
OSI = "https://data-osi.opendata.arcgis.com/api/download/v1/items/7ef9c5102d61424295e98505a00251ea/geojson?layers=0"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"


def _dp(pts, tol):
    """Douglas-Peucker line simplification."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = (dx * dx + dy * dy) ** 0.5 or 1e-12
    best, idx = 0.0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / norm
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return _dp(pts[: idx + 1], tol)[:-1] + _dp(pts[idx:], tol)


def _ring(ring, tol, nd, proj=None):
    pts = [tuple(p[:2]) for p in ring]
    if proj:
        pts = [proj(x, y) for x, y in pts]
    if len(pts) > 3 and pts[0] == pts[-1]:
        # A closed ring has no baseline: split at the point farthest from the start.
        far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
        pts = _dp(pts[: far + 1], tol)[:-1] + _dp(pts[far:], tol)
    else:
        pts = _dp(pts, tol)
    out = []
    for x, y in pts:
        q = [round(x, nd), round(y, nd)]
        if not out or out[-1] != q:
            out.append(q)
    return out if len(out) >= 4 else None


def itm_to_wgs84(e: float, n: float) -> tuple[float, float]:
    """Irish Transverse Mercator (EPSG:2157, GRS80) to (lon, lat) in degrees. Inverse TM series."""
    a, f = 6378137.0, 1 / 298.257222101
    k0, lat0, lon0, fe, fn = 0.99982, math.radians(53.5), math.radians(-8.0), 600000.0, 750000.0
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)

    def merid(phi):
        return a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
                    - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * phi)
                    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * phi)
                    - (35 * e2 ** 3 / 3072) * math.sin(6 * phi))

    m = merid(lat0) + (n - fn) / k0
    mu = m / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    phi1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu)
            + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
            + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    c1 = ep2 * math.cos(phi1) ** 2
    t1 = math.tan(phi1) ** 2
    n1 = a / math.sqrt(1 - e2 * math.sin(phi1) ** 2)
    r1 = a * (1 - e2) / (1 - e2 * math.sin(phi1) ** 2) ** 1.5
    d = (e - fe) / (n1 * k0)
    lat = phi1 - (n1 * math.tan(phi1) / r1) * (d ** 2 / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * ep2) * d ** 4 / 24
                                              + (61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * ep2 - 3 * c1 ** 2) * d ** 6 / 720)
    lon = lon0 + (d - (1 + 2 * t1 + c1) * d ** 3 / 6
                  + (5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * ep2 + 24 * t1 ** 2) * d ** 5 / 120) / math.cos(phi1)
    return math.degrees(lon), math.degrees(lat)


def simplify(geom, tol, nd, proj=None):
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    out = []
    for poly in polys:
        rings = [r for r in (_ring(r, tol, nd, proj) for r in poly) if r]
        if rings:
            out.append(rings)
    return {"type": "MultiPolygon", "coordinates": out}


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    src = json.loads(fetch_file(OSI, "osi_counties.geojson").read_text(encoding="utf-8"))
    feats = []
    for f in src["features"]:
        name = f["properties"]["ENGLISH"].title()
        feats.append({"type": "Feature", "properties": {"name": name}, "geometry": simplify(f["geometry"], 0.004, 3, itm_to_wgs84)})
    (OUT / "ireland-counties.json").write_text(json.dumps({"type": "FeatureCollection", "features": feats},
                                                          separators=(",", ":")), encoding="utf-8")

    src = json.loads(fetch_file(NE, "ne_110m_countries.geojson").read_text(encoding="utf-8"))
    feats = []
    for f in src["features"]:
        p = f["properties"]
        iso = p["ISO_A2_EH"] if p["ISO_A2_EH"] != "-99" else p["ISO_A2"]
        if iso in ("-99", "AQ"):
            continue
        feats.append({"type": "Feature", "properties": {"iso2": iso, "name": p["NAME"]}, "geometry": simplify(f["geometry"], 0.05, 2)})
    (OUT / "world.json").write_text(json.dumps({"type": "FeatureCollection", "features": feats},
                                               separators=(",", ":")), encoding="utf-8")
    for p in OUT.glob("*.json"):
        print(p.name, p.stat().st_size)


if __name__ == "__main__":
    build()
