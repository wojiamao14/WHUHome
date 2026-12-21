"""Offline build: Python with rasterio 1.4.3, numpy. Raw inputs stay in delivery/."""
import datetime, hashlib, json, statistics, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
import rasterio
from rasterio.warp import transform
from rasterio.windows import Window

BOXES=['114.346,30.527,114.372,30.5345','114.346,30.5345,114.372,30.542','114.346,30.542,114.372,30.549']
URLS=['https://api.openstreetmap.org/api/0.6/map?bbox='+b for b in BOXES]
HEIGHT='https://zenodo.org/records/7064268/files/CNBH10m_X115Y31.tif?download=1'
def raw(name,url):
 p=Path('delivery')/name
 p.parent.mkdir(exist_ok=True)
 if not p.exists():
  req=urllib.request.Request(url,headers={'User-Agent':'whuhome-campus-preview/2.6.2 (github.com/wojiamao14/WHUHome)'})
  with urllib.request.urlopen(req,timeout=240) as f:p.write_bytes(f.read())
 return p

def inside(x,y,rings):
 return sum((v>y)!=(b>y) and x<(a-u)*(y-v)/(b-v)+u for ring in rings for (u,v),(a,b) in zip(ring,ring[1:]+ring[:1]))%2

def positive(t,key,cap):
 try:
  n=float(t[key])
  if 0<n<=cap:return n
 except (KeyError,ValueError):pass

def sample(src,ring):
 xs,ys=transform('EPSG:4326',src.crs,*zip(*ring))
 px=[(~src.transform)*(x,y) for x,y in zip(xs,ys)]
 left,top=[int(min(q)) for q in zip(*px)]
 right,bottom=[int(max(q))+1 for q in zip(*px)]
 if left<0 or top<0 or right>src.width or bottom>src.height:raise ValueError('Raster coverage')
 grid=src.read(1,window=Window(left,top,right-left,bottom-top))
 cells=[float(grid[y-top,x-left]) for y in range(top,bottom) for x in range(left,right) if inside(x+.5,y+.5,[px])]
 good=[z for z in cells if 2<=z<=200]
 return [round(statistics.median(good)),len(good),len(cells)] if len(good)>=3 and len(good)*2>=len(cells) else None

def build():
 r=json.loads(Path('raster.json').read_text())
 border=json.loads(Path('context.json').read_text())['border']
 def local(p):
  lon,lat=p
  return [round((lon-r['west'])*12000*r['mx'],1),round((r['north']-lat)*12000*r['my'],1)]
 rows,features={},{}
 tif=raw('cnbh.tif',HEIGHT)
 if hashlib.md5(tif.read_bytes()).hexdigest()!='a4600b0cfd4b97df42285f6a260db649':raise ValueError('CNBH checksum')
 with rasterio.open(tif) as src:
  if src.crs.to_epsg()!=32650 or src.res!=(10,10):raise ValueError('Unexpected projection')
  for source,url in enumerate(URLS):
   root=ET.parse(raw('osm%d.xml'%source,url)).getroot()
   if 'odbl' not in root.get('license','').lower():raise ValueError('Expected ODbL')
   pts={p.get('id'):[float(p.get('lon')),float(p.get('lat'))] for p in root.findall('node')}
   for obj in root:
    if obj.tag not in ('node','way'):continue
    ident=int(obj.get('id'))
    t={tag.get('k'):tag.get('v') for tag in obj.findall('tag')}
    node=obj.tag=='node'
    kind='gate' if node and t.get('barrier')=='gate' else 'steps' if not node and t.get('highway')=='steps' else 'toilets' if t.get('amenity')=='toilets' else None
    building=not node and t.get('building') not in (None,'no','construction','ruins')
    if not (kind or building):continue
    ids=[str(ident)] if node else [n.get('ref') for n in obj.findall('nd')]
    if not ids or not all(i in pts for i in ids):continue
    ring=[pts[i] for i in ids]
    closed=len(ring)>=4 and ring[0]==ring[-1]
    if closed:ring.pop()
    xy=list(map(local,ring))
    x,y=[sum(a)/len(a) for a in zip(*xy)]
    if not inside(x,y,border):continue
    if kind and t.get('access') not in ('private','no'):
     features[(obj.tag,ident)]=[kind,obj.tag,ident,t.get('name',''),round(x,1),round(y,1),xy if kind=='steps' else []]
    if not building or not closed or len(set(map(tuple,xy)))<3:continue
    h,l=positive(t,'height',250),positive(t,'building:levels',70)
    rows[ident]=[ident,source,h,l,t.get('name',''),xy,sample(src,ring)]
 if len(rows)<650:raise ValueError('Coverage unexpectedly low')
 out={'credit':'© OpenStreetMap contributors · ODbL 1.0','sources':URLS,'retrieved':datetime.date.today().isoformat(),
      'heightSource':HEIGHT,'heightCredit':'Wanben Wu · CNBH-10m 2020 · CC BY 4.0 · doi:10.5281/zenodo.7064268',
      'rows':sorted(rows.values()),'features':sorted(features.values())}
 print(len(rows),[sum(bool(b[i]) for b in rows.values()) for i in (2,3,6)],'new',sum(bool(b[6]) and not b[2] and not b[3] for b in rows.values()))
 print({k:sum(a[0]==k for a in features.values()) for k in ['gate','steps','toilets']})
 print([b[:5]+[b[6]] for b in rows.values() if b[2]])
 Path('campus-buildings.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
if __name__=='__main__':build()
