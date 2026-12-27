// Show the same evidence in planning, route details and the place directory.
function hoursInfo(rule){
 if(!rule)return ''
 return '<div class="visitRule"><b>'+esc(rule.area)+'</b><span>'+esc(rule.hours)+'</span><small>'+esc(rule.note)+'</small><a rel="noopener noreferrer" target="'+(native?'_self':'_blank')+'" href="'+esc(rule.url)+'">'+esc(rule.publisher)+' ↗</a><small>查阅于 '+rule.checked+' · 非实时</small></div>'
}
function extensionInfo(ext){
 return ext?'<div class="visitRule"><b>'+esc(ext.text)+'</b><a rel="noopener noreferrer" target="'+(native?'_self':'_blank')+'" href="'+esc(ext.url)+'">图书馆公告 ↗</a><small>普通筛选不假定你有夜间入馆资格。</small></div>':''
}
function skippedStops(parent,excluded,retry,show=false){
 if(!excluded?.length)return
 const panel=document.createElement('details')
 panel.className='skippedStops'
 panel.open=show&&excluded.length<=4
 const label=document.createElement('summary')
 label.textContent='按开放条件排除 '+excluded.length+' 处'
 panel.append(label)
 for(const {p,access,arrive,shorter} of excluded){
  const item=document.createElement('div')
  item.textContent=p.n+(arrive?' · 预计 '+cn(arrive).slice(11)+' 到':'')+' · '+access.why
  if(shorter&&retry){
   const b=document.createElement('button')
   b.type='button';b.textContent='改停 '+shorter+' 分钟重算'
   b.onclick=()=>retry(shorter);item.append(b)
  }
  if(access.extension)item.insertAdjacentHTML('beforeend',extensionInfo(access.extension))
  if(access.rule){
   const evidence=document.createElement('details')
   evidence.innerHTML='<summary>时段依据</summary>'+hoursInfo(access.rule)
   item.append(evidence)
  }
  panel.append(item)
 }
 parent.append(panel)
}

