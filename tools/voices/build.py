"""Turn the downloaded layers into world tiles, a walking network and places. Needs pyarrow, shapely, numpy.
Positions are whole centimetres east and north of the region origin."""
import collections, glob, hashlib, json, math, os
import numpy as np, pyarrow.parquet as pq, shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring
from region import BOX, DATA, ORIGIN, OUT, RELEASE, enu, tile, tile_corner
load = lambda n: pq.read_table(f'{DATA}/{n}.parquet').to_pylist()
def geom(row):
    g = shapely.from_wkb(row['geometry'])
    return shapely.transform(g, lambda a: np.array([enu(x, y) for x, y in a]).reshape(-1, 2))
name = lambda r: (r.get('names') or {}).get('primary') or ''
cm = lambda pts: [round(v * 100) for p in pts for v in p]
rnd = lambda *k: int(hashlib.sha1(':'.join(map(str, k)).encode()).hexdigest()[:8], 16) / 2 ** 32
polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 1]
lines = lambda g: [l for l in (g.geoms if hasattr(g, 'geoms') else [g]) if l.geom_type == 'LineString' and l.length > .3]

tiles = collections.defaultdict(lambda: dict(roads=[], areas=[], buildings=[], trees=[]))
W, S, E, N = BOX
x0, y1 = tile(W, S); x1, y0 = tile(E, N)
cells = {}
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        a, b = enu(*tile_corner(x, y + 1)), enu(*tile_corner(x + 1, y))
        cells[f'{x}_{y}'] = box(a[0], a[1], b[0], b[1])
keys = list(cells); grid = STRtree([cells[k] for k in keys])
def split(g):
    for i in grid.query(g, predicate='intersects'):
        yield keys[i], shapely.intersection(g, cells[keys[i]])
def cell_at(p):
    i = grid.query(Point(p), predicate='intersects')
    return keys[i[0]] if len(i) else None

# ---------- roads ----------
WIDTH = dict(motorway=8, trunk=8, primary=7, secondary=6, tertiary=8, residential=7, unclassified=6, living_street=5,
             service=4, unknown=4, track=3, pedestrian=4, footway=2, path=1.6, cycleway=2.4, steps=2)
BUSY = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
FOOT = {'footway', 'path', 'pedestrian', 'steps', 'cycleway', 'living_street'}
segs = [s for s in load('seg')]
road_shapes, street_lines, main_lines = [], [], []
for s in segs:
    g = geom(s); k = s['class']
    if s['subtype'] == 'rail': cls, w = 3, 3
    elif s['subtype'] == 'road':
        w = WIDTH.get(k, 5); cls = 0 if k in BUSY else 2 if k in FOOT else 1
        if s['subclass'] in ('driveway', 'parking_aisle', 'alley'): w = 3.2
        if cls < 2: road_shapes.append(g.buffer(w / 2, cap_style='flat')); street_lines.append((g, w, k))
        if name(s) == 'High Street': main_lines.append(g)
    else: continue
    for key, part in split(g):
        for l in lines(part): tiles[key]['roads'].append([cls, round(w * 10), name(s), cm(l.simplify(.05).coords)])
road_union = shapely.union_all(road_shapes); main = shapely.union_all(main_lines)

# ---------- land ----------
retail, green = [], []
for r in load('use'):
    g = geom(r)
    if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
    k = r['class']
    if k == 'retail': retail.append(g)
    c = 'park' if k in ('park', 'golf_course', 'nature_reserve', 'garden', 'grass', 'recreation_ground') else \
        'pitch' if k in ('pitch', 'green', 'fairway', 'tee', 'playground') else 'cemetery' if k == 'cemetery' else None
    if c:
        if c == 'park': green.append(g)
        for key, part in split(shapely.make_valid(g)):
            for p in polys(part): tiles[key]['areas'].append([c, cm(p.exterior.simplify(.3).coords[:-1])])
for r in load('water'):
    g = geom(r)
    if g.geom_type == 'LineString': g = g.buffer(1.5)
    if g.geom_type not in ('Polygon', 'MultiPolygon') or r['class'] == 'swimming_pool': continue
    for key, part in split(shapely.make_valid(g)):
        for p in polys(part): tiles[key]['areas'].append(['water', cm(p.exterior.simplify(.3).coords[:-1])])
retail = shapely.union_all(retail); green = shapely.union_all(green) if green else Polygon()

