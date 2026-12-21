// Open-Meteo hourly totals and radiation means are labelled by the end of the hour.
const tripWeather=(()=>{
 const hour=3600000
 const valid=(n,max,min=0)=>Number.isFinite(n)&&n>=min&&n<=max
 const parse=t=>/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t)?Date.parse(t+':00+08:00'):NaN
 function decode(d,now){
  const a=d?.hourly,t=parse(d?.current?.time)
  if(d?.utc_offset_seconds!==28800||!Number.isFinite(t)||Math.abs(now-t)>5400000||
     !Array.isArray(a?.time)||a.time.length<2||a.time.length>192)return null
  const rows={}
  for(let i=0;i<a.time.length-1;i++){
   const start=parse(a.time[i])
   if(!Number.isFinite(start)||start%hour||parse(a.time[i+1])!==start+hour)return null
   const temp=a.temperature_2m?.[i],feel=a.apparent_temperature?.[i],cloud=a.cloud_cover?.[i]
   const rain=a.precipitation?.[i+1],chance=a.precipitation_probability?.[i+1],sun=a.direct_radiation?.[i+1]
   if(!valid(temp,60,-60)||!valid(feel,85,-90)||!valid(cloud,100)||!valid(rain,500)||!valid(chance,100))continue
   rows[start]={temp,feel,cloud,rain,chance,sun:valid(sun,1500)?sun:null}
  }
  return rows[Math.floor(now/hour)*hour]?{at:now,modelTime:t,rows}:null
 }
 function usable(data,now=Date.now()){
  return !!data?.rows&&Number.isFinite(data.at)&&now>=data.at&&now-data.at<3*hour&&Math.abs(now-data.modelTime)<4*hour
 }
 function trip(data,time,duration,now=Date.now()){
  if(!usable(data,now)||!valid(duration,24*hour)||!Number.isFinite(time))return null
  const start=Math.floor(time/hour)*hour
  if(start<Math.floor(now/hour)*hour)return null
  const rows=[]
  for(let h=start;h<time+Math.max(1,duration);h+=hour){
   const r=data.rows[h]
   if(!r||!valid(r.chance,100)||!valid(r.rain,500)||!valid(r.feel,85,-90)||!valid(r.temp,60,-60)||!valid(r.cloud,100))return null
   rows.push(r)
  }
  return {...rows[0],chance:Math.max(...rows.map(r=>r.chance)),wet:rows.some(r=>r.rain>0),hours:rows.length}
 }
 function pick(options,now=Date.now()){
  return options.filter(x=>x.time>=now&&x.wx&&x.q.day>0&&x.q.day>=x.q.length-.01)
   .sort((a,b)=>Number(a.wx.wet)-Number(b.wx.wet)||a.wx.chance-b.wx.chance||
    (a.q.energy??Infinity)-(b.q.energy??Infinity)||a.time-b.time)[0]
 }
 // Preserve time for entering the building. Never suggest a past or busy slot.
 function departure({deadline,walk,buffer,busy=[],now=Date.now(),project}){
  const minute=60000,duration=walk*minute
  if(!Number.isFinite(deadline)||!valid(walk,240,1)||!valid(buffer,60))return null
  const last=Math.floor((deadline-duration-buffer*minute)/minute)*minute
  const options=[]
  for(let i=0;i<=30;i++){
   const time=last-i*minute
   if(time<now)break
   if(busy.some(p=>p.at<deadline&&p.end>time))continue
   if(options.length&&time>options.at(-1).time-5*minute)continue
   const {q,wx}=project(time)
   options.push({time,arrival:time+duration,q,wx})
  }
  if(!options.length)return null
  // Compare only fully forecast windows. A missing forecast is never clear weather.
  const complete=options.every(x=>x.wx)
  const score=x=>x.wx.chance*.45+(x.wx.wet?22:0)+Math.max(0,x.wx.feel-28)*1.5+
   (x.q.energy??0)*.22+(last-x.time)/minute*.55
  if(complete){
   const sun=options.every(x=>x.q.energy!=null)
   const cost=x=>score(x)-(sun?0:(x.q.energy??0)*.22)
   options.sort((a,b)=>cost(a)-cost(b)||b.time-a.time)
  }
  return {...options[0],complete,last}
 }
 return {decode,usable,trip,pick,departure}
})()
if(typeof module!=='undefined')module.exports=tripWeather