// The planner only reads local commitments. A manual destination is always possible.
function mountGap({root,engine,origin,startAt,stops,button,detail,onOrigin,rank}){
 const M=60000,clock=t=>cn(t).slice(11),prefs=read('home.route',{})||{}
 const now=Date.now(),slots=CampusGap.breaks(nowPlans(),now).filter(s=>s.depart<now+7*86400000||s.depart===startAt)
 const context=()=>CampusGap.schedule(nowPlans(),Date.now(),places,{start:slot.value!=='0'?cn(+slot.value):start.value,limit:limit.value})
 const opts=places.map(p=>'<option>'+esc(p.n)+'</option>').join('')
 const types=['不限','用餐','自习','展览','地标','运动']
 const near=c=>!c.manualEnd&&c.next&&(c.available<=360||+slot.value>0)
 const target=c=>near(c)?(!c.overlap&&c.to?.n||''):'return'
 const time=(t,start)=>cn(t).slice(0,10)===cn(start).slice(0,10)?clock(t):stamp(t)
 root.innerHTML=`<div class="lx gapPage">
  <form id="gapForm" class="gapForm">
   <h2>课间去哪儿？</h2>
   <select id="gapSlot" aria-label="选择课间" ${slots.length?'':'hidden'}>
    <option value="0">现在或当前安排结束后</option>
    ${slots.map(s=>'<option value="'+s.depart+'">'+stamp(s.depart)+' – '+clock(s.finish)+' · '+s.minutes+' 分钟</option>').join('')}
   </select>
   <div class="gapContext" id="gapContext"></div>
   <div class="gapPoints">
    <label>从<select id="lxFrom"><option value="">请选择出发地点</option>${opts}</select></label>
    <label>到<select id="lxTo"><option value="">请选择下一站</option><option value="return">回到起点</option>${opts}</select></label>
   </div>
   <div class="gapValues">
    <label>想做什么<select id="lxTaste">${types.map(k=>'<option>'+k+'</option>').join('')}</select></label>
    <label>空档 / 分<input id="lxFree" type="number" inputmode="numeric" min="5" max="360" required></label>
    <label>停留 / 分<input type="number" id="lxStay" inputmode="numeric" value="10" min="1" max="180" required></label>
   </div>
   <details><summary id="gapMore">时间和路线偏好</summary>
    <input id="lxAsk" aria-label="用一句话描述安排" maxlength="120" placeholder="从总图到教五，45分钟想吃饭15分钟">
    <div class="visitTimes">
     <label>指定出发<input type="datetime-local" id="gapStart"></label>
     <label>最迟到达<input type="datetime-local" id="gapLimit"></label>
     <small>北京时间，可只填一项。空档和下一项日程仍会限制可用时间。</small>
    </div>
    <div class="lxPair"><label>步速<select id="gapSpeed"><option value="55">慢走 55 米/分</option><option value="72">正常 72 米/分</option><option value="90">快走 90 米/分</option></select></label>
    <label>提前到达<select id="gapBuffer">${[0,5,10,15].map(v=>'<option value="'+v+'">'+v+' 分钟</option>').join('')}</select></label></div>
    <label><input type="checkbox" id="gapAvoid"> 避开已标注台阶</label>
    <label><input type="checkbox" id="gapKnown"> 只看有开放时间记录的地点</label>
    <label><input type="checkbox" id="gapPreferShade"> 时间允许时优先走阴凉处</label>
   </details>
   <button id="lxGo" type="submit">查找顺路地点</button>
  </form>
  <section class="gapResults" aria-label="可达地点"><div id="gapSaved"></div><div id="lxReason" role="status"></div><div id="lxMatches"></div></section>
 </div>`
 const form=$('gapForm'),list=$('lxMatches'),msg=$('lxReason')
 const from=$('lxFrom'),to=$('lxTo'),ask=$('lxAsk'),free=$('lxFree'),stay=$('lxStay'),taste=$('lxTaste')
 const speed=$('gapSpeed'),buffer=$('gapBuffer'),avoid=$('gapAvoid')
 speed.value=String([55,72,90].includes(prefs.speed)?prefs.speed:72);buffer.value='5'
 avoid.checked=mapUI?$('avoid').checked:prefs.avoid===true
 let turn=0
 function preset(c){
  from.value=c.from?.n||(+slot.value?'':origin)
  to.value=target(c)
  free.value=near(c)?Math.min(360,Math.max(5,c.available)):40
 }
 const slot=$('gapSlot'),start=$('gapStart'),limit=$('gapLimit')
 if(startAt)slot.value=String(startAt)
 if(slot.selectedIndex<0)slot.value='0'
 if(!context().error)preset(context())
 slot.onchange=()=>{
  ask.value=start.value=limit.value=''
  const c=context()
  if(!c.error)preset(c)
  run()
 }
 function contextLine(c){
  const start=(c.active?'当前安排结束后 ':'')+time(c.depart,Date.now())+' 出发'
  const next=near(c)?(c.overlap?'同时有多个安排，请核对终点':c.next.name||'下一项日程'):'手动安排'
  $('gapContext').textContent=start+' · '+(near(c)?time(c.next.at,c.depart)+' ':'')+next+
   (c.capped?' · 按更早的日程截止':'')+
   (limit.value?' · 要求 '+time(Date.parse(limit.value+':00+08:00'),c.depart)+' 前到':'')+
   (near(c)&&c.to&&to.value!==c.to.n?' · 已自选终点，请核对':'')+
   (c.from?.n===from.value?'。起点沿用上一项地点，请核对。':'。请核对起点。')
 }
 form.oninput=e=>{
  turn++;list.replaceChildren();msg.textContent='条件已变，请重新计算。'
  if(e.target!==ask)ask.value=''
  if(e.target===start||e.target===limit)slot.value='0'
 }
 function savedList(){
  const box=$('gapSaved')
  box.replaceChildren()
  for(const p of nowPlans().filter(q=>q.gapTrip&&q.until>Date.now())){
   button(box,stamp(p.at)+' · '+p.name+' ›',()=>openSavedGap(p.id),'gapResume')
  }
 }
 function run(){
  savedList()
  const token=++turn
  const reject=reason=>{list.replaceChildren();$('gapContext').textContent='';msg.textContent=reason}
  const text=ask.value.trim(),timeSpec=CampusGap.timeRequest(engine,text,Date.now(),nowPlans())
  if(timeSpec.error)return reject(timeSpec.error)
  if(timeSpec.start||timeSpec.limit){
   slot.value='0'
   start.value=timeSpec.start||'';limit.value=timeSpec.limit||''
   $('gapMore').parentElement.open=true
  }
  const c=context()
  if(c.error)return reject(c.error)
  const chosen=slots.find(s=>s.depart===+slot.value)
  if(chosen&&(Date.now()>=chosen.finish||Math.floor(c.next?.at/M)*M!==chosen.finish))return reject('课间已过或安排有变，请重新选择时段。')
  if(text){
   const q=CampusGap.question(engine,timeSpec.rest??text)
   if(timeSpec.start||timeSpec.limit){
    if(c.from)from.value=c.from.n
    to.value=target(c)
    free.value=c.available!==null&&c.available<=360?Math.max(5,c.available):40
   }
   if(q.total!=null)free.value=q.total
   if(q.stay!=null)stay.value=q.stay
   if(q.from)from.value=q.from.n
   if(q.to)to.value=q.to.n
   if(types.includes(q.kind))taste.value=q.kind
   if(q.avoid)avoid.checked=true
   $('gapPreferShade').checked=q.shade
   ask.value=''
  }
  contextLine(c)
  list.replaceChildren();msg.replaceChildren()
  const a=byName(from.value),b=to.value==='return'?a:byName(to.value)
  if(!a){msg.textContent='上个安排没有关联地点，请先选起点。';return}
  if(!b){msg.textContent='下个安排没有唯一的已知地点。请选择最后要到的地点，再计算两段路。';return}
  onOrigin(from.value)
  let trip
  try{
   trip=CampusGap.plan(engine,{from:a,to:b,depart:c.depart,deadline:c.deadline,free:+free.value,stay:+stay.value,
    buffer:+buffer.value,speed:+speed.value,avoid:avoid.checked,stops,kind:taste.value,knownOnly:$('gapKnown').checked})
  }catch(e){msg.textContent=e.message;return}
  const {depart,finish,budget,direct,nearest,fits}=trip
  const when=t=>time(t,depart)
  function paint(rows,note){
   list.replaceChildren()
   const summary=when(depart)+' → '+when(finish)+' · '+budget+' 分钟'+(a.id===b.id?' · 回到起点':' · 直达约 '+direct+' 分')
   const caption=(trip.knownOnly?'仅看有时段依据的地点 · ':'')+'提前 '+trip.buffer+' 分到达'+(trip.avoid?' · 避开已标台阶':'')+'。未计排队、进楼和临时管制。'
   if(!Number.isFinite(direct)){msg.textContent='两地之间没有符合条件的步行路线，请核对地点与台阶设置。';return}
   msg.innerHTML='<b>'+esc(summary)+'</b><small>'+esc(caption)+'</small>'
   skippedStops(msg,trip.excluded,n=>{stay.value=n;run()},!rows.length)
   if(!rows.length){
    const missing=direct+trip.buffer-budget
    let cause=missing>0?'即使直达也比预留时间晚 '+missing+' 分钟。请核对出发时间。':
     !nearest?trip.excluded.length?'本次没有匹配的停留点，请核对上方时段或更换类别。':'没有符合条件的中途地点。试试其他类别。':
     '到'+nearest.p.n+'停留 '+trip.stay+' 分钟还差 '+(-nearest.spare)+' 分钟。'+(nearest.maxStay>0?'最多能停 '+nearest.maxStay+' 分钟。':'建议不绕路。')
    const text=document.createElement('p');text.textContent=cause;msg.append(text)
    if(nearest?.maxStay>0)button(msg,'调整为 '+nearest.maxStay+' 分钟',()=>{stay.value=nearest.maxStay;run()})
    if(a.id!==b.id&&finish>depart)button(msg,'看直达路线',()=>gapLeg(trip,a,b,depart,finish,trip.buffer,()=>run()))
    return
   }
   const total=document.createElement('small')
   total.textContent=rows.length+' 个地点来得及去，开放时间请以现场为准。'+(note==='本地路网估算'?'':note)
   msg.append(total)
   for(const row of rows){
    const el=button(list,'',()=>inspect(row),'gapChoice')
    el.dataset.stop=row.p.id
    el.innerHTML='<span><b>'+esc(row.p.n)+'</b><small>'+esc(row.p.kind)+'，'+(row.extra?'多走 '+row.extra+' 分':'顺路')+'</small></span>'+
     '<span class="gapLimit">可停 <strong>'+row.maxStay+'</strong> 分</span>'+
     '<span class="gapSteps"><span>步行 '+row.out+' 分</span><span>停留 '+trip.stay+' 分</span><span>再走 '+row.back+' 分</span></span>'+
     '<span class="gapLeave">最晚 '+when(row.leaveBy)+' 离开</span><span class="gapArrow" aria-hidden="true">›</span>'
   }
  }
  function inspect(row){
   showGapTrip(trip,row,{button,next:c.next,detail,preferShade:$('gapPreferShade').checked,recalculate:()=>{modal.close();run()}})
  }
  paint(fits,'本地路网估算')
  if(rank&&fits.length)button(msg,'AI 按偏好排序',async e=>{
   e.currentTarget.disabled=true
   try{
    const ids=await rank({taste:taste.value,candidates:fits.map(r=>[r.p.id,r.p.kind,r.spare])},fits.map(r=>r.p.id))
    if(token===turn&&list.isConnected)paint(ids.map(id=>fits.find(r=>r.p.id===id)),'AI 排序 · 路网核算')
   }catch{if(token===turn&&list.isConnected)paint(fits,'AI 不可用，使用路网估算')}
  })
 }
 form.onsubmit=e=>{e.preventDefault();run()}
 form.refreshGap=run
 run()
}

