'use strict'
const $=id=>document.getElementById(id),native=!!window.Campus
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=k=>'<svg class="ico" aria-hidden="true"><use href="#'+k+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
$('rings').innerHTML=Array.from({length:12},(_,i)=>'<path d="M'+(255+i*12)+' -15 C'+(306+i*14)+' 91 '+(314+i*8)+' 57 '+(329+i*12)+' 207" fill="none" stroke="#efffcb" opacity=".14"/>').join('')
$('pines').innerHTML=Array.from({length:26},(_,i)=>'<use href="#pl" transform="translate('+(i<13?281+i*9:505+i*9)+' '+(212+Math.sin(i*13)*17+(i<13?i:-i+23)*1.5)+') scale('+(1.1+(i%3)/2)+')"/>').join('')
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
const pad=x=>String(x).padStart(2,'0')
const cn=t=>new Date(t+8*3600000).toISOString().slice(0,16)
const stamp=t=>cn(t).slice(5).replace('T',' ')
const nowPlans=()=>{let ps=read('whu.plans',[]);return Array.isArray(ps)?ps.filter(p=>p&&Number.isFinite(p.at)).sort((x,y)=>x.at-y.at):[]}
const endOf=p=>p.until>p.at?p.until:p.at+3600000
const modal=$('sheet')
function openSheet(title,html){
 $('content').innerHTML='<h2 id="sheetTitle">'+esc(title)+'</h2>'+html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
$('close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal){let b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}}
let timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;timer=setTimeout(()=>$('toast').textContent='',3000)}
let page='lobby',engine,mapUI,selected,routes=[],currentMode=1,frame,routePlan=null,requestPlan=null
let guideActive=false,guideWatch=null,guideLastXY=null,guideLastAcc=0,guideRoute=null,guideLastStatus=null
const custom=new Map()
const places=DATA.places,byName=n=>places.find(p=>p.n===n)||custom.get(n),modes=['最短','树多','缓行']
let lastEntry='luo'
$('lobby').addEventListener('click',e=>{const b=e.target.closest('button');if(b?.id)lastEntry=b.id},true)
let mealReturn=null
function resetMealTrip(){
 mealReturn=null;$('mealTrip').hidden=true
}
function home(){
 resetMealTrip()
 $('hub').hidden=true;clearFix()
 mapUI?.stopRun()
 if(modal.open)modal.close()
 if(frame){frame.remove();frame=null}
 $('study').hidden=true;$('meals').hidden=true;page='lobby';$('mainbar').hidden=$('lobby').hidden=false;$('geo').hidden=$('reader').hidden=true;scrollTo(0,0);paintLobby();($(lastEntry)||$('sense')).focus({preventScroll:true})
}
function proceed(k){
 if(modal.open)modal.close()
 $('study').hidden=k!=='study';$('meals').hidden=k!=='meals';$('hub').hidden=k!=='hub';page=k;$('mainbar').hidden=$('lobby').hidden=true;$('geo').hidden=k!=='geo';$('reader').hidden=k!=='reader';scrollTo(0,0);$(k).focus({preventScroll:true})
}
function goBack(){
 if($('courseView').open){$('courseView').close();return true}
 if(modal.open){modal.close();return true}
 if(page==='geo'&&mealReturn){$('backMeal').click();return true}
 if(page!=='lobby'){home();return true}
 return false
}
window.goBack=goBack
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=home)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&!$('courseView').open&&page!=='lobby')goBack()})
function luo(planner=false){
 mapUI?.stopRun()
 if(modal.open)modal.close()
 const action=planner===true?'planner':planner||'feed'
 if(native){Campus.launchLuo(action);return}
 proceed('reader')
 frame=document.createElement('iframe');frame.title='珞知 4.5'
 frame.onload=()=>{if(action==='quickSearch')frame?.contentDocument?.getElementById('lookup')?.click()
 else if(['planner','chat','openRights'].includes(action))frame?.contentWindow?.[action]?.()}
 frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(LUO),c=>c.charCodeAt(0)))
 $('embed').replaceChildren(frame)
}
function paintLobby(){
 const now=Date.now(),d=new Date(now+8*3600000),hh=d.getUTCHours()
 $('stamp').textContent=(d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日　·　星期'+'日一二三四五六'[d.getUTCDay()]
 $('hello').textContent=(hh<5?'夜深了':hh<11?'早上好':hh<14?'中午好':hh<18?'下午好':'晚上好')+'，珞珈'
 let list=nowPlans().filter(p=>endOf(p)>now),n=list[0]
 $('next').hidden=!n
 $('next').innerHTML='<button id="agenda"><span><b>'+esc(n?n.name:'今天有什么安排？')+'</b><small>'+(n?stamp(n.at)+' · '+(n.at<=now?'进行中':'北京时间'):'打开珞知日历，查看近期活动')+'</small></span>'+icon('arrow')+'</button>'
 $('agenda').onclick=()=>luo(true)
 let last=read('home.route',{}),a=byName(last?.from)||last?.custom?.find(p=>p.n===last.from),b=byName(last?.to)||last?.custom?.find(p=>p.n===last.to)
 $('shortcut').hidden=!(a&&b)
 $('shortcut').innerHTML=a&&b?'<button id="resume"><span><small>继续上次的路线</small><b>'+esc(a.n+' → '+b.n)+'</b></span>'+icon('arrow')+'</button>':''
 if(a&&b)$('resume').onclick=()=>openGeo({trip:last,resume:true})
 if(n?.trip&&n.until>n.at&&String(n.name).startsWith('出发 · ')){
  let button=document.createElement('button');button.textContent='查看已存路线';button.onclick=()=>openGeo(n);$('next').append(button)
 }
 if(n&&n.at>now&&!String(n.name).startsWith('出发 · ')){
  let button=document.createElement('button');button.textContent='按下项日程规划到达时间';button.onclick=()=>openGeo(n);$('next').append(button)
 }
 showWeather()
}
$('brand').onclick=home;$('luo').onclick=()=>luo();$('sense').onclick=()=>{openGeo();$('wide').click()}
for(const [id,action] of Object.entries({findNews:'quickSearch',myPlans:'planner',helpAI:'chat',freshGuide:'openRights'}))$(id).onclick=()=>luo(action)
$('mySpot').onclick=()=>{openGeo();$('locate').click()}
function reveal(el){el.scrollIntoView({block:'center'});el.focus({preventScroll:true})}
$('planWalk').onclick=()=>{openGeo();reveal($('ask'))}
$('freeTime').onclick=()=>{openGeo();toggleTime(true);reveal($('kind'))}
$('sunView').onclick=()=>{openGeo();mapUI.choose(3);reveal($('solarHour'))}
window.onWaking=()=>{if(page==='lobby')paintLobby();else if(page==='geo')timing()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.onWaking()})
setInterval(()=>{if(!document.hidden&&!modal.open)window.onWaking()},30000)
const WEATHER='https://api.open-meteo.com/v1/forecast?latitude=30.54&longitude=114.36&current=temperature_2m,precipitation,cloud_cover&timezone=Asia%2FShanghai'
let weather=read('home.weather',null),waitingWeather=false
function fresh(){return weather&&Math.abs(Date.now()-weather.time)<5400000}
function showWeather(){
 $('weather').querySelector('span').textContent=waitingWeather?'查询中…':fresh()?weather.temperature+'°C · '+(weather.rain>0?'有降水':weather.cloud>75?'云量较多':'暂无降水'):'查看校园天气'
}
function receive(id,text,err){
 if(id!==151){window.lxReceive?.(id,text,err);return}
 waitingWeather=false
 try{
  if(err)throw Error(err)
  let c=JSON.parse(text).current
  if(!c||![c.temperature_2m,c.precipitation,c.cloud_cover].every(Number.isFinite))throw Error()
  let time=Date.parse(c.time+':00+08:00')
  if(!Number.isFinite(time)||Math.abs(Date.now()-time)>5400000)throw Error()
  weather={time,temperature:c.temperature_2m,rain:c.precipitation,cloud:c.cloud_cover};write('home.weather',weather)
  showWeather();if(page==='lobby')weatherSheet()
 }catch{showWeather();toast('天气暂不可用，仍可离线规划路线')}
}
function updateWeather(){
 if(waitingWeather)return
 waitingWeather=true;showWeather()
 if(native){Campus.request(151,WEATHER,'','');return}
 const controller=new AbortController(),guard=setTimeout(()=>controller.abort(),14000)
 fetch(WEATHER,{credentials:'omit',signal:controller.signal}).then(r=>r.text()).then(s=>receive(151,s,'')).catch(()=>receive(151,'','offline')).finally(()=>clearTimeout(guard))
}
function weatherSheet(){
 openSheet('校园天气','<p>'+weather.temperature+' ℃　·　降水 '+weather.rain+' mm　·　云量 '+weather.cloud+'%</p><p>时间 '+stamp(weather.time)+'（北京）</p><small>Open-Meteo 模型数据，使用武大固定坐标。不能反映某条小路的实况。</small><button class="primary" id="again">刷新天气</button>')
 $('again').onclick=()=>{modal.close();updateWeather()}
}
$('weather').onclick=()=>fresh()?weatherSheet():updateWeather()
function info(){
 openSheet('数据与使用范围','<p>WHUHome 1.0 · 我家猫<br>内置珞知 4.5 和珞境 CampusSense。日程仅在当前安装内共享。原版珞知与 WHUHome 各自保存数据。</p><p><b>校界与周边</b>　青绿色线条按 OpenStreetMap 武汉大学关系 10717504 绘制，转角略作平滑，仅作示意。外围仅显示简化道路、水体和绿地，不代表通行权限。<br><b>路线示意</b>　'+places.length+' 个地点，'+DATA.net.pts.length.toLocaleString()+' 个路网节点。2026-12-18 UTC 快照。© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>，ODbL 1.0。起终点取最近的路网节点，不含进楼路程。未标台阶、门禁、施工或道路变更可能影响通行。</p><p><b>树木</b>　选取沿线约 3 × 3 像元邻域，统计树木类别。依据 2021 年约 10 米地表分类，非实时遮阴率。<br><small>© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. <a href="https://esa-worldcover.org/en/data-access" target="_blank" rel="noopener">CC BY 4.0 · 已裁切与配色</a></small></p><p><b>高程</b>　约 30 米地表模型经平滑与插值，含树冠及屋顶。缓行综合考虑起伏和台阶，不能当作无障碍保证。</p><small>produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</small><p><b>光照实验</b>　按 <a target="_blank" rel="noopener" href="https://gml.noaa.gov/grad/solcalc/solareqns.PDF">NOAA 太阳位置近似公式</a>，在所选到达日模拟晴空。每 12 米对比地表阻挡，最多 420 米。灰色为边缘未知，夜间不计算。没有建筑细节、云层或实时树冠，不能用来判断人行道真实阴影。</p><p><b>本地推断</b>　中文短句按字符特征匹配训练例句，结合地点词典和最短路计算。未知地点、实时人流、座位和噪声无法判断。珞境不会上传问句、路线或个人日程。</p><p><a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo</a> · 点击天气时查询固定校园坐标。时间均为北京时间。</p>')
 if(native)document.querySelectorAll('#content a').forEach(a=>a.target='_self')
}
$('source').onclick=$('geoInfo').onclick=$('credit').onclick=info
function appendRoutePoint(p){
 if(p.kind!=='地图选点')return
 if(custom.has(p.n))return
 custom.set(p.n,p)
 for(let key of ['origin','target'])$(key).add(new Option(p.n,p.n))
}
function restoreCustom(last=read('home.route',{})){
 for(let p of last?.custom||[]){
  if(Number.isInteger(p?.id)&&DATA.net.pts[p.id]&&p.n==='路点 '+p.id&&p.kind==='地图选点'&&Number.isFinite(p.offset))appendRoutePoint(p)
 }
}
function setSelect(el){
 for(let k of new Set(places.map(p=>p.kind))){
  let group=document.createElement('optgroup');group.label=k
  for(let p of places.filter(p=>p.kind===k))group.append(new Option(p.n,p.n))
  el.append(group)
 }
}
let openingMap=false
function openGeo(plan){
 answer('')
 toggleTime(false)
 proceed('geo')
 if(!mapUI){
  if(!engine)engine=createSense(DATA);mapUI=campusMap(engine,DATA,showPoint)
  let last=read('home.route',{})
  for(let key of ['origin','target'])setSelect($(key));restoreCustom()
  $('origin').value=byName(last?.from)?.n||'梅园食堂';$('target').value=byName(last?.to)?.n||'万林艺术博物馆'
  $('speed').value=[55,72,90].includes(last?.speed)?String(last.speed):'72'
  $('avoid').checked=last?.avoid===true;currentMode=[0,1,2].includes(last?.mode)?last.mode:1
 }
 mapUI.choose(0)
 if(plan?.trip&&(plan.resume||plan.until>plan.at)){
  const trip=plan.trip
  if(Array.isArray(trip.custom))restoreCustom(trip)
  if(!byName(trip.from)||!byName(trip.to)){answer('原路线点位不可用，请重新选择。');$('arrival').value='';recalc();return}
  $('origin').value=trip.from;$('target').value=trip.to
  $('speed').value=[55,72,90].includes(trip.speed)?String(trip.speed):'72'
  $('buffer').value=[0,5,10,15].includes(trip.buffer)?String(trip.buffer):'5'
  $('avoid').checked=trip.avoid===true
  currentMode=[0,1,2].includes(trip.mode)?trip.mode:0
  $('arrival').value=cn(plan.resume?Math.ceil((Date.now()+3600000)/900000)*900000:plan.until)
  answer(plan.resume?'已恢复上次路线，请确认到达时间。':'已按日程恢复路线。原定 '+stamp(plan.at)+' 出发，'+stamp(plan.until)+' 到达。')
 }else if(plan){
  $('arrival').value=cn(plan.at)
  let p=engine.parse(plan.name).matches.pop()
  if(p&&p.n!==$('origin').value)$('target').value=p.n
  answer('已套用「'+plan.name+'」的时间。'+(p?'请核对目的地。':'请自行选择目的地。'))
 }else if(!$('arrival').value||arrival()<=Date.now()){
  $('arrival').value=cn(Math.ceil((Date.now()+3600000)/900000)*900000)
 }
 openingMap=!plan
 try{recalc()}finally{openingMap=false}
}
function showPoint(p){
 openSheet(p.n,'<p>'+p.kind+' · 地点参考点距路网节点约 '+p.offset+' 米。</p><p>接入处地表高程约 '+Math.round(engine.elevation(...engine.pts[p.id]))+' 米。请核对实际出入口。</p><button class="primary" id="useTo">设为终点</button><button class="alt" id="useFrom">设为起点</button>')
 for(let [id,field] of [['useTo','target'],['useFrom','origin']])$(id).onclick=()=>{modal.close();toggleTime(false);appendRoutePoint(p);$(field).value=p.n;answer('');recalc()}
}
function answer(text){$('answer').textContent=text;$('choices').replaceChildren()}
const durations={'用餐':15,'自习':20,'展览':20,'运动':20,'教学':15,'地标':5,'活动':15}
let areaResult=null
for(let k of Object.keys(durations))$('kind').add(new Option(k,k))
function endExplore(){
 areaResult=null
 if(mapUI)mapUI.reach(null)
 $('result').replaceChildren()
}
function toggleTime(force){
 let open=force??$('timePane').hidden
 $('timePane').hidden=!open
 $('timeTool').setAttribute('aria-expanded',String(open))
 if(!open){endExplore();if(mapUI)mapUI.fit()}
}
function windowQuery(){
 endExplore()
 const duration=Number($('free').value),stay=Number($('stayFor').value),kind=$('kind').value
 if(!$('free').value||!$('stayFor').value||!$('free').checkValidity()||!$('stayFor').checkValidity()){
  selected=null;routes=[];timing();$('options').replaceChildren();$('why').textContent='请修改空档条件。';const start=byName($('origin').value);mapUI.set(start,start,[],null)
  $('result').textContent='空档须为 5–240 分钟，停留为 0–180 分钟。';return
 }
 const a=byName($('origin').value),speed=Number($('speed').value),avoid=$('avoid').checked
 const reach=engine.windowFind(a,kind,duration,stay,speed,avoid)
 const showReach=()=>{
  areaResult=reach;mapUI.reach(reach,avoid)
  let message='从'+a.n+'往返，预留 5 分钟机动。'+(a.kind===kind?'起点本身符合类别，以下仅比较其他地点。':'')
  if(reach.fit.length)message+='有 '+reach.fit.length+' 处可选。'
  else if(reach.nearest)message+='到最近的'+reach.nearest.p.n+'还差 '+Math.abs(reach.nearest.spare)+' 分钟。'
  else message+='当前条件下没有可达地点。'
  const summary=document.createElement('p');summary.textContent=message
  $('result').replaceChildren(summary)
  for(let c of reach.fit.slice(0,4)){
   let b=document.createElement('button')
   b.innerHTML=esc(c.p.n)+'<span>单程 '+c.walk+' 分 · 余 '+c.spare+' 分</span>'
   b.onclick=()=>{pick(c);showReach()}
   if(c.p.n===$('target').value)b.style.fontWeight='bold'
   $('result').append(b)
  }
  let tip=document.createElement('p');tip.textContent='浅绿色路网为步行预算内范围。空档按最短路原路返回估算，未计排队、进楼与临时管制。下方日历只保存单程。';$('result').append(tip)
 }
 function pick(c){
  currentMode=0;$('target').value=c.p.n;recalc()
 }
 if(reach.fit.length)pick(reach.fit[0])
 else{
  routes=[];selected=null
  mapUI.set(a,a,[],null)
  $('options').replaceChildren();$('why').textContent='本次空档没有可行方案。修改条件或退出空档模式可恢复普通路线。';timing()
 }
 showReach()
}
$('timeTool').onclick=()=>{let open=$('timePane').hidden;toggleTime(open);if(open)windowQuery();else recalc()}
$('compute').onclick=windowQuery
$('kind').onchange=()=>{$('stayFor').value=durations[$('kind').value];windowQuery()}
$('free').oninput=$('stayFor').oninput=()=>{endExplore();$('result').textContent='调整完毕请重新查找。'}
$('useNext').onclick=()=>{
 let now=Date.now(),ps=nowPlans()
 if(ps.some(p=>p.at<=now&&endOf(p)>now)){toast('当前有正在进行的日程，请手动填写空档。');return}
 let n=ps.find(p=>p.at>now)
 if(!n){toast('日历暂无后续安排。');return}
 let mins=Math.floor((n.at-now)/60000)
 if(mins<5){toast('距离下一项日程不足 5 分钟。');return}
 $('free').value=Math.min(mins,240)
 windowQuery();toast('距「'+n.name+'」还有 '+mins+' 分钟'+(mins>240?'，按 240 分钟估算':''))
}
function ask(q){
 toggleTime(false)
 let {matches,mode,avoid,kind,similarity}=engine.parse(q)
 let requested=engine.parseClock(q)
 let clock=q.match(engine.clockPattern)
 if(clock&&(!requested||engine.clockPattern.test(q.slice(clock.index+clock[0].length)))){
  $('arrival').value='';timing();answer('请给出一个有效时间，例如明早八点三十分。');return
 }
 const departure=clock&&/^(?:整)?(?:从.{1,12}?)?(?:出发|动身|开走)/.test(q.slice(clock.index+clock[0].length).trim())
 let sunWanted=/阳光|晒太阳|日照/.test(q)
 let quiet=/安静|噪声|没人|人少|打视频/.test(q)
 if(quiet&&kind==='未知'&&!matches.length){answer('没有实时噪声或人流数据，无法判断哪里适合通话。可搜索地标或图书馆再自行核实。');return}
 answer('')
 if(!matches.length&&kind==='未知'&&!/台阶|树多|树荫|少爬坡|缓行|最短|最快/.test(q)){answer('暂时无法识别。试试“从总图去教三”或“找个地方自习”。');return}
 if(matches.length<2&&kind==='未知'&&/从.+(?:去|到).+/.test(q)){
  answer('未识别完整起终点，请从列表中选择。');return
 }
 $('avoid').checked=avoid||($('avoid').checked&&!/允许台阶/.test(q))
 currentMode=mode
 if(requested)$('arrival').value=departure?'':requested
 let mins=engine.duration(q)
 if(mins!==null&&matches.length<2&&kind!=='未知'){
  if(matches.length)$('origin').value=matches[0].n
  $('kind').value=kind;$('free').value=mins;$('stayFor').value=durations[kind]
  toggleTime(true);windowQuery();return
 }
 if(matches.length>=2){
  $('origin').value=matches[0].n;$('target').value=matches[matches.length-1].n
  answer('已识别两处地点 · '+modes[mode]+'优先。请核对起终点。')
 }else if(kind!=='未知'){
  if(matches.length)$('origin').value=matches[0].n
  let nearby=engine.nearby(byName($('origin').value),kind,$('avoid').checked).slice(0,3)
  if(!nearby.length){answer('当前条件下没有可达的'+kind+'地点。');return}
  $('target').value=nearby[0].p.n
  answer('本地识别为「'+kind+'」。按路网距离排序，不含实时开放、座位或噪声信息。')
  for(let {p,d} of nearby){
   let b=document.createElement('button');b.textContent=p.n+' '+Math.round(d)+'m';b.onclick=()=>{$('target').value=p.n;recalc()};$('choices').append(b)
  }
 }else if(matches.length){$('target').value=matches[0].n;answer('目的地已设为'+matches[0].n+'。')}
 else answer('已更新当前路线偏好。')
 if(requested&&!departure)$('answer').textContent+=' 已将到达时间设为 '+requested.replace('T',' ')+'。'
 if(quiet)$('answer').textContent+=' 无法保证安静程度。'
 if(sunWanted){
  $('solarHour').value=requested?Number(requested.slice(11,13)):12
  $('answer').textContent+=' 已打开光照实验，参考'+$('solarHour').value+'时的地表遮挡，无法推断室内采光。'
 }
 recalc()
 if(departure&&selected){
  const offset=engine.estimate(selected,+$('speed').value)+Number($('buffer').value)
  $('arrival').value=cn(Date.parse(requested+':00+08:00')+offset*60000)
  timing()
  $('answer').textContent+=' 按 '+requested.replace('T',' ')+' 出发推算到达时间，含提前量。切换路线后以到达时间为准。'
 }
 if(sunWanted)mapUI.choose(3);else mapUI.updateSun()
}
$('askForm').onsubmit=e=>{e.preventDefault();let q=$('ask').value.trim();if(q)ask(q);$('ask').blur()}
document.querySelectorAll('#examples button').forEach(b=>b.onclick=()=>{$('ask').value=b.textContent;ask(b.textContent)})
$('exchange').onclick=()=>{toggleTime(false);let a=$('origin').value;$('origin').value=$('target').value;$('target').value=a;answer('');recalc()}
for(let id of ['origin','target','avoid'])$(id).onchange=()=>{answer('');if(id!=='target'&&!$('timePane').hidden)windowQuery();else{toggleTime(false);recalc()}}
$('speed').onchange=()=>{if(!$('timePane').hidden)windowQuery();else renderRoutes(false)}
$('buffer').onchange=()=>timing();$('arrival').oninput=()=>{timing();mapUI.updateSun()}
function recalc(){
 endExplore()
 let a=byName($('origin').value),b=byName($('target').value)
 routes=engine.alternatives(a,b,$('avoid').checked)
 selected=routes.find(r=>r.modes.includes(currentMode))||routes[0]
 renderRoutes(true)
}
function renderRoutes(reset){
 if(mealReturn)$('mealStop').textContent='去 '+$('target').value
 endExplore()
 let a=byName($('origin').value),b=byName($('target').value)
 const speed=+$('speed').value
 let options=$('options');options.replaceChildren()
 for(let r of routes){
  const el=document.createElement('button');el.className=r===selected?'on':'';el.setAttribute('aria-pressed',String(r===selected))
  el.innerHTML='<span>'+r.modes.map(x=>modes[x]).join(' / ')+'</span><b>'+engine.estimate(r,speed)+' 分</b><small>'+Math.round(r.length)+' m</small><small>树木 '+r.trees+'%</small>'
  el.onclick=()=>{toggleTime(false);selected=r;currentMode=r.mode;renderRoutes(false);options.querySelector('.on')?.focus({preventScroll:true})}
  options.append(el)
 }
 mapUI.set(a,b,routes,selected,reset)
 $('guideStart').disabled=!selected
 if(guideActive){guideRoute=selected;if(guideRoute&&guideLastXY)guidePaint(guideLastXY,guideLastAcc);else if(!guideRoute)guideStop()}
 $('notice').textContent=''
 if(!selected){
  $('why').textContent=a.id===b.id?'起终点相同，请更换一个地点。':'排除已标台阶后没有连通路线。请改选地点或检查筛选条件。'
  timing();return
 }
 if(!openingMap)write('home.route',{from:a.n,to:b.n,mode:currentMode,speed,buffer:+$('buffer').value,avoid:$('avoid').checked,custom:[a,b].filter(p=>p.kind==='地图选点')})
 let extra=Math.round(selected.length-routes[0].length),gain=selected.trees-routes[0].trees
 let note=routes.length===1?'三种偏好得到同一条路径。':selected===routes[0]?'当前是距离最短的走法。':'相较最短路，多走 '+extra+' 米，树木比例'+(gain===0?'相近':(gain>0?'高 ':'低 ')+Math.abs(gain)+' 个百分点')+'。'
 if(selected.modes.includes(2)&&selected!==routes[0])note+='缓行会同时权衡起伏与台阶。'
 let streets=Array.from(new Set(selected.roads)).slice(0,4)
 $('why').innerHTML='<strong>'+esc(note)+'</strong><br>地表起伏累计约 '+Math.round(selected.rise)+' m · 已标台阶路段 '+Math.ceil(selected.stairs)+' m'+(streets.length?'<small>途经 '+esc(streets.join('、'))+'</small>':'')+'<small>起终点接入偏差约 '+a.offset+' / '+b.offset+' m。树木为沿路邻域分类，非实时树荫。步速 '+speed+' m/分。</small>'
 timing()
}
function arrival(){return Date.parse($('arrival').value+':00+08:00')}
function timing(){
 $('add').disabled=true;routePlan=null;$('notice').textContent=''
 if(!selected){$('leave').textContent='';return}
 const at=arrival(),now=Date.now()
 if(!Number.isFinite(at)){$('leave').textContent='请选择有效到达时间。';return}
 const minutes=engine.estimate(selected,+$('speed').value),leave=at-(minutes+Number($('buffer').value))*60000
 const target=$('target').value,origin=$('origin').value
 let caution=[]
 if(at>=Date.parse('2026-12-18T16:30:00+08:00')&&at<=Date.parse('2026-12-20T19:00:00+08:00')&&[target,origin].some(n=>/文理学部第[三五]教学楼|工学部[145]号教学楼|信息学部1号教学楼/.test(n)))caution.push('考研封楼时段涉及所选地点，先到珞知核对本科生院原文。')
 if(fresh()&&Math.abs(leave-now)<5400000)caution.push('校园天气 '+weather.temperature+'℃。'+(weather.rain>0?'有降水，建议多留几分钟。':'仅供参考。'))
 $('notice').textContent=caution.join(' ')
 if(leave<=now){$('leave').textContent='建议出发时间已过，请调整到达时间。';return}
 const trip={from:origin,to:target,mode:currentMode,speed:+$('speed').value,buffer:+$('buffer').value,avoid:$('avoid').checked,custom:[byName(origin),byName(target)].filter(p=>p.kind==='地图选点')}
 let p={at:leave,until:at,trip,name:'出发 · '+origin+' → '+target,url:'',early:0,notified:false}
 const same=nowPlans().some(q=>q.at===leave&&q.name===p.name)
 $('leave').innerHTML='建议 <b>'+stamp(leave)+'</b> 出发'+(same?' · 已添加':'')
 $('add').disabled=same;routePlan=p
}
$('add').onclick=()=>{
 timing();if(!routePlan||$('add').disabled)return
 const p={...routePlan,id:String(Date.now())}
 let conflicts=nowPlans().filter(q=>q.at<p.until&&endOf(q)>p.at)
 openSheet('加入珞知日历','<p><b>'+esc(p.name)+'</b></p><p>'+stamp(p.at)+' 出发　→　'+stamp(p.until)+' 到达</p>'+(conflicts.length?'<p style="color:#a64a29">时间冲突：'+esc(conflicts.map(q=>q.name).join('、'))+'</p>':'')+'<small>北京时间 · 只写入 WHUHome 内的珞知。'+(native?'开启提醒时可能需要通知权限，提醒时刻可能受系统调度影响。':'网页版可在珞知日历导出 ICS 文件。')+'</small><button class="primary" id="savePlan">'+(conflicts.length?'确认冲突并':'')+'保存日程</button>'+(native?'<button class="alt" id="saveNotify">保存并在出发时提醒</button>':'')+'<p id="saveError"></p>')
 function commit(notify){
  if(p.at<=Date.now()){$('saveError').textContent='出发时间已过。';return}
  let ps=nowPlans()
  if(ps.some(q=>q.name===p.name&&q.at===p.at)){$('saveError').textContent='这条日程已存在。';return}
  if(ps.some(q=>q.at<p.until&&endOf(q)>p.at&&!conflicts.some(c=>c.id===q.id&&c.at===q.at&&c.name===q.name))){
   $('saveError').textContent='发现新日程冲突，请关闭后重新确认。';return
  }
  if(!notify&&native)p.early=-1
  ps.push(p);ps.sort((a,b)=>a.at-b.at)
  if(!write('whu.plans',ps)){$('saveError').textContent='本机存储写入失败，未保存。';return}
  if(notify)requestPlan=p
  timing()
  openSheet('日程已保存','<p>'+esc(p.name)+'</p><small id="savedState">'+(notify?'正在申请系统提醒…':'你可以在珞知里调整或移除这条日程。')+'</small><button id="openCal" class="primary">打开珞知日历</button><button id="stay" class="alt">继续看路线</button>')
  $('openCal').onclick=()=>luo(true);$('stay').onclick=()=>modal.close()
  if(notify)Campus.remind(p.id,p.at,p.name+' · '+stamp(p.at))
 }
 $('savePlan').onclick=()=>commit(false)
 if(native)$('saveNotify').onclick=()=>commit(true)
}
function reminderResult(id,ok){
 let ps=nowPlans(),p=ps.find(q=>String(q.id)===String(id));if(!p)return
 p.notified=ok;write('whu.plans',ps)
 let msg=ok?'已向系统登记出发提醒。':'日程已保存，提醒未开启，请检查通知权限。'
 if($('savedState')&&requestPlan?.id===id)$('savedState').textContent=msg;else toast(msg)
}
paintLobby()
window.whuHomeReady=true


