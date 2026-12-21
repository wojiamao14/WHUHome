"""Offline Meta/WRI CHM extract. Requires rasterio + numpy, no runtime requests."""
import base64, json, datetime
from pathlib import Path
import numpy as np
import rasterio as rio
from rasterio.warp import transform_bounds, reproject, Resampling
from rasterio.windows import from_bounds
from rasterio.transform import Affine
URL='https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/132120030.tif'
raw=Path('delivery/chm-raw.npz')
raw.parent.mkdir(exist_ok=True)
if not raw.exists():
 with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_CHUNK_SIZE=1048576):
  with rio.open('/vsicurl/'+URL) as src:
   assert src.crs.to_epsg()==3857 and src.dtypes[0]=='uint8'
   win=from_bounds(*transform_bounds('EPSG:4326',src.crs,114.345,30.526,114.373,30.550),transform=src.transform)
   win=win.round_offsets().round_lengths()
   np.savez_compressed(raw,a=src.read(1,window=win),affine=list(src.window_transform(win)))
z=np.load(raw)
a=z['a']
r=json.loads(Path('raster.json').read_text())
dx=1/(12000*r['mx'])
dy=1/(12000*r['my'])
w,h=660,610
dst=Affine(dx*4,0,r['west']-80*dx,0,-dy*4,r['north']+80*dy)
def aggregate(b):
 out=np.zeros((h,w),dtype='float32')
 reproject(b.astype('float32'),out,src_transform=Affine(*z['affine'][:6]),src_crs='EPSG:3857',
           dst_transform=dst,dst_crs='EPSG:4326',resampling=Resampling.average)
 return out
mask=(a>=3)&(a<=60)
cover=aggregate(mask)
height=aggregate(a*mask)/np.maximum(.001,cover)
# Low 3 bits: canopy area in sevenths. High 5 bits: conditional mean height in m.
packed=(np.rint(cover*7)+8*np.minimum(31,np.rint(height))).astype('uint8')
packed[(packed&7)==0]=0
assert .05<cover.mean()<.95 and height.max()>8
print('input',a.shape,'coverage',cover.mean(),'cells >=4/7',np.sum((packed&7)>=4),'height',np.percentile(height[cover>.5],[10,50,90,100]))
data=dict(w=w,h=h,cell=4,margin=80,source=URL,retrieved=datetime.date.fromtimestamp(raw.stat().st_mtime).isoformat(),
 credit='Meta and WRI 2024 High Resolution Canopy Height Maps · source imagery © 2016 Maxar · CC BY 4.0',
 grid=base64.b64encode(packed.tobytes()).decode())
Path('canopy.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
