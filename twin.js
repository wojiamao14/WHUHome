'use strict'
// Explicitly synthetic local metres. Never pass these points to GNSS or navigation.
const Twin=(()=>{
 const source='studio-v1'
 const evidence={kind:'simulation',sourceIds:[source],observedAt:null,issuedAt:'2026-12-20T00:00:00+08:00',expiresAt:null}
 const demo={id:'garden',campusId:'garden',version:'1',crs:'LOCAL_EN_M',source,evidence,
  reference:[114,30],times:['2026-06-21T13:00:00+08:00','2026-06-21T15:00:00+08:00'],
  nodes:[['a',20,40,'南门','校门'],['b',120,40,'一教','教学楼'],['c',220,40,'书馆','图书馆'],['d',20,65,'竹园','景点'],['e',220,65,'北苑','食堂'],['f',120,10,'内院','景点']].map(([id,x,y,name,category])=>({id,x,y,name,category,z:null,access:id==='f'?'restricted':'walkable',hours:id==='e'?[7,20]:null})),
  edges:[['ab','a','b'],['bc','b','c'],['ad','a','d'],['de','d','e'],['ec','e','c'],['bf','b','f','restricted'],['fc','f','c','unknown']].map(([id,a,b,access='walkable'])=>({id,a,b,access,stairs:'unknown',oneWay:false})),
  blocks:[{id:'hall',x:35,y:46,w:80,d:13,h:30},{id:'lab',x:125,y:46,w:80,d:13,h:30}]}
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 function validate(data,now=Date.now()){
  function need(x,msg){if(!x)throw Error(msg)}
  const {crs,nodes,edges,blocks,times,evidence:ev}=data
  need(data.campusId==='garden'&&data.id==='garden'&&data.version==='1'&&crs==='LOCAL_EN_M','坐标或版本错误')
  need(ev.kind==='simulation'&&data.source===source&&ev.sourceIds.length===1&&ev.sourceIds[0]===source,'来源错误')
  need(data.reference.length===2&&data.reference.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=(i?90:180)),'参考经纬度')
  need(times.length>=2,'缺少时刻')
  for(const t of [...times,ev.issuedAt,ev.expiresAt,ev.observedAt]){
   if(t===null&&t!==ev.issuedAt&&!times.includes(t))continue
   need(typeof t==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/.test(t)&&Number.isFinite(Date.parse(t))&&new Date(Date.parse(t)+28800000).toISOString().slice(0,19)===t.slice(0,19),'时刻无效')
  }
  need(ev.expiresAt===null||Date.parse(ev.expiresAt)>now,'数据过期')
  const ids=new Set(),linked=new Set(),index=new Map()
  for(const obj of [...nodes,...edges,...blocks]){
   need(/^[a-z]{1,16}$/.test(obj.id)&&typeof obj.id==='string'&&!ids.has(obj.id),'编号错误或重复')
   ids.add(obj.id)
  }
  const point=p=>Number.isFinite(p.x)&&p.x>=0&&p.x<=240&&Number.isFinite(p.y)&&p.y>=0&&p.y<=110
  need(nodes.length>=2&&nodes.length<=12&&edges.length&&edges.length<=16&&blocks.length&&blocks.length<=32,'空场景')
  for(const p of nodes){
   need(point(p)&&(p.z===null||Number.isFinite(p.z))&&typeof p.name==='string'&&p.name.trim()&&typeof p.category==='string'&&['walkable','restricted','unknown'].includes(p.access),'地点错误')
   need(p.hours===null||Array.isArray(p.hours)&&p.hours.length===2&&p.hours.every(Number.isInteger)&&p.hours[0]>=0&&p.hours[0]<p.hours[1]&&p.hours[1]<=24,'开放时段错误')
   index.set(p.id,p)
  }
  for(const e of edges){
   need(index.has(e.a)&&index.has(e.b)&&distance(index.get(e.a),index.get(e.b))>0,'道路几何错误')
   need(['restricted','unknown','walkable'].includes(e.access)&&['yes','no','unknown'].includes(e.stairs)&&typeof e.oneWay==='boolean','通行属性')
   linked.add(e.a);linked.add(e.b)
  }
  need(linked.size===index.size,'孤立节点')
  for(const b of blocks)need(point(b)&&[b.w,b.d].every(v=>Number.isFinite(v)&&v>0)&&point({x:b.x+b.w,y:b.y+b.d})&&(b.h===null||Number.isFinite(b.h)&&b.h>0),'建筑几何错误')
  return data
 }
 function graph(d){
  validate(d)
  const by=new Map(d.nodes.map(p=>[p.id,p])),adj=new Map(d.nodes.map(p=>[p.id,[]]))
  for(const e of d.edges){
   const a=by.get(e.a),b=by.get(e.b)
   if([a,b,e].some(p=>p.access!=='walkable'))continue
   const m=distance(a,b)
   adj.get(e.a).push({a,b,m,id:e.id})
   if(!e.oneWay)adj.get(e.b).push({a:b,b:a,m,id:e.id})
  }
  function find({text='',category='',origin,radius=Infinity,hour}={}){
   const start=by.get(origin)
   if(origin&&!start||!(radius>=0)||hour!=null&&!(hour>=0&&hour<24))throw Error('查询条件无效')
   return d.nodes.filter(p=>p.access==='walkable'&&p.name.includes(text.trim())&&(!category||p.category===category)
    &&(hour==null||p.hours&&hour>=p.hours[0]&&hour<p.hours[1]))
    .map(p=>({...p,metres:start?distance(start,p):null})).filter(p=>!start||p.metres<=radius).sort((a,b)=>a.metres-b.metres)
  }
  function shortest(start,end){
   if([start,end].some(k=>by.get(k)?.access!=='walkable'))throw Error('地点未知或限制通行')
   const q=[{id:start,m:0,steps:[]}],seen=new Set()
   while(q.length){
    q.sort((a,b)=>a.m-b.m)
    const r=q.shift()
    if(seen.has(r.id))continue
    if(r.id===end)return r
    seen.add(r.id)
    for(const e of adj.get(r.id))if(!seen.has(e.b.id))q.push({id:e.b.id,m:r.m+e.m,steps:r.steps.concat(e)})
   }
   throw Error('没有可通行的路径')
  }
  return {find,shortest,by,adj,d}
 }
 const solar=(typeof module==='undefined'?createSense:require('./core.js')).sunPosition
 function sun(time,ref){
  if(!Number.isFinite(time)||time<Date.UTC(2000,0,1)||time>=Date.UTC(2100,0,1))throw Error('时间超出实验窗口（2000–2099）')
  const local=new Date(time+28800000)
  return solar(local.toISOString().slice(0,10),local.getUTCHours()+local.getUTCMinutes()/60+local.getUTCSeconds()/3600,...ref)
 }
 function slice(d,time){
  const {alt,az}=sun(time,d.reference),rad=Math.PI/180
  const state=alt<=0?'夜间':d.blocks.some(b=>b.h===null)?'缺少高度':'晴空估算'
  const shadows=state==='晴空估算'?d.blocks.map(b=>{
   const length=b.h/Math.tan(alt*rad),m=Math.min(length,120)
   return {b,dx:-Math.sin(az*rad)*m,dy:-Math.cos(az*rad)*m,capped:length>120}
  }):[]
  // A ground point lies in the swept rectangle iff the reverse segment hits its footprint.
  function shade(x,y){
   if(!shadows.length)return null
   return shadows.some(({b,dx,dy})=>{
    let lo=0,hi=1
    for(const [v,start,width,delta] of [[x,b.x,b.w,dx],[y,b.y,b.d,dy]]){
     if(Math.abs(delta)<1e-9){if(v<start||v>start+width)return false;continue}
     const t=(v-start)/delta,u=(v-start-width)/delta
     lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u))
    }
    return lo<=hi
   })
  }
  return {alt,az,state,shade,shadows,scenarioId:d.id,validAt:new Date(time).toISOString(),evidence:{...d.evidence,modelVersion:'flat-v1',datasetVersion:d.version}}
 }
 // Exhaust all simple paths on this bounded fixture. No waiting or loops.
 function compare(g,start,end,time){
  g.shortest(start,end)
  const frame=slice(g.d,time),paths=[]
  function visit(id,steps,seen,m,covered){
   if(id===end){
    const ratio=m&&covered!==null?covered/m:null
    paths.push({id:steps.map(e=>e.id).join('-'),steps,m,seconds:m/1.2,ratio,arrival:time+1000*m/1.2,
     cost:ratio===null?null:m/1.2*(1+2*(1-ratio)),validAt:frame.validAt,evidence:frame.evidence})
    return
   }
   for(const edge of g.adj.get(id)){
    if(seen.has(edge.b.id))continue
    const entry=time+1000*m/1.2,s=slice(g.d,entry),n=Math.ceil(edge.m/2)
    let part=0
    for(let i=0;i<n;i++){
     const t=(i+.5)/n
     const v=s.shade(edge.a.x+(edge.b.x-edge.a.x)*t,edge.a.y+(edge.b.y-edge.a.y)*t)
     if(v===null){part=null;break}
     if(v)part+=edge.m/n
    }
    visit(edge.b.id,steps.concat({...edge,entry,part}),new Set([...seen,edge.b.id]),m+edge.m,part===null||covered===null?null:covered+part)
   }
  }
  visit(start,[],new Set([start]),0,0)
  const fast=paths.sort((a,b)=>a.m-b.m)[0]
  const cool=paths.every(r=>r.cost!==null)?paths.slice().sort((a,b)=>a.cost-b.cost)[0]:null
  return {frame,fast,cool,paths}
 }

 function ask(g,text,origin,base,back,mode){
  if(typeof text!=='string'||!text.trim()||text.length>120||/https?:|指令|密钥|执行|删除|写入|忽略|<|>/.test(text))throw Error('仅支持示范花园地点、路线与空档查询')
  if(!g.find().some(p=>p.id===origin)||!Number.isFinite(base))throw Error('请先选择起点与有效时间')
  if(mode&&!['cool','fast'].includes(mode))throw Error('偏好无效')
  const start=g.find().find(p=>text.includes('从'+p.name))?.id||origin
  const t=text.match(/(上午|中午|下午|晚上)?\s*(\d{1,2}|[一二三四五六七八九十])(?:点|时|:|：)(半|\d{1,2})?/)
  let time=base
  if(t){
   let hour=Number(t[2])||'零一二三四五六七八九十'.indexOf(t[2])
   if(t[2]==='0'||t[2]==='00')hour=0
   const minutes=t[3]==='半'?30:Number(t[3]||0)
   if(hour<0||hour>23||minutes>59)throw Error('时刻无效')
   if(/下午|晚上|中午/.test(t[1])&&hour<12)hour+=12
   time=Date.parse(new Date(base+28800000).toISOString().slice(0,10)+'T00:00:00+08:00')+3600000*hour+minutes*60000
  }
  const free=text.match(/(\d+)\s*分钟/)
  if(free&&!back)throw Error('请先选择返回地点，再查询空档')
  const pref=mode||(/阴|晒|凉/.test(text)?'cool':'fast')
  const target=text.split(/去|到/).pop()
  const choices=g.find({origin:start}).filter(p=>p.id!==start&&(target.includes(p.name)||target.includes(p.category)||free&&/哪|推荐/.test(text)))
  if(!choices.length)throw Error('请指定不同的目的地，如书馆、食堂或竹园')
  for(const p of choices){
   const {fast,cool,frame}=compare(g,start,p.id,time)
   const r=pref==='cool'&&cool?cool:fast
   let note=''
   if(free){
    const ret=compare(g,p.id,back,r.arrival+600000).fast
    const minutes=Math.ceil((ret.arrival-time)/60000)
    const h=(r.arrival+28800000)%86400000/3600000
    if(!p.hours||h<p.hours[0]||h+1/6>p.hours[1]||minutes>Number(free[1]))continue
    note='，含停留 10 分和返回'+g.by.get(back).name+'共约 '+minutes+' 分'
   }
   return {start,end:p.id,time,pref,answer:g.by.get(start).name+' → '+p.name+'，'+r.m+' 米，约 '+Math.ceil(r.seconds/60)+' 分。'+
    (r.ratio===null?frame.state+'，遮阴未知，采用最快路线':(pref==='cool'?'遮阴优先':'最快')+'，估算遮阴 '+Math.round(r.ratio*100)+'%'+(r.m===fast.m?'，与最快用时相同':'，比最快多 '+(r.m-fast.m)+' 米'))+note+(p.hours?'。示例开放 '+p.hours.join('–')+' 时':'。开放未知')}
  }
  throw Error('暂无已知开放且能按时返回的地点')
 }
 return {demo,validate,distance,ask,sun,slice,compare,graph}
})()
if(typeof module!=='undefined')module.exports=Twin
