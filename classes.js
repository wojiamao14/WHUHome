// Course occurrences are ordinary calendar records. No separate copy of the timetable.
;(()=>{
 const day=86400000, date=t=>cn(t).slice(0,10),mid=t=>Date.parse(date(t)+'T00:00:00+08:00')
 const time=t=>cn(t).slice(11),weekday=t=>new Date(t+28800000).getUTCDay()
 const courses=()=>nowPlans().filter(p=>p.courseSeries)
 let serial=0
 const id=()=>String(Date.now())+String(++serial%10000).padStart(4,'0')
 const overlap=(p,q)=>p.at<endOf(q)&&q.at<endOf(p)
 const building=p=>places.find(x=>x.id===p.placeId)
 const matchRoom=CourseRooms.index(places)
 function match(room){
  if(!room)return
  return matchRoom(room)
 }
 let selected=mid(Date.now()),all=false
 const act=(el,label,fn,cls='')=>{
  const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;el.append(b);return b
 }
 function render(){
  const rows=courses(),start=selected-((weekday(selected)+6)%7)*day,now=Date.now()
  const week=$('classWeek'),box=$('classAgenda')
  week.innerHTML='<div class="classRow"><b>'+date(start).slice(5).replace('-','/')+' – '+date(start+6*day).slice(5).replace('-','/')+'</b></div><div class="classDays"></div>'
  const top=week.firstChild
  act(top,'上周',()=>{selected-=7*day;all=false;render()})
  act(top,'今天',()=>{selected=mid(Date.now());all=false;render()})
  act(top,'下周',()=>{selected+=7*day;all=false;render()})
  for(let j=0;j<7;j++){
   const d=start+j*day,count=rows.filter(p=>mid(p.at)===d).length
   const b=act(week.lastChild,'',()=>{selected=d;all=false;render()})
   b.setAttribute('aria-pressed',String(!all&&d===selected))
   b.setAttribute('aria-label',date(d)+'，'+count+' 节课')
   b.innerHTML='<small>'+(d===mid(now)?'今':'一二三四五六日'[j])+'</small><b>'+Number(date(d).slice(-2))+'</b><i class="'+(count?'hasClass':'')+'"></i>'
  }
  const list=all?rows:rows.filter(p=>mid(p.at)===selected)
  box.innerHTML='<div class="classRow"><b>'+(all?'全部课程':date(selected))+'，共 '+list.length+' 节</b></div>'
  act(box.firstChild,all?'按天看':'全部课程',()=>{all=!all;render()})
  if(!list.length){
   const next=rows.find(p=>p.at>=selected+day)
   const panel=document.createElement('section');panel.className='classCard'
   panel.innerHTML='<b>'+(rows.length?'这一天没有课':'还没有课程')+'</b><p>'+(next?'下一节 '+esc(stamp(next.at)+' '+next.name):'手动添加课程，或从表格复制多行导入。')+'</p>'
   if(next)act(panel,'查看下一节',()=>{selected=mid(next.at);render()})
   else act(panel,'添加课程',()=>form())
   box.append(panel)
  }
  const gaps=CampusGap.breaks(nowPlans(),now)
  let previousEnd=0
  for(const p of list){
   if(previousEnd&&date(previousEnd)===date(p.at)){
    const gap=Math.floor((p.at-previousEnd)/60000)
    const slots=gaps.filter(s=>s.start===previousEnd&&s.until===p.at)
    if(slots.length){
     const best=slots.reduce((a,b)=>a.minutes>=b.minutes?a:b)
     const label=slots.length>1?'最长空档 ':best.minutes<gap?'剩余空档 ':'课间 '
     const link=act(box,label+best.minutes+' 分钟，查看顺路安排 ›',()=>{
      classGapOrigin={y:scrollY,button:link}
      openClassGap(best.depart)
     },'classGap')
    }else if(gap!==0){
     const note=document.createElement('small')
     note.className=gap<0?'classClash':'classHint'
     note.textContent=gap<0?'与前面的课程时间重叠':'课间 '+gap+' 分钟'
     box.append(note)
    }
   }
   previousEnd=Math.max(previousEnd,endOf(p))
   const panel=document.createElement('section'),place=building(p)
   panel.className='classCard';panel.courseId=p.id
   const state=endOf(p)<=now?'已结束':p.at<=now?'上课中':p.early>0?'提前 '+p.early+' 分钟'+(!native||!p.notified?'站内提醒':'提醒'):''
   panel.innerHTML='<small>'+(all?date(p.at)+'　':'')+time(p.at)+' – '+time(endOf(p))+'　'+state+'</small><h2>'+esc(p.name)+'</h2><p>'+esc(p.location||'未填教室')+'</p><div class="classRow"></div>'
   const footer=panel.lastChild
   act(footer,'编辑',()=>form(p))
   act(footer,'移除',()=>remove(p))
   if(place){
    const b=act(footer,'导航到教学楼',()=>{
     classOrigin={y:scrollY,button:b,courseId:p.id}
     enterFinder(place)
    },'classGo')
    b.title=place.n
    const profile=window.buildingView?.byPlace(place)
    if(profile){
     const link=document.createElement('button')
     link.className='classBuilding';link.textContent=place.n+' ›'
     link.onclick=()=>window.buildingView.open(profile.id)
     const room=panel.querySelector('p')
     if(p.location===place.n)room.replaceChildren()
     room.append(link)
    }
    if(p.at>now){
     const suggest=act(panel,'查看课前出发建议',()=>{
      classOrigin={y:scrollY,button:suggest,courseId:p.id}
      openGeo(p)
      mapUI.choose(4)
      $('cfLeave').scrollIntoView({block:'center'})
     },'classDeparture')
    }
   }else act(footer,'关联地点',()=>form(p))
   box.append(panel)
  }
 }
 window.openClasses=(t=Date.now())=>{selected=mid(t);all=false;proceed('classesPage');render()}
 $('classEntry').onclick=()=>openClasses()
 $('classAdd').onclick=()=>form()
 $('classImport').onclick=()=>form(null,true)
 function remove(p){
  const count=courses().filter(x=>x.courseSeries===p.courseSeries&&x.at>=p.at).length
  openSheet('移除课程','<p>'+esc(stamp(p.at)+' '+p.name)+'</p><div class="classForm" id="removeClass"></div>')
  function discard(series){
   const removed=[],keep=nowPlans().filter(x=>{
    if(x.id!==p.id&&!(series&&x.courseSeries===p.courseSeries&&x.at>=p.at))return true
    removed.push(x);return false
   })
   if(!write('whu.plans',keep))return toast('保存失败，请检查本机空间')
   if(native)for(const x of removed)Campus.remind(x.id,0,'')
   modal.close();render()
  }
  act($('removeClass'),'仅移除这节',()=>discard(false))
  if(count>1)act($('removeClass'),'移除本节及后续 '+count+' 节（含本节）',()=>discard(true))
  act($('removeClass'),'取消',()=>modal.close())
 }
 function form(old=null,batch=false){
  const start=old?.at||selected
  const fields=batch?`<p>从表格复制，每行一节。用制表符或逗号分隔，最后两列可省略。日期填第一次上课的日期。</p>
  <small>课程名，日期，开始，结束，教室，次数，间隔周数</small>
  <textarea id="classRows" rows="6" maxlength="48000" aria-label="课程表内容" placeholder="高等数学,${date(selected)},08:00,09:35,文理教五 201,16,1"></textarea>
  ${native?'':'<label>读取 UTF-8 CSV / TSV 文件<input id="classFile" type="file" accept=".csv,.tsv,.txt"></label>'}`:
  `<label>课程名<input required id="className" maxlength="60" value="${esc(old?.name)}" placeholder="高等数学"></label>
  <label>日期<input required type="date" id="classDate" value="${date(start)}"></label>
  <div class="classPair"><label>开始<input required id="classFrom" type="time" value="${old?time(start):'08:00'}"></label><label>结束<input required id="classTo" type="time" value="${old?time(endOf(old)):'09:35'}"></label></div>
  <label>教室<input id="classRoom" maxlength="80" value="${esc(old?.location)}" placeholder="文理教五 201"></label>
  <label>导航地点<select id="classPlace"><option value="">按教室自动匹配</option>${places.map(p=>'<option value="'+p.id+'" '+(old?.placeId===p.id?'selected':'')+'>'+esc(p.n)+'</option>').join('')}</select></label>
  ${old?'<small>仅修改这节课</small>':'<div class="classPair"><label>上课次数<input id="classCount" type="number" min="1" max="30" value="1"></label><label>重复<select id="classStep"><option value="1">每周</option><option value="2">隔周</option></select></label></div>'}`
  openSheet(batch?'导入课表':old?'编辑课程':'添加课程',`<form class="classForm" id="classForm">${fields}
  <label>课前提醒<select id="classEarly">${[-1,5,10,15,20,30,60].map(m=>'<option value="'+m+'" '+(m===old?.early?'selected':'')+'>'+(m<0?'不提醒':'提前 '+m+' 分钟')+'</option>').join('')}</select></label>
  <small>${native?'需开启通知权限，提醒时间受系统调度影响。':'网页请从「我的 → 我的日历」导出并导入系统日历，才能收到提醒。'}</small>
  <button class="classGo" type="submit">检查并预览</button><div id="classPreview" role="status"></div></form>`)
  const preview=$('classPreview')
  $('classForm').oninput=()=>preview.replaceChildren()
  if($('classFile'))$('classFile').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   if(file.size>48000){preview.textContent='文件过大，请分批导入';return}
   try{$('classRows').value=await file.text()}catch{preview.textContent='读取失败，请直接粘贴'}
  }
  if(!batch)$('classRoom').oninput=()=>$('classPlace').value=''
  $('classForm').onsubmit=e=>{
   e.preventDefault()
   const lines=batch?$('classRows').value.trim().split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split(s.includes('\t')?'\t':/[,，]/).map(v=>v.trim().replace(/^"(.*)"$/,'$1'))):
    [[$('className').value.trim(),$('classDate').value,$('classFrom').value,$('classTo').value,$('classRoom').value.trim(),$('classCount')?.value||1,$('classStep')?.value||1]]
   if(batch&&['课程名','课程名称'].includes(lines[0]?.[0]))lines.shift()
   const snapshot=nowPlans(),early=Number($('classEarly').value),base=snapshot.filter(x=>!old||x.id!==old.id),pending=[]
   let duplicates=0,conflicts=0
   preview.replaceChildren()
   for(const [i,fields] of lines.entries()){
    const [name,d,from,to,room='',rawCount,rawStep]=fields
    const count=Number(rawCount||1),step=Number(rawStep||1)
    const at=LX.date(d+'T'+from).at,until=LX.date(d+'T'+to).at
    if(fields.length>7||!name||name.length>60||room.length>80||!at||!until||until<=at||!Number.isInteger(count)||count<1||count>30||![1,2].includes(step)){
     preview.textContent='第 '+(i+1)+' 行无效。请检查日期、24 小时时间、次数及间隔周数。';return
    }
    const place=(!batch&&places.find(p=>String(p.id)===$('classPlace').value))||match(room)
    const series=old?.courseSeries||id()
    for(let j=0;j<count;j++){
     const delta=j*step*7*day
     const p={name,at:at+delta,until:until+delta,location:room,placeId:place?.id??null,courseSeries:series,id:old?.id||id(),early,notified:false,url:''}
     const existing=base.concat(pending)
     if(existing.some(x=>x.courseSeries&&x.at===p.at&&x.name===p.name&&endOf(x)===p.until&&x.location===p.location&&x.placeId===p.placeId)){duplicates++;continue}
     const clash=existing.find(x=>overlap(p,x))
     if(clash)conflicts++
     pending.push(p)
     if(pending.length>400){preview.textContent='每批最多 400 节';return}
     const line=document.createElement('p')
     line.textContent=stamp(p.at)+'–'+time(p.until)+' '+p.name+' · '+[room,place?.n||'未关联地点'].filter(Boolean).join(' → ')+(clash?' · 与「'+clash.name+'」冲突':'')
     if(clash)line.className='classClash'
     preview.append(line)
    }
   }
   const summary=document.createElement('b')
   summary.textContent='待保存 '+pending.length+' 节'+(duplicates?'，跳过重复 '+duplicates+' 节':'')+(conflicts?'，冲突 '+conflicts+' 节':'')
   preview.prepend(summary)
   if(preview.querySelector('p')){
    const details=document.createElement('div')
    details.className='classChecks'
    details.append(...preview.querySelectorAll('p'))
    preview.append(details)
   }
   if(pending.length){
    const b=act(preview,conflicts?'保留冲突并保存':'保存课程',()=>{
     if(JSON.stringify(nowPlans())!==JSON.stringify(snapshot)){
      preview.textContent='日程已变化，请重新检查后保存。';return
     }
     // A room association or reminder change alone does not detach an imported course.
     const updated=pending[0]
     if(old?.schoolKey&&old.name===updated.name&&old.at===updated.at&&old.until===updated.until&&old.location===updated.location){
      updated.schoolKey=old.schoolKey;updated.schoolTerm=old.schoolTerm
     }
     if(!write('whu.plans',base.concat(pending).sort((a,b)=>a.at-b.at)))return toast('未保存，请检查本机空间')
     if(native&&old)Campus.remind(old.id,0,'')
     modal.close();selected=mid(pending[0].at);all=false;render()
     if(native&&early>=0)register(pending)
     else toast('已保存 '+pending.length+' 节课')
    },'classGo')
    b.type='button';b.id='classSave'
   }
   summary.scrollIntoView({block:'start'})
  }
 }
 window.classTools={match,id,register,repaint:render,busy:()=>!!current,refresh(t){if(t)selected=mid(t);all=false;render()}}
 const queue=[]
 let current=null
 function register(rows){
  queue.push(...rows.filter(p=>p.at-p.early*60000>Date.now()))
  if(!queue.length)return toast('课程已保存，提醒时间已过')
  nextReminder()
 }
 function nextReminder(){
  if(current)return
  const plans=nowPlans()
  while(queue.length){
   const p=queue.shift()
   if(p.at-p.early*60000<=Date.now()||!plans.some(x=>x.id===p.id&&p.at===x.at&&p.early===x.early&&x.location===p.location&&x.name===p.name))continue
   current=p
   if(Campus.remindCourse&&p.early>0)Campus.remindCourse(p.id,p.at-p.early*60000,p.at)
   else Campus.remind(p.id,p.at-p.early*60000,p.name+' · '+time(p.at)+' '+p.location)
   return
  }
  toast('课前提醒已登记')
  if(page==='classesPage'){render();window.courseChecks?.draw()}
 }
 window.classReminderResult=(key,ok,due)=>{
  if(!current||key!==current.id||due!=null&&due!==current.at-current.early*60000)return false
  const p=current;current=null
  if(!ok){queue.length=0;window.courseChecks?.draw();toast('课表已保存，系统提醒未登记，请检查通知权限');return true}
  const plans=nowPlans(),x=plans.find(x=>x.id===key)
  if(x&&x.at===p.at&&x.early===p.early&&x.location===p.location&&x.name===p.name){x.notified=true;if(!write('whu.plans',plans)){Campus.remind(key,0,'');queue.length=0;toast('未保存，已撤销本次登记');window.courseChecks?.draw();return true}}
  else Campus.remind(key,0,'')
  nextReminder();return true
 }
})()
