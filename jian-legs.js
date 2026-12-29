// Decision tools for one real gap. No network calls or writes.
function createJianLegs(engine,places,Gap,Forecast,Review){
 const M=60000
 function context(a,b,now,prefs={}){
  if(!a||!b||!Number.isFinite(now)||!Number.isFinite(b.at))return null
  const from=places.find(p=>p.id===a.placeId),to=places.find(p=>p.id===b.placeId)
  if(!from||!to||[a,b].some(x=>/^(线上|在线课程|网课|腾讯会议|网络授课)/.test(x.location||'')))return null
  const speed=[55,72,90].includes(prefs.speed)?prefs.speed:72
  const end=Number.isFinite(a.until)&&(!Number.isFinite(a.at)||a.until>a.at)?a.until:Number.isFinite(a.at)?a.at+60*M:NaN
  if(!Number.isFinite(end))return null
  const depart=Math.ceil(Math.max(end,now)/M)*M
  const deadline=Math.floor(b.at/M)*M
  return {from,to,depart,deadline,speed,avoid:prefs.avoid===true,free:(deadline-depart)/M}
 }
 function departureWindow(ctx,selected){
  if(!ctx||ctx.free<4)return null
  const {from,to,speed,avoid,depart,deadline}=ctx
  const direct=from.id===to.id?0:engine.route(from,to,0,avoid)
  if(direct==null)return null
  const walk=direct===0?0:engine.estimate(direct,speed)
  const latest=deadline-(walk+3)*M
  if(latest<depart)return null
  const at=Number.isFinite(selected)?Math.min(latest,Math.max(depart,Math.ceil(selected/M)*M)):depart
  return {earliest:depart,latest,walk,ctx:{...ctx,depart:at,free:(deadline-at)/M}}
 }
 function stop(ctx,kind,stay){
  if(!ctx||ctx.free<5||ctx.free>360||!['用餐','自习'].includes(kind))return null
  const trip=Gap.plan(engine,{...ctx,kind,stay,buffer:5,stops:places})
  const options=trip.fits.slice(0,3)
  return {options,nearest:trip.nearest,trip}
 }
 function forecastState(data,time,duration,now){
  const wx=Forecast.trip(data,time,duration,now)
  if(!wx)return 'missing'
  if(wx.wet||wx.chance>=50)return 'rain'
  const hr=60*M
  for(let h=Math.floor(time/hr)*hr;h<time+duration;h+=hr){
   const r=data.rows[h]
   if(!Number.isFinite(r.sun))return 'missing'
   if(r.cloud>=85||r.sun<100)return 'dim'
  }
  return 'clear'
 }
 function shade(ctx,model,data,now,prefs={}){
  if(!ctx||ctx.from.id===ctx.to.id||ctx.free<=3)return {state:'short'}
  const {from,to,speed,depart,avoid,free}=ctx
  const list=engine.alternatives(from,to,avoid,{model,time:depart,speed,mode:'remote',detour:prefs.detour,effort:prefs.effort})
  if(!list.length)return {state:'noPath'}
  const shortest=list[0],best=list.find(r=>r.modes.includes(1))
  const base=engine.estimate(shortest,speed)
  if(base+3>free)return {state:'late',miss:base+3-free}
  if(shortest.shadow.metres===null)return {state:'night'}
  const measure=r=>({length:r.length,day:r.shadow.day,covered:r.shadow.covered,inside:r.shadow.unknown})
  const plain=Review.exposure(measure(shortest))
  if(!plain)return {state:'twilight'}
  if(!best||best===shortest)return {state:'same',base}
  const mins=engine.estimate(best,speed),extra=mins-base
  if(mins+3>free)return {state:'late',miss:mins+3-free,base,extra}
  const delta=Review.delta(measure(shortest),measure(best))
  if(!delta||delta[0]<=0)return {state:'uncertain',base,extra}
  const state=forecastState(data,depart,mins*M,now)
  if(state==='rain'||state==='dim')return {state,base,extra}
  return {state,base,extra,delta,spare:free-mins-3,arrive:depart+mins*M}
 }
 return {context,departureWindow,stop,shade}
}
if(typeof module!=='undefined')module.exports=createJianLegs