let fixId=0,fixTimer,fixPoint
function clearFix(){
 guideStop(true)
 fixId++;clearTimeout(fixTimer);fixPoint=null
 $('fixPanel').hidden=$('fixStart').hidden=true
 $('locate').disabled=false;$('locate').classList.remove('active')
 $('locate').querySelector('span').textContent='我的位置'
 mapUI?.locate(null)
}
$('fixClear').onclick=clearFix
$('locate').onclick=()=>{
 clearFix()
 const id=fixId
 $('fixPanel').hidden=false;$('fixInfo').textContent='正在获取一次位置，不会持续跟踪。'
 $('locate').disabled=true;$('locate').querySelector('span').textContent='定位中…'
 function finish(msg){
  clearTimeout(fixTimer);fixId++
  $('fixInfo').textContent=msg
  $('locate').disabled=false;$('locate').querySelector('span').textContent='重新定位'
 }
 function fail(e){
  if(id!==fixId)return
  finish(e.code===1?'未获得定位权限。可在系统或浏览器设置中允许定位，也可在地图上点选起点。':e.code===3?'定位超时。请移至室外重试，或点选起点。':'无法获取位置，请检查系统定位服务或点选起点。')
 }
 function found({coords:c}){
  if(id!==fixId)return
  const {west,north,mx,my,w,h}=DATA.raster
  const x=(c.longitude-west)*12000*mx,y=(north-c.latitude)*12000*my
  if(![x,y,c.accuracy].every(Number.isFinite)||c.accuracy<0)return fail({})
  if(x<0||y<0||x>=w*mx||y>=h*my)return finish('定位结果超出武大地图范围，已保留原路线。请手动选点。')
  if(c.accuracy>500)return finish('位置误差超过 500 米。请开启精确位置后重试，或手动选点。')
  mapUI.locate({xy:[x,y],accuracy:c.accuracy})
  $('locate').classList.add('active')
  let info=stamp(Date.now()).slice(-5)+' 定位 · 蓝圈精度约 '+Math.ceil(c.accuracy)+' 米。'
  if(c.accuracy>80)return finish(info+'精度较低，请手动选点或移至室外重试。')
  let offset=Infinity,index
  engine.pts.forEach(([a,b],i)=>{let d=Math.hypot(x-a,y-b);if(d<offset){offset=d;index=i}})
  if(offset>45)return finish(info+'附近 45 米内没有路网节点，请手动选点。')
  fixPoint={id:index,n:'路点 '+index,offset:Math.round(offset),kind:'地图选点',xy:engine.pts[index].slice()}
  $('fixStart').hidden=false
  finish(info+'距路网约 '+fixPoint.offset+' 米。设为起点后会在本机记住路点。')
 }
 if(!window.isSecureContext||!navigator.geolocation)return finish('请使用 HTTPS 网页或支持定位的设备，也可在地图上点选起点。')
 fixTimer=setTimeout(()=>fail({code:3}),25000)
 try{navigator.geolocation.getCurrentPosition(found,fail,{enableHighAccuracy:true,maximumAge:0,timeout:15000})}catch{fail({code:1})}
}
$('fixStart').onclick=()=>{
 if(!fixPoint)return
 appendRoutePoint(fixPoint);$('origin').value=fixPoint.n
 $('origin').dispatchEvent(new Event('change'))
 $('fixStart').hidden=true
 $('fixInfo').textContent='已将附近路点设为起点。蓝点仅表示上次定位，清除蓝点会保留路线。'
}