// A small north-up network view. Highlight feasible *nodes*, never fill a
// straight-line polygon across a lake or an area without public paths.
function paintGapMap(canvas,engine,trip,row){
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const w=canvas.width,h=canvas.height,legs=trip.paths(row)
 const pts=legs.flat().map(id=>engine.pts[id]),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
 const xmin=Math.min(...xs),ymin=Math.min(...ys),xmax=Math.max(...xs),ymax=Math.max(...ys)
 const z=Math.min((w-104)/Math.max(140,xmax-xmin),(h-98)/Math.max(110,ymax-ymin))
 const px=x=>(x-(xmin+xmax)/2)*z+w/2,py=y=>(y-(ymin+ymax)/2)*z+h/2
 const xy=id=>[px(engine.pts[id][0]),py(engine.pts[id][1])]
 ctx.fillStyle='#e9efe9';ctx.fillRect(0,0,w,h)
 ctx.lineJoin=ctx.lineCap='round'
 ctx.beginPath()
 for(const [i,j,stairs] of DATA.net.lines){
  if(trip.avoid&&stairs)continue
  const [x,y]=xy(i),[u,v]=xy(j)
  if(Math.max(x,u)<0||Math.min(x,u)>w||Math.max(y,v)<0||Math.min(y,v)>h)continue
  ctx.moveTo(x,y);ctx.lineTo(u,v)
 }
 ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.stroke()
 ctx.fillStyle='#88bca7'
 engine.pts.forEach(([x,y],i)=>{
  if(px(x)<0||py(y)<0||px(x)>w||py(y)>h||!trip.fitsNode(i))return
  ctx.beginPath();ctx.arc(px(x),py(y),3.5,0,2*Math.PI);ctx.fill()
 })
 function draw(path,color,width,dash=[]){
  ctx.beginPath();ctx.moveTo(...xy(path[0]))
  for(const id of path.slice(1))ctx.lineTo(...xy(id))
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke()
 }
 for(const leg of legs)draw(leg,'white',17)
 draw(legs[0],'#137561',11)
 draw(legs[1],'#6852ad',9,[13,14])
 ctx.setLineDash([])
 function marker(p,text,color){
  const [x,y]=xy(p.id)
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,24,0,2*Math.PI);ctx.fill()
  ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke()
  ctx.fillStyle='white';ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y+1)
 }
 marker(trip.from,trip.from.id===trip.to.id?'往返':'起','#105441')
 if(trip.from.id!==trip.to.id)marker(trip.to,'终','#594393')
 marker(row.p,'停','#a0551b')
 const metres=[10,20,50,100,200,500].filter(d=>d*z<125).pop()||5
 ctx.fillStyle='#334b42';ctx.font='20px sans-serif';ctx.fillText('北 ↑',w-42,24)
 ctx.fillRect(24,h-17,metres*z,3);ctx.textAlign='left';ctx.fillText(metres+' m',24,h-34)
}

