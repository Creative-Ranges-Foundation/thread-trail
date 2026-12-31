"""Download the Overture layers for one region into data/voices/ (not committed). Needs pyarrow."""
import os
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
from region import BOX, RELEASE, DATA
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
LAYERS = {'seg': 'transportation/type=segment', 'bld': 'buildings/type=building', 'use': 'base/type=land_use',
          'land': 'base/type=land', 'infra': 'base/type=infrastructure', 'water': 'base/type=water'}
W, S, E, N = BOX
os.makedirs(DATA, exist_ok=True)
def get(item):
    name, path = item
    d = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme={path}/', filesystem=s3)
    b = lambda k: pc.field('bbox', k)
    t = d.to_table(filter=(b('xmin') < E) & (b('xmax') > W) & (b('ymin') < N) & (b('ymax') > S))
    pq.write_table(t, f'{DATA}/{name}.parquet')
    return name, t.num_rows
with ThreadPoolExecutor(6) as pool:
    for r in pool.map(get, LAYERS.items()): print(*r, flush=True)