let guideEngine=null,guideJustReplanned=false
function guideOf(){if(!guideEngine)guideEngine=createGuide(DATA.net);return guideEngine}
function guideSay(msg,off){$('guideInfo').textContent=msg;$('guideBar').classList.toggle('off',!!off)}
function guidePaint(xy,acc){
 if(!guideActive||!selected)return
 const g=guideOf().progress(selected,xy,{limit:40})
 if(!g)return
 const turn=g.next
 let msg
 if(!g.on){
  if(guideJustReplanned)msg='已按当前位置重新规划，距新路线约 '+Math.round(g.off)+' 米，请向路线靠拢。剩余 '+Math.round(g.remain)+' 米。'
  else msg='已偏离路线约 '+Math.round(g.off)+' 米。剩余约 '+Math.round(g.remain)+' 米，可点“从当前位置重新规划”。'
  $('guideReplan').hidden=!guideJustReplanned?false:true
  guideSay(msg+(acc>80?' 定位精度约 '+Math.ceil(acc)+' 米，仅供参考。':''),true)
 }else{
  $('guideReplan').hidden=true
  const dir=turn.kind==='left'?'左转':turn.kind==='right'?'右转':'到达终点'
  const road=turn.road?'，进入 '+turn.road:''
  msg=g.remain<25?'接近终点，剩余约 '+Math.round(g.remain)+' 米。'
    :turn.kind==='end'?'沿当前道路前往终点，剩余约 '+Math.round(g.remain)+' 米。'
    :'前方约 '+Math.round(turn.away)+' 米'+dir+road+'。剩余约 '+Math.round(g.remain)+' 米。'
  guideSay(msg+(acc>80?' 定位精度约 '+Math.ceil(acc)+' 米，仅供参考。':''),false)
 }
 guideJustReplanned=false
}
function guideStop(silent){
 const was=guideActive
 guideActive=false
 if(guideWatch!==null){try{navigator.geolocation?.clearWatch(guideWatch)}catch{}guideWatch=null}
 guideLastXY=null;guideLastAcc=0;guideRoute=null;guideJustReplanned=false
 $('guideBar').hidden=true;$('guideBar').classList.remove('off');$('guideInfo').textContent=''
 $('guideStart').hidden=false;$('guideReplan').hidden=true
 if(!silent&&was)toast('已停止行进。')
}
$('guideStop').onclick=()=>guideStop(false)
$('guideStart').onclick=()=>{
 if(guideActive||!selected)return
 if(!window.isSecureContext||!navigator.geolocation||typeof navigator.geolocation.watchPosition!=='function'){
  $('guideBar').hidden=false;$('guideReplan').hidden=true
  guideSay('当前环境不支持持续定位。请使用 HTTPS 网页或支持定位的设备，也可停止后手动选点。',true)
  return
 }
 guideActive=true;guideWatch=null
 guideLastXY=null;guideLastAcc=0;guideRoute=selected;guideJustReplanned=false
 $('guideStart').hidden=true;$('guideReplan').hidden=true;$('guideBar').hidden=false;$('guideBar').classList.remove('off')
 guideSay('正在获取位置，开启后会持续定位直到点“停止行进”或离开此页。',false)
 try{
  guideWatch=navigator.geolocation.watchPosition(pos=>{
   if(!guideActive)return
   const {west,north,mx,my,w,h}=DATA.raster,c=pos&&pos.coords
   if(!c||![c.longitude,c.latitude,c.accuracy].every(Number.isFinite)||c.accuracy<0)return
   const x=(c.longitude-west)*12000*mx,y=(north-c.latitude)*12000*my
   if(x<0||y<0||x>=w*mx||y>=h*my){guideSay('定位结果超出武大地图范围，继续尝试或手动选点。',true);return}
   guideLastXY=[x,y];guideLastAcc=c.accuracy
   mapUI.track({xy:[x,y],accuracy:c.accuracy},true)
   guidePaint(guideLastXY,guideLastAcc)
  },e=>{
   if(!guideActive)return
   guideSay(e&&e.code===1?'未获得定位权限。可在系统或浏览器设置中允许定位，或停止行进后手动选点。':e&&e.code===3?'定位超时，正在继续尝试。可移至室外。':'无法获取位置，正在继续尝试。请检查系统定位服务。',true)
  },{enableHighAccuracy:true,maximumAge:2000,timeout:15000})
 }catch{
  guideActive=false;guideWatch=null;$('guideStart').hidden=false
  guideSay('无法开始持续定位，请检查浏览器定位权限。',true)
 }
}
$('guideReplan').onclick=()=>{
 if(!guideActive||!guideLastXY)return
 const near=guideOf().nearest(guideLastXY,80)
 if(!near){toast('当前位置附近 80 米内没有路网节点，无法重新规划。');return}
 const point={id:near.id,n:'路点 '+near.id,offset:Math.round(near.dist),kind:'地图选点',xy:engine.pts[near.id].slice()}
 appendRoutePoint(point)
 guideJustReplanned=true
 $('origin').value=point.n
 $('origin').dispatchEvent(new Event('change'))
}
