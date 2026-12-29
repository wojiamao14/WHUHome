;(()=>{
 const labels={all:'全部',notice:'通知',contest:'竞赛',plan:'日程'}
 const glyph={notice:'news',contest:'spark',plan:'diary'}
 const planKey='lx.readReminders.v1',noticeKey='lx.readJianChanges.v1'
 let tab='all',only=false,limit=25,origin=null,child=null,signature=''
 function array(key){
  const value=read(key,[])
  return Array.isArray(value)?value:[]
 }
 function collect(){
  const now=Date.now(),day=cn(now).slice(0,10)
  const done=new Set(array('whu.finished')),views=read('whu.views',{}),marked=new Set(array('whu.marked'))
  const urls=new Map(),titles=new Map(),items=window.contestMessages.rows()
  const notices=revisions.current(),linked=jianWatch.groups(nowPlans(),notices)
  const checked=new Set(array(noticeKey))
  for(const [u,g] of linked){
   items.push({type:'notice',key:'check:'+g.key,at:Date.parse(day+'T00:00+08:00'),title:g.n.t,
    note:'核对通知变更，涉及 '+g.changes.length+' 项日程',u,row:g.n,urls:[u],review:g,read:checked.has(g.key)})
  }
  for(const row of notices){
   const title=String(row?.t||row?.title||'').trim(),u=row?.u||row?.url
   const d=String(row?.d||row?.date||'').slice(0,10),age=(Date.parse(day)-Date.parse(d))/86400000
   const end=row?.deadline||row?.event
   if(linked.has(u)||!title||typeof u!=='string'||!(age>=0&&age<7)||done.has(u)||(end&&end<day))continue
   try{const url=new URL(u);if(url.protocol!=='https:'||url.username||url.password)continue}catch{continue}
   const name=title.replace(/\s/g,''),seen=!!views?.[u]||marked.has(u)
   let item=urls.get(u)||titles.get(name)
   if(!item){
    item={type:'notice',key:'notice:'+u,at:Date.parse(d+'T00:00+08:00'),title,
     note:row.s||row.source||row.c||row.category||'校园通知',row,u,urls:[],read:false}
    items.push(item)
   }
   item.read ||= seen
   if(!urls.has(u))item.urls.push(u)
   urls.set(u,item);titles.set(name,item)
  }
  const seen=new Set(array(planKey))
  for(const p of nowPlans()){
   if(!Number.isFinite(p.early)||p.early<0||p.sourceKind==='simulation'||endOf(p)<=now)continue
   const at=p.at-p.early*60000,key=JSON.stringify([p.id,p.at,p.early])
   if(at>now)continue
   items.push({type:'plan',key,at,title:p.name||'日程提醒',plan:p,read:seen.has(key),
    note:(cn(p.at).slice(0,10)===day?cn(p.at).slice(11):stamp(p.at))+(p.at<=now?' 已开始':' 开始')+(p.location?'，'+p.location:'')})
  }
  return items.sort((a,b)=>b.at-a.at)
 }
 function badge(items=collect()){
  const n=items.filter(x=>!x.read).length
  $('inboxBadge').hidden=!n
  $('inboxBadge').textContent=n>99?'99+':String(n)
  $('openInbox').setAttribute('aria-label','消息中心'+(n?'，'+n+' 条未读':''))
 }
 function mark(rows){
  const pending=rows.filter(x=>!x.read)
  const notices=pending.flatMap(x=>x.urls||[]),plans=pending.filter(x=>x.plan).map(x=>x.key)
  const alerts=new Set(pending.filter(x=>x.alert).map(x=>x.alert))
  let ok=true
  if(notices.length&&!write('whu.marked',[...new Set([...array('whu.marked'),...notices])].slice(-1600)))ok=false
  if(plans.length&&!write(planKey,[...array(planKey),...plans].slice(-500)))ok=false
  const checks=pending.filter(x=>x.review).map(x=>x.review.key)
  if(checks.length&&!write(noticeKey,[...new Set([...array(noticeKey),...checks])].slice(-160)))ok=false
  if(alerts.size&&!window.contestMessages.mark(alerts))ok=false
  if(!ok)toast('部分已读状态未保存，请检查存储空间')
  refresh()
 }
 function review(g){
  const base=read('whu.plans',null),original=JSON.stringify(base)
  if(!Array.isArray(base))return toast('日程读取失败，请稍后重试')
  openSheet('核对通知变更','<div id="jnChanges"></div>')
  const box=$('jnChanges')
  const node=(parent,tag,message,cls='')=>{
   const el=document.createElement(tag)
   el.textContent=message;el.className=cls;parent.append(el);return el
  }
  const n=g.n,a=node(box,'a',n.t+'　查看原文 ↗')
  a.href=LX.link(n.u);a.target='_blank';a.rel='noopener noreferrer'
  const time=p=>cn(p.at).replace('T',' ')+(p.until-p.at===60000?'':' 至 '+cn(p.until).slice(11))+'，'+(p.location||'未关联地点')
  const status=node(box,'p','仅在此设备对照，不会修改珞习任务。')
  status.setAttribute('role','status')
  for(const x of g.changes){
   const p=x.p,el=node(box,'article','')
   node(el,'b',p.name)
   node(el,'p','当前日程　'+time(p))
   if(x.update)node(el,'p','通知建议　'+time(x.update))
   if(x.quote)node(el,'small',x.quote)
   if(x.reason)node(el,'p',x.reason)
   if(x.update&&(x.update.at!==p.at||x.update.placeId!==p.placeId)){
    const plans=base.filter(q=>q.id!==p.id)
    if(x.update.until-x.update.at>60000){
     if(!engine)engine=createSense(DATA)
     const walk=JianWindow.walker(engine,places,read('home.route',{})||{})
     const r=JianWindow.evaluate({...p,...x.update},plans,walk)
     if(r.state==='partial'||r.state==='none')node(el,'p','按前后安排估计，新时段最多能参加 '+r.minutes+' 分钟。')
     if(r.state==='unknown')node(el,'p','新时段转场时间暂时无法确定。')
    }
   }
   let pending=''
   function commit(kind,button,conflict){
    if(pending!==kind){
     pending=kind
     button.textContent=kind==='detach'?'保留日程，停止关联':conflict?'保留冲突并更新时间和地点':'按新通知更新时间和地点'
     return
    }
    const ps=read('whu.plans',null),current=jianWatch.groups(nowPlans(),revisions.current()).get(n.u)
    const stale=!Array.isArray(ps)||JSON.stringify(ps)!==original||current?.key!==g.key||current?.n.body!==n.body||
     ps.filter(q=>q.id===p.id).length!==1||!ps.some(q=>JSON.stringify(q)===JSON.stringify(p))
    if(stale){status.textContent='日程或通知已变化，请返回消息中心重新核对。';refresh();return}
    const target=ps.find(q=>q.id===p.id)
    if(kind==='detach')delete target.jianWatch
    else{
     if(x.reason||!x.update||x.update.at<=Date.now()||target.early!==-1||target.notified!==false)return
     Object.assign(target,x.update,{jianWatch:x.watch})
     ps.sort((a,b)=>a.at-b.at)
    }
    if(!write('whu.plans',ps)){status.textContent='本机保存失败，请稍后重试。';return}
    modal.close();refresh();toast(kind==='detach'?'已停止关联，保留原日程。':'已更新日程，未设置系统提醒。')
   }
   if(!x.reason&&x.update){
    const other=base.filter(q=>q.id!==p.id)
    const {clash,duplicate}=LuoJian.check({...p,...x.update},other)
    if(duplicate)node(el,'p','日历已有同名同时间安排，未提供重复更新。')
    else{
     if(clash)node(el,'p','新时间与「'+clash.name+'」重叠。')
     const apply=node(el,'button','更新这项日程','jnApply')
     apply.onclick=()=>commit('apply',apply,clash)
    }
   }
   const detach=node(el,'button','停止关联','jnDetach')
   detach.onclick=()=>commit('detach',detach)
  }
 }
 function visit(item,button){
  const y=scrollY
  mark([item])
  if(item.review){review(item.review);return}
  if(item.hit){item.open(button);return}
  if(item.alert){item.open();return}
  const p=item.plan
  if(!p&&!write('whu.homeNotice',{...item.row,u:item.u})){toast('无法打开通知，请检查存储空间');return}
  if(p?.courseSeries){child={page:'classesPage',y,button};window.openClasses(p.at)}
  else if(p?.trip&&p.until>p.at){child={page:'geo',y,button};openGeo(p)}
  else{
   child=native?null:{page:'reader',y,button}
   luo(p?true:'notice')
  }
 }
 function refresh(){
  const items=collect()
  badge(items)
  if(page!=='messagePage')return
  const assist=tab==='assist'
  $('raceCourseCheck').hidden=tab!=='contest'
  $('promptCenter').hidden=!assist
  for(const id of ['messageTools','messageList','readMessages'])$(id).hidden=assist
  if(assist){
   signature=''
   $('messageHint').hidden=$('moreMessages').hidden=true
   for(const b of $('messageTabs').children){
    if(b.value===tab)b.setAttribute('aria-current','page')
    else b.removeAttribute('aria-current')
   }
   window.coursePrompts?.render()
   return
  }
  const enabled=tab==='contest'&&read('lx.contestCompare.v1',false)===true
  const compare=enabled?contestMessages.compare():null
  $('raceCourseToggle').checked=enabled
  $('raceCourseSummary').textContent=compare?(compare.hasCourses?'已核实时刻 '+compare.exact+' 项，'+compare.hits.length+' 项与课程重叠。':'暂无可对照的课程。')+(compare.pending?compare.pending+' 项时间待核对。':''):'只在本页对照已关注赛事和本机正式课表。'
  const next=JSON.stringify([tab,only,limit,compare?.hits.map(x=>x.note),items.map(x=>[x.key,x.read,x.title,x.note,x.at])])
  if(next===signature)return
  signature=next
  const list=$('messageList'),filtered=items.filter(x=>tab==='all'||x.type===tab)
  const selected=compare?ContestClocks.combine(filtered,compare.hits):filtered
  const pending=selected.filter(x=>!x.read),visible=only?pending:selected
  for(const b of $('messageTabs').children){
   if(tab===b.value)b.setAttribute('aria-current','page')
   else b.removeAttribute('aria-current')
  }
  $('revisionLog').hidden=tab==='plan'
  $('unreadOnly').setAttribute('aria-pressed',String(only))
  $('readMessages').disabled=!pending.length
  $('readMessages').textContent=tab==='all'?'全部标为已读':'本类标为已读'
  $('messageCount').textContent=pending.length?pending.length+' 条未读':'共 '+selected.length+' 条'
  $('moreMessages').hidden=visible.length<=limit
  $('messageHint').hidden=!visible.length
  $('messageHint').textContent=({all:'收录近七天的通知、关注的赛事变更和到时提醒。',notice:'近七天的通知和已关联日程的变更。',contest:compare?'时间按北京时间核对，不含学院提前截止或自设提醒。':'只显示已关注赛事的变更。',plan:'日程到达提醒时间后显示，结束后移除。'})[tab]||''
  const focus=document.activeElement?.messageKey
  list.replaceChildren()
  let last=''
  for(const item of visible.slice(0,limit)){
   const day=item.hit?'截止时正在上课':cn(item.at).slice(0,10)
   if(last!==day){
    const h=document.createElement('h2')
    h.textContent=item.hit?day:day===cn(Date.now()).slice(0,10)?'今天':day.slice(5).replace('-',' 月 ')+' 日'
    list.append(h);last=day
   }
   const b=document.createElement('button')
   b.messageKey=item.key
   b.className='messageRow '+item.type+(item.read?' seen':'')
   b.innerHTML=icon(glyph[item.type])+'<span><small>'+labels[item.type]+(item.read?'':'<span class="unreadText">，未读</span>')+'</small><b>'+esc(item.title)+'</b><span>'+esc(String(item.note||''))+'</span></span><time>'+(item.type==='notice'?'›':item.type==='plan'?'':cn(item.at).slice(11,16))+'</time>'
   if(item.hit)b.querySelector('time').textContent='›'
   b.onclick=()=>visit(item,b)
   list.append(b)
   if(focus===item.key)b.focus({preventScroll:true})
  }
  if(!visible.length)list.innerHTML='<div class="inboxEmpty">'+icon('bellIcon')+(only?'没有未读消息':compare?'暂无赛事变更或时间冲突':'暂无'+(tab==='all'?'消息':labels[tab]+'提醒'))+'</div>'
 }
 function open(category='all'){
  origin=page==='hub'?scrollY:null
  tab=category;only=false;limit=25;signature='';child=null
  proceed('messagePage');refresh()
 }
 function restore(){
  const {y,button}=child
  child=null
  proceed('messagePage');refresh();scrollTo(0,y)
  const target=tab==='assist'?$('messageTabs').lastElementChild:Array.from($('messageList').children).find(b=>b.messageKey===button.messageKey)
  ;(target||$('unreadOnly')).focus({preventScroll:true})
  return true
 }
 window.messageCenter={open,refresh,badge,child(dest,button,act){
   child=dest?{page:dest,y:scrollY,button}:null
   act()
  },reset(){origin=child=null;signature=''},
  readerBack(){
   if(child?.page!=='reader'||page!=='reader')return false
   frame?.remove();frame=null
   return restore()
  },
  back(){
   if(page==='messagePage'&&origin!==null){
    proceed('hub');scrollTo(0,origin);origin=null;$('cwInbox').focus({preventScroll:true});return true
   }
   if(child?.page!==page)return false
   if(page==='geo'){exitFinder();clearFix();mapUI?.stopRun()}
   return restore()
  }}
 for(const [key,label] of Object.entries({...labels,assist:'助手'})){
  const b=document.createElement('button')
  b.value=key;b.textContent=label
  b.onclick=()=>{tab=key;limit=25;refresh()}
  $('messageTabs').append(b)
 }
 $('openInbox').onclick=()=>{lastEntry='openInbox';lobbyScroll=scrollY;open()}
 $('unreadOnly').onclick=()=>{only=!only;limit=25;refresh()}
 $('raceCourseToggle').onchange=e=>{
  if(!write('lx.contestCompare.v1',e.target.checked))toast('无法保存，请检查本机空间')
  only=false;limit=25;refresh()
 }
 setInterval(()=>{if(!document.hidden&&page==='messagePage'&&tab==='contest'&&!modal.open)refresh()},60000)
 $('revisionLog').onclick=()=>revisions.show(tab)
 $('moreMessages').onclick=()=>{limit+=25;refresh()}
 $('readMessages').onclick=()=>mark(collect().filter(x=>tab==='all'||x.type===tab))
 badge()
})()