function gapLeg(trip,start,end,at,until,early,restore,shade,index){
 const source={id:start.id,restore,y:scrollY,page}
 if(page==='geo')rememberGapMap(restore)
 at=Math.max(at,Date.now())
 const mode=shade?.modes[index]||0
 openGeo({gap:true,at,until,trip:{from:start.n,to:end.n,mode,detour:shade?.detour,speed:trip.speed,avoid:trip.avoid,buffer:early}})
 if(source.page!=='geo')hubReturn=source
 const late=selected&&at+(engine.estimate(selected,trip.speed)+early)*60000>until
 answer((mode===1&&currentMode===0?'已按当前时刻改用最短路。':'')+(trip.clashes?'讲座行程 · ':'课间安排 · ')+stamp(at)+' 从'+start.n+'出发，目标 '+stamp(until)+' 到'+end.n+'。'+(late?'当前出发已赶不上原定提前量，请重新安排。':'改走其他路线请重新核对用时。'))
}
function showGapTrip(trip,row,{button,next,detail,recalculate,saved,comparison,preferShade=false,trial=null,assistant=false}){
 if(comparison===undefined){
  try{comparison=CampusGap.compare(engine,trip,row,campusProjection(),walkPrefs.detour)}
  catch{comparison=null}
 }
 if(comparison&&!row.legs)row=preferShade?comparison.best:comparison.baseline
 if(page==='geo'&&areaResult?.legs&&areaResult.stop?.id===row.p.id){
  areaResult.legs=trip.paths(row);mapUI.reach(areaResult,trip.avoid)
  const summary=$('result').querySelector('[data-stop="'+row.p.id+'"] small')
  if(summary)summary.textContent=(row.shade?.modes.includes(1)?'多遮阴 · ':'')+'步行 '+row.out+' + '+row.back+' 分 · 最晚 '+cn(row.leaveBy).slice(11)+' 离开'+(trial?' · 试算停留 '+trip.stay+' 分':'')
 }
 const {from:a,to:b,depart,finish}=trip,M=60000
 const when=t=>cn(t).slice(0,10)===cn(depart).slice(0,10)?cn(t).slice(11):stamp(t)
 const p=row.p
 const timeline=[[depart,a.n,'出发'],[row.arrive,p.n,'停留 '+trip.stay+' 分'],[row.leave,'离开'+p.n,'最晚 '+when(row.leaveBy)+' 走'],[row.reach,b.n,'提前 '+((trip.finish-row.reach)/M)+' 分到']]
 openSheet(p.n,`<div class="lx gapTrip">
  <p class="tripSummary">全程 ${row.metres} 米${!saved&&comparison&&comparison.best!==comparison.baseline?'':'，步行约 '+row.walk+' 分钟'}，停留 ${trip.stay} 分钟</p>
  <div id="gapShade"></div><div id="gapTrial"></div>
  <canvas id="gapMap" width="720" height="376" aria-label="两段步行路线和可停留的路网范围"></canvas>
  <div class="gapLegend"><span>去程</span><span>下一站</span><span>可停留节点</span></div>
  <ol>${timeline.map(([t,name,label])=>'<li><time>'+when(t)+'</time><b>'+esc(name)+'</b><span>'+label+'</span></li>').join('')}</ol>
  <div class="lxPair" id="gapLegs"></div>
  <small id="gapStatus" role="status"></small>
  ${hoursInfo(row.access.rule)}
  <div id="gapStudy"></div>
  <div id="gapExtra"></div>
  <small class="tripNote">开放与入口待核实，停留时间需包含排队和进出楼时间。</small>
  <small class="tripCredit">北京时间，步速 ${trip.speed} 米/分。© OpenStreetMap contributors</small></div>`)
 paintGapMap($('gapMap'),engine,trip,row)

 const candidate=saved||CampusGap.draft(trip,row,next)
 const inspect=choice=>showGapTrip(trip,choice,{button,next,detail,recalculate,comparison,trial,assistant})
 const restore=()=>saved?openSavedGap(saved.id):inspect(row)
 paintGapShade(comparison,row,!!saved,inspect,button)
 const status=$('gapStatus'),extra=$('gapExtra'),now=Date.now()
 const late=now>depart+row.spare*M
 const stale=CampusGap.conflict(candidate,nowPlans(),saved?now:depart,!!saved)
 const backFirst=!!saved&&now>=row.arrive
 const checkLeg=fn=>()=>{
  const changed=CampusGap.conflict(candidate,nowPlans(),depart,!!saved)
  if(saved&&!nowPlans().some(p=>p.id===saved.id&&p.gapTrip?.stop===row.p.id)){status.textContent='行程已移除或更改。';return}
  if(changed){status.textContent=changed;return}
  fn()
 }
 if(!saved&&!stale){
  const preview=$('gapTrial')
  if(trial){
   const change=Math.round(trial.sun-row.shade.sun)
   const gain=change>0?'少晒约 '+change+' 米':change<0?'多晒约 '+(-change)+' 米':'预计日晒路程相近'
   preview.textContent='试算停留 '+trip.stay+' 分钟，比原选择'+gain+'。'
   button(preview,'恢复 '+trial.stay+' 分钟',trial.undo).id='gapUndoTrial'
  }else if(comparison?.tryLess){
   const delta=comparison.tryLess
   button(preview,'少停 '+delta+' 分钟，试算能否多遮阴',()=>{
    const revised=CampusGap.plan(engine,{...trip,free:trip.budget,stay:trip.stay-delta,stops:[p]})
    const test=CampusGap.compare(engine,revised,revised.fits[0],campusProjection(),row.shade.detour)
    if(!test||test.best.shade.ratio<=comparison.best.shade.ratio+1e-8){
     preview.textContent='按调整后的出发时间重算，遮阴没有改善，保留原安排。';return
    }
    showGapTrip(revised,test.best,{button,next,detail,recalculate,assistant,comparison:test,
     trial:{undo:restore,stay:trip.stay,sun:row.shade.sun}})
   }).id='gapTryLess'
  }
 }
 if(!stale){
  button($('gapLegs'),'查看去程',checkLeg(()=>{
   const actual=engine.hours.visit(p,Math.max(depart,Date.now())+row.out*M,trip.stay)
   if(actual.state==='skip'){status.textContent=actual.why+'，请重新规划。';return}
   gapLeg(trip,a,p,depart,row.leaveBy-trip.stay*M,0,restore,row.shade,0)
  }),backFirst?'':'route').id='gapOut'
  button($('gapLegs'),a.id===b.id?'查看返程':'查看下一段',checkLeg(()=>gapLeg(trip,p,b,row.leave,finish,trip.buffer,restore,row.shade,1)),backFirst?'route':'').id='gapBack'
  if(late&&a.id!==b.id)button(extra,'还没出发？看直达路线',checkLeg(()=>gapLeg(trip,a,b,Date.now(),finish,trip.buffer,restore))).id='gapDirect'
 }
 if(stale)status.textContent=stale
 else if(now>row.leaveBy)status.textContent='已过最晚离开时间，请核对下一项安排。'
 else if(backFirst){status.classList.add('normal');status.textContent='下一段从'+p.n+'出发。'}
 else if(late)status.textContent='按原计划已无法停足时间。若还未出发，请重新计算。'
 if(!stale&&now<row.leave)paintGapStudy(row,saved,button,when,restore)
 if(saved){
  button(extra,'移除这段安排',()=>confirmGapRemoval(saved,restore,button)).id='gapRemove'
 }else{
  if(a.kind==='地图选点'||b.kind==='地图选点'){
   const label=document.createElement('small')
   label.textContent='临时路点仅用于本次规划。如需保存，请改选校园地点。'
   extra.append(label)
  }else if(!stale)button(extra,'加入日程',()=>{
   const check=document.createElement('div');check.id='gapConfirm'
   check.innerHTML='<p>'+esc(stamp(depart)+' – '+when(finish)+' · '+a.n+' → '+p.n+' → '+b.n)+'</p><small>整段行程将保存到本机日历，不设置系统提醒。</small>'
   extra.replaceChildren(check)
   button(check,'保存这段行程',()=>{
    const plans=nowPlans(),warning=CampusGap.conflict(candidate,plans,Date.now())
    if(warning){status.textContent=warning;return}
    const item={...candidate,id:String(Date.now())}
    if(plans.some(q=>q.id===item.id)||!write('whu.plans',[...plans,item].sort((x,y)=>x.at-y.at))){
     status.textContent='未能保存，请检查本机存储。';return
    }
    if(page==='geo')windowQuery();else $('gapForm')?.refreshGap?.()
    openSavedGap(item.id)
   },'primary').id='gapCommit'
   button(check,'取消',()=>{restore();$('gapSave')?.focus()}).id='gapCancel'
   $('gapCommit').focus({preventScroll:true})
   check.scrollIntoView({block:'nearest'})
  }).id='gapSave'
  if(detail)button(extra,'地点与来源',()=>detail('place:'+p.id))
  if(assistant)button(extra,'返回问题',recalculate).id='backToAdvice'
  else button(extra,'重新计算',recalculate)
 }
}
function confirmGapRemoval(item,restore,button){
 const panel=document.createElement('div')
 panel.id='removeGap'
 panel.innerHTML='<p>移除 '+stamp(item.at)+' 的这段行程？课表和其他日程会保留。</p>'
 $('gapExtra').replaceChildren(panel)
 button(panel,'移除这段行程',()=>{
  const plans=nowPlans(),index=plans.findIndex(p=>p.id===item.id&&p.at===item.at&&p.gapTrip?.stop===item.gapTrip.stop)
  if(index<0||JSON.stringify(plans[index])!==JSON.stringify(item)){toast('安排有变，请重新打开。');return}
  plans.splice(index,1)
  if(!write('whu.plans',plans)){toast('无法写入本机日历。');return}
  if(native&&item.notified)Campus.remind(item.id,0,'')
  modal.close()
  if(page==='lobby')paintLobby()
  else if(page==='geo')windowQuery()
  else $('gapForm')?.refreshGap?.()
  toast('已移除本次课间安排')
 },'primary').id='gapRemoveConfirm'
 button(panel,'取消',()=>{restore();$('gapRemove')?.focus()}).id='gapKeep'
 $('gapKeep').focus({preventScroll:true});panel.scrollIntoView({block:'nearest'})
}

