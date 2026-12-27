// The assistant holds the current form only while a chosen result is open.
;(()=>{
 const action=(parent,label,fn,cls='')=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;parent.append(b)
  return b
 }
 function show(state={}){
  openSheet('珞智助手',`<div id="advice">
   <form id="adviceForm">
    <textarea id="adviceText" rows="2" required maxlength="120" aria-label="想问什么" placeholder="从总图去教五，想顺路吃饭"></textarea>
    <div class="adviceTools"><label><input id="advicePlans" type="checkbox"> 对照本机日程</label><button id="adviceAsk">查看建议</button></div>
   </form>
   <div id="adviceAnswer" aria-live="polite"></div>
   <div id="adviceExamples"></div>
   <small id="advicePrivacy">仅在本机计算，不上传课表或读取定位。</small>
   <button type="button" hidden id="adviceReset">换个问题</button>
  </div>
  <nav id="assistantMenu" aria-label="其他功能">
   <button id="newsChat">${icon('news')}通知问答${icon('arrow')}</button>
   <button id="routeChat">${icon('pathway')}问路线${icon('arrow')}</button>
   <button id="gapChat">${icon('time')}课间去哪儿${icon('arrow')}</button>
  </nav>`)
  $('newsChat').onclick=()=>{modal.close();luo('chat')}
  $('routeChat').onclick=()=>{openGeo();reveal($('ask'))}
  $('gapChat').onclick=()=>{modal.close();$('lx-gap').click()}
  const input=$('adviceText'),plans=$('advicePlans'),box=$('adviceAnswer'),examples=$('adviceExamples')
  input.value=state.text||'';plans.checked=!!state.calendar
  const text=(s,tag='p',parent=box)=>{
   const el=document.createElement(tag);el.textContent=s;parent.append(el);return el
  }
  function reset(){
   state={};box.replaceChildren();examples.hidden=false;$('assistantMenu').hidden=false;again.hidden=true;privacy.hidden=false
  }
  const again=$('adviceReset'),privacy=$('advicePrivacy')
  again.onclick=()=>{input.value='';plans.checked=false;reset();input.focus()}
  input.oninput=reset
  plans.onchange=()=>{box.replaceChildren();if(input.value.trim())run()}
  for(const [label,q] of [['课间吃饭','下节课前还有40分钟，想吃饭15分钟'],['走阴凉处','两小时后从总图到教五，想走阴凉处'],['近期讲座','近期有什么讲座？']]){
   action(examples,label,()=>{reset();input.value=q;run()})
  }
  function choose(id,label,allowReturn){
   const el=text(label,'label'),select=document.createElement('select')
   select.id=id;select.add(new Option('请选择',''))
   if(allowReturn)select.add(new Option('回到起点','return'))
   for(const p of places)if(engine.eligibleStop(p))select.add(new Option(p.n,String(p.id)))
   el.append(select);select.required=true
   return select
  }
  function run(){
   if(!engine)engine=createSense(DATA)
   input.blur();examples.hidden=true;$('assistantMenu').hidden=true;box.replaceChildren();again.hidden=false;privacy.hidden=true
   state={...state,text:input.value.trim(),calendar:plans.checked}
   const restore=()=>show({...state})
   const prefs=read('home.route',{})||{}
   const opts={...state,now:Date.now(),plans:plans.checked?nowPlans():null,talks:assistantTalks(),
    speed:[55,72,90].includes(prefs.speed)?prefs.speed:72}
   const a=CampusAdvice.resolve(engine,CampusGap,state.text,opts)
   if(a.error){text(a.error);$('assistantMenu').hidden=false;return}
   if(a.needCalendar){
    privacy.hidden=false
    text('需要核对下一节课的时间和地点。你也可以直接写出起点、终点和空档。')
    action(box,'本次对照日程',()=>{plans.checked=true;run()},'answerAction').id='adviceConsent'
    return
   }
   if(a.type==='talk'){
    if(!a.rows.length){text('当前选录中没有匹配的讲座预告。可在校园活动切换至往期预告。');return}
    for(const t of a.rows){
     const b=action(box,'',()=>{
      openTalk(t.id)
      if($('lxActs'))action($('lxActs'),'返回问题',restore).id='backToAdvice'
     },'adviceCard')
     text(t.name+'　'+t.speaker,'b',b)
     text(stamp(t.start.at)+'，'+t.venue,'span',b)
     text((t.start.at<=Date.now()?'往期预告':'查看武大公告与听讲安排'),'small',b)
    }
    return
   }
   if(a.needFrom||a.needTo||a.needTime){
    if(a.needFrom&&a.to)text('目的地是'+a.to.n+'。')
    const from=a.needFrom&&choose('adviceFrom','从哪里出发',false)
    const to=a.needTo&&choose('adviceTo',a.type==='gap'?'最后到哪里':'目的地',a.type==='gap')
    let mins
    if(a.needTime){
     mins=document.createElement('input')
     Object.assign(mins,{type:'number',id:'adviceMinutes',min:'5',max:'360',required:true})
     text('可用时间（分钟）','label').append(mins)
    }
    action(box,'继续计算',()=>{
     if([from,to,mins].some(el=>el&&!el.reportValidity()))return
     if(from)state.origin=+from.value
     if(to)state.target=to.value==='return'?to.value:+to.value
     if(mins)state.minutes=+mins.value
     run()
    },'answerAction').id='adviceContinue'
    return
   }
   if(a.inferred)text('起点取自上一项安排，请核对。','small')
   if(a.type==='route'){
    const r=CampusAdvice.direct(engine,a,campusProjection(),walkPrefs)
    if(r.error){text(r.error);return}
    text(a.from.n+' → '+r.dest.n,'h3')
    text(stamp(r.at)+' 出发，步行约 '+r.walk+' 分钟，'+(cn(r.at).slice(0,10)===cn(r.arrive).slice(0,10)?cn(r.arrive).slice(11):stamp(r.arrive))+' 到达。')
    const shade=r.selected.shadow
    text(Math.round(r.selected.length)+' 米，'+(shade.metres===null?'无直射光':'估算遮阴 '+Math.round(shade.ratio*100)+'%')+'。'+r.access.why+'。')
    if(r.fallback)text('偏好路线时间不够，已改用最短路。')
    text('按每分钟 '+a.speed+' 米估算，预留 '+a.buffer+' 分钟。','small')
    action(box,'在地图上查看',()=>{
     if(r.at<Date.now()||plans.checked&&JSON.stringify(nowPlans())!==JSON.stringify(opts.plans)){
      run();text('时间或日程已变，请重新核对。');return
     }
     linkHub('advice',restore)
     openGeo({gap:true,at:r.at,until:r.until,trip:{from:a.from.n,to:r.dest.n,mode:r.mode,speed:a.speed,avoid:a.avoid,buffer:a.buffer}})
     answer(stamp(r.at)+' 出发，请核对实际入口。')
    },'answerAction').id='adviceRoute'
    return
   }
   const trip=a.trip
   text(trip.from.n+' → '+trip.to.n,'h3')
   const localTime=t=>cn(t).slice(0,10)===cn(Date.now()).slice(0,10)?cn(t).slice(11):stamp(t)
   text(localTime(trip.depart)+' 出发，可用 '+trip.budget+' 分钟。'+(trip.buffer?'已预留 '+trip.buffer+' 分钟。':''))
   if(a.c.next&&a.c.deadline===trip.finish)text('下一项'+(a.c.next.name?'安排为'+a.c.next.name:'日程')+'，'+localTime(trip.finish)+' 开始。','small')
   if(!trip.fits.length){
    const miss=trip.direct+trip.buffer-trip.budget
    text(!Number.isFinite(miss)?'当前路网无可达方案。':miss>0?'直接走也差 '+miss+' 分钟。':trip.nearest?'时间不足，到'+trip.nearest.p.n+'最多能停 '+Math.max(0,trip.nearest.maxStay)+' 分钟。':'没有符合条件的停留点。')
    skippedStops(box,trip.excluded,null,true)
    return
   }
   for(const row of trip.fits.slice(0,3)){
    const comparison=a.mode===1?CampusGap.compare(engine,trip,row,campusProjection(),walkPrefs.detour):null
    const choice=comparison?.best||row
    const b=action(box,'',()=>{
     if(Date.now()>trip.depart||plans.checked&&JSON.stringify(nowPlans())!==JSON.stringify(opts.plans)){
      run();text('时间或日程已变，请重新核对。');return
     }
     showGapTrip(trip,choice,{button:action,next:a.c.next,recalculate:restore,comparison:comparison||undefined,assistant:true})
    },'adviceCard')
    text(choice.p.n,'b',b)
    const latest=cn(choice.leaveBy).slice(0,10)===cn(trip.depart).slice(0,10)?cn(choice.leaveBy).slice(11):stamp(choice.leaveBy)
    text('最晚 '+latest+' 离开','strong',b)
    text('步行 '+choice.walk+' 分钟，停留 '+trip.stay+' 分钟','span',b)
    b.setAttribute('aria-label',choice.p.n+'，步行 '+choice.walk+' 分钟，停留 '+trip.stay+' 分钟，最晚 '+latest+' 离开，查看两段路线')
    const shade=choice.shade
    if(shade?.ratio!=null||choice.access.state==='regular')text((shade?.ratio!=null?'估算遮阴 '+Math.round(shade.ratio*100)+'%。':'')+(choice.access.state==='regular'?choice.access.why:''),'small',b)
   }
   text((plans.checked?'':'打开详情时会核对本机日程。')+'开放时间请另行核实，停留包含排队和进出楼时间。','small')
  }
  $('adviceForm').onsubmit=e=>{e.preventDefault();run()}
  if(state.text)run()
 }
 $('askHub').onclick=()=>show()
})()
