'use strict'
// Coordinates use geo.py's local metres, positive east and south.
function campusFuture(rows,solar){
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
  return {time,alt,az,mode,shift}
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
 function estimate(path,pts,time,speed,mode){
  if(![55,72,90].includes(speed))throw Error('步速无效')
  let length=0,shade=0,day=0,inside=0
  for(let i=1;i<path.length;i++){
   const [x,y]=pts[path[i-1]],[u,v]=pts[path[i]]
   const d=Math.hypot(u-x,v-y),n=Math.ceil(d/4),s=frame(time+length*60000/speed,mode)
   length+=d
   if(s.alt<=0)continue
   day+=d
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,a=x+t*(u-x),b=y+t*(v-y)
    let blocked=false,unknown=false
    for(const wall of near(a,b)){
     const h=hit(a,b,wall,s)
     if(h===null){unknown=true;break}
     if(h)blocked=true
    }
    if(unknown)inside+=d/n
    else if(blocked)shade+=d/n
   }
  }
  return {length,day,inside,shade:day?Math.round(shade):null,minutes:Math.round(shade/speed*10)/10}
 }
 return {buildings,frame,elevation,estimate,hit,at:(x,y)=>near(x,y).find(b=>inRing(x,y,b.ring))}
}
if(typeof module!=='undefined')module.exports=campusFuture