// Map and assistant share the budget, geometry and confirmation flow. No
// one-leg route remains active while the two-leg preview is on screen.
function renderMapGap(options,button,stops){
 const result=$('result'),{from,to,kind,stay}=options
 const c=options.context||CampusGap.windowAt(nowPlans(),Date.now(),places)
 const line=text=>{const p=document.createElement('p');p.textContent=text;result.append(p)}
 const restart=()=>{if(modal.open)modal.close();windowQuery()}
 if(c.error){line(c.error);return}
 if(options.when?.start||options.when?.limit)line(stamp(c.depart)+' 出发'+(options.when.limit?' · 最迟 '+stamp(Date.parse(options.when.limit+':00+08:00'))+' 到':'')+(c.capped?' · 已按更早的日程缩短':''))
 if(c.next&&!c.manualEnd)line((c.active?'当前安排结束后出发 · ':'')+stamp(c.next.at)+' '+(c.next.name||'下一项日程')+(c.overlap?' · 有同一时刻的多项安排，请核对终点':''))
 else if(!to)line('请指定终点和空档。')
 if(!to){line('没有唯一的已知终点，请在上方选择最后要到的地点。');return}
 $('target').value=to.n
 if(!c.manualEnd&&c.to&&to.id!==c.to.id)line('已自选终点，请确认与日程地点一致。')
 if(!stay){line('请至少预留 1 分钟停留。');return}
 if(kind!=='不限'&&!stops.some(p=>p.kind===kind)){
  line('课间停留支持用餐、自习、展览、运动或地标。普通往返模式可查询其他类别。');return
 }
 let trip
 try{trip=CampusGap.plan(engine,{...options,stops,depart:c.depart,deadline:c.deadline??c.next?.at??null})}
 catch(e){line(e.message);return}
 const {fits,nearest,budget,direct,depart,finish,buffer}=trip
 if(!Number.isFinite(direct)){line('当前条件下无法到达最后一站，请核对台阶限制与地点。');return}
 skippedStops(result,trip.excluded,n=>{$('stayFor').value=n;windowQuery()},!fits.length)
 line(from.n+' → '+to.n+' · 可用 '+budget+' 分钟，提前 '+buffer+' 分钟到。')
 if(c.available>budget)line('按给定空档，以 '+stamp(finish)+' 为到达上限。')
 if(!fits.length){
  const miss=direct+buffer-budget
  line(miss>0?'直接到终点也比预留时间晚 '+miss+' 分钟。':nearest?
   '在'+nearest.p.n+'停留 '+stay+' 分钟还差 '+(-nearest.spare)+' 分钟。':'没有符合条件的中途地点。')
  if(nearest?.maxStay>0)button(result,'改为停留 '+nearest.maxStay+' 分钟',()=>{$('stayFor').value=nearest.maxStay;windowQuery()})
  if(from.id!==to.id&&finish>depart)button(result,'查看直达路线',()=>gapLeg(trip,from,to,depart,finish,buffer,()=>{}))
  return
 }
 const select=row=>{
  areaResult={legs:trip.paths(row),stop:row.p}
  mapUI.reach(areaResult,trip.avoid)
  for(const el of result.querySelectorAll('[data-stop]'))el.setAttribute('aria-pressed',String(el.dataset.stop===String(row.p.id)))
 }
 line('绿实线为去程，紫虚线为下一段。按路网估算，开放、排队与入口待核实。')
 for(const row of fits){
  const el=button(result,'',()=>{
   select(row)
   showGapTrip(trip,row,{button,next:c.next,recalculate:restart,preferShade:options.preferShade})
  },'gapMapChoice')
  el.dataset.stop=row.p.id
  el.innerHTML='<b>'+esc(row.p.n)+'</b><small>步行 '+row.out+' + '+row.back+' 分 · 最晚 '+cn(row.leaveBy).slice(11)+' 离开 · '+(row.access.state==='regular'?'常规时段内':'开放待核实')+'</small>'
 }
 select(fits.find(row=>row.p.id===options.preferredStop)||fits[0])
}

