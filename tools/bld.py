import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq
s=fs.S3FileSystem(anonymous=True,region='us-west-2')
W,S,E,N=143.75,-37.70,145.35,-36.60
d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/type=building/',filesystem=s)
x=d.to_table(columns=['geometry','height','bbox'],filter=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S))
pq.write_table(x,'../data/bld.parquet');print(x.num_rows)
