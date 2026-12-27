;(()=>{
 const R=CourseReminders,root=$('reminderPane'),feedback='lx.classReceipts.v1'
 const conditions=['普通使用','锁屏','省电模式','重启后','离线','通知权限关闭']
 const answers={ok:'准时收到',late:'晚收到',miss:'没收到'}
 let past=false,selection=new Set(),snapshot='',minutes=10,entry=null
 function report(){
  try{return JSON.parse(Campus.courseStatus())||{}}catch{return {}}
 }
 function ratings(now){
  const old=read(feedback,[]),kept=R.ratings(old,now)
  if(JSON.stringify(old)!==JSON.stringify(kept))write(feedback,kept)
  return kept
 }
 const short=t=>cn(t).slice(11)
 function future(rows,data,now){
  const isReady=p=>minutes<0?R.active(p):p.at-minutes*60000>now
  const options=[...R.allowed,-1].map(m=>`<option value="${m}" ${m===minutes?'selected':''}>${m>0?'提前 '+m+' 分钟':'取消提醒'}</option>`).join('')
  const usable=rows.filter(isReady)
  const filtered=new Set(usable.map(p=>p.id))
  selection=new Set([...selection].filter(id=>filtered.has(id)))
  return `<div class="remindTools"><label>提醒时间<select id="remindTime">${options}</select></label>
   <button id="remindPick">${minutes<0?'选中已设置':'选中未设置'}</button></div>
   <div class="remindList">${rows.map((p,i)=>{
    const active=R.active(p),ready=isReady(p)
    const state=R.status(p,data,native,now)
    return `<label class="remindRow"><input type="checkbox" value="${i}" ${selection.has(p.id)?'checked':''} ${!ready?'disabled':''}>
     <span><small>${stamp(p.at)}　${esc(p.location||'教室待定')}</small><b>${esc(p.name)}</b>
     <small>${active?'提前 '+p.early+' 分钟，':''}${state}${!ready&&minutes>0?'，所选时间已过':''}</small></span></label>`
   }).join('')}</div>
   ${rows.length?'':'<p class="remindEmpty">未来七天没有可设置的课程</p>'}
   <div class="remindSave"><button id="remindApply"></button></div>`
 }
 function history(rows,data,now){
  const saved=ratings(now)
  const stats=Object.keys(answers).map(k=>answers[k]+' '+saved.filter(r=>r.answer===k).length).join('，')
  return `${native?'<p>过去七天本人记录<br>'+stats+'</p>':''}
   ${rows.map((p,i)=>{
    const v=R.record(p,data),sent=v?.state==='posted',at=R.due(p)
    const mine=saved.find(r=>r.id===p.id&&r.due===at)
    const status=R.status(p,data,native,now)
    const note=sent?'，'+short(v.changed)+' 交给系统，距计划 '+Math.max(0,Math.round((v.changed-at)/1000))+' 秒':''
    return `<section class="receipt"><small>${stamp(p.at)}　${esc(p.location||'')}</small><h3>${esc(p.name)}</h3>
     <p>计划 ${stamp(at)} 提醒<br>${status}${note}${v?.restored?'，重启后恢复':''}</p>
     ${native?`<details><summary>${mine?conditions[mine.condition]+'，'+answers[mine.answer]:'记录实际收到情况'}</summary>
      <label>当时状态<select>${conditions.map((s,j)=>`<option value="${j}" ${mine?.condition===j?'selected':''}>${s}</option>`).join('')}</select></label>
      <div>${Object.entries(answers).map(([k,label])=>`<button data-rate="${k}" data-i="${i}">${label}</button>`).join('')}</div></details>`:''}</section>`
   }).join('')||'<p class="remindEmpty">最近七天没有到时的课前提醒</p>'}
   ${native&&saved.length?'<button id="eraseRatings">清除本人记录</button>':''}`
 }
 function update(){
  const b=$('remindApply')
  if(!b)return
  b.disabled=!selection.size||classTools.busy()
  b.textContent=classTools.busy()?'正在登记提醒':selection.size?(minutes<0?'取消':'设置')+'所选 '+selection.size+' 节课的提醒':'选择需要调整的课'
 }
 function draw(){
  if(root.hidden)return
  const now=Date.now(),plans=nowPlans(),rows=R.list(plans,now,past),data=native?report():{}
  const before=snapshot
  snapshot=JSON.stringify(plans)
  if(before&&before!==snapshot&&selection.size){selection.clear();toast('课表已变化，请重新选择')}
  root.innerHTML=`<div class="headGeo"><button class="back" id="remindBack">‹ 返回</button><h1>课前提醒</h1></div>
   <nav class="newsSwitch"><button id="remindNext" ${past?'':'aria-current="page"'}>未来七天</button><button id="remindHistory" ${past?'aria-current="page"':''}>提醒记录</button></nav>
   ${native&&data.enabled===false?'<button id="remindSettings">系统通知已关闭，去设置 ›</button>':''}
   <p>${native?(past?'系统处理时间不代表你看到了通知。实际收到情况只保存在本机。':'只调整勾选的课程。锁屏和省电模式可能影响送达。'):'网页只在消息中心显示到时提醒。关闭网页后不会推送。'}</p>
   ${past?history(rows,data,now):future(rows,data,now)}`
  $('remindBack').onclick=goBack
  if($('remindSettings'))$('remindSettings').onclick=()=>Campus.notificationSettings?.()
  $('remindNext').onclick=()=>{past=false;draw()}
  $('remindHistory').onclick=()=>{past=true;selection.clear();draw()}
  if(past){
   for(const b of root.querySelectorAll('[data-rate]'))b.onclick=()=>{
    const p=rows[+b.dataset.i],at=Date.now(),due=R.due(p)
    const items=ratings(at).filter(r=>r.id!==p.id||r.due!==due)
    items.push({id:p.id,due,at,answer:b.dataset.rate,condition:+b.closest('details').querySelector('select').value})
    if(!write(feedback,items.slice(-200)))toast('记录未保存，请检查存储空间')
    draw()
   }
   if($('eraseRatings'))$('eraseRatings').onclick=()=>{
    if(!write(feedback,[]))return toast('无法清除记录')
    draw()
   }
   return
  }
  $('remindTime').onchange=e=>{minutes=+e.target.value;draw()}
  $('remindPick').onclick=()=>{
   selection=new Set(rows.filter(p=>minutes<0?R.active(p):!R.active(p)).map(p=>p.id))
   draw()
   if(!selection.size)toast('没有符合条件的课程')
  }
  for(const input of root.querySelectorAll('input'))input.onchange=()=>{
   const id=rows[+input.value].id
   if(input.checked)selection.add(id);else selection.delete(id)
   update()
  }
  $('remindApply').onclick=()=>{
   if(classTools.busy())return
   const current=nowPlans()
   if(JSON.stringify(current)!==snapshot){draw();return}
   const edit=R.change(current,selection,minutes,Date.now(),native)
   if(!edit){selection.clear();draw();return toast('时间或课程已变化，请重新选择')}
   if(!write('whu.plans',edit.rows))return toast('保存失败，提醒未更改')
   selection.clear()
   if(native){
    for(const p of edit.cancel)Campus.remind(p.id,0,'')
    if(edit.add.length)classTools.register(edit.add)
   }
   if(!native||!edit.add.length)toast(minutes<0?'已取消所选提醒':'已设置消息中心提醒')
   classTools.repaint()
   draw()
  }
  update()
 }
 function open(){
  entry={y:scrollY}
  selection.clear();snapshot='';past=false;minutes=10
  $('classMain').hidden=true;root.hidden=false
  draw();scrollTo(0,0);$('remindBack').focus({preventScroll:true})
 }
 function back(){
  if(root.hidden)return false
  root.hidden=true;root.replaceChildren();$('classMain').hidden=false
  classTools.repaint()
  scrollTo(0,entry?.y||0);$('reminderOpen').focus({preventScroll:true})
  entry=null;selection.clear();snapshot=''
  return true
 }
 $('reminderOpen').onclick=open
 window.courseChecks={back,draw}
 window.openCourseAlert=(id,due)=>{
  const p=nowPlans().find(x=>x.courseSeries&&x.id===id&&R.active(x)&&R.due(x)===due)
  if(!p||p.until<=Date.now())return toast('课表已变化或课程已结束，请核对课表')
  if(modal.open||$('courseView').open||page==='geo'&&guideActive||!$('trialPane').hidden)return toast('课前提醒已到，请在消息中心查看')
  if(page==='classesPage')back()
  if(page!=='lobby')home()
  openClasses(p.at)
  const target=Array.from($('classAgenda').children).find(b=>b.courseId===id)
  if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center'})}
 }
 if(native)ratings(Date.now())
})()
