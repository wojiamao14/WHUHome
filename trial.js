// No calendar writes, notification APIs or network requests in the simulator.
const CourseTrial=(()=>{
 const day=86400000,min=60000,ymd=t=>new Date(t+8*3600000).toISOString().slice(0,10)
 const midnight=d=>Date.parse(d+'T00:00:00+08:00')
 const start=t=>midnight(ymd(t))
 const monday=t=>start(t)-((new Date(t+8*3600000).getUTCDay()+6)%7)*day
 const week=(t,first)=>Math.floor((start(t)-midnight(first))/(7*day))+1
 function valid(d){
  const v=midnight(d)
  return /^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(v)&&ymd(v)===d
 }
 function expand(s,term){
  if(!valid(term.first)||monday(midnight(term.first))!==midnight(term.first)||!Number.isInteger(term.count)||term.count<1||term.count>30)throw Error('请核对第一周的周一和总周数')
  const dates=new Set(),base=midnight(term.first)
  if(s.date){
   if(!valid(s.date))throw Error('日期无效')
   const repeat=Number(s.repeat||1),step=Number(s.step||1)
   if(!Number.isInteger(repeat)||repeat<1||repeat>30||![1,2].includes(step))throw Error('次数填 1 至 30，间隔填 1 或 2 周')
   for(let i=0;i<repeat;i++)dates.add(midnight(s.date)+7*step*i*day)
  }else{
   const wd=Number(s.wd)
   if(!Number.isInteger(wd)||wd<1||wd>7)throw Error('请核对星期')
   for(const part of String(s.weeks).replace(/[第周\s()（）]/g,'').split(/[,，、]/)){
    const m=part.match(/^(\d{1,2})(?:[-~至—](\d{1,2}))?([单双])?$/)
    if(!m||+m[1]<1||+(m[2]||m[1])<+m[1]||+(m[2]||m[1])>term.count)throw Error('周次请填 1-16、2-12双 或 1,3,5')
    for(let i=+m[1];i<=+(m[2]||m[1]);i++)if(!m[3]||i%2===(m[3]==='单'?1:0))dates.add(base+((i-1)*7+wd-1)*day)
   }
  }
  if(!dates.size)throw Error('所选周次没有上课日')
  const clock=t=>/^([01]?\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.split(':')[0])*60+Number(t.slice(-2)):NaN
  const from=clock(s.from),to=clock(s.to)
  if(!(from<to))throw Error('请填写同一天的起止时刻，结束须晚于开始')
  const name=(s.name||'').trim(),location=(s.room||'').trim()
  if(!name||name.length>80||location.length>100)throw Error('请检查课程名和地点长度')
  return [...dates].sort((a,b)=>a-b).map(t=>{
   if(t<base||t>=base+term.count*7*day)throw Error(ymd(t)+' 超出所选学期，请调整起始周或总周数')
   return {name,location,at:t+from*min,until:t+to*min}
  })
 }
 function paste(text,term){
  const lines=text.trim().split(/\r?\n/).filter(x=>x.trim())
  if(!lines.length||lines.length>60)throw Error('请粘贴 1 至 60 行课表')
  let rows=[]
  lines.forEach((line,i)=>{
   try{
    const x=line.split(line.includes('\t')?'\t':/[,，]/).map(v=>v.trim())
    if(x.length<4||x.length>7)throw Error('请核对列数')
    const [name,date,from,to,room,repeat,step]=x
    rows.push(...expand({name,date,from,to,room,repeat,step},term))
   }catch(e){throw Error('第 '+(i+1)+' 行，'+e.message)}
  })
  return rows
 }
 const online=p=>/^(线上|在线课程|网课|腾讯会议|网络授课)/.test(p.location||'')
 function analyzer(engine){
  const cache=new Map()
  function travel(a,b,p){
   if(!a.place||!b.place)return null
   const key=[a.place.id,b.place.id,p.avoid].join('/')
   if(!cache.has(key)){
    const r=a.place.id===b.place.id?{length:0}:engine.route(a.place,b.place,0,p.avoid)
    cache.set(key,r?Math.round(r.length*1000)/1000:null)
   }
   return cache.get(key)
  }
  return function analyze(input,p){
   const rows=input.slice().sort((a,b)=>a.at-b.at||a.until-b.until)
   const days=new Map(),issues=[],weeks=new Set(),missing=rows.filter(r=>!r.place&&!online(r))
   let conflicts=0,late=0,tight=0,minutes=0,unknown=0,early=0,span=0,lunch=0,legs=0
   const add=x=>{issues.push(x);if(x.rank<3)weeks.add(week(x.b.at,p.first))}
   let active=[]
   for(const b of rows){
    active=active.filter(a=>a.until>b.at)
    for(const a of active){
     conflicts++
     add({a,b,rank:0,gap:Math.floor((b.at-a.until)/min),overlap:Math.ceil((Math.min(a.until,b.until)-b.at)/min)})
    }
    active.push(b)
    const d=start(b.at)
    if(!days.has(d))days.set(d,[])
    days.get(d).push(b)
   }
   let prev=null
   for(const [date,list] of days){
    // A lab already on the calendar can end after midnight. Do not infer overnight commutes.
    if(prev&&prev.until<date)prev=null
    if(list[0].at<=date+480*min)early++
    span+=Math.ceil((Math.max(...list.map(x=>x.until))-list[0].at)/min)
    let busy=Math.max(date+720*min,prev?.until||0),free=0
    for(const b of list){
     free=Math.max(free,Math.min(b.at,date+840*min)-busy)
     busy=Math.max(busy,b.until)
     if(prev&&prev.until<=b.at&&!online(prev)&&!online(b)){
      const a=prev,gap=Math.floor((b.at-a.until)/min),distance=travel(a,b,p)
      if(distance===null){
       unknown++
       add({a,b,gap,rank:2})
      }else{
       const walk=Math.ceil(distance/p.speed),reserve=p.buffer+p.early
       const slack=gap-walk-reserve,slow=gap-Math.ceil(distance/Math.min(55,p.speed))-reserve
       minutes+=walk;legs++
       if(slack<0)late++
       else if(slow<0)tight++
       add({a,b,gap,walk,distance,slack,slow,rank:slack<0?1:slow<0?2:3})
      }
     }
     if(!prev||prev.until<=b.until)prev=b
    }
    if(Math.max(free,date+840*min-busy)>=45*min)lunch++
   }
   issues.sort((x,y)=>x.rank-y.rank||(x.slack??x.gap)-(y.slack??y.gap)||x.b.at-y.b.at)
   const grouped=new Map()
   for(const x of issues){
    const key=JSON.stringify([x.rank,x.a.name,x.b.name,x.a.place?.id,x.b.place?.id,x.a.location,x.b.location,x.gap,x.overlap,x.b.at%day])
    if(!grouped.has(key))grouped.set(key,[])
    grouped.get(key).push(x)
   }
   return {count:rows.length,conflicts,late,unknown,tight,minutes,legs,early,lunch,span,days:days.size,
    weeks:[...weeks].sort((a,b)=>a-b),missing,groups:[...grouped.values()]}
  }
 }
 // Room corrections belong to one teaching group, never every use of a short building name.
 function classrooms(term,extras){
  const groups=new Map()
  function collect(p,index,side){
   if(online(p))return
   const key=JSON.stringify([index,p.courseSeries,p.name,p.location,p.placeId])
   if(!groups.has(key))groups.set(key,{first:p,side,rows:[]})
   groups.get(key).rows.push(p)
  }
  for(const p of term)collect(p,-1,null)
  extras.forEach((extra,i)=>extra.rows.forEach(p=>collect(p,i,extra.side)))
  return [...groups.values()]
 }
 function correctRoom(s,room,id){
  if(room.side){
   for(const p of room.rows){
    if(id==null)delete p.trialPoint
    else p.trialPoint=id
   }
  }else{
   s.points=(s.points||[]).filter(([k])=>k!==room.first.id)
   if(id!=null)s.points.push([room.first.id,id])
  }
 }
 // Old drafts used the literal room text as a global override.
 function migrateRooms(s,rooms){
  let ambiguous=0
  for(const [label,id] of s.links||[]){
   const candidates=rooms.filter(r=>r.first.location===label)
   if(candidates.length===1)correctRoom(s,candidates[0],id)
   else if(candidates.length>1)ambiguous++
  }
  s.links=[]
  return ambiguous
 }
 function changedDays(a,b){
  const aa=new Set(a.map(p=>ymd(p.at))),bb=new Set(b.map(p=>ymd(p.at)))
  const only=(x,y)=>[...x].filter(d=>!y.has(d)).sort()
  return {added:only(bb,aa),removed:only(aa,bb)}
 }
 // Group order differs between plans. Only match an unambiguous pair on the same calendar day.
 function counterpart(groups,x){
  const matches=[]
  for(const [i,group] of groups.entries())for(const [j,y] of group.entries()){
   if(x.a.name===y.a.name&&x.b.name===y.b.name&&ymd(x.b.at)===ymd(y.b.at))matches.push({i,j,y})
  }
  if(matches.length===1)return matches[0]
 }
 return {day,midnight,monday,valid,ymd,week,expand,paste,online,analyzer,counterpart,classrooms,correctRoom,migrateRooms,changedDays}
})()
if(typeof module!=='undefined')module.exports=CourseTrial