# ---------- buildings ----------
region = shapely.union_all(list(cells.values())); shapes = []; stats = collections.Counter()
for r in load('bld'):
    for g in polys(shapely.make_valid(geom(r))):
        g = g.simplify(.25)
        if g.area < 8 or not isinstance(g, Polygon): stats['too small'] += 1; continue
        c = g.representative_point(); key = cell_at((c.x, c.y))
        if not key: stats['outside'] += 1; continue
        shop = retail.contains(c) and g.distance(main) < 40
        if r['height'] and 2.5 <= r['height'] <= 60: h, src = r['height'], 'data'
        else: h, src = (5.5 if shop else 6 if g.area > 500 else 2.6 if g.area < 35 else 4.2), 'guess'
        rect = g.minimum_rotated_rectangle; fit = g.area / max(rect.area, 1); q = rnd(r['id'], 'roof')
        roof = 'parapet' if shop else ('hip' if q < .55 else 'gable') if fit > .72 and g.area < 350 else 'flat'
        o = g.exterior if g.exterior.is_ccw else g.exterior.reverse()
        pts = list(o.coords)[:-1]; ver = []
        if shop:                                   # verandahs over the footpath, on walls that face the main street
            for i, a in enumerate(pts):
                b = pts[(i + 1) % len(pts)]; L = math.dist(a, b)
                if L < 4: continue
                nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if LineString([(m[0] + nx * .5, m[1] + ny * .5), (m[0] + nx * 22, m[1] + ny * 22)]).crosses(main) and \
                   not g.buffer(-.1).intersects(LineString([(m[0] + nx * .5, m[1] + ny * .5), (m[0] + nx * 4, m[1] + ny * 4)])): ver.append(i)
        d = shapely.get_coordinates(rect)[:4]
        style = 'shop' if shop else 'shed' if g.area > 500 or g.area < 35 else 'house'
        tiles[key]['buildings'].append([cm(pts), round(h * 10), roof, style, int(rnd(r['id']) * 65535), cm(d) if roof in ('hip', 'gable') else 0, ver])
        shapes.append(g); stats[f'height {src}'] += 1; stats[f'roof {roof}'] += 1
        if ver: stats['with verandah'] += 1
bt = STRtree(shapes)

