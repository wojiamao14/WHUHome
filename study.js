// Local study planner. Only read the shared calendar.
;(()=>{
 const key='study.v1',minute=60000,day=86400000
 const load=()=>read(key,null)||{tasks:[],log:[],timer:null}
 const save=s=>write(key,s)||(toast('本机存储不可用，未保存。'),false)
 const today=t=>cn(t).slice(0,10)
 const pane=$('studyPane')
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
  openSheet(task?'编辑任务':'添加学习任务','<form id="studyForm"><label>任务名称<input id="studyName" placeholder="例如，完成高数习题第三章" required maxlength="60"></label><label>预计用时（分钟）<input type="number" id="studyCost" required min="1" max="600"></label><label>截止时间（北京时间，可选）<input type="datetime-local" id="studyDue"></label><button class="primary">保存任务</button></form>')
  const code=task?.course||course
  const resource=courses.get(code)
  if(resource)$('studyForm').insertAdjacentHTML('afterbegin','<small>关联资料 · '+resource.title+'</small>')
  $('studyName').value=task?.name||resource?.title||''
  $('studyCost').value=task?.cost||25
  $('studyDue').value=task?.due?cn(task.due):''
  $('studyName').focus()
  $('studyForm').onsubmit=e=>{
   e.preventDefault()
   const name=$('studyName').value.trim()
   if(!name){$('studyName').focus();return}
   const s=load(),due=$('studyDue').value?Date.parse($('studyDue').value+':00+08:00'):null
   const data={name,course:code,cost:+$('studyCost').value,due}
   if(task){
    const existing=s.tasks.find(t=>t.id===id)
    if(!existing){toast('任务已移除');return}
    Object.assign(existing,data)
   }else s.tasks.push({...data,id:Date.now(),done:0})
   if(save(s)){modal.close();render('tasks')}
  }
 }
 function action(text,fn,parent=pane,style=''){
  const b=document.createElement('button');b.textContent=text;b.className=style;b.onclick=fn;parent.append(b);return b
 }
 function tasks(s,now){
  const {free,text}=gap(now)
  const list=s.tasks.slice().sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.due||Infinity)-(b.due||Infinity)||a.cost-b.cost)
  const pending=list.filter(t=>!t.done),pick=pending.find(t=>t.cost<=free)
  pane.innerHTML='<div class="studyHero"><small>现在适合做什么</small><h2>'+esc(pick?.name||(pending.length?'先留好下一项日程的时间':list.length?'任务都完成了':'今天想学点什么？'))+'</h2><p>'+esc(text)+'</p></div><h3>待办 '+pending.length+'　·　已完成 '+(list.length-pending.length)+'</h3>'
  if(pick)action('开始专注 · '+Math.min(25,pick.cost)+' 分钟',()=>start(pick.id,Math.min(25,pick.cost)),pane.firstChild,'solid')
  else if(!pending.length)action('＋ 添加任务',()=>edit(),pane.firstChild,'solid')
  for(const t of list){
   const row=document.createElement('div');row.className='studyRow'
   const toggle=action(t.done?'✓':'',()=>{
    const state=load(),a=state.tasks.find(x=>x.id===t.id)
    if(a){a.done=a.done?0:Date.now();if(save(state))render()}
   },row,'mark')
   toggle.setAttribute('aria-label',(t.done?'恢复':'完成')+t.name);toggle.setAttribute('aria-pressed',String(!!t.done))
   const title=action('',()=>edit(t.id),row,'taskEdit')
   title.innerHTML='<b>'+esc(t.name)+'</b><small>'+t.cost+' 分钟'+(t.done?' · 已完成':t.due?' · '+(t.due<now?'已逾期 ':'截止 ')+stamp(t.due):' · 无截止时间')+'</small>'
   if(!t.done)action('专注',()=>start(t.id,Math.min(t.cost,25)),row)
   action('删除',()=>{
    openSheet('移除任务','<p>'+esc(t.name)+'</p><button id="studyDelete" class="primary">确认删除</button>')
    $('studyDelete').onclick=()=>{let state=load();state.tasks=state.tasks.filter(x=>x.id!==t.id);if(save(state)){modal.close();render()}}
   },row)
   pane.append(row)
   if(courses.has(t.course))action('打开 '+courses.get(t.course).title+' ›',()=>openCourse(t.course),pane,'taskCourse')
  }
 }
 function start(id,n){
  const s=load()
  if(s.timer){render('focus');toast('已有专注计时，请先结束这一轮。');return}
  const task=s.tasks.find(x=>x.id===id)
  const begin=()=>{
   const current=load()
   if(current.timer){render('focus');return}
   current.timer={course:task?.course||'',name:task?.name||'自由专注',n,end:Date.now()+n*minute,left:n*minute}
   if(save(current)){if(modal.open)modal.close();render('focus')}
  }
  if(gap(Date.now()).free<n){
   openSheet('专注时间与日程重叠','<p>'+esc(gap(Date.now()).text)+'</p><button class="primary" id="studyOverride">仍然开始</button>')
   $('studyOverride').onclick=begin
  }else begin()
 }
 function focus(s){
  const t=s.timer
  pane.innerHTML='<div class="focusFace"><h2>'+esc(t?.name||'自由专注')+'</h2><div id="studyDial"><b id="studyClock">25:00</b></div><div id="studyActions"></div><p>仅记录完整计时。离开页面后按结束时间恢复，不发系统提醒。</p></div>'
  const controls=$('studyActions')
  if(!t){
   for(const n of [10,25,45])action(n+' 分钟',()=>start(0,n),controls,n===25?'solid':'')
   return
  }
  if(courses.has(t.course))action('打开 '+courses.get(t.course).title,()=>openCourse(t.course),pane.firstChild,'taskCourse')
  action(t.end?'暂停':'继续',()=>{
   const state=load(),a=state.timer
   if(!a||a.end&&a.end<=Date.now()){tick();return}
   if(a.end){a.left=a.end-Date.now();a.end=0}else a.end=Date.now()+a.left
   if(save(state))render()
  },controls,'solid')
  action('放弃本轮',()=>{
   openSheet('放弃本轮？','<p>未完成的时间不会计入周报。</p><button id="discardStudy" class="primary">确认放弃</button>')
   $('discardStudy').onclick=()=>{const state=load();state.timer=null;if(save(state)){modal.close();render()}}
  },controls)
  clock(t)
 }
 function clock(t){
  const left=Math.max(0,t.end?t.end-Date.now():t.left),sec=Math.ceil(left/1000)
  $('studyClock').textContent=pad(Math.floor(sec/60))+':'+pad(sec%60)
  $('studyDial').style.setProperty('--arc',(1-left/(t.n*minute))*360+'deg')
 }
 function weekly(s,now){
  const days=Array.from({length:7},(_,i)=>today(now-(6-i)*day))
  const sums=days.map(d=>s.log.filter(l=>today(l.at)===d).reduce((v,l)=>v+l.n,0))
  const max=Math.max(...sums,1)
  pane.innerHTML='<div class="studyHero"><small>最近七天 · 北京时间</small><h2>专注 '+sums.reduce((a,b)=>a+b,0)+' 分钟</h2><p>完成 '+s.tasks.filter(t=>t.done&&days.includes(today(t.done))).length+' 项任务</p></div><div class="weekBars">'+days.map((d,i)=>'<div>'+sums[i]+'<i style="height:'+Math.max(3,110*sums[i]/max)+'px"></i>'+(i===6?'今天':d.slice(5))+'</div>').join('')+'</div><small>每日专注分钟数，按结束日期统计。任务删除或恢复后同步更新。</small>'
 }
 function render(next=tab){
  tab=next;lastMinute=Math.floor(Date.now()/minute)
  for(const b of document.querySelectorAll('#studyTabs button'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab))
  ;({tasks,focus,weekly,library})[tab](load(),Date.now())
 }
 function tick(){
  const s=load(),t=s.timer,now=Date.now()
  if(viewer.open){
   const secs=t?Math.max(0,Math.ceil((t.end?t.end-now:t.left)/1000)):0
   $('courseTime').textContent=!t?'':t.end?pad(Math.floor(secs/60))+':'+pad(secs%60):'暂停'
  }
  if(t?.end&&t.end<=now){
   s.log=s.log.filter(l=>l.at>now-8*day)
   s.log.push({at:t.end,n:t.n});s.timer=null
   if(save(s)){toast('本轮专注完成 · '+t.n+' 分钟');if(page==='study')render();$('studyTimer').lastChild.textContent='专注计时'}
   return
  }
  $('studyTimer').lastChild.textContent=t?t.end?'计时中':'已暂停':'专注计时'
  if(page!=='study')return
  if(tab==='focus'&&t)clock(t)
  if(tab!=='focus'&&!modal.open&&Math.floor(now/minute)!==lastMinute)render()
 }
 function enter(next){proceed('study');tick();render(next)}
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
