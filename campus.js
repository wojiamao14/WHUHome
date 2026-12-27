'use strict'
// Coordinates use geo.py's local metres, positive east and south.
function campusFuture(rows,solar,ground=null,canopy=null){
 const pixels=canopy?Uint8Array.from(atob(canopy.grid),c=>c.charCodeAt(0)):null
 function crown(x,y){
  if(!pixels)return 0
  const i=Math.floor((x+canopy.margin)/canopy.cell),j=Math.floor((y+canopy.margin)/canopy.cell)
  if(i<0||j<0||i>=canopy.w||j>=canopy.h)return 0
  return pixels[j*canopy.w+i]
 }
 // Test a ray from walking height against the upper portion of each crown.
 function treeHit(x,y,s){
  if(!pixels||s.alt<=0)return false
  const step=Math.min(1.5,1.5/s.slope)
  for(let d=0;d<=60;d+=step){
   const z=1.5+d*s.slope
   if(z>31)break
   const c=crown(x+d*s.ux,y+d*s.uy),h=c>>3
   if((c&7)>=4&&z<=h&&z>=h*.45)return true
  }
  return false
 }
 const buildings=rows.map(([id,source,height,levels,name,ring,remote])=>{
  const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1])
  return {id,source,height,levels,name,ring,remote:remote?.[0]>0&&remote[1]>=3&&remote[1]*2>=remote[2]?remote:null,x:Math.min(...xs),y:Math.min(...ys),u:Math.max(...xs),v:Math.max(...ys)}
 })
 const elevation=(b,mode)=>b.height??(mode==='tags'?0:b.levels?b.levels*3.2:mode==='levels'?0:b.remote?b.remote[0]:mode==='whatif'?15:0)
 function frame(time,mode){
  const {alt,az}=solar(time,[114.359,30.538]),rad=Math.PI/180
  const east=-Math.sin(az*rad),south=Math.cos(az*rad),factor=alt>0?1/Math.tan(alt*rad):0
  function shift(b){
   const m=Math.min(120,elevation(b,mode)*factor)
   return [east*m,south*m]
  }
  return {time,alt,az,mode,shift,slope:Math.tan(alt*rad),ux:-east,uy:-south}
 }
 function inRing(x,y,ring){
  let yes=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [a,b]=ring[i],[c,d]=ring[j]
   if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes
  }
  return yes
 }
 // Reverse ray from ground sample towards the sun, intersecting vertical walls.
 function hit(x,y,b,frame){
  const [dx,dy]=frame.shift(b),p=b.ring
  if(!dx&&!dy)return inRing(x,y,p)?null:false
  if(x<b.x+Math.min(0,dx)||x>b.u+Math.max(0,dx)||y<b.y+Math.min(0,dy)||y>b.v+Math.max(0,dy))return false
  if(inRing(x,y,p))return null
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const [a,c]=p[j],u=p[i][0]-a,v=p[i][1]-c,k=u*dy-v*dx
   if(Math.abs(k)<1e-9)continue
   const r=((x-a)*dy-(y-c)*dx)/k,t=(u*(y-c)-v*(x-a))/k
   if(r>=0&&r<=1&&t>=0&&t<=1)return true
  }
  return false
 }
 // Index nearby footprint candidates once, including the longest allowed shadow.
 const cells=new Map(),cell=(i,j)=>i*10000+j
 for(const b of buildings)for(let i=Math.floor((b.x-120)/60);i<=Math.floor((b.u+120)/60);i++)
  for(let j=Math.floor((b.y-120)/60);j<=Math.floor((b.v+120)/60);j++){
   const k=cell(i,j)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(b)
  }
 const near=(x,y)=>cells.get(cell(Math.floor(x/60),Math.floor(y/60)))||[]
 // Test the local DSM horizon. Ignore the first 30 m and small height noise.
 function terrainHit(x,y,s){
  if(!ground||s.alt<=0||s.alt>60)return false
  const z=ground(x,y),a=s.az*Math.PI/180,tan=Math.tan(s.alt*Math.PI/180)
  if(!Number.isFinite(z))return false
  for(let d=30;d<=450;d+=30){
   const next=ground(x+Math.sin(a)*d,y-Math.cos(a)*d)
   if(!Number.isFinite(next))break
   if(next>z+tan*d+1.5)return true
  }
  return false
 }
 function shadeAt(x,y,s){
  if(s.alt<=0)return 'night'
  let blocked=false
  for(const wall of near(x,y)){
   const h=hit(x,y,wall,s)
   if(h===null)return 'unknown'
   if(h)blocked=true
  }
  if(blocked)return 'building'
  if(treeHit(x,y,s))return 'tree'
  return terrainHit(x,y,s)?'hill':'sun'
 }
 function estimate(path,pts,time,speed,mode,wx=null,trace=false){
  if(![55,72,90].includes(speed))throw Error('步速无效')
  let length=0,shade=0,day=0,inside=0,hills=0,climb=0,energy=0,complete=!!wx
  let minute=-1,s,trees=0
  const parts=[]
  function record(kind,x,y,u,v){
   if(!trace)return
   let run=parts[parts.length-1]
   if(!run||run.kind!==kind){run={kind,points:[[x,y]]};parts.push(run)}
   run.points.push([u,v])
  }
  for(let i=1;i<path.length;i++){
   const [x,y]=pts[path[i-1]],[u,v]=pts[path[i]]
   const d=Math.hypot(u-x,v-y),n=Math.ceil(d/4)
   const z=ground?.(x,y),end=ground?.(u,v)
   if(Number.isFinite(z)&&Number.isFinite(end))climb+=Math.max(0,end-z)
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,a=x+t*(u-x),b=y+t*(v-y),step=d/n
    const when=time+(length+t*d)*60000/speed
    if(Math.floor(when/60000)!==minute){minute=Math.floor(when/60000);s=frame(when,mode)}
    const x0=x+j/n*(u-x),y0=y+j/n*(v-y),x1=x+(j+1)/n*(u-x),y1=y+(j+1)/n*(v-y)
    if(s.alt<=0){if(trace)record('night',x0,y0,x1,y1);continue}
    day+=step
    const kind=shadeAt(a,b,s)
    const light=wx?.rows[Math.floor(when/3600000)*3600000]?.sun
    if(!Number.isFinite(light)||light<0||light>1500)complete=false
    if(kind==='unknown')inside+=step
    else if(kind==='building')shade+=step
    else if(kind==='tree')trees+=step
    else if(kind==='hill')hills+=step
    else if(complete)energy+=light*step/speed/60
    if(trace)record(kind,x0,y0,x1,y1)
   }
   length+=d
  }
  return {length,day,inside,parts,trees:Math.round(trees),climb:Math.round(climb),hills:Math.round(hills),buildings:Math.round(shade),
   covered:shade+hills+trees,shade:day?Math.round(shade+hills+trees):null,minutes:Math.round((shade+hills+trees)/speed*10)/10,
   energy:complete&&day&&inside<length*.15?Math.round(energy):null}
 }
 return {buildings,frame,shadeAt,terrainHit,elevation,estimate,hit,crown,treeHit,at:(x,y)=>near(x,y).find(b=>inRing(x,y,b.ring))}
}
if(typeof module!=='undefined')module.exports=campusFuture

