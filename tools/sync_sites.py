"""Research file -> www/sites.json. Drops sites with no coordinates and any marked not safe for children. Run tiles.py afterwards."""
import json
d=json.load(open('research/sites.json')); L=d if isinstance(d,list) else d['sites']
o=[];skip=[]
q=lambda t:(t or '').replace("'","’")
for s in L:
    if s.get('lat') is None or s.get('lng') is None or s.get('kid_safe') is not True: skip.append(s['id']); continue
    o.append(dict(id=s['id'],name=q(s['name']),town=s['town'],shire=s['shire'],type=s['type'],indoor=bool(s['indoor']),lat=s['lat'],lng=s['lng'],access=q(s.get('access_notes')),fact=q(s.get('description')),approx=s['coordinate_confidence']!='exact'))
# two pins on one spot: move the later one about 25 m east so both can be tapped
for i,a in enumerate(o):
    while any(abs(a['lat']-b['lat'])*111320<20 and abs(a['lng']-b['lng'])*88500<20 for b in o[:i]): a['lng']=round(a['lng']+.00028,6)
json.dump({'sites':o},open('sites.json','w'),ensure_ascii=False,indent=0)
print(len(o),'in game; left out:',skip)

# bonus questions: {"site-id": [{"q": "How many people named Smith are listed?", "a": ["3", "three"]}]}
import os
Q='research/questions.json'; q=json.load(open(Q)) if os.path.exists(Q) else {}
ids={s['id'] for s in o}
for k,v in q.items():
    assert k in ids,('unknown or left-out site',k)
    assert all(x['q'] and x['a'] for x in v),k
assert all(s['indoor'] for s in o if s['id'] in q)
q={k:[{'q':x['q'].replace("'",'’').replace('names of the fallen in','names in'),'a':x['a']} for x in v] for k,v in q.items()}
json.dump(q,open('questions.json','w'),ensure_ascii=False,indent=0); print('sites with questions:',len(q))
