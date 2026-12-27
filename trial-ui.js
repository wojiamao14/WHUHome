// The two alternatives and calendar overrides live under a separate key.
;(()=>{
 const T=CourseTrial,key='whu.courseTrial.v1',root=$('trialPane'),match=CourseRooms.index(places)
 const tDay=t=>cn(t).slice(0,10),clock=t=>cn(t).slice(11)
 const opts=(a,v)=>a.map(([k,n])=>`<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(n)}</option>`).join('')
 const buildings=v=>opts([['','按地点识别'],...places.map(p=>[p.id,p.n])],v)
 const group=p=>String(p.courseSeries)
 const base=()=>nowPlans().filter(p=>p.courseSeries&&p.until>p.at)
 let state,calc,results,side,dirty,originY,editing=false
 const week=t=>T.week(t,state.first)
 const termRows=()=>state.demo?[]:base().filter(p=>week(p.at)>0&&week(p.at)<=state.count)
 // Keep a revision marker instead of duplicating the student's timetable in the draft.
 function signature(){
  let hash=0
  const text=JSON.stringify(termRows().map(p=>[p.id,p.courseSeries,p.name,p.at,p.until,p.location,p.placeId]))
  for(let i=0;i<text.length;i++)hash=(Math.imul(hash,31)+text.charCodeAt(i))|0
  return text.length+'-'+hash
 }
 function initial(){
  const list=base(),anchor=list.find(x=>x.until>=Date.now())||list[list.length-1]
  const pref=read('whu.syncPrefs',{})?.monday
  let first=anchor?.schoolTerm||pref
  if(!T.valid(first)||T.monday(T.midnight(first))!==T.midnight(first)||anchor&&!(T.week(anchor.at,first)>0&&T.week(anchor.at,first)<=24)){
   const t=anchor?.at||Date.now()
   first=tDay(T.monday(list.find(x=>x.at>=t-18*7*T.day)?.at||t))
  }
  return {first,count:20,speed:72,early:0,buffer:3,avoid:false,extras:[],replace:[],links:[],skip:[],demo:false}
 }
 function rows(which,term,lookup){
  const fixed=term.filter(p=>!state.omit?.includes(p.id)&&(which==='A'||!state.replace.includes(group(p))))
  const extras=state.extras.filter(x=>x.side===which||x.side==='both').flatMap(x=>x.rows)
  return fixed.concat(extras).filter(p=>!state.skip.includes(tDay(p.at))).map(p=>{
   return {...p,place:lookup.get(p)?.place}
  })
 }
 function changed(){dirty=true;draw()}
 function save(){
  if(state.demo)return
  if(outdated()){draw();return toast('请先核对更新过的课表')}
  if(write(key,state)){dirty=false;toast('试排已保存到本机');draw()}
  else toast('未保存，请检查本机空间')
 }
 function outdated(){return !state.demo&&state.signature!==signature()}
 function fresh(){
  const old=read(key,null)
  state=old&&T.valid(old.first)&&Array.isArray(old.extras)?{replace:[],skip:[],links:[],...old}:initial()
  if(state.signature===undefined&&!state.links?.length&&!state.replace?.length&&!state.omit?.length&&!state.skip?.length&&!state.points?.length)state.signature=signature()
  if(!outdated()&&state.links?.length){
   if(T.migrateRooms(state,T.classrooms(termRows(),state.extras)))state.checkRooms=true
  }
  side=state.extras.length||state.replace.length?'B':'A';dirty=false
 }
 $('trialOpen').onclick=()=>{
  originY=scrollY
  if(!engine)engine=createSense(DATA)
  if(!calc)calc=T.analyzer(engine)
  if(!state||!dirty)fresh()
  $('classMain').hidden=true;root.hidden=false;draw();scrollTo(0,0)
 }
 window.leaveTrial=()=>{
  if(root.hidden)return false
  if(editing){draw();scrollTo(0,0);return true}
  if(state.demo)state=null
  root.replaceChildren()
  root.hidden=true;$('classMain').hidden=false
  scrollTo(0,originY);$('trialOpen').focus({preventScroll:true})
  return true
 }
 function demo(){
  const first='2027-06-21'
  state={...initial(),first,count:16,demo:true}
  for(const [name,from,to,weeks,room,s] of [
   ['地图学','13:00','15:00','1-16','文理教五','both'],
   ['测量实验','15:15','16:45','1-16双','信部一教','A'],
   ['测量实验','15:30','17:00','1-16双','信部一教','B']]){
    state.extras.push({side:s,rows:T.expand({name,room,wd:1,weeks,from,to},state)})
   }
  side='A';dirty=false;draw()
 }
 function summary(x){
  if(x.overlap)return '重叠 '+x.overlap+' 分钟'
  if(x.slack==null)return x.a.place&&x.b.place?'默认点之间未找到路线':'地点待确认'
  if(x.slack<0)return '预计差 '+(-x.slack)+' 分钟'
  return (x.slow<0?'慢走可能赶不上，':'')+'预计余 '+x.slack+' 分钟'
 }
 function place(p){return p.place?.n||p.location||'未填地点'}
 function groups(r){
  return r.groups.map((g,i)=>{
   const x=g[0]
   return `<details class="trLeg" data-group="${i}" ${i>=3?'hidden':''}><summary>
    <b>${esc(x.a.name)} → ${esc(x.b.name)}</b>
    <small>${esc(place(x.a))} → ${esc(place(x.b))}</small>
    <span class="${x.rank<3?'classClash':''}">${summary(x)}</span><small>${g.length} 次，首次 ${tDay(x.b.at).slice(5)}</small></summary>
    <div id="leg${i}"></div></details>`
  }).join('')
 }
 function switchTo(next,match){
  if(next===side)return
  side=next;draw()
  if(!match){scrollTo(0,0);return}
  const el=$('leg'+match.i),panel=el.closest('details')
  if(panel.hidden)$('trMore')?.click()
  panel.open=true
  leg(match.i,match.j)
  panel.scrollIntoView({block:'nearest'})
  el.querySelector('select').focus({preventScroll:true})
 }
 function leg(i,j=0){
  const g=results[side].groups[i],x=g[j],el=$('leg'+i)
  const route=x.distance>0
  const when=t=>(tDay(t)===tDay(x.b.at)?'':tDay(t).slice(5)+' ')+clock(t)
  const other=side==='A'?'B':'A',match=results[other]&&T.counterpart(results[other].groups,x)
  const door=route&&window.buildingView?.byPlace(x.b.place)
  el.innerHTML=`<label>查看日期<select>${opts(g.map(({b},k)=>[k,tDay(b.at)+'　 第 '+week(b.at)+' 周']),j)}</select></label>
   <p>${when(x.a.at)}–${when(x.a.until)}　${esc(x.a.location||place(x.a))}<br>${when(x.b.at)}–${when(x.b.until)}　${esc(x.b.location||place(x.b))}</p>
   ${x.overlap?'请调整上课时段。':`课间 ${x.gap} 分钟。${x.slack==null?'暂无可靠步行估计。':`${route?'约 '+Math.round(x.distance)+' 米，步行 '+x.walk+' 分钟':'同楼换教室'}${state.buffer?'，进出楼预留 '+state.buffer+' 分钟':''}${state.early?'，提前 '+state.early+' 分钟到':''}。`}`}
   ${route?'<div class="classPair"><button class="trMap">在地图查看</button><button class="trShade">比较遮阴</button></div><p class="trSun" role="status"></p>':''}
   ${door?'<button class="trArrival">查看'+esc(door.name)+(door.doors.some(d=>d[3]===x.b.place.id)?'入口':'参考点')+'</button>':''}
   ${match?'<button class="trOther">同日方案 '+other+'，'+summary(match.y)+'</button>':''}`
  el.querySelector('select').onchange=e=>leg(i,+e.target.value)
  if(match)el.querySelector('.trOther').onclick=()=>switchTo(other,match)
  if(!route){
   if(state.avoid&&!x.overlap&&x.a.place&&x.b.place)window.buildingView?.offer(el,x.a.place,x.b.place,state.speed,x.gap-state.buffer-state.early)
   return
  }
  const depart=x.a.until+Math.floor(state.buffer/2)*60000
  if(door)el.querySelector('.trArrival').onclick=()=>buildingView.arrival(x.a.place,x.b.place,depart,state.speed,state.avoid)
  el.querySelector('.trMap').onclick=e=>{
   classOrigin={button:e.currentTarget,y:scrollY,trial:true,depart}
   openGeo({trial:true,at:depart,until:x.b.at,trip:{from:x.a.place.n,to:x.b.place.n,speed:state.speed,buffer:0,avoid:state.avoid,mode:0}})
  }
  el.querySelector('.trShade').onclick=e=>{
   const b=e.currentTarget;b.disabled=true
   el.querySelector('.trSun').textContent='正在计算…'
   setTimeout(()=>{
    if(!b.isConnected)return
    const a=x.a.place,c=x.b.place
    const detour=walkPrefs.detour
    const list=engine.alternatives(a,c,state.avoid,{model:campusProjection(),time:depart,speed:state.speed,mode:'remote',...walkPrefs})
    const best=list.find(z=>z.modes.includes(1)),short=list[0]
    const data=r=>({length:r.length,covered:r.shadow.covered,day:r.shadow.day,inside:r.shadow.unknown})
    const range=(lo,hi)=>hi-lo<=3?'约 '+Math.round((lo+hi)/2)+' 米':lo+' 至 '+hi+' 米'
    const sun=short&&FieldReview.exposure(data(short))
    let msg=short?.shadow?.metres==null?'此时段没有可比较的直射日光。':'路线跨越日出或日落，无法比较全程直晒。'
    if(sun){
     msg='最短路线预计直晒'+range(...sun)+'。'
     if(best&&best!==short){
      const extra=engine.estimate(best,state.speed)-x.walk,span=FieldReview.delta(data(short),data(best))
      msg+='遮阴路线'+(extra>0?'多走 '+extra+' 分钟':'用时相近')+'，'
      msg+=!span?'无法比较全程直晒。':span[0]>0?'少晒'+range(...span)+'。':span[1]<0?'反而多晒'+range(-span[1],-span[0])+'。':'直晒距离差异不明确。'
      if(extra>x.slack)msg+='时间不足，预计差 '+(extra-x.slack)+' 分钟。'
      if(short.shadow.unknown>0||best.shadow.unknown>0)msg+='部分路段遮阴未知。'
     }else msg+=detour?'绕行 '+detour+'% 以内未找到更高遮阴占比的路线。':'当前偏好不绕路。'
     msg+='按 '+tDay(depart).slice(5)+' '+clock(depart)+' 出发推演，未考虑云量。'
    }
    el.querySelector('.trSun').textContent=msg;b.disabled=false
   },30)
  }
 }
 function settings(){
  const s=state
  return `<details id="trialSettings" class="classCard"><summary>学期与步行设置</summary>
   <form id="trialSetup" class="classForm">
    <div class="classPair"><label>第一周周一<input id="trFirst" type="date" required value="${esc(s.first)}"></label>
    <label>总周数<input id="trCount" type="number" required min="1" max="30" value="${s.count}"></label></div>
    <label>步行速度<select id="trSpeed">${opts([[55,'慢走，每分钟 55 米'],[72,'正常，每分钟 72 米'],[90,'快走，每分钟 90 米']],s.speed)}</select></label>
    <div class="classPair"><label>进出楼共几分钟<input id="trBuffer" type="number" min="0" max="60" required value="${s.buffer}"></label><label>提前几分钟到<input id="trEarly" type="number" min="0" max="60" required value="${s.early}"></label></div>
    <label class="trCheck"><input id="trAvoid" type="checkbox" ${s.avoid?'checked':''}>避开已标台阶</label>
    <label>整天停课日期（逗号分隔）<input id="trSkip" placeholder="2027-05-01" value="${esc(s.skip.join(','))}"></label>
    <small>补课可按日期另加。变更学期会重置换班、单节停课和正式课的地点修正，候选班仍按原日期保留。</small>
    <button class="classGo">更新试排</button><small id="trError" role="alert"></small>
   </form></details>`
 }
 function setup(e){
  e.preventDefault()
  if(outdated())return draw()
  const first=$('trFirst').value,count=+$('trCount').value,skip=$('trSkip').value.split(/[\s,，]+/).filter(Boolean)
  const err=m=>$('trError').textContent=m
  if(!T.valid(first)||T.monday(T.midnight(first))!==T.midnight(first))return err('请选择第一周的周一')
  if(skip.some(d=>!T.valid(d)))return err('停课日期请填完整年月日，例如 2027-05-01')
  const outside=t=>T.week(t,first)<1||T.week(t,first)>count
  if(state.extras.some(x=>x.rows.some(p=>outside(p.at))))return err('有候选班在新学期范围外，请先移除它或调整周数')
  if(first!==state.first||count!==state.count){state.replace=[];state.omit=[];state.points=[]}
  Object.assign(state,{first,count,speed:+$('trSpeed').value,early:+$('trEarly').value,buffer:+$('trBuffer').value,avoid:$('trAvoid').checked,skip})
  state.signature=signature();changed()
 }
 function review(){
  results=null
  root.innerHTML=`<div class="headGeo"><button id="trBack" class="back">‹ 课表</button><h1>选课模拟器</h1></div>
   <section class="classCard trReviewCard"><h2>需要核对新课表</h2>
    <p>为避免漏掉调过的课，重新计算时会清除试排里的换班、停课和正式课地点修正。</p>
    <p>${state.extras.length?state.extras.length+' 组候选班和':''}步行设置会保留。</p>
    <button class="classGo" id="trReview">按最新课表重新计算</button>
    <small>保存试排才会替换旧草稿，正式课表不会变。</small></section>
    <button id="trClear">清除试排</button>`
  $('trClear').onclick=clearDraft
  $('trBack').onclick=goBack
  $('trReview').onclick=()=>{
   Object.assign(state,{replace:[],omit:[],skip:[],points:[],links:[],signature:signature()})
   changed();scrollTo(0,0)
  }
  scrollTo(0,0)
 }
 function refreshTrial(){
  if(state&&!root.hidden&&!editing&&page==='classesPage'&&outdated()&&!$('trReview'))draw()
 }
 window.addEventListener('storage',refreshTrial)
 window.addEventListener('focus',refreshTrial)
 document.addEventListener('visibilitychange',refreshTrial)
 new MutationObserver(refreshTrial).observe($('classesPage'),{attributeFilter:['hidden']})
 function draw(){
  editing=false
  if(outdated())return review()
  const s=state,term=termRows(),classes=[...new Map(term.map(p=>[group(p),p])).values()]
  const rooms=T.classrooms(term,s.extras),lookup=new Map(),corrections=new Map(s.points||[])
  for(const room of rooms){
   const p=room.first,id=room.side?p.trialPoint:corrections.get(p.id)
   room.place=places.find(x=>x.id===(id??p.placeId))||match(p.location)
   for(const row of room.rows)lookup.set(row,room)
  }
  const a=rows('A',term,lookup),b=rows('B',term,lookup),compare=s.extras.some(x=>x.side!=='both')||s.replace.length>0
  if(!compare)side='A'
  results={A:calc(a,s),B:compare?calc(b,s):null}
  const r=results[side],missing=rooms.filter(room=>!room.place)
  const changes=T.changedDays(a,b)
  function roomField(room,i){
   const p=room.first,who=room.side?(room.side==='both'?'两案':'方案 '+room.side):'正式课'
   return `<label>${who}　${esc(p.name)}　${esc(p.location||'未填地点')}<small>${tDay(p.at)} 起，${clock(p.at)} 上课，共 ${room.rows.length} 次</small><select data-room="${i}">${buildings(room.place?.id)}</select></label>`
  }
  const stats=[['课程次数','count'],['时间冲突','conflicts'],['预计赶不上','late'],['慢走可能迟到','tight'],['未算出的转场','unknown'],['步行分钟','minutes'],['早八及更早','early'],['午间有 45 分钟空档','lunch'],['上课天数','days'],['每天首末课跨度均值','average']]
  const value=(r,k)=>k==='average'?(r.days?Math.round(r.span/r.days)+' 分':'—'):k==='minutes'&&(r.conflicts||r.unknown||r.missing.length)?'待核对':r[k]
  const dateList=(label,dates)=>dates.length?`<p>${label} ${dates.length} 天</p><p>${dates.join('，')}</p>`:''
  const daysChanged=changes.added.length+changes.removed.length
  const title=r.conflicts?'时间冲突':r.late?'预计赶不上':r.unknown||r.missing.length?'需要补充信息':r.tight?'慢走有风险':r.count?'已检查课程':'添加课程开始比较'
  const num=r.conflicts||r.late||r.unknown||r.missing.length||r.tight||r.count
  root.innerHTML=`<div class="headGeo"><button id="trBack" class="back">‹ 课表</button><h1>选课模拟器</h1>
   <button id="trSave" ${!s.demo&&!dirty?'hidden':''}>${s.demo?'退出示例':'保存试排'}</button></div>
   <section class="trHero"><small>${s.demo?'示例 '+side:compare?'方案 '+side:'本机试排'}　${s.first} 起，共 ${s.count} 周</small>
    <h2>${num?num+' '+(title==='已检查课程'?'节课程已检查':'次'+title):title}</h2>
    <p>${r.weeks.length?'重点看第 '+r.weeks.join('、')+' 周':r.count?'共 '+r.days+' 天，已算出 '+r.legs+' 段步行':'可用本机课表，也能单独添加候选班。'}</p>
    <div class="trActions"><button id="trAdd">＋ 添加候选班</button>${!base().length&&!s.extras.length&&!s.demo&&!dirty?'<button id="trDemo">看双周换班示例</button>':''}</div>
   </section>
   ${compare?`<div class="classPair trSwitch">${['A','B'].map(z=>`<button data-side="${z}" aria-pressed="${side===z}">方案 ${z}</button>`).join('')}</div>`:''}
   ${r.groups.length?`<section class="classCard"><h2>${compare?'方案 '+side+' 的':''}课间安排</h2>${groups(r)}${r.groups.length>3?'<button id="trMore">查看全部 '+r.groups.length+' 组</button>':''}</section>`:''}
   ${!s.demo?settings():''}
   ${!s.demo&&base().length>term.length?`<p class="classHint">另有 ${base().length-term.length} 节课在所选学期外，可调整第一周。</p>`:''}
   ${classes.length?`<details class="classCard" id="trReplace"><summary>方案 B 要换掉的课组（${s.replace.length}）</summary>
    <p>默认保留全部课程。换班时勾选原课组，配套实验需一同勾选，再添加 B 班。</p>
    ${classes.map((p,i)=>`<label class="trCheck"><input type="checkbox" data-repl="${i}" ${s.replace.includes(group(p))?'checked':''}>${esc(p.name)}　${tDay(p.at).slice(5)} 起 ${clock(p.at)}　${esc(p.location)}</label>`).join('')}</details>`:''}
   ${term.length?`<details id="trExceptions" class="classCard"><summary>单节停课与调课（${s.omit?.length||0}）</summary><p>勾选后两案都跳过这节课。调课请再按新日期添加两案共用的课。</p>
    <div class="trList">${term.map((p,i)=>`<label class="trCheck"><input type="checkbox" data-omit="${i}" ${s.omit?.includes(p.id)?'checked':''}>${tDay(p.at)}　${clock(p.at)}　${esc(p.name)}</label>`).join('')}</div></details>`:''}
   ${s.extras.length&&!s.demo?`<details class="classCard"><summary>已加候选班（${s.extras.length}）</summary>
    ${s.extras.map((x,i)=>`<section class="trExtra"><b>${x.side==='both'?'两案':x.side}　${esc(x.rows[0].name)} 等 ${x.rows.length} 节</b><button data-remove="${i}">移除这组</button>
    <small>${x.rows.map(p=>tDay(p.at).slice(5)+' '+clock(p.at)+'–'+clock(p.until)+' '+esc(p.name)+' '+esc(p.location)).join('<br>')}</small></section>`).join('')}</details>`:''}
   ${rooms.length?`<details id="trRooms" class="classCard" ${missing.length?'open':''}><summary>核对教学地点${missing.length?'，'+missing.length+' 处未识别':''}</summary>
    ${s.checkRooms?'<p>旧草稿有多门课共用教室简称，请分别核对。</p>':''}
    ${rooms.map(roomField).join('')}</details>`:''}
   ${compare?`<section class="classCard"><table class="trStats"><thead><tr><th>整学期</th><th>方案 A</th><th>方案 B</th></tr></thead>
    <tbody>${stats.map(([label,k])=>`<tr><td>${label}</td>${['A','B'].map(z=>`<td class="${['conflicts','late'].includes(k)&&results[z][k]?'classClash':''}">${value(results[z],k)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${daysChanged?`<details id="trDays"><summary>改用方案 B 后的上课日变化</summary>${dateList('新增上课日',changes.added)}${dateList('不再上课',changes.removed)}</details>`:''}
    <p>${a.length!==b.length?'两案课次数不同，请核对是否漏加配套课。':''}步行只统计已识别的相邻线下课程。午间按 12 至 14 点的连续课表空档统计，未扣走路时间。</p>
   </section>`:''}
   ${r.missing.length?`<p class="classHint">${r.missing.length} 节课缺少导航点，仍检查上课时间。${esc([...new Set(r.missing.map(x=>x.name))].slice(0,5).join('、'))}</p>`:''}
   <p class="classHint">按每分钟 ${s.speed} 米估算，慢走对照为每分钟 55 米。入口和步行时间未经现场核验。试排仅存在本机，不会选课、改日程或设提醒。</p>
   ${!s.demo?'<button id="trClear">清除试排</button>':''}`
  $('trBack').onclick=goBack
  $('trSave').onclick=s.demo?()=>{fresh();draw()}:dirty?save:goBack
  $('trAdd').onclick=()=>outdated()?draw():editor()
  if($('trDemo'))$('trDemo').onclick=demo
  if($('trialSetup'))$('trialSetup').onsubmit=setup
  if($('trMore'))$('trMore').onclick=e=>{root.querySelectorAll('.trLeg').forEach(x=>x.hidden=false);e.currentTarget.remove()}
  root.querySelectorAll('.trLeg').forEach((d,i)=>d.ontoggle=()=>{if(d.open&&d.isConnected&&!d.querySelector('select'))leg(i)})
  root.querySelectorAll('[data-side]').forEach(el=>el.onclick=()=>{
   const next=el.dataset.side,opened=root.querySelectorAll('.trLeg[open] select')
   let match
   if(opened.length===1){
    const field=opened[0],i=Number(field.closest('.trLeg').dataset.group)
    match=T.counterpart(results[next].groups,results[side].groups[i][Number(field.value)])
   }
   switchTo(next,match)
  })
  root.querySelectorAll('[data-repl]').forEach(el=>el.onchange=()=>{
   const id=group(classes[+el.dataset.repl])
   s.replace=el.checked?[...s.replace,id]:s.replace.filter(x=>x!==id)
   side='B';changed();if($('trReplace'))$('trReplace').open=true
  })
  root.querySelectorAll('[data-omit]').forEach(el=>el.onchange=()=>{
   const id=term[+el.dataset.omit].id,top=el.parentNode.parentNode.scrollTop
   s.omit=(s.omit||[]).filter(v=>v!==id)
   if(el.checked)s.omit.push(id)
   changed();if(!$('trExceptions'))return
   $('trExceptions').open=true;root.querySelector('.trList').scrollTop=top
  })
  root.querySelectorAll('[data-room]').forEach(el=>el.onchange=()=>{
   const index=+el.dataset.room,top=el.getBoundingClientRect().top
   T.correctRoom(s,rooms[index],el.value?+el.value:null)
   delete s.checkRooms
   changed()
   if(!$('trRooms'))return
   $('trRooms').open=true
   const field=root.querySelectorAll('[data-room]')[index]
   field.focus({preventScroll:true});scrollBy(0,field.getBoundingClientRect().top-top)
  })
  root.querySelectorAll('[data-remove]').forEach(el=>el.onclick=()=>{s.extras.splice(+el.dataset.remove,1);changed()})
  if($('trClear'))$('trClear').onclick=clearDraft
 }
 function clearDraft(e){
  const b=e.currentTarget;b.textContent='仅删除试排和本机草稿'
  b.onclick=()=>{if(!write(key,null))return toast('清除失败');fresh();draw();scrollTo(0,0)}
 }
 function editor(){
  editing=true
  const prefs=read('whu.syncPrefs',{})
  const times=!state.demo&&prefs?.monday===state.first?prefs.times||{}:{}
  const slots=Object.keys(times).filter(k=>/^[0-9]{1,2}$/.test(k)&&Array.isArray(times[k])&&times[k].length===2)
  const periods=opts([['','手动填写'],...slots.map(k=>[k,'第 '+k+' 节'])],'')
  root.innerHTML=`<div class="headGeo"><button class="back" id="trCancel">‹ 试排</button><h1>添加候选班</h1></div>
   <form id="trForm" class="classForm classCard">
    <label>加入<select id="trInto">${opts([['both','两案共用的课'],['A','只加到方案 A'],['B','只加到方案 B']],results.A.count?'B':'both')}</select></label>
    <label>录入方式<select id="trMode"><option value="week">按周次</option><option value="date">按日期</option><option value="paste">粘贴多行课表</option></select></label>
    <div id="trFields" class="classForm">
     <label>课程名<input id="trName" maxlength="80" placeholder="例如 测量实验"></label>
     <div id="trWeekly" class="classPair"><label>星期<select id="trDay">${opts([...('一二三四五六日')].map((d,i)=>[i+1,'周'+d]),1)}</select></label>
      <label>周次<input id="trWeeks" value="1-${state.count}"></label></div>
     <small id="trExamples">单周可填 1-15单，双周填 2-16双，指定周填 1,3,5。</small>
     <label id="trDated" hidden>上课日期<input id="trDate" type="date" value="${esc(state.first)}"></label>
     ${slots.length?`<div class="classPair"><label>起始节次<select id="trStartSlot">${periods}</select></label><label>结束节次<select id="trEndSlot">${periods}</select></label></div><small>使用本机同学期的节次，请核对下方时间。</small>`:''}
     <div class="classPair"><label>上课<input type="time" id="trFrom" value="08:00"></label><label>下课<input type="time" id="trTo" value="09:35"></label></div>
     <label>教室<input id="trLocation" maxlength="100" placeholder="例如 信部一教 201 或 线上"></label>
     <label>关联地点<select id="trPoint">${buildings()}</select></label>
    </div>
    <label id="trPasted" hidden>课程名，首次日期，上课，下课，教室，次数，间隔周数
     <textarea rows="5" id="trText" maxlength="32000" placeholder="地图学,${esc(state.first)},08:00,09:35,文理教五,8,2"></textarea>
     <small>从原课表表格复制，逗号或制表符分隔，后两列可省略。配套课可一次粘贴多行。</small></label>
    <p id="trHint" role="alert"></p>
    <button class="classGo" id="trCommit">加入试排</button></form>`
  $('trCancel').onclick=goBack
  $('trMode').onchange=e=>{
   const mode=e.target.value
   $('trFields').hidden=mode==='paste';$('trPasted').hidden=mode!=='paste'
   $('trDated').hidden=mode!=='date';$('trWeekly').hidden=$('trExamples').hidden=mode!=='week'
  }
  if(slots.length){
   for(const [slot,field,i] of [['trStartSlot','trFrom',0],['trEndSlot','trTo',1]]){
    $(slot).onchange=()=>{if($(slot).value)$(field).value=times[$(slot).value][i]}
    $(field).oninput=()=>$(slot).value=''
   }
  }
  $('trLocation').oninput=()=>$('trPoint').value=''
  $('trForm').onsubmit=e=>{
   e.preventDefault()
   try{
    const mode=$('trMode').value,target=$('trInto').value
    const list=mode==='paste'?T.paste($('trText').value,state):T.expand({name:$('trName').value,room:$('trLocation').value,
     from:$('trFrom').value,to:$('trTo').value,wd:$('trDay').value,weeks:$('trWeeks').value,date:mode==='date'?$('trDate').value:null},state)
    if(mode==='date'&&!$('trDate').value)throw Error('请选择上课日期')
    if(mode!=='paste'&&$('trPoint').value)for(const p of list){
     p.placeId=+$('trPoint').value
     if(!p.location)p.location=places.find(z=>z.id===p.placeId).n
    }
    if(state.extras.reduce((n,x)=>n+x.rows.length,0)+list.length>600)throw Error('候选班超过 600 节，请移除不用的课组')
    state.extras.push({side:target,rows:list})
    side=target==='B'?'B':'A';changed();scrollTo(0,0)
   }catch(err){$('trHint').textContent=err.message}
  }
  scrollTo(0,0)
 }
})()
