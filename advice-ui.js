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
    <label for="adviceText">想去哪里，或想怎么用这段时间？</label>
    <textarea id="adviceText" rows="2" required maxlength="120" placeholder="从总图到教五，40分钟想吃饭15分钟"></textarea>
    <div class="adviceTools"><label><input id="advicePlans" type="checkbox"> 对照本机日程</label><button id="adviceAsk">帮我算算</button></div>
   </form>
   <div id="adviceAnswer" aria-live="polite"></div>
   <div id="adviceExamples"></div>
   <small>本机规则 · 用北京时间计算。不上传问题或课表，不读取定位。</small>
  </div>
  <div id="assistantMenu"><button id="newsChat">通知问答<span>查通知与办事信息</span></button><button id="routeChat">问路线<span>打开地图规划</span></button><button id="gapChat">课间去哪儿<span>手动选时段与地点</span></button></div>`)
  $('newsChat').onclick=()=>{modal.close();luo('chat')}
  $('routeChat').onclick=()=>{openGeo();reveal($('ask'))}
  $('gapChat').onclick=()=>{modal.close();$('lx-gap').click()}
  const input=$('adviceText'),plans=$('advicePlans'),box=$('adviceAnswer'),examples=$('adviceExamples')
  input.value=state.text||'';plans.checked=!!state.calendar
  const text=(s,tag='p',parent=box)=>{
   const el=document.createElement(tag);el.textContent=s;parent.append(el);return el
  }
  function reset(){
   state={};box.replaceChildren();examples.hidden=false
  }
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
   input.blur();examples.hidden=true;box.replaceChildren()
   state={...state,text:input.value.trim(),calendar:plans.checked}
   const restore=()=>show({...state})
   const prefs=read('home.route',{})||{}
   const opts={...state,now:Date.now(),plans:plans.checked?nowPlans():null,talks:assistantTalks(),
    speed:[55,72,90].includes(prefs.speed)?prefs.speed:72}
   const a=CampusAdvice.resolve(engine,CampusGap,state.text,opts)
   if(a.error){text(a.error);return}
   if(a.needCalendar){
    text('要判断下一节课前来不来得及，需要对照这台设备上的日程。也可以直接写起点、终点和空档。')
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
     text(t.name+' · '+t.speaker,'b',b)
     text(stamp(t.start.at)+' · '+t.venue,'span',b)
     text((t.start.at<=Date.now()?'往期预告':'查看武大公告与听讲安排')+' ›','small',b)
    }
    return
   }
   if(a.needFrom||a.needTo||a.needTime){
    text(a.needTime?'还需要知道能用多久。':'还缺少确定的地点，请补选。')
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
    text(stamp(r.at)+' 出发 · 约 '+r.walk+' 分钟 · '+stamp(r.arrive)+' 到')
    const shade=r.selected.shadow
    text(Math.round(r.selected.length)+' 米 · '+(shade.metres===null?'无直射光':'估算遮阴 '+Math.round(shade.ratio*100)+'%')+' · '+r.access.why)
    if(r.fallback)text('偏好路线时间不够，已改用最短路。')
    text('路网估算 · 每分钟 '+a.speed+' 米 · 预留 '+a.buffer+' 分钟。开放、天气与进楼时间请另核对。','small')
    action(box,'查看这条路线',()=>{
     if(r.at<Date.now()||plans.checked&&JSON.stringify(nowPlans())!==JSON.stringify(opts.plans)){
      run();text('时间或日程已变，请重新核对。');return
     }
     linkHub('advice',restore)
     openGeo({gap:true,at:r.at,until:r.until,trip:{from:a.from.n,to:r.dest.n,mode:r.mode,speed:a.speed,avoid:a.avoid,buffer:a.buffer}})
     answer('珞智助手 · '+stamp(r.at)+' 出发。步行时间按路网估算，请核对实际入口。')
    },'answerAction').id='adviceRoute'
    return
   }
   const trip=a.trip
   text(trip.from.n+' → '+trip.to.n,'h3')
   text(stamp(trip.depart)+' 起 · 可用 '+trip.budget+' 分钟 · 提前 '+trip.buffer+' 分到')
   if(a.c.next&&a.c.deadline===trip.finish)text('到达上限 · '+stamp(trip.finish)+' '+(a.c.next.name||'下一项日程'),'small')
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
    text(choice.p.n+' · 停 '+trip.stay+' 分钟','b',b)
    text('步行 '+choice.out+' + '+choice.back+' 分 · 最晚 '+stamp(choice.leaveBy)+' 走','span',b)
    const shade=choice.shade
    text((shade?.ratio!=null?'估算遮阴 '+Math.round(shade.ratio*100)+'% · ':'')+choice.access.why+' ›','small',b)
   }
   text((plans.checked?'查看两段路线':'点选后对照本机日程，查看两段路线')+'。未计排队或进楼，不自动保存。','small')
  }
  $('adviceForm').onsubmit=e=>{e.preventDefault();run()}
  if(state.text)run()
 }
 $('askHub').onclick=()=>show()
})()