// Closest point along the displayed route in local metres. Proximity does not imply access.
campusFuture.alongRoute=function(path,features){
 const result=[]
 if(path.length<2)return result
 const segments=[]
 let offset=0
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
  if(!len)continue
  segments.push({a,b,dx,dy,len,offset})
  offset+=len
 }
 for(const f of features){
  const line=f[6]?.length>1?f[6]:[[f[4],f[5]]],limit=f[0]==='toilets'?80:15
  let best=null
  for(const {a,b,dx,dy,len,offset} of segments){
   function consider(t,x,y){
    const gap=Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y),at=offset+t*len
    if(gap<=limit&&(!best||gap<best.gap||(gap===best.gap&&at<best.at)))best={f,gap,at,xy:[x,y],onRoute:[a[0]+t*dx,a[1]+t*dy]}
   }
   for(let j=0;j<line.length;j++){
    const [x,y]=line[j],u=x-a[0],v=y-a[1]
    consider(Math.max(0,Math.min(1,(u*dx+v*dy)/(len*len))),x,y)
    if(!j)continue
    const ex=line[j-1][0]-x,ey=line[j-1][1]-y,sq=ex*ex+ey*ey
    if(!sq)continue
    const cross=dx*ey-dy*ex
    if(cross){
     const t=(u*ey-v*ex)/cross,h=(u*dy-v*dx)/cross
     if(t>=0&&t<=1&&h>=0&&h<=1)consider(t,a[0]+t*dx,a[1]+t*dy)
    }
    for(const t of [0,1]){
     const h=Math.max(0,Math.min(1,((t*dx-u)*ex+(t*dy-v)*ey)/sq))
     consider(t,x+h*ex,y+h*ey)
    }
   }
  }
  if(best)result.push(best)
 }
 return result.sort((a,b)=>a.at-b.at||a.gap-b.gap)
}
