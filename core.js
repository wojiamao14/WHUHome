'use strict'
// NOAA fractional-year solar position. East, north and up in a local tangent plane.
function sunPosition(date,hour,lon=114.359,latitude=30.538){
 const start=Date.parse(date+'T00:00:00Z'),y=Number(date.slice(0,4)),yearStart=Date.UTC(y,0,1)
 const gamma=2*Math.PI*((start-yearStart)/86400000+(hour-12)/24)/((Date.UTC(y+1,0,1)-yearStart)/86400000)
 const co=n=>Math.cos(n*gamma),si=n=>Math.sin(n*gamma)
 const eq=229.18*(.000075+.001868*co(1)-.032077*si(1)-.014615*co(2)-.040849*si(2))
 const dec=.006918-.399912*co(1)+.070257*si(1)-.006758*co(2)+.000907*si(2)-.002697*co(3)+.00148*si(3)
 const rad=Math.PI/180,lat=latitude*rad,angle=((hour*60+eq+4*lon-480)/4-180)*rad
 const up=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(angle)
 const east=-Math.cos(dec)*Math.sin(angle),north=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(angle)
 return {alt:Math.asin(Math.min(1,Math.max(-1,up)))/rad,az:(Math.atan2(east,north)/rad+360)%360}
}
createSense.sunPosition=sunPosition
function createSense(data){
 const hours=typeof module==='undefined'?CampusHours:require('./hours.js')
 const {pts,lines,names}=data.net,{mx,my,w,h}=data.raster,places=data.places
 const decode=s=>Uint8Array.from(atob(s),a=>a.charCodeAt(0))
 const land=decode(data.raster.land),dem=decode(data.raster.dem)
 const limit=(v,l,u)=>Math.min(u,Math.max(l,v))
 function value(a,x,y){return a[limit(Math.floor(y/my),0,h-1)*w+limit(Math.floor(x/mx),0,w-1)]}
 const green=new Float32Array(land.length)
 for(let i=0;i<land.length;i++){
  let count=0,sum=0
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
   let xx=i%w+a,yy=Math.floor(i/w)+b
   if(xx>=0&&xx<w&&yy>=0&&yy<h){count++;sum+=land[yy*w+xx]===10?1:0}
  }
  green[i]=sum/count
 }
 function elevation(x,y){
  let u=x/mx-.5,v=y/my-.5,a=u-Math.floor(u),b=v-Math.floor(v)
  const f=(i,j)=>dem[limit(Math.floor(v)+j,0,h-1)*w+limit(Math.floor(u)+i,0,w-1)]
  return (1-b)*((1-a)*f(0,0)+a*f(1,0))+b*((1-a)*f(0,1)+a*f(1,1))
 }
 const adj=pts.map(()=>[])
 const edges=lines.map(([i,j,steps,road],idx)=>{
  let [x,y]=pts[i],[X,Y]=pts[j],dx=X-x,dy=Y-y,d=Math.max(.01,Math.hypot(dx,dy)),n=Math.ceil(d/6)
  let tree=0,rise=0,last=elevation(x,y)
  for(let k=1;k<=n;k++){
   tree+=value(green,x+(k-.5)*dx/n,y+(k-.5)*dy/n)/n
   let el=elevation(x+k*dx/n,y+k*dy/n);rise+=Math.abs(el-last);last=el
  }
  adj[i].push([j,idx]);adj[j].push([i,idx])
  return {d,steps,road,tree,rise,cost:[d,d,d+rise*13+steps*(d*3+7)]}
 })
 function solve(id,mode=0,avoid=false,dest=-1,penalty=null){
  const metres=penalty?new Float64Array(pts.length):null
  const dist=new Float64Array(pts.length).fill(Infinity),prev=new Int32Array(pts.length).fill(-1),via=new Int32Array(pts.length).fill(-1)
  const queue=[]
  function add(n,c){
   let i=queue.length
   while(i>0){let p=(i-1)>>1;if(queue[p][1]<=c)break;queue[i]=queue[p];i=p}
   queue[i]=[n,c]
  }
  dist[id]=0;add(id,0)
  while(queue.length){
   let [curr,c]=queue[0],end=queue.pop()
   if(queue.length){
    let hole=0
    while(hole*2+1<queue.length){
     let child=hole*2+1
     if(child+1<queue.length&&queue[child+1][1]<queue[child][1])child++
     if(queue[child][1]>=end[1])break
     queue[hole]=queue[child];hole=child
    }
    queue[hole]=end
   }
   if(c>dist[curr])continue
   if(curr===dest)break
   for(let [next,e] of adj[curr]){
    let edge=edges[e]
    if(avoid&&edge.steps)continue
    if(penalty&&(dist[next]<=c+edge.d||(penalty.remaining&&metres[curr]+edge.d+penalty.remaining[next]>penalty.limit)))continue
    const weight=c+(penalty?penalty.cost(curr,next,e,metres[curr]):edge.cost[mode])
    if(weight<dist[next]){if(metres)metres[next]=metres[curr]+edge.d;dist[next]=weight;prev[next]=curr;via[next]=e;add(next,weight)}
   }
  }
  return {dist,prev,via}
 }
 function route(a,b,mode=0,avoid=false,penalty=null){
  if(a.id===b.id)return null
  let {dist,via,prev}=solve(a.id,mode,avoid,b.id,penalty)
  if(!isFinite(dist[b.id]))return null
  let path=[],length=0,trees=0,rise=0,stairs=0,roads=[]
  for(let i=b.id;i>=0;i=prev[i]){
   path.push(i)
   if(i===a.id)break
   let e=edges[via[i]]
   length+=e.d;trees+=e.tree*e.d;rise+=e.rise;stairs+=e.steps*e.d
   if(e.road&&names[e.road]!==roads[roads.length-1])roads.push(names[e.road])
  }
  return {mode,modes:[mode],path:path.reverse(),length,trees:Math.round(100*trees/length),rise,stairs,roads:roads.reverse()}
 }
 // Generate sun-aware paths, then compare them at their actual walking times.
 function alternatives(a,b,avoid=false,plan=null){
  const shortest=route(a,b,0,avoid)
  if(!shortest)return []
  const effort=[5,13,30].includes(plan?.effort)?plan.effort:13
  const gentle=route(a,b,2,avoid,effort===13?null:{
   cost(i,j,e){
    const edge=edges[e]
    return edge.d+edge.rise*effort+edge.steps*(edge.d*3+7)
   }
  })
  const base=[shortest,gentle].filter(Boolean)
  let best=shortest
  if(plan){
   const {model,time,speed,mode,deadline}=plan
   const depart=r=>deadline?deadline-estimate(r,speed)*60000:time
   // The shortest, gentle and two shade searches can converge on identical paths.
   const scored=new Map()
   const score=r=>{
    const start=depart(r)
    const key=start+'|'+r.path.join()
    if(scored.has(key)){r.shadow=scored.get(key);return r}
    const q=model.estimate(r.path,pts,start,speed,mode,null,true)
    r.shadow={start,parts:q.parts,metres:q.shade,covered:q.covered,day:q.day,unknown:q.inside,ratio:q.day?q.covered/q.length:0,exposed:q.day-q.covered}
    scored.set(key,r.shadow)
    return r
   }
   base.forEach(score)
   const detour=[0,10,20,30,50].includes(plan.detour)?plan.detour:30
   const limit=shortest.length*(1+detour/100)
   if(shortest.shadow.metres!==null){
    const remaining=solve(b.id,0,avoid).dist
    const samples=new Map(),proposals=base.slice()
    for(const factor of [4,20]){
     const start=depart(shortest)
     const candidate=route(a,b,1,avoid,{remaining,limit,cost(i,j,e,distance){
      const at=start+distance*60000/speed
      const key=e+edges.length*Math.floor(at/60000)
      if(!samples.has(key)){
       const q=model.estimate([i,j],pts,at,speed,mode)
       samples.set(key,Math.max(0,q.day-q.covered))
      }
      return edges[e].d+factor*samples.get(key)
     }})
     if(candidate)proposals.push(score(candidate))
    }
    for(const r of proposals){
     if(r.length>limit||r.shadow.metres===null)continue
     if(r.shadow.ratio>best.shadow.ratio+1e-8||
        Math.abs(r.shadow.ratio-best.shadow.ratio)<1e-8&&r.length<best.length)best=r
    }
   }
  }
  const list=[]
  for(const [k,r] of [shortest,best,gentle].entries()){
   if(!r)continue
   const same=list.find(x=>x.path.join()===r.path.join())
   if(same)same.modes.push(k)
   else list.push({...r,mode:k,modes:[k]})
  }
  return list
 }
 function nearby(a,kind,avoid=false){
  let {dist}=solve(a.id,0,avoid)
  return places.filter(p=>p.id!==a.id&&p.kind===kind&&Number.isFinite(dist[p.id])).map(p=>({p,d:dist[p.id]})).sort((a,b)=>a.d-b.d)
 }
 const aliases={'总图':'武汉大学图书馆','图书馆总馆':'武汉大学图书馆','樱顶':'老图书馆','老图':'老图书馆','万林':'万林艺术博物馆','牌坊':'武汉大学牌楼','南门':'武汉大学南门','卓尔':'卓尔体育馆','工图':'工学部图书馆','信图':'信息学部图书馆','教三':'文理学部第三教学楼','教五':'文理学部第五教学楼','教一':'文理学部第一教学楼','教二':'文理学部第二教学楼','教四':'文理学部第四教学楼','教六':'文理学部第六教学楼','梅园':'梅园食堂','桂园':'桂园食堂','湖滨':'湖滨食堂','枫园':'枫园食堂'}
 for(let p of places)aliases[p.n]=p.n
 const examples={
 '自习':['去自习吧','背英语单词','哪里可以看书','帮我找个图书馆','复习期末考试','安静学习','准备考研读书','写作业做题','找自习的地方','到哪学习'],
 '用餐':['吃饭去哪里','想吃晚饭','附近食堂','我饿了','中午吃点什么','早餐午餐晚餐','过早去哪','干饭','找吃的','想吃早饭'],
 '运动':['想去跑步','去运动','打篮球','哪里能锻炼','有没有体育馆','想健身','羽毛球','去打球','操场跑两圈','找个球场'],
 '展览':['附近有什么展览','想看展','参观艺术馆','有博物馆吗','想看画','展览馆','逛展','美术展','艺术展览','看文物'],
 '教学':['上课去教学楼','附近的教室','去哪里上课','教学楼在哪','找教室','教室楼'],
 '地标':['校园打卡','拍照留念','校园景点','地标建筑','想拍照片','逛校园','校园参观'],
 '未知':['你好','帮我搜通知','今天的天气怎么样','明天要不要下雨','查一下课程表','多少钱','你是谁','音乐','奖学金截止日','帮我接电话']
 }
 const grams=s=>{let v=Array.from(s.replace(/我|去|想|个|的|帮|找|一|在|哪|有|能|里|附近|地方|可以|最近|[\s，。？！、]/g,''));return [...new Set([...v,...v.slice(1).map((x,i)=>v[i]+x)])]}
 const docs=Object.entries(examples).flatMap(([k,arr])=>arr.map(s=>({k,t:grams(s)})))
 const freq=new Map()
 for(let d of docs)for(let t of d.t)freq.set(t,(freq.get(t)||0)+1)
 function vec(tokens){
  let v=new Map(),norm=0
  for(let t of tokens){let a=Math.log((docs.length+1)/(1+(freq.get(t)||0)))+1;v.set(t,a);norm+=a*a}
  for(let [t,a] of v)v.set(t,a/Math.sqrt(norm))
  return v
 }
 for(let d of docs)d.v=vec(d.t)
 function classify(s){
  let q=vec(grams(s)),scores=docs.map(d=>{let score=0;for(let [t,a]of q)score+=(d.v.get(t)||0)*a;return [d.k,score]}).sort((a,b)=>b[1]-a[1])
  let votes={}
  for(let [k,a]of scores.slice(0,3))votes[k]=(votes[k]||0)+a*a
  let best=Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0]
  return {kind:scores[0][1]>=.29?best:'未知',similarity:scores[0][1]}
 }
