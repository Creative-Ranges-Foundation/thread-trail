import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc, os,time,sys,pyarrow.parquet as pq
s=fs.S3FileSystem(anonymous=True,region='us-west-2')
W,S,E,N=143.75,-37.70,145.35,-36.60
R='overturemaps-us-west-2/release/2026-12-16.0/'
b=lambda: (pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
for name,p,cols in [('places','theme=places/type=place/',['names','basic_category','geometry','addresses','confidence']),
 ('infra','theme=base/type=infrastructure/',['names','subtype','class','geometry','source_tags']),
 ('land_use','theme=base/type=land_use/',['names','subtype','class','geometry']),
 ('water','theme=base/type=water/',['names','subtype','class','geometry']),
 ('div','theme=divisions/type=division/',['names','subtype','class','geometry','population']),
 ('seg','theme=transportation/type=segment/',['names','subtype','class','geometry'])]:
    t=time.time()
    d=ds.dataset(R+p,filesystem=s)
    x=d.to_table(columns=cols,filter=b())
    pq.write_table(x,f'../data/{name}.parquet'); print(name,x.num_rows,round(time.time()-t),flush=True)
