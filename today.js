// Home reuses the calendar, notice cache, and the contest module's verified date fields.
let homeFeed=[],homeFetchedAt=0,assistantFeed=[],assistantFetchedAt=0
function importantNotices(day){
 const storedSet=key=>{const rows=read(key,[]);return new Set(Array.isArray(rows)?rows:[])}
 const finished=storedSet('whu.finished'),seen=read('whu.views',{}),marked=storedSet('whu.marked')
 const prefs=read('whu.preferences',{}),byTitle=new Map()

 for(const row of revisions.current()){
  const t=String(row?.t||row?.title||'').trim(),u=row?.u||row?.url
  const d=String(row?.d||row?.date||'').slice(0,10)
  const age=(Date.parse(day)-Date.parse(d))/86400000
  if(!t||typeof u!=='string'||!Number.isFinite(age)||age<0||age>14||finished.has(u))continue
  try{const url=new URL(u);if(url.protocol!=='https:'||url.username||url.password)continue}catch{continue}
  const end=row.deadline||row.event
  if(end&&end<day)continue
  const urgent=/停水|停电|封闭|封楼|停课|调课|延期|紧急|交通管制/.test(t)
  const key=/选课|考试|期末|奖学金|助学金|报名|缴费|放假|补考|转专业|住宿|校车|注册|退课|截止/.test(t)
  if(!urgent&&!key)continue
  const score=(urgent?10:0)+(end===day?9:0)+(prefs?.tags?.includes(row.c||row.category)?3:0)-age*2-(seen?.[u]||marked.has(u)?6:0)
  const id=t.replace(/\s/g,'')
  if(!byTitle.has(id)||byTitle.get(id).score<=score)byTitle.set(id,{t,u,d,score,row})
 }
 return [...byTitle.values()].sort((a,b)=>b.score-a.score||b.d.localeCompare(a.d)).slice(0,5)
}
function paintToday(now=Date.now()){
 if(!window.homeContests)return
 const day=cn(now).slice(0,10),start=Date.parse(day+'T00:00:00+08:00')
 const plans=nowPlans().filter(p=>p.at<start+86400000&&endOf(p)>now).sort((a,b)=>a.at-b.at)
 const prompt=window.coursePrompts?.first(now)
 const notices=importantNotices(day).filter(x=>!prompt?.url||x.u!==prompt.url),races=homeContests(day)
 const expanded=$('todayToggle').getAttribute('aria-expanded')==='true'
 const list=$('todayRows'),oldFocus=list.contains(document.activeElement)?document.activeElement.id:null
 list.replaceChildren()
 function group(key,title,glyph,rows,empty,action){
  const entries=rows.length?rows:[{text:empty,tag:({plan:'打开日历',notice:'看通知',race: races.count?'我的关注':'选竞赛'})[key],open:action}]
  entries.slice(0,expanded?(key==='notice'?5:entries.length):1).forEach((item,i)=>{
   const button=document.createElement('button')
   button.id='today-'+key+'-'+i
   button.className='briefRow '+key+(!rows.length?' empty':'')
   const label=key==='race'&&expanded&&rows.length?item.kind:title
   button.innerHTML=icon(glyph)+'<span>'+(rows.length?'<small>'+label+(rows.length>1&&!expanded?'（'+rows.length+'）':'')+'</small>':'')+'<b>'+esc(item.text)+'</b></span><strong'+(item.hot?' class="due"':'')+'>'+esc(item.tag)+'</strong>'+icon('arrow')
   button.title=item.text
   if(key==='race'&&rows[i])button.setAttribute('aria-label',item.text+' · '+item.date+' '+item.kind)
   button.onclick=item.open||action
   list.append(button)
  })
 }
 if(prompt)group('assist','课前助手','bellIcon',[prompt])
 group('plan','今日日程','diary',plans.map(p=>({text:p.name||'日程',open:p.gapTrip?()=>window.openSavedGap(p.id):String(p.sourceId).startsWith('event:whu:')?()=>window.openTalk(p.sourceId):p.courseSeries?()=>window.openClasses(p.at):undefined,tag:p.at<=now?'进行中':cn(p.at).slice(11,16),hot:false})),
  '今天暂无日程',()=>luo(true))
 group('notice','重要通知','news',notices.map(x=>({text:x.t,tag:x.d===day?'今天':x.d.slice(5).replace('-','/'),
  open:()=>{if(write('whu.homeNotice',{...x.row,u:x.u}))luo('notice');else luo()}})),
  '近期暂无重点通知',()=>luo())
 group('race','竞赛截止','time',races.dates.map(x=>{
  const days=(Date.parse(x.date)-Date.parse(day))/86400000
  return {text:x.name,date:x.date,kind:x.kind,tag:(days===0?'今天':days===1?'明天':x.date.slice(5).replace('-','/'))+(x.kind==='作品提交'?'提交':'截止'),hot:days<=1,open:x.open}
 }),races.count?'关注赛事暂无明确截止日':'尚未关注竞赛',()=>(races.count?$('lx-stars'):$('lx-races')).click())
 $('todayToggle').hidden=!expanded&&!notices.length&&plans.length===0&&!races.count&&!read('home.route',null)&&!nowPlans().some(p=>p.at>now)
 if(oldFocus)($(oldFocus)||$('todayToggle')).focus({preventScroll:true})
}
async function refreshHomeFeed(){
 if(read('whu.customData','')||Date.now()-homeFetchedAt<300000)return
 homeFetchedAt=Date.now()
 try{
  let rows
  if(native)rows=JSON.parse(Campus.cache?.()||'[]')
  else{
   if(location.protocol==='file:')return
   const r=await fetch(DATA.noticeFeed,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
   if(!r.ok)return
   rows=await r.json()
  }
  if(Array.isArray(rows)){
   assistantFeed=rows.slice(0,600).map(r=>({t:r?.t||r?.title,u:r?.u||r?.url,d:r?.d||r?.date,body:r?.body}))
   assistantFetchedAt=native?Number(Campus.syncTime?.()||0):Date.now()
   revisions.receive(rows);if(page==='lobby')paintToday();window.refreshSearchNotices?.();window.messageCenter?.refresh()}
 }catch{/* Keep the last available notices when offline. */}
}
function initToday(){
 $('todayToggle').onclick=()=>{
  const open=$('recent').hidden
  $('todayPanel').classList.toggle('expanded',open)
  $('recent').hidden=!open
  $('todayToggle').setAttribute('aria-expanded',String(open))
  $('todayToggle').textContent=open?'收起':'展开'
  paintToday()
 }
 paintToday()
 refreshHomeFeed()
 const tick=()=>{if(page==='lobby'&&!document.hidden){paintLobby();refreshHomeFeed()}}
 setInterval(tick,60000)
 document.addEventListener('visibilitychange',tick)
}
