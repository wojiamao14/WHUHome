// Find optional work blocks in the last seven Beijing calendar days before a deadline.
// The student works near the prior activity and walks to the next one afterwards.
const JianPrep=(()=>{
 const M=60000,D=1440*M
 const day=t=>Math.floor((t+480*M)/D)*D-480*M
 const finish=p=>p.until>p.at?p.until:p.at+60*M
 function arrange({now,due,minutes,from,to,plans,walk,busy=[]}){
  if(![now,due,minutes,from,to].every(Number.isSafeInteger)||minutes<1||minutes>600||from<0||to>1440||from>=to||due<=now)throw Error('请核对截止时间、准备时长和每天的学习范围')
  now=Math.ceil(now/M)*M
  let left=minutes,unknown=0
  const slots=[],last=day(due-1)
  const fixed=plans.filter(p=>Number.isFinite(p.at)&&!p.pointOnly&&!(p.jian&&p.until-p.at===M))
  const taken=busy.filter(p=>Number.isFinite(p.at)&&p.until>p.at).sort((a,b)=>b.at-a.at)
  for(let base=last;base>=Math.max(day(now),last-6*D)&&left>0;base-=D){
   const start=Math.max(now,base+from*M),stop=Math.min(due,base+to*M)
   if(stop<=start)continue
   const events=[]
   for(const p of fixed.filter(p=>p.at<base+D&&finish(p)>base).sort((a,b)=>a.at-b.at)){
    const prev=events.at(-1)
    if(prev&&p.at<prev.until){
     prev.until=Math.max(prev.until,finish(p));prev.overlap=true
    }else events.push({...p,until:finish(p)})
   }
   let next=null
   for(let i=events.length-1;i>=-1&&left>0;i--){
    const prev=events[i]
    const low=Math.max(start,prev?finish(prev)+3*M:start)
    let high=Math.min(stop,next?next.at-3*M:stop)
    if(high>low&&prev&&next){
     const r=prev.overlap||next.overlap?null:walk(prev,next)
     if(!Number.isFinite(r?.walk)||r.walk<0){unknown++;high=low}
     else high=Math.min(high,next.at-(Math.ceil(r.walk)+3)*M)
    }
    if(high>low){
     const fill=(lo,hi)=>{
      const cost=Math.min(left,Math.floor((hi-lo)/M))
      if(cost<Math.min(left,10)||cost<=0)return
      slots.unshift({at:hi-cost*M,until:hi,cost})
      left-=cost
     }
     for(const t of taken){
      if(!left||high<=low)break
      if(t.at>=high||t.until<=low)continue
      fill(t.until,high)
      high=Math.min(high,t.at)
     }
     fill(low,high)
    }
    next=prev
   }
  }
  return {slots,left,unknown}
 }
 return {arrange}
})()
if(typeof module!=='undefined')module.exports=JianPrep
