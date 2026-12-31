"""One region: its box, origin and coordinate conversion. The phone has the same maths in voices/src/geo.ts."""
import math, os
RELEASE = '2026-12-16.0'
BOX = (144.517, -37.367, 144.541, -37.346)
ORIGIN = (144.527454, -37.357017)          # Woodend Memorial Clock Tower
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DATA = os.path.join(ROOT, 'data', 'voices')
OUT = os.path.join(ROOT, 'voices', 'world')
A = 6378137.0; E2 = 6.69437999014e-3
def ecef(lng, lat):
    p, l = math.radians(lat), math.radians(lng)
    n = A / math.sqrt(1 - E2 * math.sin(p) ** 2)
    return n * math.cos(p) * math.cos(l), n * math.cos(p) * math.sin(l), n * (1 - E2) * math.sin(p)
_o = ecef(*ORIGIN); _p, _l = math.radians(ORIGIN[1]), math.radians(ORIGIN[0])
def enu(lng, lat):
    """Longitude and latitude to metres east and north of the origin."""
    x, y, z = (a - b for a, b in zip(ecef(lng, lat), _o))
    return (-math.sin(_l) * x + math.cos(_l) * y,
            -math.sin(_p) * math.cos(_l) * x - math.sin(_p) * math.sin(_l) * y + math.cos(_p) * z)
def tile(lng, lat, z=16):
    n = 2 ** z
    return int((lng + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
def tile_corner(x, y, z=16):
    n = 2 ** z
    return x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
