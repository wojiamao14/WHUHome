// Pure calendar rehearsal. Times are absolute milliseconds, walking is directional.
const JianWindow=(()=>{
 const minute=60000,day=1440*minute,zone=480*minute
 const fromDay=t=>Math.floor((t+zone)/day)*day-zone
 const end=p=>p.until>p.at?p.until:p.at+60*minute
 const marker=p=>p.pointOnly===true||(p.jian&&p.until-p.at===minute)
 const online=p=>/^(线上|在线课程|网课|腾讯会议|网络授课)/.test(p.location||'')
 function walker(engine,places,{speed=72,avoid=false}={}){
  const byId=new Map(places.map(x=>[x.id,x])),cache=new Map()
  const pace=[55,72,90].includes(speed)?speed:72
  return (from,to)=>{
   if(online(from)||online(to))return {reason:'online'}
   const a=byId.get(from.placeId),b=byId.get(to.placeId)
   if(!a||!b)return {reason:'unknown-place'}
   if(a.id===b.id)return {walk:0,metres:0}
   const key=a.id+'/'+b.id
   if(!cache.has(key)){
    const route=engine.route(a,b,0,!!avoid)
    cache.set(key,route?{walk:engine.estimate(route,pace),metres:Math.round(route.length)}:{reason:'no-path'})
   }
   return {...cache.get(key)}
  }
 }
 function evaluate(event,plans,walk,buffer=3,now=-Infinity){
  if(!Number.isFinite(event.at)||!Number.isFinite(event.until)||event.until<=event.at||!Number.isInteger(buffer)||buffer<0||buffer>60)throw Error('请核对活动时间和转场预留')
  const start=fromDay(event.at),stop=fromDay(event.until-1)+day
  const daily=plans.filter(x=>Number.isFinite(x.at)&&x.at<stop&&end(x)>start).sort((a,b)=>a.at-b.at||end(a)-end(b))
  const overlap=daily.filter(x=>x.at<event.until&&end(x)>event.at)
  if(marker(event))return {state:'point',overlap}
  const periods=daily.filter(x=>!marker(x))
  if(periods.some(x=>overlap.includes(x)))return {state:'conflict',overlap}
  const earlier=periods.filter(x=>end(x)<=event.at).sort((a,b)=>end(b)-end(a))
  const later=periods.filter(x=>x.at>=event.until)
  function leg(list,inbound){
   if(!list.length)return null
   const other=list[0]
   if(list.slice(1).some(x=>x.at<end(other)&&end(x)>other.at))return {other,reason:'overlap'}
   const [from,to]=inbound?[other,event]:[event,other]
   const r=walk(from,to)
   if(!Number.isFinite(r?.walk)||r.walk<0)return {other,reason:r?.reason||'no-path'}
   const total=Math.ceil(r.walk)+buffer
   const depart=inbound?Math.ceil(Math.max(end(from),now)/minute)*minute:end(from)
   const limit=inbound?depart+total*minute:other.at-total*minute
   const spare=Math.floor((to.at-depart)/minute)-total
   return {other,walk:Math.ceil(r.walk),metres:r.metres,buffer,limit,spare,depart}
  }
  const arrival=leg(earlier,true),departure=leg(later,false)
  const result={overlap,arrival,departure}
  if(arrival?.reason||departure?.reason)return {...result,state:'unknown'}
  const begin=Math.max(event.at,arrival?.limit??event.at)
  const finish=Math.min(event.until,departure?.limit??event.until)
  const minutes=Math.max(0,Math.floor((finish-begin)/minute))
  const state=!minutes?'none':begin===event.at&&finish===event.until?'full':'partial'
  return {...result,state,minutes,...(minutes?{begin,finish}:{})}
 }
 return {evaluate,walker}
})()
if(typeof module!=='undefined')module.exports=JianWindow