function numeric(w){
 if(/^\d+$/.test(w))return Number(w)
 let digits='零一二三四五六七八九'
 w=w.replace(/两/g,'二').replace(/〇/g,'零')
 if(w.length===1&&digits.includes(w))return digits.indexOf(w)
 if(/^零[一二三四五六七八九]$/.test(w))return digits.indexOf(w[1])
 if(!/^[一二三四五六七八九]?十[一二三四五六七八九]?$/.test(w))return NaN
 let [a,b]=w.split('十')
 return (a?digits.indexOf(a):1)*10+(b?digits.indexOf(b):0)
}
const clockPattern=/(凌晨|早上|上午|中午|下午|晚上|傍晚|明早|明晚|今晚|今早|明天早|明天晚)?\s*([零〇一二两三四五六七八九十\d]+)\s*(点|[:：])\s*(半|一刻|三刻|[零〇一二两三四五六七八九十\d]+)?分?/
function duration(s){
 s=s.replace(clockPattern,'')
 let hours=s.match(/([零一二两三四五六七八九十\d]+)个?(半)?小时(半)?/)
 let minute=s.match(/([零一二两三四五六七八九十\d]+)\s*分(?:钟)?/)
 let h=hours?numeric(hours[1])*60+(hours[2]||hours[3]?30:0):/半个?小时/.test(s)?30:0
 return h||minute?h+(minute?numeric(minute[1]):0):/一刻钟/.test(s)?15:null
}
function parseClock(s,now=Date.now()){
 let m=s.match(clockPattern)
 if(!m)return null
 let h=numeric(m[2])
 let minute=({'半':30,'一刻':15,'三刻':45})[m[4]]??numeric(m[4]||'0')
 if(!Number.isInteger(h)||!Number.isInteger(minute)||h>23||minute>=60||(!m[4]&&m[3]!=='点'))return null
 if(/下午|晚上|傍晚|明晚|今晚|明天晚/.test(m[1])&&h<12)h+=12
 if(m[1]==='中午'&&h<5)h+=12
 if(m[1]==='凌晨'&&h===12)h=0
 let day=/后天/.test(s)?2:/明天|明早|明晚/.test(s)?1:0
 let date=new Date(now+day*86400000+28800000).toISOString().slice(0,10)
 return date+'T'+String(h).padStart(2,'0')+':'+String(minute).padStart(2,'0')
}
 function parse(s){
  let matches=[]
  for(let a of Object.keys(aliases).sort((a,b)=>b.length-a.length)){
   let i=s.indexOf(a);if(i<0||matches.some(m=>i<m.end&&i+a.length>m.i))continue
   let p=places.find(p=>p.n===aliases[a]);if(p)matches.push({i,end:i+a.length,p})
  }
  matches.sort((a,b)=>a.i-b.i)
  let rest=s
  for(let m of matches.slice().reverse())rest=rest.slice(0,m.i)+rest.slice(m.end)
  let mode=/树|绿|阴凉|防晒|怕晒|荫|遮阴|避晒|少晒|阴影|躲太阳/.test(rest)?1:/缓|起伏|平坦|坡|平路/.test(rest)?2:0
  let avoid=/不走楼梯|别走台阶|别走楼梯|不走台阶|避开台阶|不要台阶|绕开台阶|不爬楼梯|避开楼梯|无台阶/.test(rest)
  let {kind,similarity}=classify(rest.replace(/帮我安排路线和时间|今天下午|明天上午|走哪条路|帮我规划|我只有|这附近|有没有|半个?小时|\d+分钟|明天|去哪里|如何到达|几点出发|要不要|路线|坡度比较小|走树多的路/g,''))
  if(kind==='未知'){
   let cues=rest.match(/自习|背英语|图书馆|读书|食堂|吃饭|吃晚饭|体育馆|跑步|锻炼|打球|博物馆|看展|教学楼|打卡|拍照/)
   if(cues)({kind,similarity}=classify(cues[0]))
  }
  if(matches.length===1&&/^(?:去|到|前往)/.test(s.slice(0,matches[0].i).trim().slice(-1))&&!/从/.test(s))kind='未知'
  return {matches:matches.map(m=>m.p),mode,avoid,kind,similarity}
 }
 function estimate(route,speed){return Math.max(1,Math.ceil(route.length/speed))}
