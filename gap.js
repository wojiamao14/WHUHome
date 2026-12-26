// A visit between two commitments. All times are absolute milliseconds.
// The campus walking graph in createSense is undirected. Use its two shortest
// path trees, rooted at the start and the next appointment respectively.
const CampusGap=(()=>{
 const minute=60000
 const up=t=>Math.ceil(t/minute)*minute, down=t=>Math.floor(t/minute)*minute
 const end=p=>Number.isFinite(p.until)&&p.until>p.at?p.until:p.at+60*minute
 const allowed=p=>!!p&&!p.closed&&p.open!==false&&!['restricted','private','closed','no'].includes(p.access)
 function windowAt(plans,now,places){
  const ordered=plans.filter(p=>Number.isFinite(p?.at)).sort((a,b)=>a.at-b.at)
  const place=p=>p&&places.find(q=>q.id===p.placeId||p.placeId==null&&q.n===p.location)
  let start=now,last=null,next=null
  // Do not suggest leaving during class, even when commitments overlap.
  for(const p of ordered){
   if(p.at>start){next=p;break}
   if(!last||end(p)>=end(last))last=p
   start=Math.max(start,end(p))
  }
  const depart=up(start),available=next?Math.max(0,(down(next.at)-depart)/minute):null
  const recent=last&&start-end(last)<=60*minute
  return {depart,available,active:start>now,last:recent?last:null,from:recent?place(last):null,
   next,to:place(next),overlap:!!next&&ordered.some(p=>p!==next&&p.at===next.at&&place(p)?.id!==place(next)?.id)}
 }
 // Free intervals between classes on one Shanghai calendar day. Other events
 // split a long break; never bridge a meeting by adding the free minutes up.
 function breaks(plans,now){
  const day=t=>Math.floor((t+480*minute)/86400000)
  const sorted=plans.filter(p=>Number.isFinite(p?.at)).sort((x,y)=>x.at-y.at)
  const ranges=[],blocks=[]
  let last=0
  for(const p of sorted){
   if(p.courseSeries){
    if(last&&last<p.at&&day(last)===day(p.at)&&p.at>now)ranges.push([last,p.at])
    last=Math.max(last,end(p))
   }
   const prev=blocks[blocks.length-1]
   if(prev&&p.at<=prev.finish)prev.finish=Math.max(prev.finish,end(p))
   else blocks.push({at:p.at,finish:end(p)})
  }
  let index=0
  const result=[]
  for(const [start,until] of ranges){
   while(index<blocks.length&&blocks[index].finish<start)index++
   for(;index+1<blocks.length&&blocks[index].finish<until;index++){
    const depart=up(Math.max(now,blocks[index].finish)),finish=down(blocks[index+1].at)
    if(finish<=until&&finish-depart>=5*minute)result.push({start,until,depart,finish,minutes:(finish-depart)/minute})
   }
  }
  return result
 }
 function question(engine,text){
  const q=text.trim(),parsed=engine.parse(q),matches=parsed.matches
  const stay=q.match(/(?:停留|逛|留出|待|坐|自习|学习|学|读书|吃饭|休息|看展|运动)\s*([零〇一二两三四五六七八九十\d]+\s*分钟?|半个?小时|一刻钟)/)
  const total=engine.duration(stay?q.replace(stay[1],''):q)
  const destinationOnly=matches.length===1&&!/从|我在|起点/.test(q)&&/到|回|终点|赶去|去.{0,12}上课/.test(q)
  const kind=/食堂|吃饭|用餐|干饭|早饭|午饭|晚饭|午餐|晚餐/.test(q)?'用餐':
   /自习|读书|背单词|学习/.test(q)?'自习':/看展|展览/.test(q)?'展览':/运动|打球|跑步/.test(q)?'运动':parsed.kind
  return {total,stay:stay?engine.duration(stay[1]):null,kind,avoid:parsed.avoid,
   from:destinationOnly?null:matches[0],to:destinationOnly?matches[0]:matches.length>1?matches[matches.length-1]:null}
 }
 function plan(engine,{from,to,depart,free,stay,speed=72,buffer=5,avoid=false,deadline=null,stops,kind='不限'}){
  if(!allowed(from)||!allowed(to)||![from,to].every(p=>Number.isInteger(p.id)&&!!engine.pts[p.id]))throw Error('请选择可用的起点和最后要到的地点。')
  if(!Number.isFinite(depart)||deadline!==null&&!Number.isFinite(deadline)||!Number.isInteger(free)||free<5||free>360||
    !Number.isInteger(stay)||stay<1||stay>180||![55,72,90].includes(speed)||![0,5,10,15].includes(buffer))throw Error('空档填 5–360 分钟，停留填 1–180 分钟。')
  depart=up(depart)
  const finish=Math.min(depart+free*minute,deadline===null?Infinity:down(deadline))
  const budget=(finish-depart)/minute
  const left=engine.solve(from.id,0,avoid),right=from.id===to.id?left:engine.solve(to.id,0,avoid)
  const minutes=d=>Math.ceil(d/speed)
  const direct=minutes(left.dist[to.id])
  const rows=[]
  for(const p of stops){
   if(!engine.eligibleStop(p)||p.id===from.id||p.id===to.id||kind!=='不限'&&kind!==p.kind)continue
   const a=left.dist[p.id],b=right.dist[p.id]
   if(!Number.isFinite(a+b))continue
   const out=minutes(a),back=minutes(b),walk=out+back
   const maxStay=budget-walk-buffer,spare=maxStay-stay,arrive=depart+out*minute
   const leaveBy=finish-(buffer+back)*minute
   rows.push({p,out,back,walk,extra:walk-direct,maxStay,spare,arrive,leaveBy,metres:Math.round(a+b),
    leave:arrive+stay*minute,reach:arrive+(stay+back)*minute})
  }
  rows.sort((a,b)=>b.spare-a.spare||a.metres-b.metres||a.p.id-b.p.id)
  function path(tree,id){
   const result=[]
   for(let i=id;i>=0;i=tree.prev[i])result.push(i)
   return result
  }
  const fits=rows.filter(x=>x.spare>=0)
  const paths=r=>[path(left,r.p.id).reverse(),path(right,r.p.id)]
  // Both legs must fit. A one-way reachable radius would overstate the area.
  const fitsNode=id=>minutes(left.dist[id])+minutes(right.dist[id])+stay+buffer<=budget
  return {from,to,depart,finish,budget,direct,stay,speed,avoid,buffer,fits,nearest:rows[0],paths,fitsNode}
 }
 // Store public graph node IDs only. Don't copy class names, coordinates,
 // queries, route geometry or personal location fixes into an itinerary.
 function draft(trip,row,next){
  const {from,to,depart,finish,buffer,speed,stay,avoid}=trip
  const anchor=next&&down(next.at)===finish?{id:next.id??null,at:next.at,placeId:next.placeId??null}:null
  return {at:depart,until:finish,name:'课间 · '+row.p.n+' → '+to.n,early:-1,notified:false,url:'',
   gapTrip:{v:1,from:from.id,stop:row.p.id,to:to.id,buffer,speed,stay,avoid,anchor,leaveBy:row.leaveBy}}
 }
 function conflict(candidate,plans,now,existing=false){
  const g=candidate.gapTrip
  if(!existing&&now>candidate.at)return '已过计划出发时间，请重新计算。'
  if(!existing&&plans.some(p=>p.gapTrip&&p.at===candidate.at&&p.gapTrip.stop===g.stop))return '这段安排已经保存。'
  if(g.anchor&&!plans.some(p=>(p.id??null)===g.anchor.id&&p.at===g.anchor.at&&(p.placeId??null)===g.anchor.placeId))
   return '下一项安排已更改或移除，请重新核对。'
  if(plans.some(p=>(!existing||p.id!==candidate.id)&&p.at<candidate.until&&end(p)>candidate.at))
   return '与其他日程重叠，请重新计算。'
  return ''
 }
 function restore(engine,candidate){
  const g=candidate?.gapTrip,find=id=>engine.places.find(p=>p.id===id)
  if(g?.v!==1||typeof g.avoid!=='boolean')return null
  const stop=find(g.stop)
  if(!stop||!['自习','地标','展览','运动','用餐'].includes(stop.kind)||stop.n.includes('教工'))return null
  try{
   const trip=plan(engine,{from:find(g.from),to:find(g.to),depart:candidate.at,free:(candidate.until-candidate.at)/minute,
    stay:g.stay,buffer:g.buffer,avoid:g.avoid,speed:g.speed,stops:[stop]})
   const row=trip.fits[0]
   if(row&&row.leaveBy===g.leaveBy)return {trip,row}
  }catch{}
  return null
 }
 return {plan,windowAt,question,breaks,draft,conflict,restore}
})()
if(typeof module!=='undefined')module.exports=CampusGap
