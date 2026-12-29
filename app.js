'use strict'
const $=id=>document.getElementById(id),native=!!window.Campus
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=k=>'<svg class="ico" aria-hidden="true"><use href="#'+k+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
$('rings').innerHTML=Array.from({length:12},(_,i)=>'<path d="M'+(255+i*12)+' -15 C'+(306+i*14)+' 91 '+(314+i*8)+' 57 '+(329+i*12)+' 207" fill="none" stroke="#efffcb" opacity=".14"/>').join('')
$('pines').innerHTML=Array.from({length:26},(_,i)=>'<use href="#pl" transform="translate('+(i<13?281+i*9:505+i*9)+' '+(212+Math.sin(i*13)*17+(i<13?i:-i+23)*1.5)+') scale('+(1.1+(i%3)/2)+')"/>').join('')
const read=(k,d,invalid=d)=>{
 try{
  const raw=localStorage.getItem(k)
  return raw===null?d:JSON.parse(raw)??invalid
 }catch{return invalid}
}
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
const removeLocal=k=>localStorage.removeItem(k)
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
let guideActive=false,guideWatch=null,guideLastXY=null,guideLastAcc=0,guideRoute=null
const custom=new Map()
const places=DATA.places,byName=n=>places.find(p=>p.n===n)||custom.get(n),modes=['最短','遮阴','缓行']
let lastEntry='luo',lobbyScroll=0,hubReturn=null
function linkHub(id,restore){
 hubReturn={id,restore,y:scrollY,page}
}
function backToHub(){
 const link=hubReturn
 hubReturn=null
 exitFinder();clearFix();mapUI?.stopRun()
 if(link.page==='lobby')home();else proceed(link.page)
 scrollTo(0,link.y);link.restore(link.id);hubReturn=null
}
$('lobby').addEventListener('click',e=>{const b=e.target.closest('button');if(page==='lobby'&&b?.id&&b.getClientRects().length){lastEntry=b.id;lobbyScroll=scrollY}},true)
// One browser history entry per excursion. Nested views unwind through goBack.
let popping=false,leaving=false
function armBack(){
 if(!native&&!history.state?.whuView)history.pushState({whuView:true},'')
}
if(!native){
 history.scrollRestoration='manual'
 addEventListener('popstate',()=>{
  if(leaving){
   leaving=false
   if(page!=='lobby')armBack()
   return
  }
  if(page==='lobby'&&!modal.open)return
  popping=true
  try{goBack()}finally{popping=false}
  if(page!=='lobby'||modal.open)armBack()
 })
}
let classGapOrigin=null,classOrigin=null,searchReturn=null,mealReturn=null
function resetMealTrip(){
 mealReturn=null;$('mealTrip').hidden=true
}
function home(){
 if(page==='jianPage'||classOrigin?.jian)window.clearJian?.()
 window.courseChecks?.back()
 mapGapTrail.length=0
 $('messagePage').hidden=true;window.messageCenter?.reset()
 $('classesPage').hidden=true;classOrigin=null;classGapOrigin=null
 searchReturn=null
 $('searchPage').hidden=true
 if(!native&&!popping&&!leaving&&history.state?.whuView){leaving=true;history.back()}
 profileReturn=false;calendarOrigin=null
 contestScroll=null
 hubReturn=null
 exitFinder()
 resetMealTrip()
 $('hub').hidden=true;clearFix()
 mapUI?.stopRun()
 if(modal.open)modal.close()
 if(frame){frame.remove();frame=null}
 $('study').hidden=true;$('meals').hidden=true;page='lobby';$('mainbar').hidden=$('lobby').hidden=false;$('geo').hidden=$('reader').hidden=true;paintLobby();scrollTo(0,lobbyScroll);($(lastEntry)||$('sense')).focus({preventScroll:true})
}
function proceed(k){
 $('jianPage').hidden=k!=='jianPage'
 $('messagePage').hidden=k!=='messagePage'
 $('classesPage').hidden=k!=='classesPage'
 $('searchPage').hidden=k!=='searchPage'
 armBack()
 if(k==='hub'||page==='lobby'&&hubReturn?.page!=='lobby')hubReturn=null
 for(const btn of document.querySelectorAll('#study [data-home],#geo [data-home]')){
  btn.textContent='‹ 返回'
 }
 if(modal.open)modal.close()
 $('study').hidden=k!=='study';$('meals').hidden=k!=='meals';$('hub').hidden=k!=='hub';page=k;$('mainbar').hidden=$('lobby').hidden=true;$('geo').hidden=k!=='geo';$('reader').hidden=k!=='reader';scrollTo(0,0);$(k).focus({preventScroll:true})
}
function goBack(){
 if(page==='buildingPage')return window.buildingView.back()
 if($('courseView').open){$('courseView').close();return true}
 if(modal.open){const back=$('backToAdvice');if(back)back.click();else modal.close();return true}
 if(page==='classesPage'&&window.courseChecks?.back())return true
 if(page==='classesPage'&&window.leaveTrial?.())return true
 if(page==='geo'&&mapUI?.cancelVerify())return true
 if(page==='reader'){
  if(!frame?.contentWindow?.goBack?.())readerAction('back')
  return true
 }
 if(page==='geo'&&guideActive){if(nav?.settings)setNavSheet(false);else guideStop(false);return true}
 if(page==='geo'&&finder){
  if(sheetOpen){revealDetails(false);$('routeGrip').focus({preventScroll:true});return true}
  if(!$('findList').hidden){
   $('findList').hidden=true;$('findWhere').blur();$('findWhere').value=finder.goal?.n||'';$('findClear').hidden=!finder.goal
   if(finder.goal&&finder.start)chooseDestination(finder.goal)
   return true
  }
  if(finder.goal&&!mealReturn&&!hubReturn&&!searchReturn&&!classOrigin){resetBrowse();return true}
 }
 if(page==='geo'&&mapGapTrail.length){mapGapTrail.pop()();return true}
 if(page==='geo'&&classOrigin){
  const origin=classOrigin;classOrigin=null
  exitFinder();clearFix();mapUI?.stopRun()
  if(origin.trial)origin.restore?.()
  proceed(origin.jian?'jianPage':'classesPage')
  if(origin.jian)window.recheckJian?.()
  scrollTo(0,origin.y)
  if(origin.button.isConnected)origin.button.focus({preventScroll:true})
  else if(origin.jian)$('jnDate').focus({preventScroll:true})
  return true
 }
 if(page==='geo'&&searchReturn==='place'){restoreSearch();return true}
 if(page==='geo'&&mealReturn){$('backMeal').click();return true}
 if(hubReturn&&['geo','study'].includes(page)){backToHub();return true}
 if(page==='hub'&&classGapOrigin){
  const back=classGapOrigin;classGapOrigin=null
  proceed('classesPage');scrollTo(0,back.y);back.button.focus({preventScroll:true})
  return true
 }
 if(page==='hub'&&profileReturn){
  profileReturn=false
  if(native)luo('profile')
  else{proceed('reader');frame.focus()}
  return true
 }
 if(window.messageCenter?.back())return true
 if(page!=='lobby'){home();return true}
 return false
}
window.goBack=goBack
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=goBack)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&!$('courseView').open&&page!=='lobby')goBack()})
let contestScroll=null,profileReturn=false,calendarOrigin=null
window.readerAction=action=>{
 if(action==='stars'||action==='favs'){
  profileReturn=true
  $('lx-'+action).click()
 }else if(action==='contest'){
  if(contestScroll!==null){
   proceed('hub');scrollTo(0,contestScroll);contestScroll=null
  }else $('lx-races').click()
 }else if(action==='back'&&calendarOrigin){
  const origin=calendarOrigin
  calendarOrigin=null
  frame?.remove();frame=null
  proceed('geo');scrollTo(0,origin.y);$('add').focus({preventScroll:true})
 }else if(action==='back'&&window.messageCenter?.readerBack())return
 else if(action==='back'&&searchReturn==='notice')restoreSearch()
 else if(action==='back')home()
}
$('myHome').onclick=()=>{
 lastEntry='myHome';lobbyScroll=scrollY;luo('profile')
}
function luo(planner=false){
 mapUI?.stopRun()
 if(modal.open)modal.close()
 if(page==='geo'&&planner===true)calendarOrigin={y:scrollY}
 const action=planner===true?'planner':planner||'feed'
 if(action==='feed'&&page==='hub'&&$('hub').classList.contains('races')){
  contestScroll=scrollY
  if(profileReturn){profileReturn=false;frame?.remove();frame=null}
 }
 if(native){Campus.launchLuo(action);return}
 proceed('reader')
 if(frame&&action==='feed'){frame.focus();return}
 frame=document.createElement('iframe');frame.title=action==='profile'?'我的':'珞知'
 frame.onload=()=>{if(action==='profile')frame?.contentWindow?.openProfile()
 else if(action!=='feed')frame?.contentWindow?.openShortcut(action)}
 frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(LUO),c=>c.charCodeAt(0)))
 $('embed').replaceChildren(frame)
}
function paintLobby(){
 window.messageCenter?.badge()
 const now=Date.now(),d=new Date(now+8*3600000),hh=d.getUTCHours()
 $('stamp').textContent=(d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日　星期'+'日一二三四五六'[d.getUTCDay()]
 $('hello').textContent=(hh<5?'夜深了':hh<11?'早上好':hh<14?'中午好':hh<18?'下午好':'晚上好')+'，珞珈'
 let list=nowPlans().filter(p=>endOf(p)>now),n=list[0]
 paintToday(now)
 $('next').hidden=!n
 $('next').innerHTML='<button id="agenda"><span><b>'+esc(n?n.name:'今天有什么安排？')+'</b><small>'+(n?stamp(n.at)+' · '+(n.at<=now?'进行中':'北京时间'):'打开珞知日历，查看近期活动')+'</small></span>'+icon('arrow')+'</button>'
 $('agenda').onclick=()=>luo(true)
 if(n&&cn(n.at).slice(0,10)<=cn(now).slice(0,10))$('agenda').hidden=true
 let last=read('home.route',{}),a=byName(last?.from)||last?.custom?.find(p=>p.n===last.from),b=byName(last?.to)||last?.custom?.find(p=>p.n===last.to)
 $('shortcut').hidden=!(a&&b)
 $('shortcut').innerHTML=a&&b?'<button id="resume"><span><small>继续上次的路线</small><b>'+esc(a.n+' → '+b.n)+'</b></span>'+icon('arrow')+'</button>':''
 if(a&&b)$('resume').onclick=()=>openGeo({trip:last,resume:true})
 if(n?.trip&&n.until>n.at&&String(n.name).startsWith('出发 · ')){
  let button=document.createElement('button');button.textContent='查看已存路线';button.onclick=()=>openGeo(n);$('next').append(button)
 }
 if(n?.gapTrip&&cn(n.at).slice(0,10)>cn(now).slice(0,10)){
  const button=document.createElement('button')
  button.textContent='查看课间安排';button.onclick=()=>openSavedGap(n.id);$('next').append(button)
 }
 if(n&&n.at>now&&!n.gapTrip&&!String(n.name).startsWith('出发 · ')){
  let button=document.createElement('button');button.textContent='按下项日程规划到达时间';button.onclick=()=>openGeo(n);$('next').append(button)
 }
 showWeather()
}
$('brand').onclick=home;$('luo').onclick=()=>luo();$('sense').onclick=()=>enterFinder()
for(const [id,action] of Object.entries({findNews:'quickSearch',helpAI:'chat',freshGuide:'openRights'}))$(id).onclick=()=>luo(action)
const toolButtons=document.querySelectorAll('#destinations .expandTools')
for(const toggle of toolButtons)toggle.onclick=()=>{
 const expand=toggle.getAttribute('aria-expanded')!=='true'
 for(const button of toolButtons){
  const open=button===toggle&&expand
  button.setAttribute('aria-expanded',String(open))
  $(button.getAttribute('aria-controls')).hidden=!open
 }
 if(expand)toggle.parentElement.scrollIntoView({block:'nearest'})
}
function reveal(el){el.scrollIntoView({block:'center'});el.focus({preventScroll:true})}
$('planWalk').onclick=()=>enterFinder(null,true)
$('freeTime').onclick=()=>{openGeo();toggleTime(true);reveal($('kind'))}
function openFuture(){
 if(finder)$('walkTools').click()
 else openGeo()
 mapUI.choose(4)
 $('mapPanel').scrollIntoView({block:'start'})
}
$('openFuture').onclick=$('cfEntry').onclick=$('cfTrip').onclick=openFuture
$('sunView').onclick=()=>{openGeo();mapUI.choose(3);reveal($('solarHour'))}
window.onWaking=()=>{if(page==='jianPage')window.recheckJian?.();else if(page==='classesPage')window.courseChecks?.draw();else if(page==='lobby')paintLobby();else if(page==='geo'){timing();courseArrival();if(!$('campForecast').hidden){forecastRefresh();mapUI?.refreshForecast?.()}}else if(page==='messagePage')window.messageCenter?.refresh()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.onWaking()})
setInterval(()=>{if(!document.hidden&&!modal.open)window.onWaking()},30000)
const WEATHER='https://api.open-meteo.com/v1/forecast?latitude=30.54&longitude=114.36&current=temperature_2m,precipitation,cloud_cover&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,cloud_cover,direct_radiation&forecast_days=7&timezone=Asia%2FShanghai'
let hourlyWeather=read('lx.hourly.v1',null),weatherFailed=false,weatherDialog=false,weatherTried=0
function forecastRefresh(force=false){
 if(!force&&(Date.now()-weatherTried<300000||tripWeather.usable(hourlyWeather)&&Date.now()-hourlyWeather.at<3600000))return
 updateWeather(false)
}
let weather=read('home.weather',null),waitingWeather=false
// Reserve negative bridge IDs for weather so a late reply cannot replace a newer forecast.
let weatherSequence=0,weatherRequest=null
function stopWeather(reason){
 const active=weatherRequest
 if(!active)return
 active.controller?.abort()
 receive(active.id,'',reason)
}
window.addEventListener('offline',()=>{
 stopWeather('offline')
 showWeather()
 if(page==='geo'&&!$('campForecast').hidden)mapUI?.refreshForecast()
})
window.addEventListener('online',()=>{
 showWeather()
 if(page==='geo'&&!$('campForecast').hidden&&!document.hidden){
  if(weatherFailed||!tripWeather.usable(hourlyWeather))forecastRefresh(true)
  else mapUI?.refreshForecast()
 }
})
function fresh(){return weather&&[weather.time,weather.temperature,weather.rain,weather.cloud].every(Number.isFinite)&&Math.abs(Date.now()-weather.time)<5400000}
function showWeather(){
 $('weather').querySelector('span').textContent=waitingWeather?'查询中…':fresh()?(navigator.onLine===false?'缓存 · ':'')+weather.temperature+'°C · '+(weather.rain>0?'有降水':weather.cloud>75?'云量较多':'暂无降水'):'查看校园天气'
}
function receive(id,text,err){
 if(id<0){
  if(id!==weatherRequest?.id)return
  clearTimeout(weatherRequest.timer)
  weatherRequest=null
 }else if(id!==151){window.lxReceive?.(id,text,err);return}
 waitingWeather=false
 try{
  if(err)throw Error(err)
  const payload=JSON.parse(text),c=payload.current
  if(!c||![c.temperature_2m,c.precipitation,c.cloud_cover].every(Number.isFinite))throw Error()
  let time=Date.parse(c.time+':00+08:00')
  if(!Number.isFinite(time)||Math.abs(Date.now()-time)>5400000)throw Error()
  weather={time,temperature:c.temperature_2m,rain:c.precipitation,cloud:c.cloud_cover};write('home.weather',weather)
  const decoded=tripWeather.decode(payload,Date.now())
  if(decoded){hourlyWeather=decoded;write('lx.hourly.v1',decoded)}
  weatherFailed=!decoded
  if(weatherDialog&&page==='lobby'&&!modal.open)weatherSheet()
 }catch{
  weatherFailed=true
  if(weatherDialog&&fresh()&&page==='lobby'&&!modal.open)weatherSheet()
  else if(weatherDialog)toast('天气暂不可用，仍可离线规划路线')
 }
 weatherDialog=false;showWeather();window.coursePrompts?.refresh();if(page==='geo'){timing();mapUI?.refreshForecast?.()}
}
function updateWeather(dialog=true){
 weatherDialog=weatherDialog||dialog
 if(waitingWeather)return
 waitingWeather=true;weatherTried=Date.now();showWeather()
 const id=--weatherSequence
 const request=weatherRequest={id}
 if(navigator.onLine===false)return stopWeather('offline')
 request.timer=setTimeout(()=>{if(weatherRequest===request)stopWeather('timeout')},15000)
 try{
  if(native){Campus.request(id,WEATHER,'','');return}
  request.controller=new AbortController()
  fetch(WEATHER,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:request.controller.signal})
   .then(r=>{if(!r.ok)throw Error();return r.text()})
   .then(s=>receive(id,s,'')).catch(()=>receive(id,'','offline'))
 }catch{receive(id,'','offline')}
}
function weatherSheet(){
 openSheet('校园天气',(navigator.onLine===false||weatherFailed?'<p>正在显示本机缓存，请留意预报时间。</p>':'')+'<p>'+weather.temperature+' ℃　·　降水 '+weather.rain+' mm　·　云量 '+weather.cloud+'%</p><p>时间 '+stamp(weather.time)+'（北京）</p><small>Open-Meteo 模型数据，使用武大固定坐标。不能反映某条小路的实况。</small><button class="primary" id="again">刷新天气</button>')
 $('again').onclick=()=>{modal.close();updateWeather()}
}
$('weather').onclick=()=>fresh()?weatherSheet():updateWeather()
function info(){
 openSheet('数据与使用范围','<p>whuhome · 我家猫<br>内置珞知 4.5 和珞境 CampusSense。日程仅在当前安装内共享。原版珞知与 whuhome 各自保存数据。</p><p><b>校界与周边</b>　青绿色线条按 OpenStreetMap 武汉大学关系 10717504 绘制，转角略作平滑，仅作示意。外围仅显示简化道路、水体和绿地，不代表通行权限。<br><b>路线示意</b>　'+places.length+' 个地点，'+DATA.net.pts.length.toLocaleString()+' 个路网节点。2026-12-18 UTC 快照。© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>，ODbL 1.0。起终点取最近的路网节点，不含进楼路程。未标台阶、门禁、施工或道路变更可能影响通行。</p><p><b>树木</b>　选取沿线约 3 × 3 像元邻域，统计树木类别。依据 2021 年约 10 米地表分类，非实时遮阴率。<br><small>© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. <a href="https://esa-worldcover.org/en/data-access" target="_blank" rel="noopener">CC BY 4.0 · 已裁切与配色</a></small></p><p><b>高程</b>　约 30 米地表模型经平滑与插值，含树冠及屋顶。缓行综合考虑起伏和台阶，不能当作无障碍保证。</p><small>produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</small><p><b>光照实验</b>　按 <a target="_blank" rel="noopener" href="https://gml.noaa.gov/grad/solcalc/solareqns.PDF">NOAA 太阳位置近似公式</a>，在所选到达日模拟晴空。每 12 米对比地表阻挡，最多 420 米。灰色为边缘未知，夜间不计算。没有建筑细节、云层或实时树冠，不能用来判断人行道真实阴影。</p><p><b>本地推断</b>　中文短句按字符特征匹配训练例句，结合地点词典和最短路计算。未知地点、实时人流、座位和噪声无法判断。珞境不会上传问句、路线或个人日程。</p><p><a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo</a> · 点击天气或进入未来预览时查询武大固定坐标，不发送个人位置或路线。时间均为北京时间。</p>')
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
function previousLesson(plan){
 return nowPlans().filter(x=>x.courseSeries&&x.id!==plan.id&&endOf(x)<=plan.at&&plan.at-endOf(x)<3600000)
  .sort((a,b)=>endOf(b)-endOf(a))[0]
}
function openGeo(plan){
 exitFinder()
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
 if(plan?.trial&&classOrigin?.trial)classOrigin.restore=mapUI.trialReturn()
 mapUI.choose(0)
 if(plan?.trip&&(plan.proactive||plan.resume||plan.until>plan.at)){
  const trip=plan.trip
  if(Array.isArray(trip.custom))restoreCustom(trip)
  if(!byName(trip.from)||!byName(trip.to)){answer('原路线点位不可用，请重新选择。');$('arrival').value='';recalc();return}
  $('origin').value=trip.from;$('target').value=trip.to
  $('speed').value=[55,72,90].includes(trip.speed)?String(trip.speed):'72'
  $('buffer').value=[0,5,10,15].includes(trip.buffer)?String(trip.buffer):'5'
  $('avoid').checked=trip.avoid===true
  currentMode=[0,1,2].includes(trip.mode)?trip.mode:0
  $('arrival').value=cn(plan.resume?Math.ceil((Date.now()+3600000)/900000)*900000:plan.until)
  answer(plan.proactive?'起点按上节课地点估算，可修改。请核对楼门与通行情况。':plan.trial?'试排路线，'+stamp(plan.at)+' 出发。请核对楼门与步行时间。':plan.resume?'已恢复上次路线，请确认到达时间。':'已按日程恢复路线。原定 '+stamp(plan.at)+' 出发，'+stamp(plan.until)+' 到达。')
 }else if(plan){
  $('arrival').value=cn(plan.at)
  let p=places.find(x=>x.id===plan.placeId)||engine.parse(plan.name).matches.pop()
  if(p){
   const prev=plan.courseSeries&&previousLesson(plan)
   const from=places.find(x=>x.id===prev?.placeId)
   if(from)$('origin').value=from.n
   $('target').value=p.n
  }
  answer('已套用「'+plan.name+'」的时间。'+(p?'请核对目的地。':'请自行选择目的地。'))
 }else if(!$('arrival').value||arrival()<=Date.now()){
  $('arrival').value=cn(Math.ceil((Date.now()+3600000)/900000)*900000)
 }
 openingMap=!plan||!!plan.proactive||!!plan.trial||!!plan.gap||!!classOrigin?.courseId
 try{recalc(true,plan?.gap||plan?.trial||plan?.proactive?plan.at:null,!plan?.trial&&!plan?.proactive,plan?.gap?plan:null)}finally{openingMap=false}
}
function showPoint(p){
 if(finder){
  $('findList').hidden=true;$('findWhere').blur()
  openSheet(p.n,'<p>校园道路接入点 · 偏差约 '+p.offset+' 米</p><button class="primary" id="useTo">查看到这里的路线</button><button class="alt" id="useFrom">设为起点</button>')
  $('useTo').onclick=()=>{modal.close();chooseDestination(p)}
  $('useFrom').onclick=()=>{modal.close();manualStart(p)}
  return
 }
 openSheet(p.n,'<p>'+p.kind+' · 地点参考点距路网节点约 '+p.offset+' 米。</p><p>接入处地表高程约 '+Math.round(engine.elevation(...engine.pts[p.id]))+' 米。请核对实际出入口。</p><button class="primary" id="useTo">设为终点</button><button class="alt" id="useFrom">设为起点</button>')
 for(let [id,field] of [['useTo','target'],['useFrom','origin']])$(id).onclick=()=>{modal.close();toggleTime(false);appendRoutePoint(p);$(field).value=p.n;answer('');recalc()}
}
let askedDeparture=null
function answer(text){askedDeparture=null;$('answer').textContent=text;$('choices').replaceChildren()}
const durations={'用餐':15,'自习':20,'展览':20,'运动':20,'教学':15,'地标':5,'活动':15}
let areaResult=null
const mapGapTrail=[]
let mapGapShade=false
function setMapGap(active){
 const menu=$('kind')
 if(active&&!menu.querySelector('[value="不限"]'))menu.add(new Option('不限','不限'))
 if(!active)menu.querySelector('[value="不限"]')?.remove()
 $('mapGapPick').hidden=$('mapGapTimes').hidden=!active
 if(!active){
  $('mapGapStart').value=$('mapGapLimit').value=''
  $('mapGapTimes').open=false
 }
 $('useNext').setAttribute('aria-pressed',String(active))
 $('useNext').textContent=active?'改为原路往返':'用下一项日程'
 $('compute').textContent=active?'重新计算':'查找可达地点'
}
function rememberGapMap(restore){
 const fields=['origin','target','speed','buffer','arrival','kind','free','stayFor','mapGapEnd','mapGapStart','mapGapLimit']
 const previousStop=areaResult?.stop?.id,shade=mapGapShade
 const values=fields.map(id=>$(id).value),avoid=$('avoid').checked,mode=currentMode,y=scrollY
 mapGapTrail.push(()=>{
  exitFinder();clearFix();mapUI.stopRun()
  fields.forEach((id,i)=>$(id).value=values[i])
  currentMode=mode;$('avoid').checked=avoid
  toggleTime(true);setMapGap(true);$('mapGapTimes').open=!!($('mapGapStart').value||$('mapGapLimit').value);mapGapShade=shade;answer('');windowQuery(previousStop)
  scrollTo(0,y);restore()
 })
}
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
 if(!open){setMapGap(false);endExplore();if(mapUI)mapUI.fit()}
}
function windowQuery(preferredStop){
 endExplore()
 const duration=Number($('free').value),stay=Number($('stayFor').value),kind=$('kind').value
 if(!$('free').value||!$('stayFor').value||!$('free').checkValidity()||!$('stayFor').checkValidity()){
  selected=null;routes=[];$('navQuick').hidden=$('guideStart').disabled=$('navDemo').disabled=true;timing();$('options').replaceChildren();$('why').textContent='请修改空档条件。';const start=byName($('origin').value);mapUI.set(start,start,[],null)
  $('result').textContent='空档须为 5–240 分钟，停留为 0–180 分钟。';return
 }
 const a=byName($('origin').value),speed=Number($('speed').value),avoid=$('avoid').checked
 if(!$('mapGapPick').hidden){
  selected=null;routes=[];$('navQuick').hidden=$('guideStart').disabled=$('navDemo').disabled=true
  $('options').replaceChildren();timing()
  $('why').textContent='打开中途地点，可分别查看去程和下一段。退出课间计算后恢复普通路线。'
  const to=byName($('mapGapEnd').value)
  mapUI.set(a,to||a,[],null)
  const when={start:$('mapGapStart').value,limit:$('mapGapLimit').value}
  const context=CampusGap.schedule(nowPlans(),Date.now(),places,when)
  return showMapGap({when,context,preferredStop,preferShade:mapGapShade,from:a,to,kind,free:duration,stay,speed,avoid,buffer:+$('buffer').value})
 }
 const reach=engine.windowFind(a,kind,duration,stay,speed,avoid)
 const showReach=()=>{
  areaResult=reach;mapUI.reach(reach,avoid)
  let message='从'+a.n+'往返，预留 5 分钟机动。'+(a.kind===kind?'起点本身符合类别，以下仅比较其他地点。':'')
  if(reach.fit.length)message+='有 '+reach.fit.length+' 处可选。'
  else if(reach.nearest)message+='到最近的'+reach.nearest.p.n+'还差 '+Math.abs(reach.nearest.spare)+' 分钟。'
  else message+='当前条件下没有可达地点。'
  const summary=document.createElement('p');summary.textContent=message
  $('result').replaceChildren(summary)
  skippedStops($('result'),reach.excluded,null,!reach.fit.length)
  for(let c of reach.fit.slice(0,4)){
   let b=document.createElement('button')
   b.innerHTML=esc(c.p.n)+'<span>单程 '+c.walk+' 分 · 余 '+c.spare+' 分 · '+(c.access.state==='regular'?'常规时段内':'开放待核实')+'</span>'
   b.onclick=()=>{pick(c);showReach()}
   if(c.p.n===$('target').value)b.style.fontWeight='bold'
   $('result').append(b)
  }
  let tip=document.createElement('p');tip.textContent='浅绿色路网为步行预算内范围。开放待核实，按最短路原路返回估算，未计排队、进楼与临时管制。下方日历只保存单程。';$('result').append(tip)
 }
 function pick(c){
  currentMode=0;$('target').value=c.p.n;recalc(true,null,false)
 }
 if(reach.fit.length)pick(reach.fit[0])
 else{
  routes=[];selected=null;$('navQuick').hidden=$('guideStart').disabled=$('navDemo').disabled=true
  mapUI.set(a,a,[],null)
  $('options').replaceChildren();$('why').textContent='本次空档没有可行方案。修改条件或退出空档模式可恢复普通路线。';timing()
 }
 showReach()
}
$('timeTool').onclick=()=>{let open=$('timePane').hidden;toggleTime(open);if(open){askedDeparture=null;windowQuery()}else recalc()}
$('compute').onclick=windowQuery
$('kind').onchange=()=>{$('stayFor').value=durations[$('kind').value]??10;windowQuery()}
$('free').oninput=$('stayFor').oninput=()=>{endExplore();$('result').textContent='调整完毕请重新查找。'}
$('mapGapEnd').onchange=windowQuery
for(const id of ['mapGapStart','mapGapLimit'])$(id).oninput=()=>{
 endExplore();$('result').textContent='时刻已改，请重新计算。'
}
function beginMapGap(question){
 mapGapShade=!!question?.shade
 setMapGap(true)
 const when=question?.when||{}
 $('mapGapStart').value=when.start||'';$('mapGapLimit').value=when.limit||''
 $('mapGapTimes').open=!!(when.start||when.limit)
 const c=CampusGap.schedule(nowPlans(),Date.now(),places,when)
 const menu=$('mapGapEnd')
 menu.replaceChildren(new Option('请选最后要到的地点',''),...places.map(p=>new Option(p.n,p.n)))
 menu.value=question?.to?.n||(!c.manualEnd&&!c.overlap&&c.to?.n)||''
 if((when.start||when.limit)&&!c.error){
  if(!question.from&&c.from)$('origin').value=c.from.n
  if(!question.to&&!menu.value&&(!c.next||c.manualEnd))menu.value=question.from?.n||$('origin').value
  if(c.available==null||c.available>240)$('free').value=40
 }
 if(c.available!=null&&(c.available<=240||!when.start&&!when.limit))$('free').value=Math.max(5,Math.min(c.available,240))
 if(question){
  const kind=['用餐','地标','自习','运动','展览'].includes(question.kind)?question.kind:'不限'
  if(question.from)$('origin').value=question.from.n
  if(question.total!=null)$('free').value=question.total
  $('kind').value=kind
  $('stayFor').value=question.stay??durations[kind]??10
  if(question.avoid)$('avoid').checked=true
 }
 answer('')
 windowQuery()
}
$('useNext').onclick=()=>{
 if($('mapGapPick').hidden)beginMapGap()
 else{setMapGap(false);windowQuery()}
}
function ask(q){
 exitFinder()
 toggleTime(false)
 let {matches,mode,avoid,kind,similarity}=engine.parse(q)
 const when=CampusGap.timeRequest(engine,q,Date.now(),nowPlans())
 const reject=reason=>{
  $('arrival').value='';selected=null;routes=[];timing();answer(reason)
  $('navQuick').hidden=$('guideStart').disabled=$('navDemo').disabled=true
  $('options').replaceChildren();$('why').textContent=reason
  const a=byName($('origin').value);mapUI.set(a,a,[],null)
 }
 if(when.error)return reject(when.error)
 if(when.rest!==undefined)q=when.rest
 const requested=when.start||when.limit,departure=!!when.start
 const departAt=departure?Date.parse(when.start+':00+08:00'):null
 let sunWanted=/阳光|晒太阳|日照/.test(q)
 let quiet=/安静|噪声|没人|人少|打视频/.test(q)
 const gapQuestion=CampusGap.question(engine,q)
 const between=/下(?:一)?节课|课间|下个安排|下一项日程|空档/.test(q)
 const windowLength=gapQuestion.total!=null||gapQuestion.stay!=null
 if(!quiet&&(between&&(windowLength||requested||/课间|来得及|去哪|空档/.test(q))||
    matches.length>=2&&windowLength||requested&&windowLength&&kind!=='未知'||when.start&&when.limit)){
  toggleTime(true);beginMapGap({...gapQuestion,when});return
 }
 if(when.start&&when.limit)return reject('请用课间查询核对两个时刻。')
 if(quiet&&kind==='未知'&&!matches.length){answer('没有实时噪声或人流数据，无法判断哪里适合通话。可搜索地标或图书馆再自行核实。');return}
 answer('')
 if(!matches.length&&kind==='未知'&&!/台阶|遮阴|少晒|避晒|阴凉|防晒|树多|树荫|少爬坡|缓行|最短|最快/.test(q)){answer('暂时无法识别。试试“从总图去教三”或“找个地方自习”。');return}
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
  const source=byName($('origin').value),stairs=$('avoid').checked
  const all=engine.nearby(source,kind,stairs)
  const speed=+$('speed').value,buffer=+$('buffer').value,now=Date.now()
  const by=when.limit?Date.parse(when.limit+':00+08:00')-buffer*60000:null
  const nearby=[]
  for(const {p,d} of all){
   if(!engine.eligibleStop(p))continue
   let walk=Math.ceil(d/speed)
   if(requested&&mode!==0){
    const alternatives=engine.alternatives(source,p,stairs,{...mapUI.shadePlan(),...walkPrefs,time:departAt||now,deadline:by})
    const goal=alternatives.find(r=>r.modes.includes(mode))||alternatives[0]
    if(!goal)continue
    walk=engine.estimate(goal,speed)
   }
   const arrived=by??(departAt||now)+walk*60000
   if(by&&by-walk*60000<=now)continue
   const access=engine.hours.visit(p,arrived,durations[kind]||0)
   if(access.state==='skip')continue
   nearby.push({p,d,arrived})
   if(nearby.length===3)break
  }
  if(!nearby.length)return reject('所选时段与路网下没有合适的'+kind+'地点，请调整时间或直接搜索地点名查看路线。')
  $('target').value=nearby[0].p.n
  answer('本地识别为「'+kind+'」。按预计到达和停留 '+(durations[kind]||0)+' 分钟筛选，距离优先。无实时开放、座位或噪声信息。')
  for(const {p,d,arrived} of nearby){
   const b=document.createElement('button')
   b.textContent=p.n+' '+Math.round(d)+'m'+(requested?' · '+cn(arrived).slice(11)+' 到':'')
   b.onclick=()=>{$('target').value=p.n;calculateChoice()}
   $('choices').append(b)
  }
 }else if(matches.length){$('target').value=matches[0].n;answer('目的地已设为'+matches[0].n+'。')}
 else answer('已更新当前路线偏好。')
 if(requested&&!departure)$('answer').textContent+=' 已将到达时间设为 '+requested.replace('T',' ')+'。'
 if(quiet)$('answer').textContent+=' 无法保证安静程度。'
 if(sunWanted){
  $('solarHour').value=requested?Number(requested.slice(11,13)):12
  $('answer').textContent+=' 已打开光照实验，参考'+$('solarHour').value+'时的地表遮挡，无法推断室内采光。'
 }
 function calculateChoice(){
  askedDeparture=departAt
  recalc(true,departAt)
 }
 calculateChoice()
 if(departure&&selected)$('answer').textContent+=' 按 '+requested.replace('T',' ')+' 出发推算到达时间，含提前量。'
 if(sunWanted)mapUI.choose(3);else mapUI.updateSun()
}
$('askForm').onsubmit=e=>{e.preventDefault();let q=$('ask').value.trim();if(q)ask(q);$('ask').blur()}
document.querySelectorAll('#examples button').forEach(b=>b.onclick=()=>{$('ask').value=b.textContent;ask(b.textContent)})
$('exchange').onclick=()=>{toggleTime(false);let a=$('origin').value;$('origin').value=$('target').value;$('target').value=a;answer('');recalc()}
for(let id of ['origin','target','avoid'])$(id).onchange=()=>{
 if(finder&&id==='avoid'&&finder.start&&finder.goal){
  const avoid=$('avoid')
  $('optionWarning').textContent=''
  if(avoid.checked&&!engine.route(finder.start,finder.goal,0,true)){
   avoid.checked=false
   $('optionWarning').textContent='避开台阶后没有连通路线，已保留原方案。'
   return
  }
  chooseDestination(finder.goal)
  return
 }
 if(id==='target'&&!$('mapGapPick').hidden&&places.includes(byName($('target').value))){
  $('mapGapEnd').value=$('target').value;windowQuery();return
 }
 answer('');if(id!=='target'&&!$('timePane').hidden)windowQuery();else{toggleTime(false);recalc()}}