function sunMask(date,hour){
 let {alt,az}=sunPosition(date,hour),sky=new Uint8Array(w*h),rad=Math.PI/180
 if(alt<=0)return {sky,alt,az}
 const direction=Math.sin(az*rad),vertical=-Math.cos(az*rad),slope=Math.tan(alt*rad)
 let offsets=[]
 for(let dist=12;dist<=420;dist+=12)offsets.push([Math.round(direction*dist/mx),Math.round(vertical*dist/my),slope*dist])
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let i=y*w+x,base=dem[i]
  sky[i]=1
  for(let [a,b,c] of offsets){
   if(c>132-base)break
   if(x+a<0||x+a>=w||y+b<0||y+b>=h){sky[i]=0;break}
   if(dem[i+a+b*w]>base+c+1){sky[i]=2;break}
  }
 }
 return {sky,alt,az}
}
function solarSummary(mask,r){
 let usable=0,shaded=0
 if(!r||mask.alt<=0)return null
 for(let i=1;i<r.path.length;i++){
  let [x,y]=pts[r.path[i-1]],[x2,y2]=pts[r.path[i]],dx=x2-x,dy=y2-y,dd=Math.hypot(dx,dy),n=Math.ceil(dd/6)
  for(let k=0;k<n;k++){
   let v=value(mask.sky,x+dx*(k+.5)/n,y+dy*(k+.5)/n)
   if(v)usable+=dd/n
   if(v===2)shaded+=dd/n
  }
 }
 return usable?{coverage:Math.round(usable*100/r.length),ratio:Math.round(shaded*100/usable)}:null
}
function eligibleStop(p){
 return !p.closed&&p.open!==false&&!['restricted','closed','private','no'].includes(p.access)&&!p.n.includes('教工')
}
function windowFind(a,kind,available,stay,speed,avoid,buffer=5,depart=Date.now()){
 // Network is undirected; for the same way back use twice the rounded outward time.
 const budget=Math.max(0,Math.floor((available-stay-buffer)/2)*speed)
 let {dist}=solve(a.id,0,avoid)
 const candidates=places.filter(p=>p.id!==a.id&&p.kind===kind&&eligibleStop(p)&&isFinite(dist[p.id])).map(p=>{
  let d=dist[p.id],walk=Math.ceil(d/speed)
  const access=hours.visit(p,depart+walk*60000,stay)
  return {p,d,walk,access,spare:available-buffer-walk*2-stay}
 }).sort((a,b)=>a.d-b.d)
 const ok=candidates.filter(c=>c.access.state!=='skip')
 return {dist,budget,fit:ok.filter(c=>c.spare>=0),nearest:ok[0],excluded:candidates.filter(c=>c.access.state==='skip')}
}
 return {parseClock,duration,clockPattern,places,pts,edges,route,solve,nearby,alternatives,parse,classify,estimate,land,dem,green,elevation,value,examples,sunPosition,sunMask,solarSummary,eligibleStop,windowFind,hours}
}
if(typeof module!=='undefined')module.exports=createSense

