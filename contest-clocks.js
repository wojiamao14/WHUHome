// Fixed primary-source decisions. No time imputed from a date or a personal alarm.
const ContestClocks=(()=>{
 const checked='2026-12-27'
 const decisions=[
  {id:'whu:2025:1:21',day:'2027-01-04',time:'12:00',stage:'花旗杯线上注册',
   url:'https://citicup.scu.edu.cn/'},
  {id:'whu:2025:2:21',day:'2027-01-29',time:'04:00',stage:'MCM / ICM 注册',
   local:'2027-01-28T15:00:00-05:00',url:'https://www.contest.comap.org/undergraduate/contests/mcm/instructions.html'},
  {id:'whu:2025:3:12',day:'2026-12-30',time:'24:00',stage:'数字孪生设计挑战赛正式报名，仅限预报名通过团队',
   url:'https://12umic.hit.edu.cn/2026/1215/c20012a409384/page.htm'},
  {id:'whu:2025:5:2',day:'2027-04-26',time:'14:00',stage:'蓝桥杯视觉艺术设计赛报名及交作品',
   track:'视觉艺术设计赛 · 含交作品',url:'https://x-static.lanqiao.cn/upload/202610/courseimg/bba5ad62-84ee-40be-bb68-362924f64470.pdf#page=3'}
 ]
 function resolve(base,latest,nodes=[]){
  const d=decisions.find(d=>d.id===base?.id)
  if(!d||latest?.id!==base.id||latest.background||latest.name!==base.name||base.info!==latest.info)return
  const track=d.track&&latest.tracks?.find(t=>t?.label===d.track)
  if(d.track?track?.until!==d.day||track.time!==d.time:
   latest.until!==d.day||!latest.notices?.some(n=>n.url===d.url))return
  const at=Date.parse(d.day+'T'+d.time+':00+08:00')
  if(!Number.isFinite(at)||d.local&&Date.parse(d.local)!==at)return
  // A new cutoff, withdrawal or a conflicting time at the same source invalidates
  // this comparison. Don't turn an automatic extraction into a verified time.
  for(const n of nodes){
   if(n.stale||/参考|转载|其他高校|往届/.test(n.scope))continue
   if(/撤销|取消|另行通知|暂停|变更|调整|延期|延长/.test(n.quote)||n.kind==='延期截止')return
   if(!['报名截止','作品提交'].includes(n.kind))continue
   if(n.day!==d.day){
    if(n.kind==='作品提交'&&!d.track)continue
    if(d.track&&latest.tracks.some(t=>t.until===n.day))continue
    return
   }
   const times=Array.from(String(n.quote||'').matchAll(/(\d{1,2})\s*[:：时点]\s*(\d{2})?/g),m=>m[1].padStart(2,'0')+':'+(m[2]||'00'))
   if(n.time)times.push(n.time)
   if(times.some(t=>t!==d.time))return
  }
  return {...d,at,checked}
 }
 function course(p){
  return p&&p.id&&p.courseSeries&&!p.trial&&!p.draft&&!['demo','simulation','trial'].includes(p.sourceKind)
    &&Number.isSafeInteger(p.at)&&Number.isSafeInteger(p.until)&&p.until>p.at&&p.until-p.at<=43200000
 }
 function match(clock,plans,now){
  if(!clock||clock.at<=now)return []
  return plans.filter(p=>course(p)&&p.at<=clock.at&&clock.at<p.until)
   .sort((a,b)=>a.at-b.at)
 }
 // Retain the existing unread/read state. A comparison by itself never creates a badge.
 function combine(rows,hits){
  const moved=new Set(),top=[]
  for(const hit of hits){
   const row=rows.find(r=>r.alert?.id===hit.clock.id&&!moved.has(r))
   if(row)moved.add(row)
   top.push({...row,type:'contest',key:'clash:'+hit.clock.id,title:hit.title,read:row?row.read:true,at:hit.clock.at,
    note:hit.note+(row?'。'+row.note:''),hit,open:hit.open})
  }
  return [...top,...rows.filter(r=>!moved.has(r))]
 }
 return {resolve,course,match,combine,decisions}
})()
if(typeof module!=='undefined')module.exports=ContestClocks
