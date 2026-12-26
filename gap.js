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
 // Keep explicit times separate from an inferred free window. All inputs
 // and displayed values use the campus time zone, even on a foreign phone.
 const local=t=>new Date(t+480*minute).toISOString().slice(0,16)
 function readTime(value){
  if(!value)return null
  const ms=Date.parse(value+':00+08:00')
  return Number.isFinite(ms)&&local(ms)===value?ms:NaN
 }
 function timeRequest(engine,text,now=Date.now(),plans=[]){
  const q=text.trim(),error='请写明一个有效时刻，或分别标出出发和到达时间。'
  if(/(?:周|星期)[日天一二三四五六]|[0-9一二三四五六七八九十]月|\d{4}[-/]\d|昨天|大后天/.test(q))
   return {error:'请用今天、明天或后天，加上具体时刻。其他日期可手动选。'}
  const matches=[...q.matchAll(new RegExp(engine.clockPattern.source,'g'))]
  const relative=[...q.matchAll(/(?:[零〇一二两三四五六七八九十\d]+个?(?:半)?小时(?:[零〇一二两三四五六七八九十\d]+分钟?)?|半个?小时|一刻钟|[零〇一二两三四五六七八九十\d]+分钟?)\s*(?:以)?后/g)]
  if(relative.length){
   const m=relative[0],prefix=q.slice(0,m.index),suffix=q.slice(m.index+m[0].length).trim()
   if(relative.length>1||matches.length||/明天|后天|明早|明晚/.test(q)||/吃饭|自习|看展|停留/.test(prefix))return {error}
   const delta=engine.duration(m[0])
   if(!Number.isInteger(delta)||delta<1||delta>1440)return {error:'请填写 1 分钟至 24 小时内的相对时间。'}
   const end=/^(?:到|回到|赶到|抵达|上课)/.test(suffix)
   return {[end?'limit':'start']:local(up(now+delta*minute)),rest:prefix+suffix}
  }
  if(!matches.length){
   if(/明天|后天|明早|明晚/.test(q)){
    if(/课间/.test(q)){
     const day=local(now+(/后天/.test(q)?2:1)*86400000).slice(0,10)
     const slots=breaks(plans,now).filter(s=>local(s.depart).startsWith(day))
     if(!slots.length)return {error:'当天没有明确的两课间空档，请核对课表或填写出发时刻。'}
     if(slots.length>1&&!/第一(?:个|段|次)/.test(q))return {error:'当天有多段课间，请选具体时段，或说“第一段课间”。'}
     return {start:local(slots[0].depart),limit:local(slots[0].finish)}
    }
    return {error:'请补充具体时刻，例如明天下午三点出发。'}
   }
   return {}
  }
  if(matches.length>2)return {error}
  const result={}
  let dayText='',part=''
  for(let i=0;i<matches.length;i++){
   const m=matches[i],before=q.slice(i?matches[i-1].index+matches[i-1][0].length:0,m.index)
   const after=q.slice(m.index+m[0].length,matches[i+1]?.index).trim().replace(/^整/,'')
   const dates=(before+m[0]).match(/今天|今早|今晚|明天|明早|明晚|后天/g)||[]
   if(dates.length>1)return {error}
   if(dates.length)dayText=dates[0].startsWith('明')?'明天':dates[0]==='后天'?'后天':'今天'
   if(m[1])part=m[1]
   else if(dates.length)part=''
   const inferred=i&&!m[1]&&m[3]==='点'&&/下午|晚上|傍晚|明晚|今晚|明天晚/.test(part)?'下午':''
   const value=engine.parseClock(dayText+inferred+m[0],now)
   if(!value||value.slice(11)>='24:00'||/^(?:上午|早上|凌晨|明早|今早)/.test(m[0].trim())&&+value.slice(11,13)>12)return {error}
   const by=/^(?:前|之前|到|赶到|抵达|上课|回到)/.test(after)||/(?:到达|抵达|截止|最迟|最晚)\s*$/.test(before)
   const leave=/^(?:出发|动身|开走|去|从|前往|走)/.test(after)||/出发(?:时间)?\s*$/.test(before)
   const role=by&&!after.startsWith('前往')?'limit':leave?'start':null
   if(matches.length===2&&!role)return {error}
   const key=role||'limit'
   if(result[key])return {error}
   result[key]=value
  }
  if(result.start&&result.limit&&result.start>=result.limit)return {error:'到达时间须晚于出发时间，跨日请明确写明日期。'}
  if(result.start&&readTime(result.start)<now||result.limit&&readTime(result.limit)<=now)return {error:'指定时刻已过，请调整时间或明确写明明天。'}
  return result
 }
 function schedule(plans,now,places,{start='',limit=''}={}){
  const at=readTime(start),by=readTime(limit)
  if(Number.isNaN(at)||Number.isNaN(by))return {error:'请检查日期和时间。'}
  if(at!==null&&at<now||by!==null&&by<=now)return {error:'指定时刻已过，请重新选择。'}
  const c=windowAt(plans,at??now,places)
  if(at!==null&&c.active)return {error:'指定出发时刻与日程重叠，请调整时间。'}
  const deadline=Math.min(by??Infinity,c.next?.at??Infinity)
  if(deadline<=c.depart)return {error:'当前安排结束后已赶不上指定时间，请另选时段。'}
  return {...c,deadline:Number.isFinite(deadline)?deadline:null,available:Number.isFinite(deadline)?Math.floor((deadline-c.depart)/minute):null,
   capped:by!==null&&deadline<by,manualEnd:by!==null&&by<(c.next?.at??Infinity)}
 }
 function question(engine,text){
  const q=text.trim(),parsed=engine.parse(q),matches=parsed.matches
  const stay=q.match(/(?:停留|逛|留出|待|坐|自习|学习|学|读书|吃饭|休息|看展|运动)\s*([零〇一二两三四五六七八九十\d]+\s*分钟?|半个?小时|一刻钟)/)
  const total=engine.duration((stay?q.replace(stay[0],''):q).replace(new RegExp(engine.clockPattern.source,'g'),''))
  const destinationOnly=matches.length===1&&!/从|我在|起点/.test(q)&&/到|回|终点|赶去|去.{0,12}上课/.test(q)
  const kind=/食堂|吃饭|用餐|干饭|早饭|午饭|晚饭|午餐|晚餐/.test(q)?'用餐':
   /自习|读书|背单词|学习/.test(q)?'自习':/看展|展览/.test(q)?'展览':/运动|打球|跑步/.test(q)?'运动':parsed.kind
  return {total,stay:stay?engine.duration(stay[1]):null,kind,avoid:parsed.avoid,shade:parsed.mode===1,
   from:destinationOnly?null:matches[0],to:destinationOnly?matches[0]:matches.length>1?matches[matches.length-1]:null}
 }
 function plan(engine,{from,to,depart,free,stay,speed=72,buffer=5,avoid=false,deadline=null,stops,kind='不限',knownOnly=false}){
  if(!allowed(from)||!allowed(to)||![from,to].every(p=>Number.isInteger(p.id)&&!!engine.pts[p.id]))throw Error('请选择可用的起点和最后要到的地点。')
  if(!Number.isFinite(depart)||deadline!==null&&!Number.isFinite(deadline)||!Number.isInteger(free)||free<5||free>360||
    !Number.isInteger(stay)||stay<1||stay>180||![55,72,90].includes(speed)||![0,5,10,15].includes(buffer))throw Error('空档填 5–360 分钟，停留填 1–180 分钟。')
  depart=up(depart)
  const finish=Math.min(depart+free*minute,deadline===null?Infinity:down(deadline))
  const budget=(finish-depart)/minute
  const left=engine.solve(from.id,0,avoid),right=from.id===to.id?left:engine.solve(to.id,0,avoid)
  const minutes=d=>Math.ceil(d/speed)
  const direct=minutes(left.dist[to.id])
  const rows=[],excluded=[]
  for(const p of stops){
   if(!engine.eligibleStop(p)||p.id===from.id||p.id===to.id||kind!=='不限'&&kind!==p.kind)continue
   const a=left.dist[p.id],b=right.dist[p.id]
   if(!Number.isFinite(a+b))continue
   const out=minutes(a),back=minutes(b),walk=out+back
   const arrive=depart+out*minute,access=engine.hours.visit(p,arrive,stay)
   const maxStay=Math.min(budget-walk-buffer,access.max??Infinity)
   if(access.state==='skip'||knownOnly&&access.state!=='regular'){
    excluded.push({p,arrive,access,shorter:access.max&&maxStay>0?maxStay:null})
    continue
   }
   const spare=maxStay-stay,leaveBy=arrive+maxStay*minute
   rows.push({p,out,back,walk,access,extra:walk-direct,maxStay,spare,arrive,leaveBy,metres:Math.round(a+b),
    leave:arrive+stay*minute,reach:arrive+(stay+back)*minute})
  }
  rows.sort((a,b)=>b.spare-a.spare||a.metres-b.metres||a.p.id-b.p.id)
  function path(tree,id){
   const result=[]
   for(let i=id;i>=0;i=tree.prev[i])result.push(i)
   return result
  }
  const fits=rows.filter(x=>x.spare>=0)
  const paths=r=>r.legs?r.legs.map(l=>l.path):[path(left,r.p.id).reverse(),path(right,r.p.id)]
  // Both legs must fit. A one-way reachable radius would overstate the area.
  const fitsNode=id=>minutes(left.dist[id])+minutes(right.dist[id])+stay+buffer<=budget
  return {from,to,depart,finish,budget,direct,stay,speed,avoid,buffer,knownOnly,excluded,fits,nearest:rows[0],paths,fitsNode}
 }
 // Compare the feasible combinations, not a single shade route retraced
 // backwards. The second search starts after the first walk and the visit.
 function compare(engine,trip,stop,model,detour=30){
  if(!model||![0,10,20,30,50].includes(detour))return null
  const {from,to,speed,avoid,stay,buffer,budget,finish,depart}=trip
  const p=stop.p,options=[],over=[],second=new Map()
  const choices=(a,b,time)=>engine.alternatives(a,b,avoid,{model,mode:'remote',time,speed,detour})
   .filter(r=>r.modes.includes(0)||r.modes.includes(1))
  for(const first of choices(from,p,depart)){
   const out=engine.estimate(first,speed),arrive=depart+out*minute,leave=arrive+stay*minute
   const access=engine.hours.visit(p,arrive,stay)
   if(access.state==='skip'||trip.knownOnly&&access.state!=='regular')continue
   if(!second.has(leave))second.set(leave,choices(p,to,leave))
   for(const last of second.get(leave)){
    const back=engine.estimate(last,speed),walk=out+back,maxStay=Math.min(budget-walk-buffer,access.max??Infinity),spare=maxStay-stay
    const legs=[first,last],length=first.length+last.length
    const sum=key=>first.shadow[key]+last.shadow[key]
    const day=sum('day'),unknown=sum('unknown'),covered=sum('covered')
    if(![length,day,unknown,covered].every(Number.isFinite)||length<=0)return null
    const shade={ratio:day>0?covered/length:null,day,covered,unknown,sun:Math.max(0,day-covered-unknown),
     detour,modes:legs.map(l=>l.modes.includes(0)?0:1)}
    if(spare<0){over.push({need:-spare,ratio:shade.ratio});continue}
    options.push({p,legs,shade,out,back,walk,access,maxStay,spare,extra:walk-trip.direct,metres:Math.round(length),
     arrive,leave,leaveBy:arrive+maxStay*minute,reach:leave+back*minute})
   }
  }
  const baseline=options.find(r=>r.shade.modes.every(m=>m===0))
  if(!baseline)return null
  let best=baseline
  for(const r of options){
   if(r.shade.ratio===null||baseline.shade.ratio===null)continue
   const gain=r.shade.ratio-best.shade.ratio
   if(gain>1e-8||Math.abs(gain)<1e-8&&r.walk<best.walk)best=r
  }
  // A possible smaller visit is never selected automatically. Recompute
  // both legs at its new times on request instead of reusing a rejected path.
  const shorter=over.filter(x=>x.need<stay&&x.need<=5&&best.shade.ratio!==null&&x.ratio>best.shade.ratio+1e-8)
   .sort((a,b)=>a.need-b.need)[0]
  return {baseline,best,options,rejected:over.length,tryLess:shorter?.need??null}
 }
 // Store public graph node IDs only. Don't copy class names, coordinates,
 // queries, route geometry or personal location fixes into an itinerary.
 function draft(trip,row,next){
  const {from,to,depart,finish,buffer,speed,stay,avoid}=trip
  const anchor=next&&down(next.at)===finish?{id:next.id??null,at:next.at,placeId:next.placeId??null}:null
  return {at:depart,until:finish,name:'课间 · '+row.p.n+' → '+to.n,early:-1,notified:false,url:'',
   gapTrip:{v:1,from:from.id,stop:row.p.id,to:to.id,buffer,speed,stay,avoid,anchor,leaveBy:row.leaveBy,
    ...(row.shade?.modes.includes(1)?{shade:{modes:row.shade.modes,detour:row.shade.detour,out:row.out}}:{})}}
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
 function restore(engine,candidate,model=null){
  const g=candidate?.gapTrip,find=id=>engine.places.find(p=>p.id===id)
  if(g?.v!==1||typeof g.avoid!=='boolean')return null
  const stop=find(g.stop)
  if(!stop||!['自习','地标','展览','运动','用餐'].includes(stop.kind)||stop.n.includes('教工'))return null
  try{
   const trip=plan(engine,{from:find(g.from),to:find(g.to),depart:candidate.at,free:(candidate.until-candidate.at)/minute,
    stay:g.stay,buffer:g.buffer,avoid:g.avoid,speed:g.speed,stops:[stop]})
   const row=trip.fits[0]
   if(!row)return null
   // Older plans used only the next class to limit departure. Recompute
   // the earlier closing bound, without modifying that calendar item.
   const matches=r=>r.leaveBy===g.leaveBy||r.access.limit===r.leaveBy&&trip.finish-(trip.buffer+r.back)*minute===g.leaveBy
   if(g.shade){
    const {detour,out,modes}=g.shade
    if(!Array.isArray(modes)||modes.length!==2||!modes.includes(1)||!modes.every(x=>x===0||x===1)||!Number.isInteger(detour))return null
    const comparison=compare(engine,trip,row,model,detour)
    const picked=comparison?.options.find(x=>x.shade.modes.every((m,i)=>m===modes[i]))
    if(!picked||!matches(picked)||picked.out!==out)return null
    return {trip,row:picked,comparison}
   }
   if(matches(row))return {trip,row}
  }catch{}
  return null
 }
 // Do not spend either walk, the spare time or the arrival buffer on study.
 function focusWindow(row,tasks,now){
  const start=Math.max(now,row.arrive),stop=Math.min(row.leave,row.leaveBy)
  const minutes=Math.max(0,Math.floor((stop-start)/minute))
  const due=t=>t.due==null||t.due===0?Infinity:Number.isFinite(t.due)?t.due:-Infinity
  const priority=t=>({'高':0,'普通':1,'低':2})[t.priority]??1
  const fits=tasks.filter(t=>!t.done&&Number.isInteger(t.cost)&&t.cost>0&&t.cost<=minutes&&start+t.cost*minute<=due(t))
   .sort((a,b)=>due(a)-due(b)||priority(a)-priority(b)||a.cost-b.cost)
  return {start,stop,minutes,fits,ready:now>=row.arrive&&minutes>0}
 }
 return {plan,windowAt,question,timeRequest,schedule,breaks,draft,conflict,restore,compare,focusWindow}
})()
if(typeof module!=='undefined')module.exports=CampusGap
