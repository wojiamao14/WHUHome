// Local timetable reconciliation. A partial view is never evidence of a cancellation.
;(()=>{
 const day=86400000,settings=()=>read('whu.syncPrefs',{})
 const clock=v=>/^\d{1,2}:\d\d$/.test(v)?v.padStart(5,'0'):''
 const date=v=>String(v||'').replace(/[/.]/g,'-').split('-').map(x=>x.padStart(2,'0')).join('-')
 function weeks(raw){
  const out=new Set()
  for(const piece of String(raw).replace(/第|周|\s/g,'').split(/[,、，]/)){
   const m=piece.match(/^(\d{1,2})(?:[-~至—](\d{1,2}))?(?:\(?([单双])\)?)?$/)
   if(!m)return []
   const a=+m[1],b=+(m[2]||a)
   if(a<1||b>30||a>b)return []
   for(let n=a;n<=b;n++)if(!m[3]||n%2===(m[3]==='单'?1:0))out.add(n)
  }
  return [...out]
 }
 function span(row){
  const m=String(row.period||'').replace(/[第节()\s]/g,'').match(/^(\d{1,2})(?:[-~至—](\d{1,2}))?$/)
  return m&&+m[1]>=1&&+(m[2]||m[1])<=20&&+m[1]<=+(m[2]||m[1])?[+m[1],+(m[2]||m[1])]:null
 }
 function expand(rows,monday,times){
  const list=[],invalid=[]
  const start=Date.parse(monday+'T00:00:00+08:00')
  for(const row of rows){
   const name=String(row.name||'').trim(),room=String(row.room||'').trim()
   const pair=span(row)
   const from=clock(row.from)||times[pair?.[0]]?.[0],to=clock(row.to)||times[pair?.[1]]?.[1]
   const wd=Number(row.weekday)
   const days=row.date?[date(row.date)]:Number.isInteger(wd)&&wd>=1&&wd<=7&&Number.isFinite(start)&&new Date(start+28800000).getUTCDay()===1?
    weeks(row.weeks).map(w=>cn(start+((w-1)*7+wd-1)*day).slice(0,10)):[]
   if(!name||name.length>80||room.length>100||!days.length||!from||!to||to<=from){invalid.push(name);continue}
   const series=classTools.id(),place=classTools.match(room)
   for(const d of days){
    const at=LX.date(d+'T'+from).at,until=LX.date(d+'T'+to).at
    if(!at||!until||until<=at){invalid.push(name);continue}
    list.push({name,location:room,placeId:place?.id??null,at,until,early:-1,notified:false,url:'',
     id:classTools.id(),courseSeries:series,schoolTerm:monday||'',schoolKey:JSON.stringify([name,d,from])})
    if(list.length>600)throw Error('超出单次同步上限，请切换到单学期课表。')
   }
  }
  return {list,invalid}
 }
 function reconcile(base,list){
  const keep=base.slice(),edits=[],seen=new Map(),clashes=[],differences=[],pending=new Map()
  let same=0
  for(const p of list){
   const index=keep.findIndex(x=>x.schoolKey===p.schoolKey)
   const old=keep[index],key=p.schoolKey
   if(seen.has(key)){
    const prior=seen.get(key)
    if(prior.until!==p.until||prior.location!==p.location)throw Error('同一课程出现不同时间或教室，请检查课表范围。')
    continue
   }
   seen.set(key,p)
   if(old&&old.until===p.until&&old.location===p.location){same++;continue}
   if(!old){
    const local=base.filter(x=>x.courseSeries&&x.name===p.name&&x.at===p.at&&endOf(x)===p.until)
    if(local.length){
     if(local.some(x=>x.location===p.location))same++
     else differences.push({p,local})
     continue
    }
   }
   if(old&&old.location===p.location)p.placeId=old.placeId??p.placeId
   // Group only the unassigned edits from one source row, before restoring existing series ids.
   if(p.placeId==null&&!CourseTrial.online(p)){
    if(!pending.has(p.courseSeries))pending.set(p.courseSeries,[])
    pending.get(p.courseSeries).push(p)
   }
   if(keep.some((x,i)=>i!==index&&x.at<p.until&&endOf(x)>p.at))clashes.push(p)
   if(old){
    Object.assign(p,{id:old.id,courseSeries:old.courseSeries,early:old.early,notified:false})
    keep[index]=p
   }else keep.push(p)
   edits.push({p,old})
  }
  return {keep:keep.sort((a,b)=>a.at-b.at),edits,same,clashes,differences,pending}
 }
 const status=()=>{$('schoolStatus').textContent=settings().at?stamp(settings().at)+' 已同步':'同步 · 试用'}
 status()
 let awaiting=false
 $('schoolSync').onclick=()=>{
  const ready=native||document.documentElement.dataset.whuHelper==='1'
  openSheet('智慧珞珈课表 · 试用','<div class="classForm"><p>在学校页面完成登录，进入本科教务管理系统，查询本学期个人课表。请保持课表表格可见，识别后会自动返回核对。</p>'+
   '<small>仅读取课程、教室、日期、周次和节次，在本机处理。登录和验证码由学校处理。只在本次打开课表时检查，不在后台登录。</small>'+
   (ready?'<label id="syncQuick"><input type="checkbox" id="quickSchool" '+(settings().quick?'checked':'')+'>后续核对到相同课程时，自动保存无冲突更新</label><button class="classGo"  id="connectPortal">打开智慧珞珈</button>':
   '<a class="syncLink" href="./WHUHome-Sync.zip" download>下载桌面同步扩展</a><small>Chrome 或 Edge 解压后，在扩展管理页打开开发者模式，选择「加载已解压的扩展程序」，再刷新本页。手机请用安卓安装包。</small><a href="https://zhlj.whu.edu.cn/" target="_blank" rel="noopener">打开学校门户</a>')+
   '<div id="syncHelp" role="status"></div></div>')
  if(!ready)return
  $('connectPortal').onclick=()=>{
   write('whu.syncPrefs',{...settings(),quick:$('quickSchool').checked})
   awaiting=true
   if(native){Campus.openSchool();return}
   $('connectPortal').hidden=true
   $('syncHelp').innerHTML='<p>等待学校课表，10 分钟内有效。如课表另开了标签页，请在该页点击扩展图标重新识别。</p><button id="endPortal">结束本次同步</button>'
   $('endPortal').onclick=()=>{awaiting=false;modal.close()}
  }
 }
 document.addEventListener('whu-classes',e=>{if(!native&&awaiting&&$('endPortal')&&modal.open)receiveCourses(e.detail)})
 window.receiveCourses=payload=>{
  awaiting=false
  if(!payload){if(modal.open)modal.close();return}
  if(page!=='classesPage')return
  let rows
  try{rows=JSON.parse(payload)}catch{}
  if(!Array.isArray(rows)||!rows.length||rows.length>350||rows.some(r=>!r||typeof r!=='object'))return toast('没有识别到可用课表，原日程未改动。')
  const prefs=settings(),needMonday=rows.some(r=>!r.date),slots=new Set()
  for(const row of rows)if(!row.from||!row.to)span(row)?.forEach(n=>slots.add(n))
  openSheet('核对教务课表','<div class="classForm" id="schoolForm"><b>识别到 '+rows.length+' 项 · 北京时间</b>'+
   (needMonday?'<label>本学期第一周的星期一<input type="date" id="weekOne" value="'+esc(prefs.monday||'')+'"></label>':'')+
   (slots.size?'<details '+(prefs.times?'':'open')+'><summary>核对节次时间 · 本机记忆</summary><p>教务页面只提供节次，请首次设置对应时间。</p><div id="slotTimes"></div></details>':'')+
   '<div id="syncDiff" role="status"></div></div>')
  for(const n of [...slots].sort((a,b)=>a-b)){
   $('slotTimes').insertAdjacentHTML('beforeend','<small>第 '+n+' 节</small><div class="classPair"><input type="time" aria-label="第'+n+'节开始" id="sFrom'+n+'" value="'+esc(prefs.times?.[n]?.[0])+'"><input type="time" aria-label="第'+n+'节结束" id="sTo'+n+'" value="'+esc(prefs.times?.[n]?.[1])+'"></div>')
  }
  function preview(auto=false){
   if(auto?.target?.hasAttribute('data-sync-room'))return
   const times={...prefs.times},monday=$('weekOne')?.value||'',box=$('syncDiff')
   for(const n of slots)times[n]=[$('sFrom'+n).value,$('sTo'+n).value]
   if(needMonday&&(!monday||new Date(monday+'T00:00:00Z').getUTCDay()!==1)){box.textContent='请确认第一周的星期一。';return}
   try{
    const {list,invalid}=expand(rows,monday,times)
    const base=nowPlans(),{keep,edits,same,clashes,differences,pending}=reconcile(base,list)
    box.innerHTML='<b>新增 '+edits.filter(e=>!e.old).length+' · 更新 '+edits.filter(e=>e.old).length+' · 已有 '+same+'</b>'+
     (invalid.length?'<p class="classClash">未识别 '+invalid.length+' 项，请核对节次和周次。'+esc(invalid.slice(0,3).join('、'))+'</p>':'')+
     differences.map(({p,local})=>'<p class="classClash">'+esc(stamp(p.at)+' '+p.name)+' 地点不同。教务显示'+esc(p.location||'未填地点')+'，本机保留'+esc(local.map(x=>x.location||'未填地点').join('、'))+'。请在课表中核对。</p>').join('')+
     '<div class="classChecks">'+edits.map(({p,old})=>'<p class="'+(clashes.includes(p)?'classClash':'')+'">'+(clashes.includes(p)?'时间冲突 · ':'')+esc(stamp(p.at)+'–'+cn(p.until).slice(11)+' '+p.name+' '+(old?old.location+' → ':'')+p.location)+'</p>').join('')+'</div>'+
     '<small>手动添加的课程会保留。缺课、退课或改上课时间时，请核对并移除旧记录。</small>'
    if(!edits.length){
     if(!invalid.length&&!differences.length&&same){
      box.insertAdjacentHTML('beforeend','<p>识别到的课程均已保存，无需重复添加。</p>')
      if(auto===true&&prefs.quick){modal.close();toast('识别到的课程均已同步')}
     }
     return
    }
    if(pending.size){
     const panel=document.createElement('details')
     panel.className='syncRooms'
     panel.innerHTML='<summary>'+pending.size+' 组地点待关联</summary><small>可按教学班选楼。不确定时先保存课表，稍后再关联。</small>'
     panel.ontoggle=()=>{
      if(!panel.open||panel.querySelector('select'))return
      for(const group of pending.values()){
       const first=group[0],label=document.createElement('label'),field=document.createElement('select')
       label.textContent=first.name+'，'+(first.location||'未填教室')+'，'+stamp(first.at)+' 起，共 '+group.length+' 节'
       field.setAttribute('data-sync-room','')
       field.add(new Option('暂不关联',''))
       for(const place of places)field.add(new Option(place.n,String(place.id)))
       field.onchange=()=>{
        const id=places.find(x=>String(x.id)===field.value)?.id??null
        for(const course of group)course.placeId=id
        const left=[...pending.values()].filter(g=>g[0].placeId==null).length
        panel.firstChild.textContent=left?left+' 组地点待关联':'已选择 '+pending.size+' 组地点'
       }
       label.append(field);panel.append(label)
      }
     }
     box.append(panel)
    }
    const b=document.createElement('button');b.id='applySchool';b.className='classGo'
    b.textContent=clashes.length?'保留冲突并同步':'确认同步到课表'
    b.onclick=()=>{
     if(JSON.stringify(base)!==JSON.stringify(nowPlans())){preview();return toast('本机日程有变化，请重新核对')}
     if(!write('whu.plans',keep))return toast('保存失败，请检查本机空间')
     write('whu.syncPrefs',{...prefs,at:Date.now(),times,monday:monday||prefs.monday})
     for(const {p,old} of edits)if(native&&old?.notified)Campus.remind(old.id,0,'')
     modal.close();status()
     classTools.refresh((edits.find(e=>e.p.until>Date.now())||edits[0]).p.at)
     const renew=edits.filter(e=>e.old?.notified&&e.p.early>=0).map(e=>e.p)
     if(native&&renew.length)classTools.register(renew)
     else toast('已同步 '+edits.length+' 节课程')
    }
    box.append(b)
    if(auto===true&&prefs.quick&&prefs.at&&same>0&&!invalid.length&&!clashes.length&&!differences.length&&
       !pending.size&&
       (!needMonday||monday===prefs.monday)&&edits.every(({old,p})=>old||base.some(q=>q.schoolKey&&q.name===p.name&&q.schoolTerm===p.schoolTerm)))b.click()
   }catch(e){box.textContent=e.message}
  }
  $('schoolForm').oninput=preview
  preview(true)
 }
})()
