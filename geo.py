"""Rebuild offline assets from the archived OSM extract and the two cropped COG blocks."""
import json, math, collections, hashlib, base64, numpy as np
from pathlib import Path
def dump(file,obj):
 Path(file).write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False),encoding='utf8')
d=json.load(open('data/data2.raw',encoding='utf8'))
esa,dem=[np.load('data/'+k+'.npy') for k in ['esa','dem']]
# Screen grid aligned to ESA cells, x east y south. Local metric offsets in metres.
left=114.346;top=30.549;W=312;H=264
mx=111320*math.cos(math.radians(30.538))/12000;my=110860/12000
mw=W*mx;mh=H*my
def xy(lon,lat):return (round((lon-left)*mx*12000,1),round((top-lat)*my*12000,1))
def inside(p):return 0<=p[0]<mw and 0<=p[1]<mh
def pt(obj):return xy(obj['lon'],obj['lat'])
def smooth(a):
 p=np.pad(a,1,mode='edge')
 return sum(p[j:j+a.shape[0],i:i+a.shape[1]] for i in range(3) for j in range(3))/9
r=round((33-top)*12000)-28672;c=round((left-114)*12000)-4096
land=esa[r:r+H,c:c+W]
tree=smooth((land==10).astype(float))
# DEM is a PixelIsPoint grid. Smooth before bilinear resampling.
sm=smooth(dem.astype(float))
def height(x,y):
 u=(left-114)*3600+x/mx*.3-1024;v=(31-top)*3600+y/my*.3-1024
 i=int(u);j=int(v);a=u-i;b=v-j
 return float((1-b)*((1-a)*sm[j,i]+a*sm[j,i+1])+b*((1-a)*sm[j+1,i]+a*sm[j+1,i+1]))
z=np.array([[height((x+.5)*mx,(y+.5)*my) for x in range(W)] for y in range(H)])
assert land.shape==z.shape and z.min()>-10 and z.max()<250
def encode(a):return base64.b64encode(a.astype(np.uint8).tobytes()).decode()
dump('raster.json',dict(w=W,h=H,mx=mx,my=my,west=left,north=top,land=encode(land),dem=encode(np.rint(z).clip(0,255))))
edges={};nodes={};adj=collections.defaultdict(set);shapes=[];raw={}
for way in d['elements']:
 t=way.get('tags',{});g=way.get('geometry',[]);h=t.get('highway','')
 if t.get('name'):raw[way['id']]=way
 if way['type']!='way':continue
 if t.get('building') and g and inside(pt(g[0])):shapes.append([[round(y) for y in pt(a)] for a in g[:-1]])
 if h not in ['footway','service','residential','steps','pedestrian','path','living_street','unclassified','cycleway','tertiary']:continue
 if h=='cycleway' and t.get('foot') not in ['yes','designated','permissive']:continue
 if t.get('access') in ['private','no','delivery','customers','military'] or t.get('foot') in ['no','private'] or t.get('indoor')=='yes' or t.get('area')=='yes' or t.get('oneway:foot')=='yes':continue
 for a,p in zip(way['nodes'],g):
  if inside(pt(p)):nodes[a]=pt(p)
 for i,j in zip(way['nodes'],way['nodes'][1:]):
  if i not in nodes or j not in nodes or i==j:continue
  edges[min(i,j),max(i,j)]=(int(h=='steps'),t.get('name',''))
  adj[i].add(j);adj[j].add(i)
remaining=set(adj);groups=[]
while remaining:
 stack=[remaining.pop()];group=set(stack)
 while stack:
  nxt=adj[stack.pop()]&remaining;remaining-=nxt;group|=nxt;stack.extend(nxt)
 groups.append(group)
main=sorted(max(groups,key=len));ids={k:i for i,k in enumerate(main)}
pts=[nodes[k] for k in main]
labels=[''];lines=[]
for (a,b),(stair,label) in edges.items():
 if a not in ids:continue
 if label not in labels:labels.append(label)
 lines.append([ids[a],ids[b],stair,labels.index(label)])
dump('network.json',dict(pts=pts,lines=lines,shapes=shapes,names=labels,snapshot=d['osm3s']['timestamp_osm_base']))
places=[]
for kind,numbers in {
 '地标':[1389860246,13575053015,103753740,103751594],
 '自习':[19725659,103753737,153744434,104108001],
 '展览':[103752732,103940632],
 '运动':[869323037,103753734,173417055,104218575,104219274],
 '教学':[103948541,103751588,103752729,103753743,103752730,103948538,307265583,127025729,127025727,127025731,104107998,153752966,153751902,153752967,153751904,153744031],
 '用餐':[13563537493,103948549,13565527062,13563537494,13563537432,13565329692,1037155686,13513425337,13513425327,104373483,11886078376,13513425336,13563537433,13563537495,13565527063],
 '活动':[104108008,1383217575]
}.items():
 for k in numbers:
  w=raw[k];name=w['tags']['name'];g=w.get('geometry')
  if g:
   co=xy(sum(a['lon'] for a in g[:-1])/(len(g)-1),sum(a['lat'] for a in g[:-1])/(len(g)-1))
  elif 'bounds' in w:
   bb=w['bounds'];co=xy((bb['minlon']+bb['maxlon'])/2,(bb['minlat']+bb['maxlat'])/2)
  else:co=pt(w)
  dist,idx=min((math.dist(co,p),j) for j,p in enumerate(pts))
  if dist>110: print('excluded',name,round(dist));continue
  # The old library houses the university history exhibition. Preserve node IDs and order.
  places.append(dict(n=name,kind='展览' if name=='老图书馆' else kind,id=idx,offset=round(dist),xy=co))
dump('places.json',places)
print(len(pts),len(lines),len(shapes),len(places),len(groups),sum(e[2] for e in lines),round(z.min(),2),round(z.max(),2),collections.Counter(land.flatten()))
print(sorted([(p['offset'],p['n']) for p in places],reverse=True)[:7])
print('shared',[(p['n'],q['n']) for i,p in enumerate(places) for q in places[:i] if p['id']==q['id']])
for name in ['raster','network','places']:print(name,Path(name+'.json').stat().st_size)
