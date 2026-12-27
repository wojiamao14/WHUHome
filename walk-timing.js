const WalkTiming=(()=>{
 function split(t){
  if(!t||!Number.isSafeInteger(t.exit)||!Number.isSafeInteger(t.entry))return
  const marks=[t.start,t.exit,t.entry,t.finish].filter(v=>v!=null)
  if(marks.some((x,i)=>!Number.isSafeInteger(x)||x<=0||i&&x-marks[i-1]<1000)||marks[marks.length-1]-marks[0]>14400000)return
  const seconds=(a,b)=>Math.round((b-a)/1000)
  return {out:t.start==null?null:seconds(t.start,t.exit),walk:seconds(t.exit,t.entry),
   inside:t.finish==null?null:seconds(t.entry,t.finish),total:seconds(marks[0],marks[marks.length-1])}
 }
 function durations(s){
  const fmt=t=>Math.floor(t/60)+' 分 '+t%60+' 秒'
  return [s.out==null?'':'出楼 '+fmt(s.out),'楼间 '+fmt(s.walk),s.inside==null?'':'进楼 '+fmt(s.inside),'共 '+fmt(s.total)].filter(Boolean).join('，')
 }
 function mount(target,from,to,estimate,save){
  let marks={},interval
  let body
  const tick=()=>{
   if(!target.isConnected||!target.open||$('buildingPage').hidden){clearInterval(interval);return}
   const start=marks.start||marks.exit
   const counter=body.querySelector('output')
   if(!start||!counter)return
   const seconds=Math.floor((Date.now()-start)/1000)
   counter.textContent=seconds<0||seconds>14400?'请检查时间后重计':Math.floor(seconds/60)+' 分 '+seconds%60+' 秒'
  }
  function draw(){
   clearInterval(interval)
   const legs=split(marks),done=marks.finish!=null,started=!!(marks.start||marks.exit)
   const startLabel=$('wtDirection').selectedIndex?to:from,endLabel=$('wtDirection').selectedIndex?from:to
   $('wtDirection').disabled=started
   let text=started&&!done?'<output></output>':''
   if(!started)text+='<button id="wtStart">从楼内出发</button><button id="wtExit">从楼门出发</button>'
   else if(!marks.exit)text+='从 '+esc(startLabel)+' 出发<button id="wtExit">已出楼</button>'
   else if(!marks.entry)text+='前往 '+esc(endLabel)+'<button id="wtEntry">已到目的楼门</button>'
   else if(legs){
    text+='<p>'+durations(legs)+'。地图预计楼间 '+estimate+' 分钟。</p>'
    if(!done)text+='<button id="wtFinish">已到楼内目的地</button>'
    text+='<button id="wtSave" class="bvPrimary">'+(done?'保存分段用时':'只保存到楼门')+'</button>'
   }
   if(started)text+='<button id="wtReset">放弃本次计时</button>'
   $('wtDirection').disabled=started
   body.innerHTML=text
   if(started&&!done){tick();interval=setInterval(tick,1000)}
   const status=$('wtStatus')
   for(const [id,key] of [['wtStart','start'],['wtExit','exit'],['wtEntry','entry'],['wtFinish','finish']]){
    if(!$(id))continue
    $(id).onclick=()=>{
     const now=Date.now(),times=Object.values(marks)
     if(times.length&&(now-times[times.length-1]<1000||now-times[0]>14400000)){status.textContent='请核对时间，计时须在一秒到四小时之间';return}
     status.textContent='';marks[key]=now;draw()
    }
   }
   if($('wtReset'))$('wtReset').onclick=()=>{marks={};status.textContent='';draw()}
   if($('wtSave'))$('wtSave').onclick=()=>{
    const rev=$('wtDirection').selectedIndex===1
    const fields=['wtPeriod','wtWeather','wtSteps','wtGate','wtFloor'].map(id=>$(id).value)
    if(fields.slice(0,4).some(x=>!x)){status.textContent='请补充时段、天气、台阶和通行情况';return}
    const at=cn(marks.start||marks.exit)
    const result=save({at,what:(rev?'返程':'去程')+'，'+durations(legs)+'。'+fields.join('，'),
     timing:{...legs,rev,estimate,fields}})
    status.textContent=result||'已保存到本机'
    if(!result){marks={};target.querySelectorAll('.timerFields select').forEach(s=>s.selectedIndex=0);draw()}
   }
  }
  target.innerHTML=`<summary>分段计时</summary><small>请停步后再操作。离开路线页会放弃未保存的计时。</small>
   <label>方向<select id="wtDirection"><option>${esc(from)} → ${esc(to)}</option><option>${esc(to)} → ${esc(from)}</option></select></label>
   <div class="timerWork"></div><p id="wtStatus" role="status"></p>
   <section class="timerFields">${[
    ['wtPeriod','时段','普通时段','换课时段'],
    ['wtWeather','天气','晴','多云','阴天','雨雪'],
    ['wtSteps','台阶','走了台阶','没有台阶','未核实台阶'],
    ['wtGate','入口和道路','可通行','入口不符','临时绕行','未核实通行'],
    ['wtFloor','楼层','未记录楼层','1 至 2 层','3 至 5 层','6 层及以上']
   ].map(([id,label,...options])=>`<label>${label}<select id="${id}">${id==='wtFloor'?'':'<option value="">请选择</option>'}${options.map(x=>'<option>'+x+'</option>').join('')}</select></label>`).join('')}</section>`
  body=target.querySelector('.timerWork')
  target.ontoggle=()=>{if(target.open)draw();else clearInterval(interval)}
 }
 return {split,durations,mount}
})()
if(typeof module!=='undefined')module.exports=WalkTiming
