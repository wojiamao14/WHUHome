// Join by OSM way, then check the paired snapshot, coordinates and node identity.
const CampusBuildings=(()=>{
 const dorm=/^(梅园|信息学部|桂园|工学部|湖滨|枫园|樱园)([一二三四五六七八九十0-9]+)舍$/
 const numerals='零一二三四五六七八九十'
 const cn=n=>n<=10?numerals[n]:(n>=20?numerals[Math.floor(n/10)]:'')+'十'+(numerals[n%10]||'').replace('零','')
 function norm(s){
  return String(s).normalize('NFKC').replace(/\s/g,'').replace(/信息学部|信息部/g,'信部').replace('工学部','工部').replace('文理学部','文理').replace(/\d{1,2}/g,n=>cn(+n)||n).replace(/号楼|号舍|栋|舍/g,'舍').replace(/第|号/g,'').replace('教学楼','教').replace(/教([一二三四五六七八九十]+)/,'$1教')
 }
 function list(data){
  const {net,campus,access,places}=data
  const linked=access.snapshot===net.snapshot&&access.buildings===campus.retrieved
  const rows=[]
  for(const [id,,,,name,ring] of campus.rows){
   const housing=dorm.test(name),poi=places.find(p=>p.kind==='教学'&&p.n===name)
   if(!housing&&!poi&&!name.includes('教学楼'))continue
   const doors=linked?access.rows.filter(([w,n,t,k,[x,y]])=>w===id&&net.pts[k]?.[0]===x&&net.pts[k][1]===y&&ring.some(([a,b])=>x===a&&y===b)):[]
   doors.sort((a,b)=>Number(b[2]==='main')-Number(a[2]==='main')||Number(b[3]===poi?.id)-Number(a[3]===poi?.id))
   if(!doors.length&&!poi&&id!==104218610)continue
   const door=doors[0],road=id===104218610&&net.pts[1094]?.join()==='559.7,2102.5'?1094:null
   const node=door?.[3]??poi?.id??road
   if(node==null)continue
   rows.push({id,name,housing,doors,node,basis:door?(door[2]==='main'?'地图标注主入口':'地图标注入口'):poi?'教学楼参考点':'楼旁道路参考点',poi})
  }
  const priority=[103752740,103752731,104218610,103751588,103948541,103752730,127025729]
  const order=x=>priority.includes(x.id)?priority.indexOf(x.id):100
  return rows.sort((a,b)=>order(a)-order(b)||a.name.localeCompare(b.name,'zh-CN'))
 }
 function search(catalog,q){
  const text=norm(q)
  if(!text)return []
  return catalog.filter(x=>norm(x.name).includes(text)||(x.housing&&['宿舍','公寓'].includes(text))||(!x.housing&&text==='教'))
   .sort((a,b)=>Number(norm(b.name)===text)-Number(norm(a.name)===text))
 }
 function gap([x,y],ring){
  let best=Infinity
  for(let i=0;i<ring.length;i++){
   const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length],u=c-a,v=d-b
   const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)))
   best=Math.min(best,Math.hypot(a+t*u-x,b+t*v-y))
  }
  return best
 }
 // Only sample outdoor points on mapped walking edges. A sample is not an entrance.
 function samples(b,model,net){
  const cx=(b.x+b.u)/2,cy=(b.y+b.v)/2,sides={}
  for(const [i,j] of net.lines){
   const [x,y]=net.pts[i],[u,v]=net.pts[j]
   if(Math.min(x,u)>b.u+32||Math.max(x,u)<b.x-32||Math.min(y,v)>b.v+32||Math.max(y,v)<b.y-32)continue
   const n=Math.ceil(Math.hypot(x-u,y-v)/3)
   for(let k=0;k<n;k++){
    const t=(k+.5)/n,xy=[x+(u-x)*t,y+(v-y)*t]
    const d=gap(xy,b.ring)
    if(d<2||d>32||model.at(...xy))continue
    const dx=xy[0]-cx,dy=xy[1]-cy
    const dir=Math.abs(dx)/(b.u-b.x)>Math.abs(dy)/(b.v-b.y)?(dx>0?'东':'西'):(dy>0?'南':'北')
    const score=d+.34*Math.abs('东西'.includes(dir)?dy:dx)
    if(!sides[dir]||sides[dir].score>score)sides[dir]={dir,xy,d,score}
   }
  }
  return ['东','南','西','北'].map(k=>sides[k]).filter(Boolean)
 }
 function sun(model,points,date){
  const start=Date.parse(date+'T00:00:00+08:00')
  return points.map(p=>{
   const [x,y]=p.xy
   const near=model.buildings.filter(b=>x>=b.x-120&&x<=b.u+120&&y>=b.y-120&&y<=b.v+120)
   const times=[]
   for(let hour=6;hour<=19;hour++){
    const f=model.frame(start+hour*3600000,'remote')
    const kind=model.shadeAt(x,y,f)
    const alternate={...f,shift:b=>b.remote?f.shift({...b,height:b.remote[0]}):f.shift(b)}
    const alt=model.shadeAt(x,y,alternate)
    // A missing obstacle on the ray prevents a positive claim of direct sun.
    const missing=kind==='sun'&&near.some(b=>!model.elevation(b,'remote')&&model.hit(x,y,b,{shift:()=>[-120*f.ux,-120*f.uy]}))
    times.push({hour,kind:missing?'unknown':kind,unstable:!missing&&kind!==alt,canopy:kind==='tree'&&!model.terrainHit(x,y,f)})
   }
   return {...p,times}
  })
 }
 function walk(engine,node,avoid,speed){
  const {dist,prev}=engine.solve(node,0,avoid)
  return p=>{
   if(!p||!Number.isFinite(dist[p.id]))return null
   const path=[]
   for(let k=p.id;k!==-1;k=prev[k])path.push(k)
   return {p,path:path.reverse(),metres:Math.round(dist[p.id]),minutes:Math.ceil(dist[p.id]/speed)}
  }
 }
 function week(plans,date,places,resolve,walkTo){
  const start=Date.parse(date+'T00:00:00+08:00'),day=86400000
  let total=0,complete=0
  const days=[]
  for(let i=0;i<7;i++){
   const t=start+i*day
   const list=plans.filter(p=>p.courseSeries&&p.at>=t&&p.at<t+day&&p.until>p.at&&!/^(线上|网课|网络授课|腾讯会议|在线课程)/.test(p.location||'')).sort((a,b)=>a.at-b.at)
   if(!list.length)continue
   const first=list[0],last=list.reduce((a,b)=>a.until>b.until?a:b)
   const route=p=>walkTo(places.find(q=>q.id===p.placeId)||resolve(p.location))
   const out=route(first),back=route(last)
   if(out&&back){total+=out.minutes+back.minutes;complete++}
   days.push({t,out,back,at:first.at})
  }
  return {days,total,complete}
 }
 // Only offer a separate inspection when the normal stair filter disconnects
 // a route. Never move a map pin or a GPS fix to a different door.
 function alternative(engine,catalog,from,to,speed){
  const valid=p=>p&&Number.isInteger(p.id)&&engine.pts[p.id]
  if(!valid(from)||!valid(to)||from.id===to||!Number.isFinite(speed)||speed<=0)return
  function options(p){
   const choices=[{id:p.id,p}]
   const x=catalog.find(x=>x.name===p.n&&(p.way===x.id?x.node===p.id:x.poi?.id===p.id))
   if(!x)return choices
   for(const [way,node,type,id,xy] of x.doors){
    if(way!==x.id||!['main','yes'].includes(type)||!engine.pts[id]||!Number.isInteger(node)
     ||engine.pts[id][0]!==xy[0]||engine.pts[id][1]!==xy[1]||choices.some(y=>y.id===id))continue
    if(catalog.some(y=>y!==x&&y.doors.some(d=>d[3]===id)))continue
    const dx=xy[0]-engine.pts[p.id][0],dy=xy[1]-engine.pts[p.id][1]
    if(!dx&&!dy)continue
    const dir=['东','东南','南','西南','西','西北','北','东北'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8]
    choices.push({id,p,x,node,dir,offset:Math.round(Math.hypot(dx,dy))})
   }
   return choices
  }
  const starts=options(from),ends=options(to)
  if(starts.length+ends.length===2)return
  let best
  for(const a of starts){
   const {dist,prev}=engine.solve(a.id,0,true)
   if(a.id===from.id&&Number.isFinite(dist[to.id]))return
   for(const b of ends){
    const changes=Number(!!a.x)+Number(!!b.x),length=dist[b.id]
    if(!changes||!Number.isFinite(length)||length<=0)continue
    if(best&&(best.changes<changes||best.changes===changes&&best.length<=length))continue
    const path=[]
    for(let k=b.id;k!==-1;k=prev[k])path.push(k)
    if(path.at(-1)!==a.id)continue
    best={a,b,changes,path:path.reverse(),length,minutes:Math.ceil(length/speed),speed}
   }
  }
  return best
 }
 return {list,search,gap,samples,sun,walk,week,alternative}
})()
if(typeof module!=='undefined')module.exports=CampusBuildings
