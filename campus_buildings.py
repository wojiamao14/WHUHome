"""Build an ODbL campus footprint extract. Standard library only. Run explicitly, not on app launch."""
import json, math, datetime, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path
NORTH='https://raw.githubusercontent.com/lucyio02-dev/luojia-campus/5bcfb7bcede8da78500fe74457fbac65eb47f38d/research/gis/north.osm'
SOUTH='https://api.openstreetmap.org/api/0.6/map?bbox=114.346,30.527,114.372,30.5345'
def fetch(url):
 req=urllib.request.Request(url,headers={'User-Agent':'whuhome-campus-preview/2.0 (github.com/wojiamao14/WHUHome)'})
 with urllib.request.urlopen(req,timeout=60) as f:root=ET.parse(f).getroot()
 if 'odbl' not in root.get('license','').lower():raise ValueError('Expected ODbL')
 pts={p.get('id'):[float(p.get('lon')),float(p.get('lat'))] for p in root.findall('node')}
 for way in root.findall('way'):
  tags={t.get('k'):t.get('v') for t in way.findall('tag') if t.get('k') in ('height','building:levels','building','name')}
  if 'building' not in tags:continue
  ids=[n.get('ref') for n in way.findall('nd')]
  if all(i in pts for i in ids):yield way.get('id'),tags,[pts[i] for i in ids]
def inside(x,y,border):
 return sum((v>y)!=(b>y) and x<(a-u)*(y-v)/(b-v)+u for ring in border for (u,v),(a,b) in zip(ring,ring[1:]+ring[:1]))%2
def positive(t,key,cap):
 try:
  n=float(t[key])
  if 0<n<=cap:return n
 except (KeyError,ValueError):pass
def build(north,south):
 r=json.loads(Path('raster.json').read_text())
 border=json.loads(Path('context.json').read_text())['border']
 rows={}
 for source,batch in enumerate([north,south]):
  for ident,t,points in batch:
   if t.get('building') in (None,'no','construction','ruins') or len(points)<4 or points[0]!=points[-1]:continue
   xy=[[round((lon-r['west'])*12000*r['mx'],1),round((r['north']-lat)*12000*r['my'],1)] for lon,lat in points[:-1]]
   if len(set(map(tuple,xy)))<3:continue
   x,y=[sum(q)/len(q) for q in zip(*xy)]
   if not inside(x,y,border):continue
   rows[ident]=[int(ident),source,positive(t,'height',250),positive(t,'building:levels',70),t.get('name',''),xy]
 out={'credit':'© OpenStreetMap contributors · ODbL 1.0','sources':[NORTH,SOUTH],'retrieved':datetime.date.today().isoformat(),'rows':sorted(rows.values())}
 print('buildings',len(rows),'height',sum(bool(x[2]) for x in rows.values()),'levels only',sum(bool(x[3]) and not x[2] for x in rows.values()))
 print([x[:5] for x in rows.values() if x[2]])
 if len(rows)<200:raise ValueError('Coverage unexpectedly low')
 Path('campus-buildings.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
if __name__=='__main__':build(fetch(NORTH),fetch(SOUTH))
