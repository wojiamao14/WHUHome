// Match only a public notice deliberately linked at save time, never private clipboard text.
function createJianWatch(J,placeFor){
 const details=n=>[n.t,n.d,String(n.deadline||''),String(n.event||'')]
 const course=p=>[p.at,p.until,p.placeId,p.location]
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const stampOf=p=>JSON.stringify([p.id,p.at,p.until,p.placeId,p.early])
 const parse=n=>J.extract(n.body.slice(0,6000)).map(r=>({...r,place:placeFor(r.placeSource||r.source)}))
 function link(n,row,rows){
  if(!n||/取消|作废|待定|暂缓|暂停|另行通知/.test(n.body)||!n.u.startsWith('https://')||n.body.length>6000||rows.filter(x=>x.title===row.title).length!==1)return null
  const event=J.draft(row)
  if(!event||row.note)return null
  return {u:n.u,fields:details(n),title:row.title,when:course(event)}
 }
 function compare(p,n,parsed){
  const w=p.jianWatch
  if(!p.jian||!w||!Array.isArray(w.fields)||!Array.isArray(w.when)||!n||n.u!==w.u)return null
  const meta=details(n)
  const changed=meta.some((v,i)=>v&&v!==w.fields[i])
  const block=reason=>({reason})
  if(n.t!==w.fields[0])return block('同一网址的标题已变，请核对年份和届次。')
  if(n.d<w.fields[1])return null
  if(typeof n.body!=='string'||!n.body.trim()||n.body.length>6000)return changed?block('未取得可完整核对的正文。'):null
  if(/取消|作废|待定|暂缓|暂停|另行通知/.test(n.body))return block('正文提及取消或待定，不能据此删除日程。')
  const matching=(parsed||parse(n)).filter(x=>x.title===w.title)
  if(matching.length!==1)return block('原安排不存在或有多个同名场次。')
  const row=matching[0],event=J.draft(row)
  if(!event)return block('时间不完整，请对照原文。')
  if(same(w.when,course(event)))return changed?block('公告信息有更新，已识别的安排未变。'):null
  const update={at:event.at,until:event.until,location:event.location,placeId:event.placeId}
  let reason=''
  if(!same(course(p),w.when))reason='日程已手动修改，保留当前安排。'
  else if(p.early!==-1||p.notified!==false)reason='存在提醒，请在日历中手动调整并核对提醒。'
  else if(event.until<=event.at||event.at<=Date.now())reason='新时间已过，请核对原文。'
  else if(Math.abs(event.at-w.when[0])>120*86400000)reason='日期相差超过 120 天，请核对届次。'
  else if(!event.placeId&&w.when[2]!=null)reason='新地点未确认，保留原地点。'
  else if((event.until-event.at===60000)!==(w.when[1]-w.when[0]===60000))reason='活动时段和截止节点不能互换。'
  return {update,reason,quote:row.source,watch:{...w,fields:meta,when:course(event)}}
 }
 function groups(plans,notices){
  const index=new Map(notices.map(n=>[n.u,n])),out=new Map(),cache=new Map()
  for(const p of plans){
   const u=p.jianWatch?.u,n=index.get(u)
   if(!p.jian||!n||typeof u!=='string'||!u.startsWith('https://'))continue
   if(!cache.has(u))cache.set(u,typeof n.body==='string'&&n.body.length<=6000?parse(n):[])
   const diff=compare(p,n,cache.get(u))
   if(!diff)continue
   if(!out.has(u))out.set(u,{n,changes:[]})
   out.get(u).changes.push({p,...diff})
  }
  for(const g of out.values()){
   g.key=JSON.stringify([g.n.u,...details(g.n),g.changes.map(x=>[stampOf(x.p),x.update,x.reason])])
  }
  return out
 }
 return {link,compare,groups,samePlan:(p,w)=>same(course(p),w.when)}
}
if(typeof module!=='undefined')module.exports=createJianWatch
