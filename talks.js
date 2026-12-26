// Only reviewed university notices may be offered as upcoming events.
// The extractor provides archival evidence, never independent confirmation.
const CampusTalks=(()=>{
 const url=/^https:\/\/www\.whu\.edu\.cn\/info\/5231\/(\d+)\.htm$/
 const title=/^珞珈讲坛第\d+讲预告$/
 const day=/^\d{4}-\d{2}-\d{2}$/
 const clean=s=>typeof s==='string'&&s.trim()&&s.length<=160
 const pad=n=>String(n).padStart(2,'0')
 function extract(n){
  if(!title.test(n?.t)||!url.test(n.u)||!day.test(n.d)||typeof n.body!=='string'||/取消|延期|改期|变更/.test(n.body))return null
  const lines=n.body.slice(0,1600).split(/\r?\n/).map(l=>l.trim())
  function field(label){
   const values=lines.filter(s=>label.test(s))
   return values.length===1?values[0].replace(label,'').trim():''
  }
  const when=field(/^时\s*间\s*[：:]/).replace(/\s/g,'').replace(/：/g,':')
  const venue=field(/^地\s*点\s*[：:]/),speaker=field(/^主讲人\s*[：:]/),topic=field(/^(?:题\s*目|主题)\s*[：:]/)
  const m=when.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日(?:[（(](?:周|星期)([一二三四五六日天])[）)])?(上午|下午|晚上)?(\d{1,2}):(\d{2})(?:[-—至~](\d{1,2}):(\d{2}))?$/)
  if(!m||![speaker,venue,topic].every(clean))return null
  const [,year,month,date,week,part,h,min,h2,min2]=m
  const d=year+'-'+pad(month)+'-'+pad(date)
  if(n.event&&n.event!==d||week&&'日一二三四五六'[new Date(d+'T00:00Z').getUTCDay()]!==week.replace('天','日'))return null
  if(part==='上午'&&+h>=12||['下午','晚上'].includes(part)&&+h<12)return null
  return {t:n.t,u:n.u,s:n.s,d:n.d,start:d+'T'+pad(h)+':'+min,end:h2?d+'T'+pad(h2)+':'+min2:null,venue,speaker,topic}
 }
 function catalogue(reviewed,notices,places,date){
  const seen=new Set(),titles=new Set(),out=[]
  function add(n,checked){
   if(!n||!title.test(n.t)||!url.test(n.u)||seen.has(n.u)||titles.has(n.t))return
   if(![n.s,n.speaker,n.topic,n.venue].every(clean)||!day.test(n.d)||!date(n.d).value)return
   if(checked&&(!day.test(n.checked)||!date(n.checked).value||n.checked<n.d))return
   const start=date(n.start),end=date(n.end)
   if(!start.at||n.d>start.value.slice(0,10)||n.end!==null&&(!end.at||end.at<=start.at))return
   if(!checked&&start.value>'2026-12-18T23:59')return
   // A room without a reviewed graph match remains text only.
   const place=n.venue==='武汉大学樱顶老图书馆'?places.find(p=>p.id===4464&&p.n==='老图书馆'):null
   seen.add(n.u);titles.add(n.t)
   out.push({id:'event:whu:'+n.u.match(url)[1],publicTalk:true,verified:checked,name:n.t,category:'讲座',
    url:n.u,updated:n.checked||n.d,issued:n.d,organizer:n.s,speaker:n.speaker,topic:n.topic,
    venue:n.venue,place,start,end,deadline:date(null)})
  }
  reviewed.forEach(n=>add(n,true))
  notices.forEach(n=>add(extract(n),false))
  return out.sort((a,b)=>a.start.at-b.start.at)
 }
 function changed(t,notices){
  return notices.some(n=>n.u===t.url&&(n.t!==t.name||n.d!==t.issued||n.event!==undefined&&n.event!==t.start.value.slice(0,10)))
 }
 function status(t,now){
  if(!t.verified||t.start.at<=now)return '往期预告'
  return '即将开始'
 }
 // Estimate only minutes supported by a graph path. Never interpret an
 // unknown building or a missing appointment as a zero-length walk.
 function assess(engine,t,plans,{now,stay,speed=72,buffer=5,avoid=false,from=null}){
  const M=60000,at=t.start.at,until=at+stay*M,finish=p=>p.until>p.at?p.until:p.at+60*M
  const sameDay=time=>Math.floor((time+480*M)/86400000)===Math.floor((at+480*M)/86400000)
  if(!Number.isFinite(now)||!Number.isInteger(stay)||stay<1||stay>240||!sameDay(until)||
     ![55,72,90].includes(speed)||![0,5,10,15].includes(buffer)||t.end.at&&until>t.end.at)return null
  const ordered=plans.filter(p=>p.sourceId!==t.id&&Number.isFinite(p.at))
  const clashes=ordered.filter(p=>p.at<until&&finish(p)>at)
  const prior=ordered.filter(p=>finish(p)<=at&&sameDay(finish(p))).sort((a,b)=>finish(b)-finish(a))
  const later=ordered.filter(p=>p.at>=at&&sameDay(p.at)).sort((a,b)=>a.at-b.at)
  const prev=prior[0],next=later[0]
  const match=(p,side)=>engine.places.find(q=>q.id===(p.gapTrip?.[side]??p.placeId)||p.placeId==null&&q.n===p.location)
  function endpoint(list,side,time){
   if(!list.length)return null
   const p=match(list[0],side)
   return p&&list.every(x=>time(x)!==time(list[0])||match(x,side)?.id===p.id)?p:null
  }
  const a=from?engine.places.find(p=>p.id===from):endpoint(prior,'to',finish)
  const b=endpoint(later,'from',p=>p.at)
  const tree=t.place&&engine.solve(t.place.id,0,avoid)
  const walk=p=>tree&&p?Math.ceil(tree.dist[p.id]/speed):null
  const before=walk(a),after=walk(b)
  const depart=Number.isFinite(before)?at-(before+buffer)*M:null
  const leaveBy=Number.isFinite(after)?next.at-(after+buffer)*M:null
  const earliest=Math.max(now,prev?finish(prev):0)
  const shortIn=depart===null?null:Math.max(0,Math.ceil((earliest-depart)/M))
  const maxStay=next?Math.max(0,Math.floor(((leaveBy??next.at)-at)/M)):null
  const blocked=!!(clashes.length||shortIn||before===Infinity||after===Infinity||leaveBy!==null&&leaveBy<until)
  return {at,until,stay,prev,next,a,b,before,after,depart,leaveBy,maxStay,shortIn,clashes,blocked,
   partial:before===null||after===null,speed,buffer,avoid,from}
 }
 return {extract,catalogue,changed,status,assess}
})()
if(typeof module!=='undefined')module.exports=CampusTalks