function paintGapShade(comparison,row,saved,inspect,button){
 const box=$('gapShade')
 if(!comparison){box.textContent='暂时无法估算遮阴，按最短路预览。';return}
 const {baseline,best,rejected}=comparison,q=row.shade
 if(q.ratio===null){box.textContent='两段步行都在夜间，沿用最短路。';return}
 const percent=r=>Math.round(r.shade.ratio*100)+'%'
 const different=best!==baseline
 const reason=document.createElement('div')
 reason.id='gapTradeoff'
 if(!saved&&different){
  const tabs=document.createElement('div');tabs.className='lxPair';box.append(tabs)
  for(const item of [baseline,best]){
   const short=item===baseline
   const b=button(tabs,'',()=>{
    if(row===item)return
    inspect(item)
    $(b.id)?.focus({preventScroll:true})
   })
   b.id=short?'gapFast':'gapCool'
   b.setAttribute('aria-pressed',String(row===item))
   b.innerHTML='<b>'+(short?'最短':'多遮阴')+' '+item.walk+' 分</b><span>遮阴约 '+percent(item)+'</span>'
  }
  const delta=Math.round(baseline.shade.sun-best.shade.sun)
  const cost=best.walk-baseline.walk
  reason.textContent=(cost?'多走 '+cost+' 分钟':'用时相同')+'，'+(delta===0?'预计日晒路程相近':(delta>0?'预计少晒 ':'预计多晒 ')+Math.abs(delta)+' 米')+'。'
 }else{
  reason.textContent=(q.modes.includes(1)?'已选多遮阴':'最短路')+'，遮阴约 '+percent(row)+'。'
  if(!saved)reason.textContent+=rejected?'绕行会挤占停留或提前量。':'未找到更高遮阴比例的可行路线。'
 }
 const legs=q.modes.map((m,i)=>(i?'后段':'去程')+(m?'遮阴':'最短')).join('，')
 const evidence=document.createElement('small')
 const night=Math.max(0,Math.round(row.metres-q.day))
 evidence.textContent=legs+'。预计日晒 '+Math.round(q.sun)+' 米'+(q.unknown>0?'，未知 '+Math.ceil(q.unknown)+' 米':'')+(night?'，夜间 '+night+' 米':'')
 const method=document.createElement('details')
 method.innerHTML='<summary>遮阴怎么算</summary><small>按预计经过时刻估算建筑、地形与树冠投影，停留后重算第二段。遮阴比例按两段遮挡米数除以总路程，未知及夜间不作遮阴。每段最多绕行 '+q.detour+'%，从按时可达的候选中比较。未计云量和季节落叶，非现场实测。</small>'
 box.append(reason)
 if(q.modes[0]!==q.modes[1]||q.unknown>0||night)box.append(evidence)
 else method.querySelector('summary').after(evidence)
 box.append(method)
}

