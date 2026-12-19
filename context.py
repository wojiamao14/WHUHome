"""Prepare compact campus outlines and surrounding cartography in local metres."""
from pathlib import Path as P
import json,zlib
import numpy as np
import cv2
def load(p):return json.loads(P(p).read_text(encoding='utf-8-sig'))
def save(p,obj):P(p).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf8')
r=load('raster.json')
mx,my=r['mx'],r['my']
def point(p):return [round((p['lon']-r['west'])*12000*mx),round((r['north']-p['lat'])*12000*my)]
def assemble(pieces):
 rings=[]
 while pieces:
  g=pieces.pop()
  while g[0]!=g[-1]:
   for i,p in enumerate(pieces):
    if g[-1] in (p[0],p[-1]):
     g.extend((p if p[0]==g[-1] else p[::-1])[1:])
     pieces.pop(i)
     break
   else:raise ValueError('Unclosed boundary')
  rings.append([point(p) for p in g[:-1]])
 return rings
osm=load('data/data2.raw')
rel=next(o for o in osm['elements'] if o['type']=='relation' and o['id']==10717504)
outer,inner=[assemble([m['geometry'][:] for m in rel['members'] if m['role']==role]) for role in ['outer','inner']]
assert len(outer)==1 and len(inner)==5
raster=np.load('data/surround.npy')
def contours(classes,minimum):
 grid=np.isin(raster,classes).astype('float32')
 grid=(cv2.GaussianBlur(grid,(13,13),2.1)>.42).astype('uint8')
 paths,_=cv2.findContours(grid,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
 return [[[round((x-550+.5)*mx),round((y-280+.5)*my)] for x,y in cv2.approxPolyDP(g,1.4,True).reshape(-1,2).tolist()] for g in paths if cv2.contourArea(g)>minimum]
major=[];minor=[]
for a in load('data/avenues.json'):
 k,g=a
 xy=np.array(list(map(point,g)),dtype=np.int32)
 if len(xy)<2:continue
 way=cv2.approxPolyDP(xy,6,False).reshape(-1,2).tolist()
 if len(way)>1:(major if k in ['primary','secondary','trunk','motorway'] else minor).append(way)
context=dict(border=outer+inner,lakes=contours([80],45),parks=contours([10,30],85),major=major,minor=minor)
save('context.json',context)
print({k:len(v) for k,v in context.items()})

