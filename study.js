// Local study planner. Only read the shared calendar.
;(()=>{
 const key='study.v1',minute=60000,day=86400000
 const load=()=>read(key,null)||{tasks:[],log:[],timer:null}
 const save=s=>write(key,s)||(toast('本机存储不可用，未保存。'),false)
 const today=t=>cn(t).slice(0,10)
 const pane=$('studyPane')
 let taskFilter='all',taskOrder='due'
 let tab='tasks',lastMinute=-1
 function gap(now){
  const plans=nowPlans().filter(p=>endOf(p)>now)
  const next=plans[0]
  if(!next)return {free:Infinity,text:'珞知暂无后续日程，可自由安排。'}
  if(next.at<=now)return {free:0,text:'「'+next.name+'」进行中，'+stamp(endOf(next))+' 结束。'}
  const free=Math.max(0,Math.floor((next.at-now)/minute)-5)
  return {free,text:'距「'+next.name+'」预留 5 分钟后，可用 '+free+' 分钟。'}
 }
 const courses=new Map([
  ['calc',{title:'高数图解 · 章节研读',url:'https://aaconad.github.io/calculus-atlas/'}],
  ['exam',{title:'高数图解 · 真题练习',url:'https://aaconad.github.io/calculus-atlas/practice.html'}],
  ['english',{title:'珞珈智绘 · 英语复习',url:'https://aaconad.github.io/review/#/english'}]
 ])
 const viewer=$('courseView')
 let savedScroll=0
 function openCourse(code){
  const c=courses.get(code)
  if(!c)return
  write('study.lastCourse',code)
  if(native){
   const a=document.createElement('a')
   a.href=c.url;a.target='_self';a.rel='noreferrer';document.body.append(a);a.click();a.remove()
   return
  }
  savedScroll=window.scrollY
  $('courseTitle').textContent=c.title
  $('courseExternal').href=c.url
  const frame=document.createElement('iframe')
  frame.title=c.title;frame.referrerPolicy='no-referrer'
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads')
  frame.src=c.url
  $('courseBody').replaceChildren(frame)
  viewer.showModal();tick()
 }
 viewer.onclose=()=>{$('courseBody').replaceChildren();scrollTo(0,savedScroll)}
 $('courseClose').onclick=()=>viewer.close()
 function library(s){
  const last=read('study.lastCourse','')
  pane.innerHTML='<h2>复习资料</h2><small>来自 aaconad · 在线使用</small>'
  for(const [code,c] of courses){
   const row=document.createElement('article')
   row.className='courseCard '+code
   const [subject,title]=c.title.split(' · ')
   row.innerHTML='<span aria-hidden="true">'+({calc:'∫',exam:'Σ',english:'Aa'})[code]+'</span><div><small>'+subject+(last===code?' · 上次打开':'')+'</small><h3>'+title+'</h3></div>'
   const tools=document.createElement('div')
   const task=s.tasks.find(t=>t.course===code&&!t.done)
   action(task?'编辑任务':'＋ 加入任务',()=>edit(task?.id,code),tools)
   action('打开学习',()=>openCourse(code),tools,'solid').dataset.course=code
   row.append(tools);pane.append(row)
  }
  pane.insertAdjacentHTML('beforeend','<small>资料由原站提供。珞习只记录你添加的任务、专注时长和上次打开的入口。答题进度由原站管理。若页面无法加载，请打开原站。</small>')
 }
 function edit(id,course=''){
  const task=load().tasks.find(t=>t.id===id)
  openSheet(task?'编辑任务':'添加学习任务','<form id="studyForm"><label>任务名称<input id="studyName" placeholder="例如，完成高数习题第三章" required maxlength="60"></label><label>课程或项目<input id="subject" maxlength="30"></label><label>优先级<select id="importance"><option>普通</option><option>高</option><option>低</option></select></label><label>预计用时（分钟）<input type="number" id="studyCost" required min="1" max="600"></label><label>截止时间（北京时间，可选）<input type="datetime-local" id="studyDue"></label><button class="primary">保存任务</button></form>')
  const code=task?.course||course
  const resource=courses.get(code)
  if(resource)$('studyForm').insertAdjacentHTML('afterbegin','<small>关联资料 · '+resource.title+'</small>')
  $('studyName').value=task?.name||resource?.title||''
  $('subject').value=task?.subject||''; $('importance').value=task?.priority||'普通'
  $('studyCost').value=task?.cost||25
  $('studyDue').value=task?.due?cn(task.due):''
  $('studyName').focus()
  $('studyForm').onsubmit=e=>{
   e.preventDefault()
   const name=$('studyName').value.trim()
   if(!name){$('studyName').focus();return}
   const s=load(),due=$('studyDue').value?Date.parse($('studyDue').value+':00+08:00'):null
   const data={name,subject:$('subject').value.trim(),priority:$('importance').value,course:code,cost:+$('studyCost').value,due}
   if(task){
    const existing=s.tasks.find(t=>t.id===id)
    if(!existing){toast('任务已移除');return}
    if(existing.source?.kind==='jian'&&(data.due!==existing.due||data.cost!==existing.cost)){
     delete existing.prepStart;delete existing.prepEnd
    }
    Object.assign(existing,data)
   }else s.tasks.push({...data,id:Date.now(),createdAt:Date.now(),done:0})
   if(save(s)){modal.close();render('tasks')}
  }
 }
 function action(text,fn,parent=pane,style=''){
  const b=document.createElement('button');b.textContent=text;b.className=style;b.onclick=fn;parent.append(b);return b
 }
 function tasks(s,now){
  const interval=s.durations?.[0]||25
  const {free,text}=gap(now)
  const list=s.tasks.slice().sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.due||Infinity)-(b.due||Infinity)||['高','普通','低'].indexOf(a.priority||'普通')-['高','普通','低'].indexOf(b.priority||'普通')||a.cost-b.cost)
  const pending=list.filter(t=>!t.done),pick=pending.find(t=>t.cost<=free)
  pane.innerHTML='<div class="studyHero"><small>现在适合做什么</small><h2>'+esc(pick?.name||(pending.length?'先留好下一项日程的时间':list.length?'任务都完成了':'今天想学点什么？'))+'</h2><p>'+esc(text)+'</p></div><h3>待办 '+pending.length+'　·　已完成 '+(list.length-pending.length)+'</h3>'
  const visit=nowPlans().find(p=>p.gapTrip&&p.at<=now&&p.gapTrip.leaveBy>now)
  if(visit)action('查看途中可做的任务 ›',()=>openSavedGap(visit.id),pane.firstChild,'solid')
  if(pick)action('开始专注 · '+Math.min(interval,pick.cost)+' 分钟',()=>start(pick.id,Math.min(interval,pick.cost)),pane.firstChild,'solid')
  else if(!pending.length)action('＋ 添加任务',()=>edit(),pane.firstChild,'solid')
  const tools=document.createElement('div')
  tools.className='taskFilters'
  tools.innerHTML='<select id="taskFilter" aria-label="任务筛选"><option value="all">全部任务</option><option value="pending">未完成</option><option value="done">已完成</option><option value="event">活动</option><option value="race">备赛</option><option value="jian">珞笺</option></select><select id="taskOrder" aria-label="排序"><option value="due">按截止时间</option><option value="cost">按用时</option><option value="priority">按优先级</option></select>'
  pane.append(tools)
  $('taskFilter').value=taskFilter
  $('taskOrder').value=taskOrder
  $('taskFilter').onchange=$('taskOrder').onchange=()=>{
   taskFilter=$('taskFilter').value;taskOrder=$('taskOrder').value;render('tasks')
  }
  const shown=list.filter(t=>{
   const event=t.source?.id?.startsWith('event:')
   return taskFilter==='all'||(taskFilter==='pending'&&!t.done)||(taskFilter==='done'&&t.done)||
    (taskFilter==='event'&&event)||(taskFilter==='jian'&&t.source?.kind==='jian')||(taskFilter==='race'&&t.source&&t.source.kind!=='jian'&&!event)
  })
  const rank=t=>({'高':0,'普通':1,'低':2})[t.priority]??1
  if(taskOrder!=='due')shown.sort((a,b)=>taskOrder==='cost'?a.cost-b.cost:rank(a)-rank(b))
  if(!shown.length)tools.insertAdjacentHTML('afterend','<p>此筛选下暂无任务</p>')
  for(const t of shown){
   const row=document.createElement('div');row.className='studyRow'
   const toggle=action(t.done?'✓':'',()=>{
    const state=load(),a=state.tasks.find(x=>x.id===t.id)
    if(a){a.done=a.done?0:Date.now();if(save(state))render()}
   },row,'mark')
   toggle.setAttribute('aria-label',(t.done?'恢复':'完成')+t.name);toggle.setAttribute('aria-pressed',String(!!t.done))
   const title=action('',()=>edit(t.id),row,'taskEdit')
   title.innerHTML='<b>'+esc(t.name)+'</b><small>'+esc([t.subject,t.priority].filter(Boolean).join(' · '))+'</small><small>'+t.cost+' 分钟'+(t.done?' · 已完成':t.due?' · '+(t.due<now?'已逾期 ':'截止 ')+stamp(t.due):' · 无截止时间')+'</small>'
   if(!t.done)action('专注',()=>start(t.id,Math.min(t.cost,interval)),row)
   action('删除',()=>{
    openSheet('移除任务','<p>'+esc(t.name)+'</p><button id="studyDelete" class="primary">确认删除</button>')
    $('studyDelete').onclick=()=>{let state=load();state.tasks=state.tasks.filter(x=>x.id!==t.id);if(save(state)){modal.close();render()}}
   },row)
   pane.append(row)
   if(t.source?.kind==='jian'){
    if(t.prepEnd>t.prepStart){
     const slot=document.createElement('small')
     slot.textContent='建议准备时段　'+stamp(t.prepStart)+' 至 '+(today(t.prepEnd)===today(t.prepStart)?cn(t.prepEnd).slice(11):stamp(t.prepEnd))
     title.append(slot)
    }
   }else if(t.source)action('来源 · '+t.source.title,()=>window.openHubSource(t.source),pane,'taskCourse')
   if(courses.has(t.course))action('打开 '+courses.get(t.course).title+' ›',()=>openCourse(t.course),pane,'taskCourse')
  }
 }
 window.studyBridge={
  load,enter,
  visit(saved,expected){
   const plans=nowPlans(),item=plans.find(p=>p.id===saved.id)
   if(!item||JSON.stringify(item)!==JSON.stringify(saved))return '行程已变，请重新打开。'
   const changed=CampusGap.conflict(item,plans,Date.now(),true)
   if(changed)return changed
   const state=load()
   if(state.timer){
    if(state.timer.visitId===item.id){enterVisit(item.id);return ''}
    return '已有另一轮计时，请先在珞习结束。'
   }
   const plan=CampusGap.restore(engine,item,item.gapTrip.shade?campusProjection():null)
   if(!plan)return '路线有变，请重新规划。'
   const now=Date.now(),win=CampusGap.focusWindow(plan.row,state.tasks,now)
   const task=win.fits.find(t=>t.id===expected?.id)
   if(!task||!win.ready||JSON.stringify(task)!==JSON.stringify(expected))return '时间或任务已变化，请刷新后重选。'
   if(start(task.id,task.cost,'学习',{visitId:item.id,stopAt:Math.min(win.stop,task.due||Infinity),now})){
    enterVisit(item.id)
    return ''
   }
   return '未开始专注，请重新核对。'
  },
  undoPrep(batch){
   const s=load()
   if(!batch.length||!Array.isArray(s.tasks)||!Array.isArray(s.log)||batch.some(x=>
    x.source?.kind!=='jian'||s.timer?.taskId===x.id||s.log.some(t=>t.taskId===x.id)||
    s.tasks.filter(t=>t.id===x.id).length!==1||!s.tasks.some(t=>JSON.stringify(t)===JSON.stringify(x))))return false
   s.tasks=s.tasks.filter(t=>!batch.some(x=>x.id===t.id))
   return save(s)
  },
  add(items){
   const s=load()
   if(!items.length||new Set(items.map(i=>i.source?.key)).size!==items.length||items.some(i=>!i.source?.key||s.tasks.some(t=>t.source?.key===i.source.key)))return false
   const now=Date.now()
   if(items.some((_,i)=>s.tasks.some(t=>t.id===now*100+i)))return false
   s.tasks.push(...items.map((i,k)=>({...i,id:now*100+k,createdAt:now,done:0})))
   return save(s)
  }
 }
 function enterVisit(id){
  const source=page==='study'?null:{id,restore:openSavedGap,y:scrollY,page}
  enter('focus')
  if(source)hubReturn=source
 }
 function start(id,n,kind='学习',visit=null){
  const s=load()
  if(s.timer){render('focus');toast('已有专注计时，请先结束这一轮。');return}
  const task=s.tasks.find(x=>x.id===id)
  const begin=()=>{
   const current=load()
   if(current.timer){render('focus');return}
   const now=visit?.now??Date.now()
   current.timer={...(visit?{visitId:visit.visitId,stopAt:visit.stopAt}:{}),kind,taskId:id||null,startedAt:now,course:task?.course||'',name:task?.name||(kind==='学习'?'自由专注':kind),n,end:now+n*minute,left:n*minute}
   if(visit)return save(current)
   if(save(current)){if(modal.open)modal.close();render('focus')}
  }
  if(visit)return begin()
  if(gap(Date.now()).free<n){
   openSheet('专注时间与日程重叠','<p>'+esc(gap(Date.now()).text)+'</p><button class="primary" id="studyOverride">仍然开始</button>')
   $('studyOverride').onclick=begin
  }else begin()
 }
 function focus(s){
  const t=s.timer
  pane.innerHTML='<div class="focusFace"><h2>'+esc(t?.name||'自由专注')+'</h2><div id="studyDial"><b id="studyClock">25:00</b></div><div id="studyActions"></div><p>主动结束记录实际时长，休息不计入学习。离开页面后按结束时间恢复，不发系统提醒。</p></div>'
  const controls=$('studyActions'),last=t||s.log[s.log.length-1]
  if(last?.visitId){
   const item=nowPlans().find(p=>p.id===last.visitId&&p.gapTrip)
   if(item&&(t||Date.now()<=item.until)){
    const wrap=document.createElement('div')
    wrap.id='studyVisit'
    const stop=t?'计时最迟 '+stamp(t.stopAt)+' 结束，暂停不顺延。':'本轮'+last.status+'，已记 '+last.seconds+' 秒。'
    const warning=CampusGap.conflict(item,nowPlans(),Date.now(),true)
    wrap.textContent=stop+(warning||'最晚 '+cn(item.gapTrip.leaveBy).slice(11)+' 离开。')
    action('看下一段路线 ›',()=>hubReturn?.id===item.id?backToHub():openSavedGap(item.id),wrap)
    pane.firstChild.prepend(wrap)
   }else if(t)pane.firstChild.insertAdjacentHTML('afterbegin','<p>原行程已变，仍按 '+stamp(t.stopAt)+' 停止计时。请核对日程。</p>')
  }
  if(!t){
   const prefs=s.durations||[25,5,15]
   for(const n of [...new Set([10,prefs[0],45])])action(n+' 分钟',()=>start(0,n),controls,n===prefs[0]?'solid':'')
   const tools=document.createElement('div');tools.className='breaks';pane.append(tools)
   for(const [i,k] of ['学习','短休息','长休息'].entries())if(i)action(k+' '+prefs[i]+' 分',()=>start(0,prefs[i],k),tools)
   action('时长设置',()=>{
    openSheet('设置计时','<form id="lengths">'+['学习','短休息','长休息'].map((k,i)=>'<label>'+k+'（分钟）<input required type="number" min="1" max="180" value="'+Number(prefs[i])+'"></label>').join('')+'<button class="primary">保存设置</button></form>')
    $('lengths').onsubmit=e=>{e.preventDefault();const state=load();state.durations=Array.from(e.target.querySelectorAll('input'),x=>+x.value);if(save(state)){modal.close();render()}}
   },tools)
   $('studyClock').textContent=pad(prefs[0])+':00'
   return
  }
  if(courses.has(t.course))action('打开 '+courses.get(t.course).title,()=>openCourse(t.course),pane.firstChild,'taskCourse')
  action(t.end?'暂停':t.stopAt&&Date.now()+t.left>t.stopAt?'继续至 '+cn(t.stopAt).slice(11):'继续',()=>{
   const state=load(),a=state.timer
   if(!a||a.end&&a.end<=Date.now()||a.stopAt<=Date.now()){tick();return}
   if(a.end){a.left=a.end-Date.now();a.end=0}else a.end=Date.now()+a.left
   if(save(state))render()
  },controls,'solid')
  action('结束',()=>{const state=load();LX.finish(state,'主动结束');if(save(state))render(t.visitId?'focus':'weekly')},controls)
  action('放弃本轮',()=>{
   openSheet('放弃本轮？','<p>本轮标记为中断，不计入学习总时长。</p><button id="discardStudy" class="primary">确认放弃</button>')
   $('discardStudy').onclick=()=>{const state=load();LX.finish(state,'中断');if(save(state)){modal.close();render()}}
  },controls)
  clock(t)
 }
 function clock(t){
  const left=remaining(t,Date.now()),sec=Math.ceil(left/1000)
  if(!t.end&&t.stopAt&&left<t.left){
   $('studyActions').firstChild.textContent='继续至 '+cn(t.stopAt).slice(11)
  }
  $('studyClock').textContent=pad(Math.floor(sec/60))+':'+pad(sec%60)
  $('studyDial').style.setProperty('--arc',(1-left/(t.n*minute))*360+'deg')
 }
 function weekly(s,now){
  const days=Array.from({length:7},(_,i)=>today(now-(6-i)*day))
  const sums=days.map(d=>Math.floor(s.log.filter(l=>today(l.at)===d&&(!l.kind||l.kind==='学习')&&l.status!=='中断').reduce((v,l)=>v+(l.seconds??l.n*60),0)/60))
  const max=Math.max(...sums,1)
  pane.innerHTML='<div class="studyHero"><small>最近七天 · 北京时间</small><h2>专注 '+sums.reduce((a,b)=>a+b,0)+' 分钟</h2><p>完成 '+s.tasks.filter(t=>t.done&&days.includes(today(t.done))).length+' 项任务</p></div><div class="weekBars">'+days.map((d,i)=>'<div>'+sums[i]+'<i style="height:'+Math.max(3,110*sums[i]/max)+'px"></i>'+(i===6?'今天':d.slice(5))+'</div>').join('')+'</div><small>每日专注分钟数，按结束日期统计。任务删除或恢复后同步更新。</small>'
  pane.insertAdjacentHTML('beforeend','<h3>今天 · '+sums[6]+' 分钟 · 完成 '+s.tasks.filter(t=>t.done&&today(t.done)===days[6]).length+' 项</h3>'+s.log.filter(l=>days.includes(today(l.at))).reverse().map(l=>'<p class="session">'+esc(stamp(l.at)+' · '+(l.name||'专注')+' · '+(l.status||'完成')+' · '+(l.seconds??l.n*60)+' 秒')+'</p>').join(''))
 }
 function render(next=tab){
  tab=next;lastMinute=Math.floor(Date.now()/minute)
  for(const b of document.querySelectorAll('#studyTabs button'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab))
  ;({tasks,focus,weekly,library})[tab](load(),Date.now())
 }
 function remaining(t,now){
  return Math.max(0,Math.min(t.end?t.end-now:t.left,(t.stopAt??Infinity)-now))
 }
 function tick(){
  const s=load(),t=s.timer,now=Date.now()
  if(viewer.open){
   const secs=t?Math.max(0,Math.ceil(remaining(t,now)/1000)):0
   $('courseTime').textContent=!t?'':t.end?pad(Math.floor(secs/60))+':'+pad(secs%60):'暂停'
  }
  if(t?.stopAt<=now&&(!t.end||t.end>t.stopAt)){
   LX.finish(s,'到点出发',now)
   if(save(s)){toast('课间专注已停止，请核对下一段路线。');if(page==='study')render();$('studyTimer').lastChild.textContent='专注计时'}
   return
  }
  if(t?.end&&t.end<=now){
   LX.finish(s,'完成',now)
   if(save(s)){toast((t.kind||'学习')+'完成 · '+t.n+' 分钟');if(page==='study')render();$('studyTimer').lastChild.textContent='专注计时'}
   return
  }
  $('studyTimer').lastChild.textContent=t?t.end?'计时中':'已暂停':'专注计时'
  if(page!=='study')return
  if(tab==='focus'&&t)clock(t)
  if(tab!=='focus'&&!modal.open&&Math.floor(now/minute)!==lastMinute)render()
 }
 function enter(next,filter='all'){taskFilter=filter;proceed('study');tick();render(next)}
 $('studyEnter').onclick=$('studyList').onclick=()=>enter('tasks')
 $('studyTimer').onclick=()=>enter('focus')
 $('studyLibrary').onclick=()=>enter('library')
 $('studyNew').onclick=()=>{enter('tasks');edit()}
 $('addStudy').onclick=()=>edit()
 for(const b of document.querySelectorAll('#studyTabs button'))b.onclick=()=>render(b.dataset.tab)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();if(page==='study')render()}})
 window.addEventListener('storage',e=>{if(page==='study'&&!modal.open)render()})
 setInterval(()=>{if(!document.hidden)tick()},1000)
 tick()
})()