function paintGapStudy(row,saved,button,when,restore){
 const box=$('gapStudy'),{tasks,timer}=studyBridge.load()
 if(!tasks.some(t=>!t.done)&&!timer)return
 const win=CampusGap.focusWindow(row,tasks,Date.now())
 const start=t=>{
  const error=studyBridge.visit(saved,t)
  if(error)$('gapStatus').textContent=error
 }
 if(timer){
  if(saved&&timer.visitId===saved.id)button(box,'回到专注 · '+timer.name,()=>start(null)).id='gapResumeFocus'
  else box.textContent='已有专注或休息计时，本次不再安排任务。'
  return
 }
 const panel=document.createElement('details')
 panel.open=!!saved&&win.ready
 const title=document.createElement('summary')
 title.textContent='珞习 · 停留可用 '+win.minutes+' 分钟，'+(win.fits.length?win.fits.length+' 项可选':'暂无合适任务')
 box.append(panel);panel.append(title)
 const hint=document.createElement('small')
 hint.textContent='只算停留至 '+when(win.stop)+' 的时间。请扣除排队、用餐等用时。'+
  (win.fits.length?(saved?(win.ready?'选一项开始，暂停不顺延。':'预计 '+when(row.arrive)+' 抵达，届时刷新。'):'保存行程后，到达时再开始。'):'仅显示预计能在截止前做完的待办。')
 panel.append(hint)
 for(const task of win.fits.slice(0,3)){
  const item=document.createElement('div'),src=task.source
  const type=src?.kind==='simulation'?'演示':src?.id?.startsWith('event:')?'活动':src?'备赛':'学习'
  const note=document.createElement('small')
  note.textContent=[type,task.subject||src?.title,task.cost+' 分钟',task.due?stamp(task.due)+' 截止':''].filter(Boolean).join(' · ')
  item.textContent=task.name;item.append(note)
  if(saved&&win.ready)button(item,'已到，开始 '+task.cost+' 分钟',()=>start(task),'gapFocus')
  panel.append(item)
 }
 if(win.fits.length>3)hint.textContent+='按截止时间、优先级和用时列出前三项。'
 if(saved)button(panel,'刷新可用时间',restore).id='gapRefresh'
}
