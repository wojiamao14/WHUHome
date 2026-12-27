// An occurrence is the unit of consent. No recurring rule is created by the batch editor.
const CourseReminders=(()=>{
 const day=86400000,M=60000,allowed=[5,10,15,20,30,60]
 const due=p=>p.at-p.early*M
 const lesson=p=>p&&p.courseSeries&&!p.trial&&!p.draft&&!['simulation','trial','demo'].includes(p.sourceKind)&&
  typeof p.id==='string'&&p.id.length>0&&Number.isSafeInteger(p.at)&&p.at>0&&p.at<8640000000000000-day&&Number.isSafeInteger(p.until)&&p.until>p.at
 const active=p=>allowed.includes(p.early)
 function list(rows,now,past=false){
  const ids=new Set(),bad=new Set()
  for(const p of rows)if(p){if(ids.has(p.id))bad.add(p.id);ids.add(p.id)}
  return rows.filter(p=>lesson(p)&&!bad.has(p.id)&&(past
   ?active(p)&&due(p)<=now&&p.at>now-7*day
   :p.at>now&&p.at<now+7*day&&(!active(p)||due(p)>now)))
   .sort((a,b)=>past?due(b)-due(a):a.at-b.at)
 }
 function record(p,report){
  const v=report?.[p.id]
  return active(p)&&v?.start===p.at&&v.due===due(p)?v:null
 }
 function status(p,report,native,now){
  if(!active(p))return '未设置'
  const v=record(p,report)
  if(!native)return due(p)>now?'消息中心':'应用内提醒'
  if(v?.state==='posted')return '系统已处理'
  if(v?.state==='expired'||now>=p.at&&v?.state==='scheduled')return '已过期'
  if(report?.enabled===false)return '系统通知已关闭'
  if(v?.state==='blocked'||v?.state==='failed')return '未登记成功'
  if(v?.state==='scheduled')return now<due(p)?'已登记':'等待系统处理'
  if(v?.state==='pending')return '待授权'
  return p.notified?'旧版已登记':'仅应用内'
 }
 function change(rows,ids,early,now,native){
  if(![...allowed,-1].includes(early)||!ids.size)return
  const selection=list(rows,now).filter(p=>ids.has(p.id))
  if(selection.length!==ids.size||selection.some(p=>native&&!/^\d{1,18}$/.test(p.id)||early>0&&p.at-early*M<=now))return
  const result=rows.map(p=>ids.has(p.id)?{...p,early,notified:false}:p)
  return {rows:result,cancel:selection.filter(active),add:result.filter(p=>ids.has(p.id)&&active(p))}
 }
 function ratings(rows,now){
  return Array.isArray(rows)?rows.filter(r=>r&&Number.isSafeInteger(r.at)&&r.at<=now&&r.at>now-7*day&&
   Number.isSafeInteger(r.due)&&r.due<=r.at&&typeof r.id==='string'&&/^\d{1,18}$/.test(r.id)&&
   ['ok','late','miss'].includes(r.answer)&&Number.isInteger(r.condition)&&r.condition>=0&&r.condition<=5).slice(-200):[]
 }
 return {active,due,list,record,status,change,ratings,allowed}
})()
if(typeof module!=='undefined')module.exports=CourseReminders