$('speed').onchange=()=>{if(!$('timePane').hidden)windowQuery();else recalc(false,askedDeparture);if(finder&&selected)drawChoices()}
function updateDeadline(){
 if(!$('mapGapPick').hidden){windowQuery();return}
 if(finder||guideActive||!$('campForecast').hidden){timing();courseArrival();if(!finder&&!$('campForecast').hidden)mapUI?.refreshForecast()}
 else recalc(false,askedDeparture)
}
$('buffer').onchange=updateDeadline;$('arrival').oninput=()=>{if(classOrigin?.trial)classOrigin.depart=null;if(askedDeparture)answer('已按手动修改的到达时刻重算。');updateDeadline();mapUI.updateSun()}
const prefsKey='lx.walkPrefs.v1'
const savedWalk=read(prefsKey,null)
let walkPrefs={detour:[0,10,20,30,50].includes(savedWalk?.detour)?savedWalk.detour:30,effort:[5,13,30].includes(savedWalk?.effort)?savedWalk.effort:13}
function showWalkPrefs(){
 const metres=routes[0]?.length
 openSheet('路线偏好','<form id="walkForm"><label>遮阴路线最多多走<select id="shadeLimit"><option value="0">不绕行</option><option value="10">10%</option><option value="20">20%</option><option value="30">30%（默认）</option><option value="50">50%</option></select></label><p id="walkEstimate"></p><label>缓行路线的起伏偏好<select id="slopeWeight"><option value="5">少绕路</option><option value="13">均衡（默认）</option><option value="30">尽量平缓</option></select></label><p>遮阴按经过时刻比较阴影占比。缓行单独权衡距离、起伏与台阶。避开已标台阶始终优先。</p><button type="button" id="walkReset">恢复默认</button><button class="primary">应用并重新选路</button></form>')
 const limit=$('shadeLimit'),effort=$('slopeWeight')
 function hint(){
  $('walkEstimate').textContent=metres?'最短约 '+Math.round(metres)+' 米，遮阴候选最多约 '+Math.round(metres*(1+Number(limit.value)/100))+' 米。':'以最短路为基准。'
 }
 limit.value=walkPrefs.detour;effort.value=walkPrefs.effort;limit.onchange=hint;hint()
 $('walkReset').onclick=()=>{limit.value=30;effort.value=13;hint()}
 $('walkForm').onsubmit=e=>{
  e.preventDefault()
  walkPrefs={detour:+limit.value,effort:+effort.value}
  const saved=write(prefsKey,walkPrefs)
  modal.close()
  paintWalkPrefs()
  recalc(false,askedDeparture,false)
  if(finder&&selected)drawChoices()
  if(!saved)toast('存储不足，本次设置仅在当前页面生效')
 }
}
function paintWalkPrefs(){
 $('cfPrefs').textContent='路线偏好 · 遮阴最多多走 '+walkPrefs.detour+'% · 缓行'+({5:'少绕路',13:'均衡',30:'尽量平缓'})[walkPrefs.effort]+' ›'
}
$('walkPrefs').onclick=$('cfPrefs').onclick=showWalkPrefs
paintWalkPrefs()
function shadeLabel(r){
 const q=r.shadow
 return !q||q.metres===null?'无直射光':'遮阴约 '+Math.round(q.ratio*100)+'%'
}
function routeName(r,join=' / '){
 return r.modes.filter(k=>k!==1||r.shadow?.metres!=null).map(k=>modes[k]).join(join)||'最短'
}
// Shared by the map and course visits even when no map has been opened.
let cachedCampusForecast
function campusProjection(){
 if(!cachedCampusForecast){
  const {w,h,mx,my}=DATA.raster
  cachedCampusForecast=campusFuture(DATA.campus.rows,Twin.sun,(x,y)=>
   x>=0&&x<w*mx&&y>=0&&y<h*my?engine.elevation(x,y):NaN,DATA.canopy)
 }
 return cachedCampusForecast
}
function recalc(reset=true,departAt=null,persist=true,visit=null){
 endExplore()
 let a=byName($('origin').value),b=byName($('target').value)
 const plan={...mapUI.shadePlan(),...walkPrefs}
 if(visit&&Number.isInteger(visit.trip.detour))plan.detour=visit.trip.detour
 if(!departAt&&classOrigin?.trial&&$('campForecast').hidden)departAt=classOrigin.depart
 if(departAt)plan.time=departAt
 else if(!finder&&$('campForecast').hidden&&arrival()>Date.now())plan.deadline=arrival()-Number($('buffer').value)*60000
 routes=engine.alternatives(a,b,$('avoid').checked,plan)
 selected=routes.find(r=>r.modes.includes(currentMode))||routes[0]
 if(visit&&currentMode===1&&selected){
  const tooLate=departAt+(engine.estimate(selected,plan.speed)+visit.trip.buffer)*60000>visit.until
  if(tooLate||selected.shadow.metres===null||selected===routes[0]){
   currentMode=0;selected=routes[0]
  }
 }
 renderRoutes(reset,persist)
}
function renderRoutes(reset,persist=true){
 if(mealReturn)$('mealStop').textContent='去 '+$('target').value
 endExplore()
 let a=byName($('origin').value),b=byName($('target').value)
 const speed=+$('speed').value
 let options=$('options');options.replaceChildren()
 for(let r of routes){
  const el=document.createElement('button');el.className=r===selected?'on':'';el.setAttribute('aria-pressed',String(r===selected))
  el.innerHTML='<span>'+routeName(r)+'</span><b>'+engine.estimate(r,speed)+' 分</b><small>'+Math.round(r.length)+' m</small><small>'+shadeLabel(r)+'</small>'
  el.onclick=()=>{toggleTime(false);selected=r;currentMode=r.modes.includes(currentMode)?currentMode:r.mode;renderRoutes(false);options.querySelector('.on')?.focus({preventScroll:true})}
  options.append(el)
 }
 mapUI.set(a,b,routes,selected,reset)
 $('navQuick').hidden=$('navDemo').disabled=$('guideStart').disabled=!selected
 if(selected){
  $('navGoal').textContent='去 '+b.n
  $('navStats').textContent=engine.estimate(selected,speed)+' 分钟 · '+Math.round(selected.length)+' 米 · '+(currentMode===1?shadeLabel(selected):modes[currentMode])
 }
 if(guideActive){guideRoute=selected;if(guideRoute&&guideLastXY&&!nav?.stale){nav.m=guideOf().measure(selected);guidePaint(guideLastXY,guideLastAcc)}else if(!guideRoute)guideStop()}
 $('notice').textContent=''
 if(!selected){
  $('why').textContent=a.id===b.id?'起终点相同，请更换一个地点。':$('avoid').checked?'避开已标台阶后，默认点之间没有连通路线。':'暂未找到连通路线。'
  if(!finder&&$('avoid').checked)window.buildingView?.offer($('why'),a,b,speed)
  timing();return
 }
 if(persist&&!openingMap&&!finder&&!classOrigin?.trial&&$('campForecast').hidden)write('home.route',{from:a.n,to:b.n,mode:currentMode,speed,buffer:+$('buffer').value,avoid:$('avoid').checked,custom:[a,b].filter(p=>p.kind==='地图选点')})
 const extra=Math.round(selected.length-routes[0].length),sun=selected.shadow
 if(askedDeparture&&sun.start===askedDeparture){
  $('arrival').value=cn(askedDeparture+(engine.estimate(selected,speed)+Number($('buffer').value))*60000)
 }
 const gain=Math.round((sun.ratio-routes[0].shadow.ratio)*100)
 let note=selected===routes[0]?'当前是距离最短的走法。':'相比最短路多走 '+extra+' 米。'
 if(sun.metres===null)note+='当前时段无直射光，遮阴偏好沿用最短路。'
 else note+=stamp(sun.start)+' 出发，预计遮阴 '+sun.metres+' 米，约 '+Math.round(sun.ratio*100)+'%。'+(gain>0?'比最短路高 '+gain+' 个百分点。':'')
 if(selected.modes.includes(2)&&selected!==routes[0])note+='缓行会同时权衡起伏与台阶。'
 let streets=Array.from(new Set(selected.roads)).slice(0,4)
 $('why').innerHTML='<strong>'+esc(note)+'</strong><br>地表起伏累计约 '+Math.round(selected.rise)+' m · 已标台阶路段 '+Math.ceil(selected.stairs)+' m'+(streets.length?'<small>途经 '+esc(streets.join('、'))+'</small>':'')+'<small>起终点接入偏差约 '+a.offset+' / '+b.offset+' m。按建筑、树冠和地表估算。绿为树荫，蓝紫为楼影，青为地形，橙为日晒。步速 '+speed+' m/分。</small>'
 timing()
}
function arrival(){return Date.parse($('arrival').value+':00+08:00')}
// Shade, walking speed and buffer can change the recommended departure
// for the same saved journey. Keep the original reminder until explicitly edited.
function sameJourney(q,p){
 return q.name===p.name&&(q.at===p.at||!!q.trip&&q.until===p.until)
}
function timing(){
 $('add').disabled=true;routePlan=null;$('notice').textContent=''
 if(!selected){$('leave').textContent='';return}
 if(classOrigin?.trial){$('leave').textContent='试排预览，不写入日程';return}
 const at=arrival(),now=Date.now()
 if(!Number.isFinite(at)){$('leave').textContent='请选择有效到达时间。';return}
 const minutes=engine.estimate(selected,+$('speed').value),leave=at-(minutes+Number($('buffer').value))*60000
 const target=$('target').value,origin=$('origin').value
 let caution=[]
 if(at>=Date.parse('2026-12-18T16:30:00+08:00')&&at<=Date.parse('2026-12-20T19:00:00+08:00')&&[target,origin].some(n=>/文理学部第[三五]教学楼|工学部[145]号教学楼|信息学部1号教学楼/.test(n)))caution.push('考研封楼时段涉及所选地点，先到珞知核对本科生院原文。')
 const forecastTrip=tripWeather.trip(hourlyWeather,leave,minutes*60000,now)
 if(forecastTrip)caution.push('出发体感 '+Math.round(forecastTrip.feel)+'℃，途经时段最高降水概率 '+forecastTrip.chance+'%。'+(forecastTrip.wet||forecastTrip.chance>=50?'建议带伞并预留时间。':''))
 else if(fresh()&&Math.abs(leave-now)<5400000)caution.push('校园天气 '+weather.temperature+'℃。'+(weather.rain>0?'有降水，建议多留几分钟。':'仅供参考。'))
 $('notice').textContent=caution.join(' ')
 if(leave<=now){$('leave').textContent='建议出发时间已过，请调整到达时间。';return}
 const trip={from:origin,to:target,mode:currentMode,speed:+$('speed').value,buffer:+$('buffer').value,avoid:$('avoid').checked,custom:[byName(origin),byName(target)].filter(p=>p.kind==='地图选点')}
 let p={at:leave,until:at,trip,name:'出发 · '+origin+' → '+target,url:'',early:0,notified:false}
 const same=nowPlans().find(q=>sameJourney(q,p))
 $('leave').innerHTML='建议 <b>'+stamp(leave)+'</b> 出发'+(same?' · 已添加':'')
 if(same?.at!==undefined&&same.at!==leave)$('leave').append('。日历仍为 '+stamp(same.at)+' 出发，请核对原日程。')
 $('add').disabled=!!same;routePlan=p
}
$('add').onclick=()=>{
 timing();if(!routePlan||$('add').disabled)return
 const p={...routePlan,id:String(Date.now())}
 let conflicts=nowPlans().filter(q=>q.at<p.until&&endOf(q)>p.at)
 openSheet('加入珞知日历','<p><b>'+esc(p.name)+'</b></p><p>'+stamp(p.at)+' 出发　→　'+stamp(p.until)+' 到达</p>'+(conflicts.length?'<p style="color:#a64a29">时间冲突：'+esc(conflicts.map(q=>q.name).join('、'))+'</p>':'')+'<small>北京时间 · 只写入 whuhome 内的珞知。'+(native?'开启提醒时可能需要通知权限，提醒时刻可能受系统调度影响。':'网页版可在珞知日历导出 ICS 文件。')+'</small><button class="primary" id="savePlan">'+(conflicts.length?'确认冲突并':'')+'保存日程</button>'+(native?'<button class="alt" id="saveNotify">保存并在出发时提醒</button>':'')+'<p id="saveError"></p>')
 function commit(notify){
  if(p.at<=Date.now()){$('saveError').textContent='出发时间已过。';return}
  let ps=nowPlans()
  if(ps.some(q=>sameJourney(q,p))){$('saveError').textContent='这条日程已存在。';return}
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
 if(window.classReminderResult?.(id,ok))return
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
 if(finder){
  selected=null;routes=[];routePlan=null
  if(finder.start)finder.previous={point:finder.start,manual:finder.manual,at:finder.at}
  finder.start=null;finder.manual=false;finder.pending=true
  mapUI.set(null,finder.goal,[],null,false)
  finderStatus('正在获取你的位置…')
 }
 const id=fixId
 $('fixPanel').hidden=false;$('fixInfo').textContent='正在获取一次位置，不会持续跟踪。'
 $('locate').disabled=true;$('locate').querySelector('span').textContent='定位中…'
 function finish(msg,xy,accuracy){
  clearTimeout(fixTimer);fixId++
  $('fixInfo').textContent=msg
  $('locate').disabled=false;$('locate').querySelector('span').textContent='重新定位'
  finderFix(msg,xy,accuracy)
 }
 function fail(e){
  if(id!==fixId)return
  finish(e.code===1?'未获得定位权限。可在系统或浏览器设置中允许定位，也可在地图上点选起点。':e.code===3?'定位超时。请移至室外重试，或点选起点。':'无法获取位置，请检查系统定位服务或点选起点。')
 }
 function found({coords:c,timestamp}={}){
  if(id!==fixId)return
  if(!c||![c.latitude,c.longitude,c.accuracy].every(Number.isFinite))return fail({})
  if(Number.isFinite(timestamp)&&Math.abs(Date.now()-timestamp)>30000)return finish('定位时间过旧，请重新定位或手动选点。')
  const {west,north,mx,my,w,h}=DATA.raster
  const x=(c.longitude-west)*12000*mx,y=(north-c.latitude)*12000*my
  if(![x,y,c.accuracy].every(Number.isFinite)||c.accuracy<0)return fail({})
  if(x<0||y<0||x>=w*mx||y>=h*my)return finish('定位结果超出武大地图范围，已保留原路线。请手动选点。')
  if(c.accuracy>500)return finish('位置误差超过 500 米。请开启精确位置后重试，或手动选点。')
  mapUI.locate({xy:[x,y],accuracy:c.accuracy})
  $('locate').classList.add('active')
  let info=stamp(Number.isFinite(timestamp)?timestamp:Date.now()).slice(-5)+' 定位 · 蓝圈精度约 '+Math.ceil(c.accuracy)+' 米。'
  if(c.accuracy>80)return finish(info+'精度较低，请手动选点或移至室外重试。')
  let offset=Infinity,index
  engine.pts.forEach(([a,b],i)=>{let d=Math.hypot(x-a,y-b);if(d<offset){offset=d;index=i}})
  if(offset>45)return finish(info+'附近 45 米内没有路网节点，请手动选点。')
  fixPoint={id:index,n:'路点 '+index,offset:Math.round(offset),kind:'地图选点',xy:engine.pts[index].slice()}
  $('fixStart').hidden=false
  finish(info+'距路网约 '+fixPoint.offset+' 米。设为起点后会在本机记住路点。',[x,y],c.accuracy)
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

// Destination-first map. Keep transient fixes separate from manually saved trips.
// The planner and map share the actual controls, so selections and calendar checks stay in sync.
const routeDock=$('findDock'),routeTray=$('routeTray'),routeDetails=$('routeDetails')
const plannerParts=['.settings','#notice','#schedule','#leave','#add','#why','.plot'].map((selector,i)=>{
 const el=document.querySelector(selector),anchor=document.createComment(selector)
 el.before(anchor)
 return {el,anchor,slot:$(i===0?'walkSettings':i<5?'walkPlannerTiming':'walkTerrain')}
})
function movePlanner(inside){
 for(const {el,anchor,slot} of plannerParts){
  if(inside)slot.append(el)
  else anchor.after(el)
 }
}
function detailTurns(){
 const list=$('walkTurns')
 list.replaceChildren()
 const add=(sign,name,tip)=>{
  const item=document.createElement('li')
  item.innerHTML='<i>'+sign+'</i><div><b>'+esc(name)+'</b><small>'+esc(tip)+'</small></div>'
  list.append(item)
 }
 add('●',finder.manual?finder.start.n:'我的位置','起点')
 let at=0
 for(const step of guideOf().steps(selected)){
  const end=step.kind==='end'
  const title=end?finder.goal.n:navTurnName[step.kind]+(step.road?'进入'+step.road:'')
  add(end?'◆':step.kind==='left'?'↰':'↱',title,'步行 '+navMeters(step.at-at)+(end?' 后到达':''))
  at=step.at
 }
}
let sheetOpen=false,drag=null,ignoreClick=0
function sheetLimit(){
 const box=routeDock.parentElement.getBoundingClientRect()
 const fixed=routeDock.offsetHeight-routeDetails.offsetHeight
 const side=window.matchMedia('(max-height:560px) and (orientation:landscape)').matches
 const head=side?0:$('findPanel').getBoundingClientRect().bottom-box.top+14
 const gap=Math.max(0,box.bottom-routeDock.getBoundingClientRect().bottom)
 return Math.max(85,Math.floor(box.height-head-gap-fixed))
}
function slideDetails(px){
 routeDetails.style.height=px+'px'
 // Cancel the extra flex height so the map stays still underneath the sheet.
 routeDock.style.marginTop=-px+'px'
}
function revealDetails(open,instant=false){
 sheetOpen=!!(open&&finder&&selected&&!routeTray.hidden&&!guideActive)
 drag=null
 routeDock.classList.toggle('dragging',instant)
 routeDock.classList.toggle('expanded',sheetOpen)
 for(const el of [$('routeGrip'),$('routeMore')])el.setAttribute('aria-expanded',String(sheetOpen))
 $('routeGrip').setAttribute('aria-label',sheetOpen?'收起路线详情':'展开路线详情')
 $('routeMoreText').textContent=sheetOpen?'收起详情 ⌄':'上滑看详情 ⌃'
 routeDetails.toggleAttribute('inert',!sheetOpen)
 routeDetails.setAttribute('aria-hidden',String(!sheetOpen))
 if(!sheetOpen){routeDetails.scrollTop=0;mapUI?.stopRun()}else $('optionWarning').textContent=''
 slideDetails(sheetOpen?sheetLimit():0)
 if(instant){void routeDock.offsetHeight;routeDock.classList.remove('dragging')}
 if(sheetOpen)mapUI.profileDraw()
}
function toggleDetails(){revealDetails(!sheetOpen)}
$('play').addEventListener('click',()=>{if(sheetOpen)revealDetails(false)},true)
$('findKinds').insertAdjacentHTML('beforeend','<button id="geoTools">更多工具</button>')
$('geoTools').onclick=()=>$('walkTools').click()
$('routeGrip').onclick=$('routeMore').onclick=toggleDetails
routeTray.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||!finder)return
 ignoreClick=0
 drag={id:e.pointerId,y:e.clientY,initial:routeDetails.offsetHeight,limit:sheetLimit(),time:performance.now()}
})
routeTray.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 const dy=drag.y-e.clientY
 if(!drag.moved){
  if(Math.abs(dy)<6)return
  drag.moved=true
  routeTray.setPointerCapture(e.pointerId)
  routeDock.classList.add('dragging')
 }
 slideDetails(Math.max(0,Math.min(drag.limit,drag.initial+dy)))
})
function finishDrag(e){
 if(!drag||drag.id!==e.pointerId)return
 const d=drag
 drag=null
 if(!d.moved)return
 ignoreClick=performance.now()+350
 const dy=d.y-e.clientY,fast=Math.abs(dy)>18&&Math.abs(dy)/(performance.now()-d.time+1)>.32
 revealDetails(e.type==='pointercancel'?sheetOpen:fast||Math.abs(dy)>55?dy>0:d.initial+dy>d.limit/2)
}
routeTray.onpointerup=routeTray.onpointercancel=finishDrag
routeTray.addEventListener('click',e=>{
 if(e.detail&&performance.now()<ignoreClick){e.preventDefault();e.stopPropagation()}
},true)
let pullY=null
routeDetails.addEventListener('touchstart',e=>{
 pullY=routeDetails.scrollTop<=0&&e.touches.length===1&&!e.target.closest('select,input,button,canvas')?e.touches[0].clientY:null
},{passive:true})
routeDetails.addEventListener('touchmove',e=>{
 if(pullY===null)return
 const dy=e.touches[0].clientY-pullY
 if(dy<0||routeDetails.scrollTop>0){pullY=null;return}
 if(dy>5&&e.cancelable)e.preventDefault()
 if(dy>60){pullY=null;revealDetails(false)}
},{passive:false})
window.addEventListener('resize',()=>{if(sheetOpen)revealDetails(true,true)})
$('fromPoi').onclick=()=>$('findOrigin').click()
let finder=null
function exitFinder(){
 if(!finder)return
 revealDetails(false,true);movePlanner(false)
 finder=null
 $('geo').classList.remove('finding','hasRoutes')
 $('findWhere').value='';$('findList').hidden=true
 clearFix()
}
function enterFinder(goal=null,focus=false,mode=0,lessonId=classOrigin?.courseId){
 openGeo()
 finder={goal,start:null,pending:false,at:0,manual:false,lessonId}
 movePlanner(true)
 $('geo').classList.add('finding')
 if(goal){appendRoutePoint(goal);$('target').value=goal.n}
 $('findWhere').value=goal?.n||''
 $('findClear').hidden=!goal
 $('findList').hidden=true
 currentMode=mode
 mapUI.set(null,goal,[],null,false)
 $('wide').click()
 $('locate').click()
 if(focus){$('findWhere').focus({preventScroll:true});searchCampus()}
}
function finderStatus(message){
 if(!finder)return
 const {goal,start,pending}=finder
 const ready=!!(goal&&start&&selected&&!pending)
 if(!ready)revealDetails(false,true)
 $('fromPoi').textContent=manualName()
 $('findTitle').textContent=goal?.n||'武汉大学'
 $('findStatus').textContent=message
 $('findOrigin').textContent=start?'改起点':'选起点'
 $('findKinds').hidden=!!goal
 $('findGo').hidden=!goal||pending||!!start&&!ready
 $('findGo').textContent=ready?'开始导航':'重新定位'
 $('routeActions').hidden=$('findGo').hidden
 $('findTrial').hidden=!ready
 $('findDock').classList.toggle('hasRoutes',ready)
 $('geo').classList.toggle('hasRoutes',ready)
 $('routeTray').hidden=!ready
 $('routeChoices').replaceChildren()
 $('allowSteps').hidden=!(start&&goal&&start.id!==goal.id&&!selected&&!pending&&$('avoid').checked)
 $('doorChoice').replaceChildren()
 if(!$('allowSteps').hidden)window.buildingView?.offer($('doorChoice'),start,goal,+$('speed').value)
 if(ready)drawChoices()
}
function manualName(){return finder?.manual&&finder.start?finder.start.n:'我的位置'}
function courseArrival(){
 if(!finder?.goal||!finder.start||!selected||guideActive||finder.pending||!finder.lessonId)return
 const plan=nowPlans().find(p=>p.id===finder.lessonId&&finder.goal.id===p.placeId)
 if(!plan)return
 const now=Date.now(),eta=now+engine.estimate(selected,+$('speed').value)*60000
 const spare=Math.floor((plan.at-eta)/60000)
 const hint=endOf(plan)<=now?'课程已结束':plan.at<=now?'课程已开始':spare<0?'预计迟到 '+(-spare)+' 分钟':spare<+$('buffer').value?'仅提前 '+spare+' 分钟':'提前 '+spare+' 分钟'
 $('findStatus').textContent=cn(plan.at).slice(0,10)===cn(now).slice(0,10)?'现在走约 '+cn(eta).slice(11)+' 到楼 · '+hint:stamp(plan.at)+' 上课 · 按现在选路'
}
function drawChoices(){
 courseArrival()
 const box=$('routeChoices')
 box.replaceChildren()
 for(const r of routes){
  const el=document.createElement('button')
  const title=routes.length===1?'步行路线':routeName(r,' · ')
  el.setAttribute('aria-pressed',String(r===selected))
  el.innerHTML='<span>'+title+'</span><b>'+engine.estimate(r,+$('speed').value)+'<small> 分钟</small></b><small>'+navMeters(r.length)+'</small><small>'+shadeLabel(r)+'</small>'
  el.onclick=()=>{
   if(!finder||guideActive||!routes.includes(r))return
   selected=r;currentMode=r.modes.includes(currentMode)?currentMode:r.mode
   renderRoutes(true)
   drawChoices()
   box.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  box.append(el)
 }
 detailTurns()
 const stairs=selected.stairs?'台阶路段 '+Math.ceil(selected.stairs)+' 米':'无已标台阶'
 $('routeMeta').textContent=(routes.length===1?'各偏好路线相同 · ':'')+shadeLabel(selected)+' · '+stairs+(selected.roads.length?' · 经 '+selected.roads.slice(0,2).join('、'):'')
}
function resetBrowse(){
 if(!finder)return
 const f=finder
 selected=null;routes=[];routePlan=null
 f.goal=null
 $('findWhere').value='';$('findClear').hidden=true;$('findList').hidden=true
 mapUI.set(null,null,[],null,false)
 if(f.start)mapUI.locate({xy:f.manual?f.start.xy:f.xy,accuracy:f.manual?0:f.acc})
 finderStatus(f.start?f.label:f.pending?'正在获取你的位置…':'请重新定位或选择起点')
}
function finderFix(msg,xy,accuracy){
 const f=finder
 if(!f||guideActive)return
 f.pending=false
 if(!fixPoint||accuracy>40){
  if(f.previous?.manual){
   const p=f.previous.point
   manualStart(p)
   toast('定位未成功，已保留手选起点「'+p.n+'」')
   return
  }
  finderStatus(reusablePoint(f)?'定位未成功，可在「选起点」中确认上次路点':fixPoint?'定位精度不足，请重新定位或选择起点':msg.replace('，已保留原路线',''))
  return
 }
 f.previous=null;f.start=fixPoint;f.xy=xy;f.acc=accuracy;f.at=Date.now()
 f.label='我的位置 · 精度约 '+Math.ceil(accuracy)+' 米'
 appendRoutePoint(f.start)
 $('origin').value=f.start.n
 finderStatus(f.label)
 if(f.goal&&$('findList').hidden)chooseDestination(f.goal)
 else if(!$('findList').hidden)searchCampus()
}
function chooseDestination(p){
 const f=finder
 if(!f||guideActive)return
 if(f.goal?.id!==p.id){currentMode=0;revealDetails(false,true);$('optionWarning').textContent=''}
 f.goal=p
 $('findList').hidden=true;$('findWhere').value=p.n;$('findWhere').blur();$('findClear').hidden=false
 appendRoutePoint(p);$('target').value=p.n
 if(!f.start||!f.manual&&Date.now()-f.at>60000){
  mapUI.set(null,p,[],null,false)
  if(!f.pending){$('locate').click();return}
  finderStatus('定位后将显示可选路线')
  return
 }
 $('origin').value=f.start.n
 openingMap=true
 try{recalc()}finally{openingMap=false}
 if(!selected){
  if(p.id!==f.start.id&&$('avoid').checked){
   finderStatus('避开已标台阶后，默认点之间没有连通路线。')
   return
  }
  finderStatus(p.id===f.start.id?'你已在目的地附近':'暂无可用路线，请更换起点或终点')
  return
 }
 finderStatus('从'+(f.manual?f.start.n:'我的位置')+'出发 · '+(routes.length>1?routes.length+' 条路线可选':'1 条路线'))
}
function searchCampus(){
 if(!finder)return
 if(sheetOpen)revealDetails(false)
 const q=$('findWhere').value.trim(),list=$('findList')
 $('findClear').hidden=!q;list.replaceChildren();list.hidden=false
 const aliases=q?engine.parse(q).matches:[]
 const source=finder.start?.xy
 const distance=p=>source?Math.hypot(p.xy[0]-source[0],p.xy[1]-source[1]):Infinity
 const hits=places.filter(p=>!q||p.n.includes(q)||p.kind===q||aliases.includes(p))
 hits.sort((a,b)=>Number(b.n===q)-Number(a.n===q)||distance(a)-distance(b))
 const hint=document.createElement('p')
 hint.textContent=!hits.length?'未找到地点，可返回地图点选目的地':q?'选择目的地查看步行路线':source?'附近地点 · 直线距离':'校园地点'
 list.append(hint)
 const profiles=window.buildingView?.matches(q)||[]
 if(profiles.length){
  hint.textContent=hits.length?'查看楼栋或选择步行目的地':'楼栋与宿舍'
  for(const x of profiles.slice(0,8)){
   const row=document.createElement('button')
   row.className='buildingHit';row.textContent=x.name+'　查看楼栋 ›'
   row.onclick=()=>window.buildingView.open(x.id)
   list.append(row)
  }
 }
 for(const p of hits){
  const row=document.createElement('div'),name=document.createElement('button'),go=document.createElement('button')
  row.className='findResult'
  name.innerHTML=esc(p.n)+'<small>'+esc(p.kind)+(source?' · 直线 '+navMeters(distance(p)):'')+'</small>'
  name.onclick=()=>chooseDestination(p)
  go.textContent='路线';go.setAttribute('aria-label','查看路线到'+p.n);go.onclick=()=>chooseDestination(p)
  row.append(name,go);list.append(row)
 }
 list.scrollTop=0
}
$('findWhere').oninput=searchCampus
$('findWhere').onfocus=searchCampus
$('findWhere').onclick=()=>{if($('findList').hidden)searchCampus()}
$('findForm').onsubmit=e=>{
 e.preventDefault()
 if(e.isComposing)return
 searchCampus()
 const items=$('findList').querySelectorAll('.findResult')
 if(items.length===1&&$('findWhere').value.trim())items[0].lastElementChild.click()
 else $('findWhere').blur()
}
$('findClear').onclick=()=>{resetBrowse();$('findWhere').focus()}
$('findBack').onclick=goBack
function startChoice(demo){
 const f=finder
 if(!f?.goal||f.pending||guideActive)return
 if(!f.start||!f.manual&&Date.now()-f.at>60000){
  $('locate').click()
  return
 }
 if(!selected||selected.path[0]!==f.start.id||selected.path.at(-1)!==f.goal.id)return
 revealDetails(false,true)
 beginNav(demo)
}
$('allowSteps').onclick=()=>{
 $('avoid').checked=false
 chooseDestination(finder.goal)
}
$('findGo').onclick=()=>startChoice(false)
$('findTrial').onclick=()=>startChoice(true)
$('walkTools').onclick=()=>{
 const {start,goal}=finder
 exitFinder()
 if(start)$('origin').value=start.n
 if(goal)$('target').value=goal.n
 openingMap=true
 try{recalc()}finally{openingMap=false}
 if(!start)answer('当前没有可用定位，请核对规划起点。')
 reveal($('ask'))
}
function manualStart(p){
 const f=finder
 clearFix()
 f.previous=null;f.pending=false;f.manual=true;f.start=p;f.label='从 '+p.n+' 出发'
 appendRoutePoint(p);$('origin').value=p.n
 $('findList').hidden=true
 mapUI.set(null,f.goal,[],null,false)
 mapUI.locate({xy:p.xy,accuracy:0})
 finderStatus(f.label)
 if(f.goal)chooseDestination(f.goal)
}
function reusablePoint(f){
 const prior=f?.previous
 if(!prior||prior.manual)return null
 const age=Date.now()-prior.at
 return age>=0&&age<=15*60000?prior:null
}
$('findOrigin').onclick=()=>{
 openSheet('选择起点','<div class="lx"><button id="usePosition">重新定位</button><label>校园地点<select id="manualSpot"><option value="">请选择起点</option></select></label><p>也可关闭此面板，在地图上点选路口。</p></div>')
 const prior=reusablePoint(finder)
 if(prior){
  const button=document.createElement('button')
  button.textContent='手动使用 '+stamp(prior.at)+' 的'+prior.point.n+'（非实时）'
  button.id='reusePoint'
  button.onclick=()=>{
   modal.close()
   if(reusablePoint(finder)!==prior)return toast('上次路点已失效，请重新选择起点')
   manualStart(prior.point)
  }
  $('usePosition').after(button)
 }
 setSelect($('manualSpot'))
 $('manualSpot').onchange=e=>{const p=byName(e.target.value);if(p){modal.close();manualStart(p)}}
 $('usePosition').onclick=()=>{modal.close();$('locate').click()}
}
for(const [label,key] of [['食堂','bowl'],['图书馆','book'],['教学楼','cap'],['体育馆','terrain'],['地标','loc']]){
 const b=document.createElement('button')
 b.innerHTML=icon(key)+label
 b.onclick=()=>{$('findWhere').value=label;searchCampus()}
 $('geoTools').before(b)
}
let guideEngine=null,nav=null
function guideOf(){return guideEngine||(guideEngine=createGuide(DATA.net))}
const navMeters=d=>d>=1000?(d/1000).toFixed(1)+' 公里':Math.round(d)+' 米'
const navTurnName={left:'左转',right:'右转',end:'到达终点'}
function navHeader(kind,title,detail,warn=false){
 const arrows={left:'M46 54V29Q46 21 38 21H10M23 8L10 21L23 34',right:'M18 54V29Q18 21 26 21H54M41 8L54 21L41 34',straight:'M32 55V9M14 27L32 9L50 27',end:'M14 56V10H51L43 23L51 36H14',alert:'M32 10L57 53H7ZM32 25V34M32 44V44.1'}
 $('navPath').setAttribute('d',arrows[kind])
 $('navMain').textContent=title
 $('guideInfo').textContent=detail
 $('guideBar').classList.toggle('off',warn)
}
function navSpeak(key,msg){
 if(!nav.voice||nav.spoken===key)return
 nav.spoken=key
 try{
  speechSynthesis.cancel()
  const u=new SpeechSynthesisUtterance(msg)
  u.lang='zh-CN'
  speechSynthesis.speak(u)
 }catch{toast('设备不支持语音播报')}
}
let compassToken=0
function compassMode(north,refocus=false){
 nav.north=north
 $('upTravel').setAttribute('aria-pressed',String(!north))
 $('upNorth').setAttribute('aria-pressed',String(north))
 if(refocus){
  nav.follow=true
  $('navCenter').hidden=true
 }
 mapUI.setNorth(north,refocus)
 $('northLabel').textContent=north?'正北朝上':'行进朝上'
 $('navCompass').setAttribute('aria-label',north?'切换到行进方向朝上':'切换到正北朝上')
 $('navCompass').setAttribute('aria-pressed',String(north))
}
$('navCompass').onclick=()=>{if(nav)compassMode(!nav.north,true)}
function phoneLabel(message){
 const status=$('phoneStatus')
 if(status.textContent!==message)status.textContent=message
}
function showBearing(){
 if(!nav||nav.demo||nav.heading==null)return
 const d=(Math.round(nav.heading)%360+360)%360
 const name=['北','东北','东','东南','南','西南','西','西北'][Math.round(d/45)%8]
 let text='手机朝'+name+' '+d+'°'
 if(nav.g?.on&&!nav.stale&&nav.routeAngle!=null){
  const diff=guideOf().shortTurn(d,nav.routeAngle*180/Math.PI)
  text+=' · '+(Math.abs(diff)<18?'对准路线':Math.abs(diff)>155?'路线在身后':(diff>0?'路线偏右 ':'路线偏左 ')+Math.round(Math.abs(diff))+'°')
 }
 phoneLabel(text)
}
function noBearing(reason){
 if(!nav)return
 cancelAnimationFrame(nav.bearingFrame);nav.bearingFrame=0
 nav.heading=null
 mapUI.setHandset(null)
 $('phoneStatus').dataset.ready='false'
 phoneLabel(reason)
}
function acceptBearing(token,angle){
 if(!nav||nav.demo||nav.ended||!token||nav.token!==token||document.hidden)return
 if(!Number.isFinite(angle)){noBearing('请放平手机 · 点此重试');return}
 // Smooth along the short arc and finish even when a stationary device stops reporting.
 const session=nav
 nav.lastHeading=Date.now()
 nav.targetBearing=angle
 $('phoneStatus').dataset.ready='true'
 if(nav.bearingFrame)return
 function move(){
  if(nav!==session||session.token!==token)return
  const delta=nav.heading==null?0:guideOf().shortTurn(nav.heading,nav.targetBearing)
  nav.heading=Math.abs(delta)<.4?nav.targetBearing:nav.heading+delta*.29
  mapUI.setHandset(nav.heading)
  showBearing()
  nav.bearingFrame=Math.abs(delta)<.4?0:requestAnimationFrame(move)
 }
 move()
}
window.campusBearing=(token,degrees)=>acceptBearing(token,degrees)
function stopCompass(){
 if(!nav)return
 clearInterval(nav.sensorClock)
 if(nav.onOrientation){
  window.removeEventListener('deviceorientationabsolute',nav.onOrientation)
  window.removeEventListener('deviceorientation',nav.onOrientation)
  nav.onOrientation=null
 }
 if(nav.sensorNative){try{Campus.compass(0)}catch{}nav.sensorNative=false}
 nav.token=null
 cancelAnimationFrame(nav.bearingFrame);nav.bearingFrame=0
 nav.heading=null
 mapUI.setHandset(null)
}
async function startCompass(gesture=true){
 if(!nav||nav.ended||document.hidden)return
 stopCompass()
 const owner=nav,token=++compassToken
 owner.token=token
 $('phoneStatus').hidden=false
 noBearing('正在检测手机朝向')
 owner.lastHeading=Date.now()
 owner.sensorClock=setInterval(()=>{
  if(owner===nav&&nav.token===token&&(nav.sensorNative||nav.heading==null)&&Date.now()-nav.lastHeading>5000)
   noBearing('未获取朝向 · 点此重试')
 },1000)
 if(native&&typeof Campus.compass==='function'){
  try{owner.sensorNative=true;Campus.compass(token);return}catch{owner.sensorNative=false}
 }
 const api=window.DeviceOrientationEvent
 if(typeof api?.requestPermission==='function'){
  if(!gesture&&!owner.permitted){clearInterval(owner.sensorClock);noBearing('点此授权手机朝向');return}
  try{
   if(!owner.permitted&&await api.requestPermission(true)!=='granted')throw Error()
   owner.permitted=true
  }catch{
   if(owner===nav&&owner.token===token){clearInterval(owner.sensorClock);noBearing('朝向未授权 · 点此重试')}
   return
  }
 }
 if(owner!==nav||owner.token!==token)return
 owner.onOrientation=e=>{
  if(!Number.isFinite(e.alpha)&&!Number.isFinite(e.webkitCompassHeading))return
  if(!e.absolute&&e.type!=='deviceorientationabsolute'&&!Number.isFinite(e.webkitCompassHeading))return
  const value=guideOf().bearing(e,window.screen.orientation?.angle??window.orientation??0)
  acceptBearing(token,value)
 }
 window.addEventListener('deviceorientationabsolute',owner.onOrientation)
 window.addEventListener('deviceorientation',owner.onOrientation)
}
$('phoneStatus').onclick=()=>{if(nav&&!nav.demo&&!nav.ended)startCompass()}
document.addEventListener('visibilitychange',()=>{
 if(!nav||nav.demo||nav.ended)return
 if(document.hidden){stopCompass();noBearing('正在恢复朝向')}
 else startCompass(false)
})
function navRelease(){
 stopCompass();$('phoneStatus').hidden=true
 if(guideWatch!==null){navigator.geolocation?.clearWatch(guideWatch);guideWatch=null}
 clearInterval(nav.timer);clearInterval(nav.clock)
}
function navSummary(d,ratio){
 const min=Math.ceil(d/+$('speed').value)
 $('navEta').textContent=min+' 分钟'
 $('navDistance').textContent=navMeters(d)
 $('navDestination').textContent=cn(Date.now()+min*60000).slice(11,16)+' 预计到达 · '+$('target').value
 $('navProgress').firstElementChild.style.width=100*ratio+'%'
}
function navProblem(title,msg){
 nav.count=0;nav.stale=true;showBearing()
 $('guideReplan').hidden=true
 navHeader('alert',title,msg,true)
 $('navEta').textContent='等待定位'
 $('navDistance').textContent=''
 $('navDestination').textContent='前往 '+$('target').value
}
function guidePaint(xy,acc,course=null){
 if(!nav||!selected)return
 const g=guideOf().progress(selected,xy)
 if(!g)return
 const verdict=guideOf().assess(g,acc,nav.count)
 nav.count=verdict.count
 nav.last=Date.now()
 nav.stale=false
 $('navMode').textContent=nav.demo?'模拟导航 · 8 倍速':'步行导航 · 精度 ±'+Math.ceil(acc)+' 米'
 if(verdict.state==='weak')return navProblem('定位信号弱','精度不足，已暂停路线判断')
 nav.g=g
 const p=guideOf().pointAt(nav.m,g.dist),n=g.next
 const arrived=verdict.state==='arrived'&&(!nav.demo||nav.s>=nav.m.total)
 const off=!g.on
 const frame=guideOf().framing(nav.m,g)
 nav.routeAngle=frame.angle
 showBearing()
 const movement=course??(off?null:frame.angle)
 $('guideReplan').hidden=!off||nav.demo
 mapUI.navigate({xy:g.off<12?p.xy:xy,accuracy:acc,angle:movement,demo:nav.demo,ahead:off?240:frame.ahead,dist:g.dist,measure:nav.m,follow:nav.follow})
 navSummary(arrived?0:g.remain,arrived?1:g.dist/g.total)
 if(arrived){
  nav.ended=true;navRelease()
  $('guideStop').textContent='完成'
  $('navMode').textContent=nav.demo?'模拟结束':'已停止定位'
  $('navEta').textContent='已到达'
  $('navDestination').textContent=$('target').value
  navHeader('end','到达终点附近','请按现场标识寻找入口')
  $('navPause').textContent='重播'
  navSpeak('end','已到达终点附近')
  return
 }
 if(off){
  navHeader('alert','偏离路线 '+navMeters(g.off),'已偏离规划路线，请核对附近道路',true)
  $('navEta').textContent='等待回到路线';$('navDistance').textContent=''
  $('navDestination').textContent='前往 '+$('target').value
  navSpeak('off','已偏离路线，请注意周围道路')
  if(nav.autoReroute!==false&&nav.count>=3&&Date.now()-nav.replanAt>25000)navReplan()
  return
 }
 const near=n.away<=80,action=navTurnName[n.kind]
 const text=near?(n.away<7?'即将':navMeters(n.away)+'后')+action:'直行 '+navMeters(n.away)
 const road=n.kind==='end'?$('target').value:n.road
 navHeader(near?n.kind:'straight',text,(near?(n.kind==='end'?'前方 · ':'转入 ')+(road||'校园道路'):(p.road||'沿当前道路')+' · 前方'+action)+' · 剩余 '+navMeters(g.remain))
 navSpeak(n.at+'-'+(n.away<12?0:near?1:2),text+(near&&road?'，'+road:''))
}
function guideStop(silent){
 if(!nav)return
 setNavSheet(false)
 $('geo').classList.remove('bigTurns','simulating')
 const trial=nav.demo
 navRelease()
 if(nav.voice)window.speechSynthesis?.cancel()
 guideActive=false;guideLastXY=null;guideRoute=null
 nav=null
 document.body.classList.remove('walking');$('geo').classList.remove('walk')
 $('guideBar').hidden=true;$('guideStart').hidden=false
 mapUI.navigate(null);mapUI.fit()
 if(finder&&!silent&&trial){
  const f=finder
  if(f.start)mapUI.track({xy:f.manual?f.start.xy:f.xy,accuracy:f.manual?0:f.acc},false)
  $('findTrial').focus({preventScroll:true})
 }else if(finder&&!silent){
  selected=null;routes=[];routePlan=null
  finder.start=null;finder.manual=false
  mapUI.set(null,finder.goal,[],null,false)
  $('wide').click()
  finderStatus('导航已结束 · 再次出发时重新定位')
  $('findGo').focus({preventScroll:true})
 }else if(!silent){$('navGo').focus({preventScroll:true});$('navGo').scrollIntoView({block:'center'})}
}
function navReplan(){
 if(!nav||nav.demo||!guideLastXY||nav.stale||nav.ended)return
 nav.count=0;nav.replanAt=Date.now()
 const near=guideOf().nearest(guideLastXY,80)
 const point=near&&{id:near.id,n:'路点 '+near.id,offset:Math.round(near.dist),kind:'地图选点',xy:engine.pts[near.id].slice()}
 if(!point||!engine.alternatives(point,byName($('target').value),$('avoid').checked).length){
  navHeader('alert','暂无可用路线','请靠近校园道路后重试',true);return
 }
 appendRoutePoint(point)
 nav.follow=true;nav.spoken=''
 $('origin').value=point.n
 $('origin').dispatchEvent(new Event('change'))
 if(nav&&!nav.ended)$('navMode').textContent='已按当前位置重新规划'
}
function navDemoTick(){
 const p=guideOf().pointAt(nav.m,nav.s)
 $('navSeek').value=1000*nav.s/nav.m.total
 guidePaint(p.xy,0)
}
function navPlay(){
 clearInterval(nav.timer)
 nav.paused=false;nav.ended=false
 $('navPause').textContent='暂停';$('guideStop').textContent='结束'
 navDemoTick()
 if(!nav.ended)nav.timer=setInterval(()=>{
  if(document.hidden||modal.open)return
  nav.s=Math.min(nav.m.total,nav.s+(+$('speed').value)*8/60*.25)
  navDemoTick()
 },250)
}
function navLimit(){
 const top=$('navTop').getBoundingClientRect().bottom
 return Math.max(70,Math.min($('navPrefs').scrollHeight,$('geo').clientHeight-$('navPull').offsetHeight-(window.innerHeight<530?35:top+36)))
}
function setNavSheet(open){
 if(!nav)return
 nav.settings=open
 const sheet=$('navSettings')
 $('navFoot').classList.remove('dragging')
 $('navFoot').classList.toggle('expanded',open)
 $('navShade').hidden=!open
 if(!open&&sheet.contains(document.activeElement))$('navStatsOpen').focus({preventScroll:true})
 sheet.inert=!open
 sheet.style.height=(open?navLimit():0)+'px'
 if(!open)sheet.scrollTop=0
 for(const id of ['navGear','navStatsOpen','navGrip'])$(id).setAttribute('aria-expanded',String(open))
 $('navGrip').setAttribute('aria-label',open?'下滑或点按收起导航设置':'上滑或点按展开导航设置')
}
function navLayout(){
 if(!nav)return
 $('geo').style.setProperty('--turnBottom',Math.ceil($('navTop').getBoundingClientRect().bottom+9)+'px')
 if(nav.settings&&!$('navFoot').classList.contains('dragging'))setNavSheet(true)
}
new ResizeObserver(navLayout).observe($('navTop'))
window.addEventListener('resize',navLayout)
function bindNavPanel(){
 const pull=$('navPull'),sheet=$('navSettings')
 let drag=null,blockUntil=0,start=null
 pull.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!nav)return
  blockUntil=0
  drag={id:e.pointerId,y:e.clientY,h:sheet.clientHeight,limit:navLimit(),session:nav}
 }
 pull.onpointermove=e=>{
  if(drag?.id!==e.pointerId||drag.session!==nav)return
  const dy=drag.y-e.clientY
  if(!drag.moved&&Math.abs(dy)<6)return
  drag.moved=true
  pull.setPointerCapture(e.pointerId)
  $('navFoot').classList.add('dragging')
  sheet.style.height=Math.max(0,Math.min(drag.limit,drag.h+dy))+'px'
 }
 pull.onpointerup=pull.onpointercancel=e=>{
  if(drag?.id!==e.pointerId)return
  const d=drag
  drag=null
  if(!d.moved||d.session!==nav)return
  blockUntil=performance.now()+350
  const dy=d.y-e.clientY
  setNavSheet(e.type==='pointerup'&&Math.abs(dy)>30?dy>0:nav.settings)
 }
 pull.addEventListener('click',e=>{
  if(e.detail&&performance.now()<blockUntil)e.stopPropagation()
 },true)
 sheet.addEventListener('touchstart',e=>{
  start=sheet.scrollTop<=0&&e.touches.length===1&&!e.target.closest('input')?e.touches[0].clientY:null
 },{passive:true})
 sheet.addEventListener('touchmove',e=>{
  if(start!==null&&e.touches.length===1&&e.touches[0].clientY-start>65){
   start=null
   setNavSheet(false)
  }
 },{passive:true})
 for(const id of ['navGrip','navStatsOpen','navGear'])$(id).onclick=()=>setNavSheet(!nav.settings)
 $('navShade').onclick=$('navClose').onclick=()=>setNavSheet(false)
 $('upTravel').onclick=()=>compassMode(false,true)
 $('upNorth').onclick=()=>compassMode(true,true)
 for(const id of ['autoZoom','autoReroute','largeText'])$(id).onclick=()=>{
  const on=$(id).getAttribute('aria-checked')!=='true'
  $(id).setAttribute('aria-checked',String(on))
  if(id==='autoZoom')mapUI.setAutoZoom(on)
  if(id==='autoReroute')nav.autoReroute=on
  if(id==='largeText')$('geo').classList.toggle('bigTurns',on)
 }
}
bindNavPanel()
function initNavSheet(demo){
 $('geo').classList.toggle('simulating',demo)
 $('autoReroute').hidden=demo
 $('navVoice').disabled=!window.speechSynthesis||!window.SpeechSynthesisUtterance
 $('navVoice').textContent=$('navVoice').disabled?'语音播报 · 设备不支持':'语音播报'
 for(const id of ['autoZoom','autoReroute','largeText','navVoice'])$(id).setAttribute('aria-checked',String(id.startsWith('auto')))
 setNavSheet(false)
}
function beginNav(demo){
 if(nav||!selected)return
 clearFix()
 guideActive=true;guideRoute=selected
 const session=nav={demo,follow:true,count:0,s:0,m:guideOf().measure(selected),replanAt:0,last:Date.now(),voice:false}
 mapUI.reach(null);mapUI.stopRun();mapUI.choose(0)
 $('guideStart').hidden=true;$('guideBar').hidden=false;$('guideReplan').hidden=true
 $('geo').classList.add('walk');document.body.classList.add('walking')
 $('navMode').textContent=demo?'模拟导航':'步行导航'
 $('navSim').hidden=!demo;$('guideStop').textContent='结束'
 initNavSheet(demo)
 $('navCenter').hidden=true
 $('navTop').focus({preventScroll:true})
 mapUI.fit()
 navSummary(selected.length,0)
 compassMode(false)
 $('phoneStatus').hidden=demo
 if(demo)return navPlay()
 startCompass()
 // Frame the confirmed start immediately while waiting for the watch.
 if(finder?.start&&!finder.manual)guidePaint(finder.xy,finder.acc)
 if(nav.ended)return
 navProblem('正在定位','请允许位置权限，结束导航后停止定位')
 if(!window.isSecureContext||!navigator.geolocation?.watchPosition)return navProblem('无法定位','请使用 HTTPS 或返回规划页模拟导航')
 nav.clock=setInterval(()=>{
  if(!nav.stale&&Date.now()-nav.last>20000)navProblem('定位信号中断','正在尝试恢复定位')
  else if(!nav.stale&&nav.g?.on)navSummary(nav.g.remain,nav.g.dist/nav.g.total)
 },5000)
 try{
  guideWatch=navigator.geolocation.watchPosition(pos=>{
   if(nav!==session||nav.ended)return
   if(!pos?.coords||![pos.coords.longitude,pos.coords.latitude,pos.coords.accuracy].every(Number.isFinite))return navProblem('定位数据不完整','等待新的定位结果')
   if(Number.isFinite(pos.timestamp)&&pos.timestamp<=nav.lastGps)return
   if(Number.isFinite(pos.timestamp)&&Math.abs(Date.now()-pos.timestamp)>15000)return navProblem('位置已过期','等待新的定位结果')
   const {west,north,mx,my,w,h}=DATA.raster,c=pos.coords
   const x=(c.longitude-west)*12000*mx,y=(north-c.latitude)*12000*my
   if(![x,y,c.accuracy].every(Number.isFinite)||c.accuracy<0||x<0||y<0||x>=w*mx||y>=h*my)return navProblem('超出地图范围','当前仅支持武汉大学校园路网')
   if(Number.isFinite(pos.timestamp))nav.lastGps=pos.timestamp
   guideLastXY=[x,y];guideLastAcc=c.accuracy
   const course=Number.isFinite(c.heading)&&c.heading>=0&&c.heading<360&&c.speed>=.8&&c.accuracy<=20?c.heading*Math.PI/180:null
   guidePaint(guideLastXY,guideLastAcc,course)
  },e=>{
   if(nav!==session||nav.ended)return
   if(e.code===1){nav.ended=true;navRelease();guideLastXY=null;mapUI.navigate(null);mapUI.fit()}
   navProblem(e.code===1?'未获得定位权限':'暂时无法定位',e.code===1?'请在系统或浏览器中允许定位后重新开始':'请移至室外，正在重试')
  },{enableHighAccuracy:true,maximumAge:2000,timeout:15000})
 }catch{navProblem('无法启动定位','请检查设备权限')}
}
$('navGo').onclick=$('guideStart').onclick=()=>beginNav(false)
$('navTrial').onclick=$('navDemo').onclick=()=>beginNav(true)
$('guideStop').onclick=()=>guideStop(false)
$('guideReplan').onclick=navReplan
$('navVoice').onclick=()=>{
 nav.voice=!nav.voice;nav.spoken=''
 $('navVoice').setAttribute('aria-checked',String(nav.voice))
 if(nav.voice)navSpeak('test',$('navMain').textContent)
 else speechSynthesis.cancel()
}
$('navPause').onclick=()=>{
 if(nav.ended){nav.s=0;navPlay()}
 else if(nav.paused)navPlay()
 else{nav.paused=true;clearInterval(nav.timer);$('navPause').textContent='继续'}
}
$('navSeek').oninput=()=>{
 if(nav.ended){nav.paused=true;nav.ended=false;$('navPause').textContent='继续';$('guideStop').textContent='结束'}
 nav.s=nav.m.total*+$('navSeek').value/1000;navDemoTick()
}
$('navSkip').onclick=()=>{if(!nav.ended){nav.s=Math.min(nav.m.total,nav.g.next.at+1);navDemoTick()}}
$('navSteps').onclick=()=>openSheet('步行路线','<div class="lx"><p>'+esc($('origin').value)+' → '+esc($('target').value)+'</p>'+guideOf().steps(selected).map(n=>'<p class="lxRef">'+(n.at<(nav.g?.dist||0)?'已过 · ':'')+'距起点 '+navMeters(n.at)+'　<b>'+navTurnName[n.kind]+'</b> '+esc(n.road)+'</p>').join('')+'</div>')
function navFree(){if(nav){nav.follow=false;$('navCenter').hidden=false}}
$('navOverview').onclick=()=>{setNavSheet(false);navFree();mapUI.overview();$('northLabel').textContent='全览'}
$('navCenter').onclick=()=>{nav.follow=true;$('navCenter').hidden=true;compassMode(nav.north);mapUI.resume()}
window.addEventListener('pagehide',()=>guideStop(true))