# ---------- trees, placed by rule ----------
clear = lambda p, r: not len(bt.query(Point(p).buffer(r + 1), predicate='intersects')) and road_union.distance(Point(p)) > 1.2
placed = []; tree_grid = collections.defaultdict(list)
def tree(p, kind, r=2.5, gap=5):
    key = cell_at(p); gk = (int(p[0] // 8), int(p[1] // 8))
    if not key or math.hypot(*p) < 28 or not clear(p, r): return
    if any(math.dist(p, q) < gap for i in (-1, 0, 1) for j in (-1, 0, 1) for q in tree_grid[gk[0] + i, gk[1] + j]): return
    tree_grid[gk].append(p); tiles[key]['trees'].append([round(p[0] * 100), round(p[1] * 100), kind, round(70 + 70 * rnd(*p))]); placed.append(p)
for r in load('land'):
    g = geom(r)
    if r['class'] == 'tree_row':
        for d in np.arange(0, g.length, 11): p = g.interpolate(d); tree((p.x, p.y), 0)
    if r['class'] == 'wood':
        a = shapely.intersection(g, region); b = a.bounds
        if a.is_empty: continue
        for x in np.arange(b[0], b[2], 14):
            for y in np.arange(b[1], b[3], 14):
                p = (x + 9 * rnd(x, y), y + 9 * rnd(y, x))
                if a.contains(Point(p)): tree(p, 1)
for i, (g, w, k) in enumerate(street_lines):
    if k in ('service', 'unknown', 'track'): continue
    shop = k in BUSY; kind = 0 if shop else 1
    for d in np.arange(6, g.length, 14):
        a, b = g.interpolate(d), g.interpolate(min(d + .5, g.length)); L = math.dist((a.x, a.y), (b.x, b.y)) or 1
        for side in (-1, 1):
            if rnd(i, d, side) < .42: continue
            o = w / 2 + 3.2; tree((a.x - side * (b.y - a.y) / L * o, a.y + side * (b.x - a.x) / L * o), kind if rnd(d, i) > .25 else 1 - kind)
for g in polys(green):
    b = shapely.intersection(g, region).bounds
    if not b or math.isnan(b[0]): continue
    for x in np.arange(b[0], b[2], 24):
        for y in np.arange(b[1], b[3], 24):
            p = (x + 18 * rnd(x, y, 2), y + 18 * rnd(y, x, 2))
            if g.contains(Point(p)): tree(p, 0 if rnd(x, y, 3) < .4 else 1)

# ---------- walking network ----------
SKIP = {'motorway', 'trunk'}
xing = [geom(r) for r in load('infra') if r['class'] == 'crossing']
nodes, ids, edges = [], {}, []
def node(cid, p):
    if cid not in ids: ids[cid] = len(nodes); nodes.append(p)
    return ids[cid]
def beside(l, k, path):
    """Which side of the road centre to draw a route on: 1 left, -1 right, 0 either, and how far out (decimetres).
    A side is refused if it lands on another road or in the gap between two halves of a divided road."""
    if path: return 0, 0
    off = WIDTH.get(k, 5) / 2 + 1.6; m, n = l.interpolate(.45, normalized=True), l.interpolate(.55, normalized=True)
    L = math.dist((m.x, m.y), (n.x, n.y)) or 1; nx, ny = -(n.y - m.y) / L, (n.x - m.x) / L; ok = []
    for side in (1, -1):
        at = lambda d: (m.x + nx * d * side, m.y + ny * d * side)
        if road_union.distance(Point(at(off))) > .3 and not (k in BUSY and road_union.intersects(LineString([at(off), at(off + 12)]))): ok.append(side)
    return (0 if len(ok) == 2 else ok[0] if ok else 0), round(off * 10) if ok else 0
for s in segs:
    if s['subtype'] != 'road' or s['class'] in SKIP: continue
    if any(a['access_type'] == 'denied' and not a.get('when') for a in s['access_restrictions'] or []): continue
    g = geom(s); c = sorted((c['at'], c['connector_id']) for c in s['connectors'])
    k = s['class']; busy = k in BUSY; path = k in FOOT
    for (a, i), (b, j) in zip(c, c[1:]):
        l = substring(g, a, b, normalized=True)
        if l.geom_type != 'LineString' or l.length < .1: continue
        p = list(l.coords)
        # flags: 1 busy road, 2 no footpath recorded, 4 steps
        fl = (1 if busy else 0) | (0 if path else 2) | (4 if k == 'steps' else 0)
        cost = l.length * (1.0 if path else 2.5 if busy else 1.1)
        edges.append([node(i, p[0]), node(j, p[-1]), round(cost, 1), fl, name(s), cm(p[1:-1]), *beside(l, k, path)])

# ---------- places ----------
P = lambda lng, lat: enu(lng, lat)
# Provisional spots to look at the tower from, one on each side, so nobody is sent across High Street just to see it.
views = [(-29.0, 4.0), (27.0, 3.0)]
for v in views:
    assert road_union.distance(Point(v)) > .5, f'viewing point {v} is on a road'
    assert min(g.distance(Point(v)) for g in shapes) > .5, f'viewing point {v} is in a building'
places = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'woodend_places.json')))
for p in places:
    p['xy'] = [round(v, 2) for v in enu(p['lng'], p['lat'])]
    if p['id'] == 'woodend-clock-tower': p['views'] = [{'xy': v, 'checked': False} for v in views]

D = lambda o, f: json.dump(o, open(f'{OUT}/{f}', 'w'), separators=(',', ':'), ensure_ascii=False)
for f in glob.glob(OUT + '/*.json'): os.remove(f)
os.makedirs(OUT, exist_ok=True)
for k in cells: D(tiles[k], k + '.json')
D(dict(nodes=cm(nodes), edges=edges), 'walk.json')
D(dict(region='Woodend', origin=ORIGIN, release=RELEASE, places=places,
       tiles={k: [round(v, 1) for v in c.bounds] for k, c in cells.items()},
       crossings=cm([(c.x, c.y) for c in xing]),
       attribution='© OpenStreetMap contributors, Overture Maps Foundation'), 'manifest.json')
D([[lng, lat, *enu(lng, lat)] for lng, lat in [ORIGIN, (144.517, -37.367), (144.541, -37.346), (144.529883, -37.353897), (144.525129, -37.356709)]], 'coords-check.json')
sz = sorted(os.path.getsize(f) for f in glob.glob(OUT + '/*_*.json'))
print(dict(stats), 'trees', len(placed), 'edges', len(edges), 'nodes', len(nodes), 'tiles', len(cells), 'bytes', sum(sz), 'largest', sz[-1])
