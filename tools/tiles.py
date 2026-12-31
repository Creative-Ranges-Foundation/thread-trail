"""Cut Overture extracts into region.json + one file per 0.2 degree cell. Lines and polygons are integer deltas (1e-5 deg)."""
import pyarrow.parquet as pq, shapely, json, math, collections, os, shutil
from shapely.geometry import box
OUT='../map'; shutil.rmtree(OUT,ignore_errors=True); os.makedirs(OUT)
C=0.2
def rd(f,cols): return pq.read_table(f'../data/{f}.parquet',columns=cols).to_pylist()
def enc(cs):
    o=[];px=py=0
    for x,y in cs:
        X=round((x-144)*1e5);Y=round((y+37)*1e5)
        if o and X==px and Y==py: continue
        o+=[X-px,Y-py];px,py=X,Y
    return o
def parts(g):
    t=g.geom_type
    if t=='LineString': yield enc(g.coords)
    elif t=='Polygon': yield enc(g.exterior.coords)
    elif hasattr(g,'geoms'):
        for q in g.geoms: yield from parts(q)
def name(x): return (x['names'] or {}).get('primary') or ''
K={'motorway':1,'trunk':1,'primary':2,'secondary':2,'tertiary':3,'residential':4,'unclassified':4,'living_street':4,'pedestrian':4,'service':5,'unknown':5,'track':6,'footway':6,'cycleway':6,'path':6,'steps':6,'bridleway':6}
reg={'r':[],'w':[],'g':[],'t':[],'l':[]}
cell=collections.defaultdict(lambda:{'r':[],'w':[],'g':[],'b':[]})
def cut(g,layer,make):
    a,b,c,d=g.bounds;a=max(a,143.755);b=max(b,-37.66);c=min(c,145.29);d=min(d,-36.61)
    if a>=c or b>=d: return
    for i in range(math.floor(a/C+1e-9),math.floor(c/C+1e-9)+1):
        for j in range(math.floor(b/C+1e-9),math.floor(d/C+1e-9)+1):
            q=g if (g.bounds==(a,b,c,d) and math.floor(a/C+1e-9)==math.floor(c/C+1e-9) and math.floor(b/C+1e-9)==math.floor(d/C+1e-9)) else shapely.intersection(g,box(i*C,j*C,(i+1)*C,(j+1)*C))
            if q.is_empty: continue
            for p in parts(q):
                if len(p)>=4: cell[f'{i}_{j}'][layer].append(make(p))
for x in rd('seg',['names','subtype','class','geometry']):
    g=shapely.from_wkb(x['geometry'])
    if x['subtype']=='rail':
        if x['class']!='tram': reg['l']+=list(parts(g.simplify(.0001)))
        continue
    k=K.get(x['class'],5)
    if k<=3:
        reg['r']+=[[k,p] for p in parts(g.simplify(.00025 if k==3 else .00015))]
    n=name(x) if k<6 else ''
    cut(g.simplify(.00002),'r',lambda p:[k,n,p] if n else [k,0,p])
for x in rd('land_use',['names','subtype','class','geometry']):
    c=x['class'];s=x['subtype']
    k=1 if s=='park' or c in('recreation_ground','nature_reserve','species_management_area','golf_course','natural_monument','wilderness_area','garden','grass') else 2 if c in('pitch','track','playground') else 3 if c=='cemetery' else 4 if c in('school',) else 0
    if not k: continue
    g=shapely.make_valid(shapely.from_wkb(x['geometry']))
    if g.geom_type in('Point','LineString'): continue
    if g.area>8e-5: reg['g']+=[p for p in parts(g.simplify(.0006)) if len(p)>8]
    cut(g.simplify(.00003),'g',lambda p:[k,p])
for x in rd('water',['names','subtype','class','geometry']):
    g=shapely.make_valid(shapely.from_wkb(x['geometry']))
    if g.geom_type=='Point' or x['class'] in('swimming_pool','drain','ditch'): continue
    if g.geom_type.endswith('LineString'):
        if x['class']=='river': reg['w']+=[[1,p] for p in parts(g.simplify(.0003))]
        cut(g.simplify(.00004),'w',lambda p:[1,p])
    else:
        if g.area>1.5e-5: reg['w']+=[[0,p] for p in parts(g.simplify(.0003)) if len(p)>8]
        cut(g.simplify(.00003),'w',lambda p:[0,p])
for x in rd('div',['names','subtype','class','geometry','population']):
    if x['class'] in('town','city','village','hamlet'):
        g=shapely.from_wkb(x['geometry'])
        reg['t'].append([name(x),{'city':1,'town':1,'village':2,'hamlet':3}[x['class']],round(g.x,4),round(g.y,4)])
# buildings only near known sites
sites=[(s['lng'],s['lat']) for s in json.load(open('../sites.json'))['sites']] if os.path.exists('../sites.json') else []
if sites:
    pts=shapely.STRtree([shapely.Point(p) for p in sites])
    t=pq.read_table('../data/bld.parquet',columns=['geometry','height'])
    gs=shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)); h=t['height'].to_pylist()
    hit=set(pts.query(shapely.buffer(shapely.centroid(gs),.006),predicate='intersects')[0].tolist())
    for i in hit:
        c=gs[i].centroid; k=f'{math.floor(c.x/C+1e-9)}_{math.floor(c.y/C+1e-9)}'
        for p in parts(gs[i].simplify(.00001)): cell[k]['b'].append([round(h[i] or 4.5),p])
D=lambda o,f: json.dump(o,open(f,'w'),separators=(',',':'),ensure_ascii=False)
D(reg,OUT+'/region.json')
tot=0
for k,v in cell.items(): D(v,f'{OUT}/{k}.json'); tot+=os.path.getsize(f'{OUT}/{k}.json')
print('region',os.path.getsize(OUT+'/region.json'),'cells',len(cell),tot, sorted((os.path.getsize(f'{OUT}/{k}.json'),k) for k in cell)[-3:])
D(sorted(cell),OUT+'/cells.json')
