// Local self-review. Never used to change path weights, estimates or reminders.
const FieldReview=(()=>{
 const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
 const day=at=>new Date(at+28800000).toISOString().slice(0,10)
 const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),mid=Math.floor(a.length/2)
  return a.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2
 }
 function walk(note,now){
  const t=note?.timing
  if(!t||typeof t.rev!=='boolean'||!integer(t.walk,1,14400)||!integer(t.estimate,1,240)
     ||![t.out,t.inside].every(v=>v===null||integer(v,1,14400))||!integer(t.total,1,14400)
     ||Math.abs(t.total-t.walk-t.out-t.inside)>1||!Array.isArray(t.fields))return
  const [period,weather,steps,access]=t.fields
  if(!['普通时段','换课时段'].includes(period)||!['晴','多云','阴天','雨雪'].includes(weather)
     ||!['走了台阶','没有台阶','未核实台阶'].includes(steps)||!['可通行','入口不符','临时绕行','未核实通行'].includes(access))return
  const at=Date.parse(note.at+':00+08:00')
  if(!Number.isFinite(at)||at<=0||at>now||new Date(at+28800000).toISOString().slice(0,16)!==note.at)return
  return {at,rev:t.rev,period,access,seconds:t.walk,estimate:t.estimate,delta:t.walk-60*t.estimate}
 }
 function walks(notes,way,to,now){
  const seen=new Set(),groups=new Map(),items=new Map()
  let skipped=0
  for(const n of notes){
   if(n?.way!==way||n.to!==to||!n.timing)continue
   const w=walk(n,now)
   if(!w){skipped++;continue}
   const key=w.at+'/'+w.rev
   if(seen.has(key)){skipped++;continue}
   seen.add(key);items.set(n,w)
   if(w.access!=='可通行'){skipped++;continue}
   const k=(w.rev?'返程':'去程')+'，'+w.period
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(w)
  }
  const stats=Array.from(groups,([label,rows])=>({
   label,count:rows.length,typical:median(rows.map(x=>x.seconds)),error:median(rows.map(x=>Math.abs(x.delta))),
   late:rows.filter(x=>x.delta>180).length
  }))
  return {stats,items,skipped}
 }
 // An unresolved building section can be all sun or all shade. Bound both cases.
 function exposure(q){
  if(!q||![q.length,q.day,q.covered,q.inside].every(Number.isFinite)||q.length<1||
    Math.abs(q.day-q.length)>.01||q.inside<0||q.covered<0||q.covered+q.inside>q.day+.01)return
  const high=q.day-q.covered
  return [Math.max(0,Math.floor(high-q.inside)),Math.max(0,Math.ceil(high))]
 }
 function delta(a,b){
  const x=exposure(a),y=exposure(b)
  return x&&y?[x[0]-y[1],x[1]-y[0]]:null
 }
 function verdict(rounds,error){
  const direction=([lo,hi])=>lo>0?1:hi<0?-1:0
  const same=([a,b])=>a===b?a:0
  const predictions=rounds.map(r=>direction(r.range))
  const readings=rounds.map(r=>direction([r.a-r.b-2*error,r.a-r.b+2*error]))
  const estimate=same(predictions),seen=same(readings)
  const reason=readings.includes(0)?'有一轮实测差距不超过两条路合计的 '+2*error+' 米误差。':
   !seen?'换路后，实测少晒的路线变了。':predictions.includes(0)?'至少一轮的推演范围重叠，无法分清哪条路少晒。':
   !estimate?'两轮出发时间不同，推演少晒的路线也变了。':''
  return {seen,estimate,reason,result:reason?'无结论':seen===estimate?'与推演一致':'与推演相反'}
 }
 function pair({starts,samples,error,clear,speed,now},project){
  if(clear!==true)return {issue:'两轮都须晴天同步实走，交换路线后再比较。'}
  if(![55,72,90].includes(speed)||!Number.isFinite(now)||!Array.isArray(starts)||starts.length!==2||
    !starts.every(at=>integer(at,946656000000,4102415999999)&&at<=now)||day(starts[0])!==day(starts[1])||
    starts[1]<=starts[0]||starts[1]-starts[0]>3600000)return {issue:'请填同一天两轮的实际出发时间，第二轮应在首轮后一小时内。'}
  if(!integer(error,1,10000))return {issue:'请填写每条路直晒距离的估计误差，至少 1 米。'}
  const rounds=[]
  for(let i=0;i<2;i++){
   const [a,b]=project(starts[i]),range=delta(a,b)
   if(!range)return {issue:'仅支持两条路线全程有日光的时段。'}
   const [x,y]=samples?.[i]||[]
   if(!integer(x,0,Math.round(a.length))||!integer(y,0,Math.round(b.length)))return {issue:'请核对第 '+(i+1)+' 轮直晒米数，不能超出各自路线全长。'}
   if(starts[i]+Math.max(a.length,b.length)*60000/90>(i?now:starts[1]))return {issue:'请核对出发时间，两轮需分别走完再记录。'}
   rounds.push({a:x,b:y,range})
  }
  // No paths, coordinates, names, or exact departure times in persistent storage.
  return {record:{date:day(starts[0]),hour:new Date(starts[0]+28800000).getUTCHours(),speed,error,rounds}}
 }
 function valid(r){
  return r&&/^20\d\d-\d\d-\d\d$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&integer(r.hour,0,23)
   &&[55,72,90].includes(r.speed)&&integer(r.error,1,10000)&&Array.isArray(r.rounds)&&r.rounds.length===2
   &&r.rounds.every(x=>integer(x?.a,0,100000)&&integer(x?.b,0,100000)&&Array.isArray(x.range)&&x.range.length===2
    &&x.range.every(n=>integer(n,-100000,100000))&&x.range[0]<=x.range[1])
 }
 return {walks,exposure,delta,verdict,pair,valid}
})()
if(typeof module!=='undefined')module.exports=FieldReview
