const LX=(()=>{
 const minute=60000,day=86400000
 const fmt=t=>new Date(t+480*minute).toISOString().slice(0,16)
 const LIVE_KINDS=['报名开始','报名截止','校内截止','作品提交','延期截止']
 function validNode(n){
  return !!n&&/^\d{4}-\d\d-\d\d$/.test(n.day)&&date(n.day).value!==null&&LIVE_KINDS.includes(n.kind)&&typeof n.quote==='string'&&!!n.quote&&!!link(n.url)
 }
 const referenceOnly=scope=>/参考|转载|往届|其他高校/.test(scope)
 const sourceRank=n=>(n.stale?0:2)+(referenceOnly(n.scope)?0:1)
 function liveNodes(f,live){
  if(!f||!live||!live.rows)return []
  const found=new Map()
  for(const ref of [...(f.notices||[]),...(f.sites||[])]){
   const raw=String(ref.url||'')
   const row=live.rows[raw.split('#')[0]]||live.rows[raw]
   if(!row||!Array.isArray(row.nodes)||!row.ids?.includes(f.id))continue
   for(const n of row.nodes){
    if(!validNode(n)||new URL(n.url).origin!==new URL(raw).origin)continue
    const key=n.day+'|'+n.kind,prior=found.get(key)
    const candidate={...n,scope:ref.scope||'',stale:!!row.stale}
    if(!prior||sourceRank(candidate)>sourceRank(prior))found.set(key,candidate)
   }
  }
  return [...found.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.kind.localeCompare(b.kind))
 }
 function contestDates(f,live){
  const ln=liveNodes(f,live).filter(n=>!n.stale&&!referenceOnly(n.scope))
  const untils=[f?.until,...((f?.tracks)||[]).map(t=>t.until),...ln.filter(n=>['报名截止','校内截止','延期截止'].includes(n.kind)).map(n=>n.day)].filter(Boolean).sort()
  return {untils,starts:[f?.from,...ln.filter(n=>n.kind==='报名开始').map(n=>n.day)].filter(Boolean).sort(),due:[...untils,...ln.filter(n=>n.kind==='作品提交').map(n=>n.day)].filter(Boolean).sort()}
 }
 function date(raw){
  const s=String(raw||'').trim().replace(' ','T')
  const unknown={precision:'unknown',value:null,at:null}
  if(!/^\d{4}-(0[1-9]|1[0-2])(-\d\d(T[0-2]\d:\d\d)?)?$/.test(s))return unknown
  if(s.length===7)return {precision:'month',value:s,at:null}
  const time=Date.parse(s+(s.length===10?'T00:00':'')+':00+08:00')
  if(!Number.isFinite(time)||!fmt(time).startsWith(s))return unknown
  return {precision:s.length===10?'date':'dateTime',value:s,at:s.length===10?null:time}
 }
 function status(c,now=Date.now()){
  if(c.cancelled)return '已取消'
  if(!c.demo&&!c.verified)return '待核实'
  const past=d=>d?.precision==='date'?d.value<fmt(now).slice(0,10):d?.at!=null&&d.at<=now
  if(past(c.end))return '已结束'
  if(past(c.deadline))return '报名已截止'
  if(c.deadline?.at==null)return c.deadline?.precision==='date'?'截止时刻待核实':'待核实'
  if(c.open?.at>now)return '未开始'
  return c.deadline.at-now<=7*day?'即将截止':'距截止超七天'
 }
 function link(s){
  try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}
 }
 function parse(text,known=[]){
  const seen=new Set(known.map(c=>c.name.trim()+'|'+c.edition.trim()))
  let header,rows=[]
  for(const raw of text.split(/\r?\n/)){
   if(!raw.trim()||/^#/.test(raw))continue
   const cells=raw.trim().split('|').map(x=>x.trim())
   if(!cells[0]&&raw.trim().startsWith('|'))cells.shift()
   if(!cells[cells.length-1]&&(!header||cells.length>header.length))cells.pop()
   if(cells.every(c=>/^:?-+:?$/.test(c)))continue
   if(cells.some(c=>['竞赛名称','名称','比赛名称'].includes(c))){header=cells;continue}
   if(!header||header.length!==cells.length){rows.push({error:'无法识别表格或列数不符',raw});continue}
   const field=(...a)=>cells[header.findIndex(x=>a.includes(x))]||''
   const name=field('竞赛名称','名称','比赛名称'),edition=field('届次','年度','年份'),key=name+'|'+edition
   if(!name||!edition||seen.has(key)){rows.push({error:seen.has(key)?'重复届次':'缺名称或届次',raw});continue}
   seen.add(key)
   const source=field('来源','原文链接','链接')
   const url=link(source.match(/\]\((https:[^)]+)\)/)?.[1]||source)
   const deadline=date(field('报名截止','截止时间','报名截止时间'))
   const c={name,edition,id:'import:'+JSON.stringify([name,edition]),category:field('类型')||'其他',organizer:field('主办方'),audience:field('适用对象','专业'),skill:field('能力要求'),deadline,end:date(field('比赛结束')),internal:date(field('校内审核')),published:date(field('发布日期')),url,raw,updated:fmt(Date.now()),verified:false}
   rows.push({c,note:[!url?'缺有效 HTTPS 来源':'',deadline.precision==='unknown'?'日期无法确认':deadline.precision==='month'?'具体日期待确认':'','待核实'].filter(Boolean).join(' · ')})
  }
  return rows
 }
 function finish(s,reason,now=Date.now()){
  const t=s.timer
  if(!t)return
  // Even a late wake-up or a manual finish must not count the onward walk.
  if(t.visitId&&t.stopAt<=now){
   now=t.stopAt
   if(reason!=='中断')reason='到点出发'
  }
  const left=t.end?Math.max(0,t.end-now):t.left
  const done=t.end&&left===0
  const seconds=Math.max(0,Math.min(t.n*60,Math.floor((t.n*minute-left)/1000)))
  s.log.push({...(t.visitId?{visitId:t.visitId}:{}),name:t.name,taskId:t.taskId||null,startedAt:t.startedAt||null,at:done?t.end:now,kind:t.kind||'学习',status:done?'完成':reason,planned:t.n,seconds,n:seconds/60})
  s.timer=null
 }
 function ranked(engine,origin,options,budget,stay,interest,avoid=false){
  const {dist}=engine.solve(origin.id,0,avoid)
  return options.filter(p=>p.id!==origin.id&&!p.closed).map(p=>{
   const walk=Math.ceil(dist[p.id]/72),total=walk*2+stay+5
   return {p,walk,total,spare:budget-total,match:p.kind===interest}
  }).filter(x=>x.spare>=0).sort((a,b)=>Number(b.match)-Number(a.match)||a.total-b.total)
 }
 function validate(data,type,valid){
  if(!Array.isArray(data)||!data.length||data.length>5)throw Error()
  if(type==='rank'){
   if(data.some(id=>!valid.includes(id))||new Set(data).size!==data.length)throw Error()
  }else if(data.some(x=>!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>50||!Number.isInteger(x.cost)||x.cost<1||x.cost>180))throw Error()
  return data
 }
 function liveLinks(f,live){
  const links=new Map()
  for(const ref of [...f.sites,...f.notices]){
   const row=live?.rows?.[ref.url.split('#')[0]]
   if(!Array.isArray(row?.links)||!row.ids?.includes(f.id))continue
   for(const l of row.links)if(link(l?.url)&&typeof l.title==='string'&&new URL(l.url).origin===new URL(ref.url).origin)
    if(!links.has(l.url)||!row.stale)links.set(l.url,{...l,stale:row.stale})
  }
  return [...links.values()]
 }
 function digest(f,live){
  const marks=[...liveNodes(f,live).map(n=>n.kind+' '+n.day),...liveLinks(f,live).map(l=>l.title+' '+l.url)]
  const base=JSON.stringify([f.info,f.from,f.until,f.tracks,...[...f.sites,...f.notices].map(s=>[s.title,s.url]).sort()])
  return {base,marks:[...new Set(marks)].sort(),synced:!!live}
 }
 function diffFeed(prev,next){
  if(!prev)return ''
  const changes=prev.base===next.base?[]:['报名资料已修订，请查阅来源']
  if(next.synced){
   for(const v of next.marks)if(!prev.marks.includes(v))changes.push('新增 '+v)
   for(const v of prev.marks)if(!next.marks.includes(v))changes.push('本次未检出 '+v+'，请核实')
  }
  return changes.slice(0,5).join('\n')
 }
 function extractDates(text){
  const items=[]
  for(const quote of text.split(/[。；;\n]/)){
   if(!/报名|注册|提交|校内|延期|截止/.test(quote))continue
   const times=[...quote.matchAll(/(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})日?(?:\s*(\d{1,2})[:：](\d\d))?/g)]
   for(const [i,m] of times.entries()){
    const pad=v=>v.padStart(2,'0'),day=m[1]+'-'+pad(m[2])+'-'+pad(m[3]),time=m[4]?pad(m[4])+':'+m[5]:''
    if(!date(day+(time?'T'+time:'')).value)continue
    const range=times.length===2&&/^\s*(至|到|[-~—～])\s*$/.test(quote.slice(times[0].index+times[0][0].length,times[1].index))
    const kind=range&&/报名|注册/.test(quote)?(i?'报名截止':'报名开始'):times.length>1?'待核实':/延期|延长/.test(quote)?'延期截止':/提交/.test(quote)?'作品提交':/截止|截至|之前/.test(quote)?(/校内/.test(quote)?'校内截止':'报名截止'):/开始|开放/.test(quote)?'报名开始':'待核实'
    items.push({day,time,kind,quote:quote.slice(Math.max(0,m.index-48),m.index+60).trim()})
    if(items.length===12)return items
   }
  }
  return items
 }
 function labelDates(labels,items){
  if(!Array.isArray(labels)||labels.length!==items.length||labels.some(v=>![...LIVE_KINDS,'待核实'].includes(v)))throw Error()
  return items.map((n,i)=>({...n,kind:labels[i]}))
 }
 return {digest,diffFeed,liveLinks,extractDates,labelDates,date,fmt,status,parse,link,finish,ranked,validate,liveNodes,contestDates,validNode,LIVE_KINDS}
})()
if(typeof module!=='undefined')module.exports=LX
