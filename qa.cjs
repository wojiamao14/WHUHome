const fs=require('fs'),path=require('path'),{spawn}=require('child_process')
// Keep the two existing suites independent. Long headless sessions can disconnect
// near the handoff. Propagate every failure, including a premature browser exit.
const flags=process.argv.slice(2)
if(flags.every(arg=>['--native','--no-shots'].includes(arg))){
 const {spawnSync}=require('child_process')
 for(const part of ['--core','--cross']){
  console.log('Running',part,...flags)
  const result=spawnSync(process.execPath,[__filename,...flags,part],{stdio:'inherit'})
  if(result.error)throw result.error
  if(result.status!==0)process.exit(result.status||1)
 }
 process.exit(0)
}
const native=process.argv.includes('--native'),name=native?'native':'web'
const folder=fs.mkdtempSync(path.join(require('os').tmpdir(),'whu-test-'))
const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--enable-precise-memory-info','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+folder,'about:blank'],{windowsHide:true})
const pause=n=>new Promise(r=>setTimeout(r,n))
let ok=true
async function main(){
let port
for(let i=0;i<100&&!port;i++){await pause(200);try{port=fs.readFileSync(folder+'/DevToolsActivePort','utf8').split('\n')[0]}catch{}}
let tab=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page')
let ws=new WebSocket(tab.webSocketDebuggerUrl),id=0,cb={}
await new Promise(r=>ws.onopen=r)
ws.onclose=()=>{if(Object.keys(cb).length){console.error('Browser disconnected before all checks completed');process.exitCode=1}}
ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id){cb[m.id](m.result);delete cb[m.id]}if(m.method==='Runtime.exceptionThrown'){ok=false;console.log(m.params.exceptionDetails.exception?.description?.slice(0,380))}}
let send=(method,params={})=>new Promise(r=>{cb[++id]=r;ws.send(JSON.stringify({id,method,params}))})
let run=async expression=>{let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
let check=async (title,cmd)=>{let r=await run(cmd);console.log(title,JSON.stringify(r)?.slice(0,280));if(!r)ok=false}
let size=async(width,height)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:width<700,deviceScaleFactor:1});await pause(300)}
let shot=async file=>{await pause(380);if(process.argv.includes('--no-shots'))return;fs.writeFileSync('release/'+name+'-'+file+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'))}
await send('Runtime.enable');await send('Page.enable')
if(native)await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.Campus={compass:id=>window.sensorSession=id,launchLuo:(p)=>window.launchState=p,remind:(id)=>setTimeout(()=>reminderResult(id,true),5),request:(id)=>setTimeout(()=>receive(id,'','offline'),10)}"})
if(process.argv.includes('--reader')){
 await size(360,760)
 await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.Campus={cache:()=>'[]',syncTime:()=>0,request:()=>{},sectionAction:a=>window.result=a}"})
 await send('Page.navigate',{url:require('url').pathToFileURL(path.resolve('assets/index.html')).href})
 await pause(1500)
 await check('native feed', 'document.querySelector("[data-whu=contest]").click();result==="contest"')
 await check('native profile','openProfile();!!document.querySelector("#edit43")&&!document.querySelector(".newsSwitch")')
 await check('native favs','document.querySelector("[data-whu=favs]").click();result==="favs"')
 await check('native exit','document.querySelector(".whuBack").click();result==="back"')
 await check('native home notice','put("homeNotice",{u:items[0].u});openShortcut("notice");document.querySelector("dialog").innerText.includes(items[0].t.slice(0,8))&&goBack()')
 await pause(300)
 for(const key of ['planner','chat','openRights','quickSearch']){
  await check('open '+key,'window.result=null;openShortcut("'+key+'");document.querySelector("dialog").open&&goBack()')
  await pause(180)
  await check('close '+key,'window.result==="back"')
 }
 await send('Browser.close');return
}
// Exercise the actual Pages file over HTTP, with only this artifact exposed on loopback.
const rollback=flags.includes('--rollback')
const upgrade=flags.includes('--upgrade')||rollback
const privacy=flags.includes('--trip-privacy')
if(flags.includes('--artifact')||flags.includes('--feeds-live')||privacy||upgrade){
 const version=fs.readFileSync('release_info.py','utf8').match(/^VERSION = '([^']+)'/m)[1]
 let html=fs.readFileSync(native?'assets/home.html':'docs/index.html')
 if(privacy||rollback){
  const assert=require('node:assert/strict')
  const apk=require('child_process').execFileSync('python',['-c',
   "import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile('docs/Luoxu-P1.apk').read('assets/home.html'))"
  ],{maxBuffer:16*1024*1024})
  assert(apk.equals(fs.readFileSync('assets/home.html')),'APK home is stale')
  function offlineData(content){
   const start=content.indexOf('const DATA=')
   const end=content.indexOf(';const LUO="',start)
   assert(start>=0&&end>start,'offline data block missing')
   return JSON.parse(content.subarray(start+11,end).toString('utf8'))
  }
  const tables=offlineData(apk)
  assert.deepEqual(tables,offlineData(fs.readFileSync('docs/index.html')))
  for(const key of ['net','access','canopy','campus','raster','context','places','talks','signup','recognition']){
   const file=({net:'network',campus:'campus-buildings',access:'building-access'})[key]||key
   assert.deepEqual(tables[key],JSON.parse(fs.readFileSync(file+'.json','utf8')))
  }
  console.log('offline data parity',tables.places.length,tables.net.pts.length,tables.signup.rows.length,tables.talks.length)
  if(native)html=apk
 }
 const upgraded=html
 if(upgrade)html=require('node:child_process').execFileSync('git',['show','500cbbd2d9a98a8d398a607f4737c345725e1119:'+(native?'assets/home.html':'docs/index.html')],{maxBuffer:16*1024*1024})
 const baseline=html
 const server=require('node:http').createServer((req,res)=>{
  if(req.url!=='/WHUHome/'){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
  res.end(html)
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 if(privacy){
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
   const a=window.tripAudit={requests:[],reminders:0,reads:0,fixes:0,watches:0,clear:0}
   const get=Storage.prototype.getItem
   Storage.prototype.getItem=function(key){
    if(String(key).endsWith('whu.plans'))a.reads++
    return get.call(this,key)
   }
   const record=(url,options)=>a.requests.push({url:String(url),method:options?.method||'GET',body:!!options?.body,headers:!!options?.headers})
   window.fetch=(url,options)=>{record(url,options);return Promise.reject(new Error('offline audit'))}
   if(window.Campus){
    window.Campus.request=(id,url,headers,body)=>{record(url,{headers,body});setTimeout(()=>receive(id,'','offline'),10)}
    window.Campus.remind=()=>a.reminders++
   }
   Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition:yes=>{a.fixes++;a.point=yes},
    watchPosition:yes=>{a.watches++;a.follow=yes;return 19},
    clearWatch:id=>{if(id===19)a.clear++}
   }})
  })()`})
  await send('Network.enable')
  const homeURL='http://127.0.0.1:'+server.address().port
  await send('Fetch.enable',{patterns:[{urlPattern:'http*'}]})
  ws.addEventListener('message',e=>{
   const m=JSON.parse(e.data)
   if(m.method!=='Fetch.requestPaused')return
   const {requestId,request}=m.params
   if(request.method==='GET'&&[homeURL+'/WHUHome/',homeURL+'/favicon.ico'].includes(request.url)){
    send('Fetch.continueRequest',{requestId})
   }else{
    console.error('Unexpected request outside the isolated preview')
    ok=false
    send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'})
   }
  })
 }
 else if(!flags.includes('--feeds-live'))await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(navigator,'onLine',{configurable:true,value:false});window.fetch=()=>Promise.reject(new Error('offline fixture'))"})
 await size(320,640)
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/WHUHome/'})
 await pause(1100)
 if(upgrade){
  if(rollback)await send('Page.addScriptToEvaluateOnNewDocument',{source:`
   if(window.Campus){
    const count=()=>sessionStorage.setItem('alarmChanges',String(1+Number(sessionStorage.getItem('alarmChanges'))))
    Campus.remind=Campus.remindCourse=count
   }`})
  await check('2.13.0 seed existing data',`(()=>{
   const p={name:'课程留存',at:Date.now()+86400000,until:Date.now()+90000000,location:'文理教五',courseSeries:'1',id:'701',notified:true,early:15,schoolKey:'abc'}
   const seeded={'whu.plans':[p],'lx.fav':['whu:test'],'lx.proactive.v1':{notice:true,transfer:false,quiet:true},'whu.syncPrefs':{quick:false},'whu.courseTrial.v1':{unsaved:'sentinel'}}
   sessionStorage.setItem('before',JSON.stringify(seeded))
   return document.querySelector('footer').textContent.includes('2.13.0')&&Object.entries(seeded).every(([k,v])=>write(k,v))
  })()`)
  html=upgraded
  await send('Page.reload',{ignoreCache:true});await pause(1300)
  await check('update in place',`(()=>{
   $('classEntry').click();$('reminderOpen').click()
   const before=JSON.parse(sessionStorage.getItem('before'))
   return document.querySelector('footer').textContent.includes('${version}')&&document.querySelector('.remindRow').textContent.includes('提前 15 分钟')&&
    Object.entries(before).every(([k,v])=>JSON.stringify(read(k,null))===JSON.stringify(v))&&goBack()&&goBack()&&page==='lobby'
  })()`)
  if(rollback){
   await check('new format sample, original reminder unchanged',`(()=>{
    const before=JSON.parse(sessionStorage.getItem('before'))
    const newer={
     'lx.classReceipts.v1':[{id:'702',due:Date.now()-60000,at:Date.now(),condition:1,answer:'late'}],
     'lx.contestCompare.v1':true,
     'lx.shadeChecks.v1':[{at:Date.now()-600000,expected:'sun',seen:'tree'}],
     'lx.shadePairs.v1':[{date:'2026-12-21',hour:10,speed:72,error:12,rounds:[{a:160,b:60,range:[20,22]},{a:125,b:44,range:[14,17]}]}],
     'lx.building.notes.v1':[{way:104218610,to:2679,at:cn(Date.now()),what:'测试计时',timing:{out:null,walk:300,inside:null,total:300,rev:false,estimate:6}}]
    }
    sessionStorage.setItem('expected',JSON.stringify({...before,...newer}))
    return Object.entries(newer).every(([k,v])=>write(k,v))
   })()`)
   for(const [tag,file,expectedVersion,hasReminders] of [['fallback',baseline,'2.13.0',false],['restore',upgraded,version,true]]){
    html=file
    await send('Page.reload',{ignoreCache:true})
    await pause(1300)
    await check(tag+' version, courses, local state, no new alarms',`(()=>{
     const expected=JSON.parse(sessionStorage.getItem('expected'))
     const intact=()=>Object.entries(expected).every(([k,v])=>JSON.stringify(read(k,null))===JSON.stringify(v))
     if(!document.querySelector('footer').textContent.includes('${expectedVersion}')||!!$('reminderOpen')!==${hasReminders}||!intact())return false
     openClasses(expected['whu.plans'][0].at)
     if(!$('classAgenda').textContent.includes('课程留存'))return false
     if($('reminderOpen')){
      $('reminderOpen').click()
      if(!$('reminderPane').textContent.includes('提前 15 分钟')||!goBack())return false
     }
     return goBack()&&page==='lobby'&&intact()&&!sessionStorage.getItem('alarmChanges')
    })()`)
   }
  }
  server.close();await send('Browser.close');return
 }
 await check('release footer',`document.querySelector('footer').textContent.includes('${version}')&&page==='lobby'`)
 if(privacy){
  await check('real artifact and fresh local state',`native===${native}&&nowPlans().length===0&&!tripAudit.fixes`)
  await check('question before calendar consent',`(()=>{
   const base=Date.parse('2027-06-21T10:00:00+08:00')
   Date.now=()=>base
   window.fakeDay=[{id:'class-1',at:base-3600000,until:base,name:'COURSE-CANARY-1',placeId:4838},
    {id:'class-2',at:base+40*60000,name:'COURSE-CANARY-2',placeId:3291}]
   write('whu.plans',fakeDay)
   $('askHub').click()
   $('adviceText').value='下节课前还有40分钟，想吃饭15分钟 Q-CANARY'
   const before=tripAudit.reads
   $('adviceAsk').click()
   return !!$('adviceConsent')&&tripAudit.reads===before&&!$('advicePlans').checked&&!tripAudit.fixes
  })()`)
  await check('cancel preserves both classes',`(()=>{
   $('adviceConsent').click()
   document.querySelector('.adviceCard').click()
   $('gapSave').click();$('gapCancel').click()
   return JSON.stringify(nowPlans())===JSON.stringify(fakeDay)&&!!$('gapSave')&&!tripAudit.fixes
  })()`)
  await check('failure to write preserves the original day',`(()=>{
   $('gapSave').click()
   const original=Storage.prototype.setItem
   try{
    Storage.prototype.setItem=function(key,value){
     if(String(key).endsWith('whu.plans'))throw new DOMException('fixture','QuotaExceededError')
     return original.call(this,key,value)
    }
    $('gapCommit').click()
    return $('gapStatus').textContent.includes('未能保存')&&JSON.stringify(nowPlans())===JSON.stringify(fakeDay)&&!tripAudit.reminders
   }finally{Storage.prototype.setItem=original}
  })()`)
  await check('retry once with public stop IDs, no copied questions or course titles',`(()=>{
   $('gapCommit').click()
   const saved=nowPlans().find(x=>x.gapTrip)
   const g=saved?.gapTrip
   return nowPlans().length===3&&g?.from===4838&&g.stop===3997&&g.to===3291&&g.anchor.id==='class-2'&&
    !/CANARY|latitude|longitude|coords|path/.test(JSON.stringify(saved))&&!saved.notified&&!tripAudit.reminders
  })()`)
  await check('delete only the selected stop',`$('gapRemove').click();$('gapRemoveConfirm').click();JSON.stringify(nowPlans())===JSON.stringify(fakeDay)&&!tripAudit.reminders`)
  await check('new question starts without previous consent',`$('askHub').click();!$('advicePlans').checked&&!$('adviceText').value&&goBack()&&!tripAudit.fixes`)
  await check('late one-shot callback ignored',`(()=>{
   $('sense').click()
   const {mx,my,west,north}=DATA.raster,[x,y]=engine.pts[900]
   window.mockPoint={coords:{longitude:west+(x+2)/mx/12000,latitude:north-y/my/12000,accuracy:9}}
   const previous=tripAudit.point
   home();previous(mockPoint)
   return !fixPoint&&!finder&&page==='lobby'
  })()`)
  await check('start preview without saving location',`(()=>{
   $('sense').click();tripAudit.point(mockPoint)
   chooseDestination(places.find(p=>p.id===4838))
   return finder.start.id===900&&selected.path[0]===900&&!guideActive&&!tripAudit.watches
  })()`)
  await check('stop tracking on exit and ignore late callback',`(()=>{
   $('findGo').click()
   if(!guideActive||!tripAudit.watches)return false
   const callback=tripAudit.follow
   callback(mockPoint);home();callback(mockPoint)
   return !guideActive&&!finder&&!fixPoint&&tripAudit.clear===tripAudit.watches
  })()`)
  await run('updateWeather(false);true')
  await pause(350)
  await check('only public feed and fixed campus weather requests',`(()=>{
   const list=tripAudit.requests
   return list.some(r=>r.url===WEATHER)&&list.every(r=>[WEATHER,DATA.noticeFeed].includes(r.url)&&r.method==='GET'&&!r.body&&!r.headers)
  })()`)
  await check('no question, position or route history persisted by these previews',`(()=>{
   const raw=JSON.stringify(localStorage)
   const c=mockPoint.coords
   return !raw.includes('Q-CANARY')&&!raw.includes('路点 900')&&!raw.includes(c.latitude.toFixed(6))&&!raw.includes(c.longitude.toFixed(6))&&
    !raw.includes(String(c.latitude))&&!raw.includes(String(c.longitude))&&!read('home.route',null)&&!tripAudit.reminders
  })()`)
  await send('Page.reload');await pause(1300)
  await check('real reload preserves only original calendar',`$('askHub').click();!$('advicePlans').checked&&!$('adviceText').value&&!tripAudit.fixes&&!tripAudit.watches&&!read('home.route',null)&&nowPlans().map(x=>x.name).join()==='COURSE-CANARY-1,COURSE-CANARY-2'`)
  server.close();await send('Browser.close');return
 }
 if(flags.includes('--feeds-live')){
  await run('$("lx-races").click();true')
  for(let i=0;i<60&&await run('!homeFeed.length||$("cwSync").disabled');i++)await pause(250)
  await check('online notice index',`homeFeed.length>0&&revisions.current().length>=homeFeed.length`)
  await check('catalogue applied',`read('lx.latest',null)?.catalogue?.length===237&&$('lxList').children.length===237`)
  await check('no inferred withdrawals',`!revisions.list().some(x=>x.type==='notice'&&/日期 · 未注明/.test(x.after))`)
  console.log('public feed counts',await run(`(()=>{
   const f=read('lx.latest',null)
   return {news:homeFeed.length,withText:revisions.current().filter(x=>homeFeed.some(y=>y.u===x.u)&&x.body).length,at:f?.at,checked:f?.checked,total:f?.total}
  })()`))
  server.close();await send('Browser.close');return
 }
 if(!native)await check('standalone keys isolated',`(()=>{
  localStorage.setItem('whu.plans',JSON.stringify([{at:9999999999999}]))
  return !nowPlans().length&&write('lx.walkPrefs.v1',{detour:10,effort:5})&&!localStorage.getItem('lx.walkPrefs.v1')&&!!localStorage.getItem('whuhome.web.lx.walkPrefs.v1')
 })()`)
 await check('map, land cover, elevation, building, canopy and weather credits',`(()=>{
  $('source').click()
  const box=$('content'),future=$('cfSource').closest('details')
  const text=box.innerText,source=future.textContent
  const linked=(el,href)=>Array.from(el.querySelectorAll('a')).some(a=>a.href===href)
  const ok=modal.open&&linked(box,'https://www.openstreetmap.org/copyright')&&
   ['OpenStreetMap contributors','ODbL 1.0','ESA WorldCover project 2021','Copernicus WorldDEM-30','DLR e.V.','Airbus Defence and Space'].every(s=>text.includes(s))&&
   ['Wanben Wu','CNBH-10m','Meta','WRI','Maxar','Open-Meteo','CC BY 4.0'].every(s=>source.includes(s))&&
   linked(future,'https://doi.org/10.5281/zenodo.7064268')&&linked(future,'https://registry.opendata.aws/dataforgood-fb-forests/')&&
   linked(future,'https://creativecommons.org/licenses/by/4.0/')&&linked(future,'https://open-meteo.com/')
  modal.close()
  return ok
 })()`)
 await check('assistant mute then erase',`(()=>{
  $('openInbox').click();$('messageTabs').lastElementChild.click()
  if(!$('assist-transfer')||$('assist-transfer').checked)return false
  $('assist-transfer').click();$('assist-transfer').click();$('assistErase').click()
  return !read('lx.proactive.v1',null)&&!read('lx.proactive.log.v1',null)&&goBack()&&page==='lobby'
 })()`)
 await pause(250)
 await check('published reminder editor',`$('classEntry').click();$('reminderOpen').click();!$('reminderPane').hidden&&$('remindApply').disabled&&document.body.scrollWidth<=320&&goBack()&&goBack()&&page==='lobby'`)
 await pause(250)
 await check('published course simulator',`(()=>{
  $('classEntry').click();$('trialOpen').click();$('trDemo').click()
  const risk=$('trialPane').innerText.includes('8 次预计赶不上')
  document.querySelector('[data-side=B]').click()
  return risk&&$('trialPane').innerText.includes('预计余 7 分钟')&&goBack()&&goBack()&&
   page==='lobby'&&!nowPlans().length&&!read('whu.courseTrial.v1',null)
 })()`)
 await check('published building page',`$('buildingEntry').click();page==='buildingPage'&&$('bFirst').options.length===67&&goBack()&&page==='lobby'`)
 await pause(250)
 await check('save local preference',`(()=>{
  $('openFuture').click();$('cfPrefs').click()
  $('shadeLimit').value='20';$('slopeWeight').value='30';$('walkForm').requestSubmit()
  return !modal.open&&walkPrefs.detour===20
 })()`)
 await send('Page.reload');await pause(1100)
 await check('preferences restored after reload',`walkPrefs.detour===20&&walkPrefs.effort===30&&!nowPlans().length`)
 await check('midnight course fixture',`(()=>{
  const at=Date.parse(cn(Date.now()+2*86400000).slice(0,10)+'T00:03:00+08:00')
  const p={name:'跨日课程与教学楼长名称排版验收'.repeat(3),courseSeries:'qa',id:'qa1',at,until:at+3600000,placeId:byName('万林艺术博物馆').id,location:'万林'}
  write('whu.plans',[p]);openClasses(at);document.querySelector('.classDeparture').click()
  $('cfApply').click()
  return !$('cfLeave').hidden&&$('cfDate').value===cn(at-86400000).slice(0,10)&&$('cfTime').textContent.includes('23:')&&!guideActive
 })()`)
 for(const [w,h] of [[320,640],[390,844],[740,360]]){
  await size(w,h)
  await run('$("cfLeave").scrollIntoView({block:"center"});true')
  await check('release layout '+w,`(()=>{
   const fit=id=>$(id).scrollWidth<=$(id).clientWidth+1
   return document.documentElement.scrollWidth<=innerWidth&&['cfLeave','cfLive','cfApply','cfPace','campForecast'].every(fit)
  })()`)
  await shot('release-'+w)
  for(const button of ['cfPrefs','cfAlong','cfRecords','cfChecks']){
   await check(button+' layout '+w,`(()=>{
    $('${button}').click()
    const result=modal.open&&modal.scrollWidth<=modal.clientWidth+1&&modal.getBoundingClientRect().height<=innerHeight
    goBack();return result&&!modal.open
   })()`)
  }
 }

 await check('course return intact',`goBack()&&page==='classesPage'&&nowPlans().length===1`)
 server.close()
 await send('Browser.close');return
}
await size(390,884)
if(flags.includes('--pages')){
 const version=fs.readFileSync('release_info.py','utf8').match(/^VERSION = '([^']+)'/m)[1]
 const url='https://wojiamao14.github.io/WHUHome/?v='+version
 await send('Page.navigate',{url})
 let ready=false
 for(let i=0;i<160;i++){
  await pause(250)
  try{
   ready=await run(`location.href==='${url}'&&document.readyState!=='loading'&&typeof nowPlans==='function'&&document.querySelector('footer')?.textContent.includes('whuhome　${version}　')`)
   if(ready)break
  }catch{} // The tab's JS context is replaced on navigation.
 }
 if(!ready)throw Error('Cannot confirm Pages startup for '+version)
 console.log('Pages ready',url)
 await check('isolated storage', "localStorage.setItem('whu.plans',JSON.stringify([{at:9999999999999}]));nowPlans().length===0")
}else{
 await send('Page.navigate',{url:require('url').pathToFileURL(path.resolve(native?'assets/home.html':'release/WHUHome.html')).href})
 await pause(1000)
}
await check('lobby','[$("hello").textContent,document.body.scrollWidth,native]')
if(flags.includes('--jian-resume')){
 await size(320,740)
 await check('24 candidates, manual corrections survive repeated source input and a fresh parse',`(()=>{
  window.oldClock=Date.now
  window.jnTime=(v,day='2030-04-10')=>LuoJian.time(day+'T'+v)
  window.mockNow=jnTime('08:00');Date.now=()=>mockNow
  $('openJian').click()
  const source=$('jianSource')
  window.originalNote=Array.from({length:24},(_,i)=>'2030年4月'+(10+Math.floor(i/2))+'日 '+(i%2?'16:00-16:45':'09:50-11:00')+' 信部一教讲座 PRIVATE_SAMPLE'+i).join('。')
  source.value=originalNote;source.oninput();$('jianParse').click()
  const card=$('jianRows').children[17],field=card.querySelector('.jnTitle')
  field.value='保留手动标题';field.oninput()
  card.querySelector('select').value='3291';card.querySelector('select').onchange()
  card.querySelector('input').click()
  for(let i=0;i<15;i++){source.value+='字';source.oninput()}
  source.value='2030年4月24日 19:00 签到。';source.oninput();$('jianParse').click()
  if($('jnRestore').hidden||$('jianRows').children.length!==1)return false
  $('jnRestore').click()
  const back=$('jianRows').children[17]
  return back.querySelector('.jnTitle').value==='保留手动标题'&&back.querySelector('select').value==='3291'&&back.querySelector('input').checked&&source.value===originalNote&&$('jnDate').value==='2030-04-18'&&!nowPlans().length
 })()`)
 await check('undo the previous batch without discarding next draft',`(()=>{
  $('jianSave').click()
  if(nowPlans().length!==1||$('jianUndo').hidden)return false
  $('jianSource').value='2030年4月22日 13:30 报名截止。'
  $('jianSource').oninput();$('jianParse').click()
  const current=document.querySelector('.jnTitle')
  current.value='新草稿';current.oninput()
  document.querySelector('#jianRows input').click()
  $('jianUndo').click()
  return !nowPlans().length&&current.value==='新草稿'&&current.isConnected&&document.querySelector('#jianRows input').checked&&$('jianUndo').hidden&&goBack()&&$('jnRestore').hidden&&!JSON.stringify(localStorage).includes('PRIVATE_SAMPLE')
 })()`)
 await check('day clipping and refresh when calendar changes on the map',`(()=>{
  const day=jnTime('00:00')
  window.formalFresh=[{id:'night',name:'昨天的晚班',at:day-3600000,until:day+900000},{id:'ended',name:'午夜已结束',at:day-1800000,until:day},{id:'a',name:'前一节',at:jnTime('08:00'),until:jnTime('09:35'),placeId:3291},{id:'b',name:'下一节',at:jnTime('11:15'),until:jnTime('12:00'),placeId:3291}]
  write('whu.plans',formalFresh)
  $('openJian').click()
  $('jianSource').value='2030年4月10日 09:50-11:00 信部一教讲座。'
  $('jianParse').click();document.querySelector('#jianRows input').click()
  const before=$('jnLine').innerText
  if(!before.includes('54 分钟')||before.includes('午夜已结束')||!before.includes('00:00 至 00:15'))return false
  document.querySelector('#jnLine button.jnLeg').click()
  if(page!=='geo')return false
  write('whu.plans',formalFresh.concat({id:'new',name:'新加的课',at:jnTime('10:15'),until:jnTime('10:30')}))
  if(!goBack()||page!=='jianPage')return false
  return $('jnLine').innerText.includes('新加的课')&&$('jnLine').innerText.includes('时段冲突')&&document.querySelector('#jianRows input').checked&&$('jianHint').innerText.includes('重新彩排')&&nowPlans().length===5
 })()`)
 await check('elapsed minutes reduce participation, waking expires past candidates',`(()=>{
  write('whu.plans',formalFresh);mockNow=jnTime('09:46')+1000
  onWaking()
  if(!$('jnLine').innerText.includes('42 分钟')||!$('jnLine').innerText.includes('10:10'))return false
  mockNow=jnTime('09:50')
  onWaking()
  return $('jnDay').hidden&&$('jianSave').disabled&&document.querySelector('#jianRows input').disabled&&nowPlans().length===4&&goBack()
 })()`)
 await check('elapsed lunch stops cannot reuse the old return plan',`(()=>{
  mockNow=jnTime('14:55')
  write('whu.plans',[{id:'a',name:'自习',at:jnTime('14:00'),until:jnTime('15:00'),placeId:byName('武汉大学图书馆').id}])
  $('openJian').click();$('jianSource').value='2030年4月10日 15:45-16:30 文理教五讲座。';$('jianParse').click()
  const d=document.querySelector('.jnBetween');d.open=true;d.querySelectorAll('.jnOptions button')[1].click()
  const back=d.querySelectorAll('.jnPreviewLeg')[1]
  mockNow=jnTime('15:18')
  back.click()
  const refreshed=document.querySelector('.jnBetween')
  Date.now=oldClock
  return page==='jianPage'&&refreshed.open&&!refreshed.querySelector('.jnPreviewLeg')&&refreshed.innerText.includes('不足')&&nowPlans().length===1&&goBack()
 })()`)
 await check('published demo works without a stored schedule',`(()=>{
  write('whu.plans',[])
  $('openJian').click()
  $('jianSource').value='2030年4月10日 14:00-15:00 总图讲座。2030年4月10日 15:45-16:30 文理教五答辩。'
  $('jianParse').click()
  document.querySelectorAll('#jianRows .jnChoose input').forEach(i=>i.click())
  const d=document.querySelector('.jnBetween')
  d.open=true;d.querySelectorAll('.jnOptions button')[1].click()
  return d.innerText.includes('最多 29 分钟')&&!nowPlans().length&&goBack()
 })()`)
 if(!flags.includes('--pages')){
  await check('store only explicit plan, never unsaved text',`(()=>{
   $('openJian').click();$('jianDemo').click()
   document.querySelector('#jianRows .jnChoose input').click()
   $('jianSave').click()
   $('jianSource').value='DO_NOT_PERSIST_RAW_DRAFT 2030年5月4日 08:00 签到'
   $('jianSource').oninput();$('jianParse').click()
   return nowPlans().length===1&&$('jianRows').children.length===1&&!JSON.stringify(localStorage).includes('DO_NOT_PERSIST_RAW_DRAFT')
  })()`)
  await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.testReload=true;Object.defineProperty(navigator,'onLine',{configurable:true,value:false});window.fetch=()=>Promise.reject(Error('offline fixture'))"})
  await send('Page.reload')
  for(let i=0;i<80;i++){
   await pause(150)
   try{if(await run("window.testReload&&document.readyState==='complete'&&window.whuHomeReady===true"))break}catch{}
  }
  await check('offline reopen keeps calendar, no draft or obsolete undo',`(()=>{
   if(!window.testReload||navigator.onLine||nowPlans().length!==1||!nowPlans()[0].jian||page!=='lobby')return false
   $('openJian').click()
   return !$('jianSource').value&&$('jnRestore').hidden&&$('jianUndo').hidden&&!$('jianRows').children.length&&!campusAI.ready&&goBack()
  })()`)
 }
 await send('Browser.close');return
}
if(flags.includes('--jian-legs')){
 await size(320,740)
 await check('meal fits two real legs, separate return and deadline',`(()=>{
  window.dayTime=t=>LuoJian.time('2027-12-21T'+t)
  window.runGap=(from,text)=>{
   write('whu.plans',[{id:'a',name:'前一项',placeId:byName(from).id,at:dayTime('14:00'),until:dayTime('15:00')}])
   $('jianSource').value=text;$('jianParse').click()
   const detail=document.querySelector('.jnBetween');detail.open=true
   detail.scrollIntoView();return detail
  }
  $('openJian').click()
  const d=runGap('武汉大学图书馆','2027年12月21日 15:45-17:00 文理教五讲座。')
  d.querySelectorAll('.jnOptions button')[1].click()
  return d.innerText.includes('最晚')&&d.innerText.includes('最多')&&d.querySelectorAll('.jnPreviewLeg').length>=2&&document.body.scrollWidth<=320&&nowPlans().length===1
 })()`)
 await shot('jian-meal')
 await check('change departure, recalculate both legs and remove stale results during drag',`(()=>{
  const d=document.querySelector('.jnBetween'),slider=d.querySelector('input[type=range]')
  if(!slider||slider.closest('div').hidden||slider.max!=='35')return false
  const old=d.offsetHeight
  slider.value=10;slider.oninput()
  if(d.offsetHeight!==old||getComputedStyle(d.querySelector('.jnPreviewLeg')).visibility!=='hidden')return false
  slider.onchange()
  if(!d.innerText.includes('15:10 出发')||d.querySelector('.jnPreviewLeg')||!d.innerText.includes('不足 20'))return false
  slider.value=5;slider.oninput();slider.onchange()
  return d.innerText.includes('最多 24 分钟')&&d.innerText.includes('15:33')&&document.body.scrollWidth<=320
 })()`)
 await check('preview both paths without losing the stop',`(()=>{
  const detail=document.querySelector('.jnBetween'),links=detail.querySelectorAll('.jnPreviewLeg')
  let stop=''
  for(const i of [0,1]){
   links[i].click()
   if(page!=='geo')return false
   if(i===0)stop=$('target').value
   else if($('origin').value!==stop||!$('target').value.includes('文理'))return false
   if(!goBack()||page!=='jianPage'||!detail.open||detail.querySelector('input[type=range]').value!=='5')return false
  }
  const slider=detail.querySelector('input[type=range]')
  slider.value='0';slider.onchange()
  detail.querySelectorAll('.jnOptions button')[2].click()
  return detail.innerText.includes('25 分钟')&&nowPlans().length===1
 })()`)
 await check('clear sky estimate, no forecast, real map return and stale guard',`(()=>{
  hourlyWeather=null
  const d=runGap('梅园食堂','2027年12月21日 16:00-17:00 万林艺术博物馆讲座。')
  d.querySelector('.jnOptions button').click()
  if(!d.innerText.includes('仅按晴天')||!d.innerText.includes('少晒'))return false
  const link=d.querySelector('.jnPreviewLeg')
  link.click()
  if(page!=='geo'||currentMode!==1||!goBack()||page!=='jianPage'||!d.open)return false
  write('whu.plans',[])
  link.click()
  return page==='jianPage'&&d.innerText.includes('重新彩排')&&!nowPlans().length&&goBack()
 })()`)
 await send('Browser.close');return
}
if(flags.includes('--share-text')){
 await size(320,740)
 if(!native){
  await check('web has no native handoff surface',`!window.receiveJianShare&&!document.querySelector('.jnShare')`)
 }else{
  await check('offer on landing, text only, no automatic parse or request',`(()=>{
   window.testText='2030年3月3日 12:00 截止报名 <img src=x> https://example.invalid/ SHARE_PRIVATE'
   window.sent=0;Campus.request=()=>sent++
   window.share=(text)=>{Campus.takeSharedText=()=>text;receiveJianShare()}
   share(testText)
   const panel=document.querySelector('#lobby .jnShare')
   if(panel.hidden||panel.querySelector('img,a')||!panel.innerText.includes('SHARE_PRIVATE')||page!=='lobby'||$('jianSource').value||sent)return false
   share(testText);share('第二条不得替换')
   panel.querySelector('button').click()
   return page==='jianPage'&&$('jianSource').value===testText&&!$('jianRows').children.length&&!nowPlans().length&&document.body.scrollWidth<=320
  })()`)
  await check('edited draft preserved across duplicate and late offers',`(()=>{
   $('jianParse').click()
   const title=document.querySelector('.jnTitle')
   title.value='已经修改';title.oninput()
   share(testText);share('新的分享文本')
   const panel=document.querySelector('#jianPage .jnShare')
   if(panel.hidden||title.value!=='已经修改')return false
   panel.querySelector('button').click()
   if($('jianSource').value!==testText||!panel.innerText.includes('舍弃当前草稿'))return false
   panel.querySelectorAll('button')[1].click()
   return panel.hidden&&title.value==='已经修改'&&!sent&&goBack()&&!$('jianSource').value
  })()`)
  await check('long, empty, active dialog, accept and clear',`(()=>{
   share('字'.repeat(6001));share('')
   if(!document.querySelector('#lobby .jnShare').hidden)return false
   $('askHub').click();share(testText)
   if(!modal.open||page!=='lobby'||!goBack())return false
   document.querySelector('#lobby .jnShare button').click()
   share('修改后的文本')
   const take=document.querySelector('#jianPage .jnShare button')
   take.click();take.click()
   return $('jianSource').value==='修改后的文本'&&goBack()&&!$('jianSource').value&&!document.body.innerText.includes('SHARE_PRIVATE')&&!JSON.stringify(localStorage).includes('SHARE_PRIVATE')&&!sent&&!nowPlans().length
  })()`)
 }
 await send('Browser.close');return
}
if(flags.includes('--jian-watch')){
 await size(320,740)
 // Pages refreshes asynchronously. Let the live index land before installing the isolated fixture.
 if(flags.includes('--pages')){
  for(let i=0;i<100&&!await run('assistantFetchedAt>0');i++)await pause(200)
  if(!await run('assistantFetchedAt>0&&homeFeed.length>0'))throw Error('Public feed did not finish before the notice comparison fixture')
  console.log('Live notices before isolated test',await run('homeFeed.length'))
 }
 await check('private paste never linked, public binding opt-in',`(()=>{
  DATA.notices.length=0
  window.publicFixture={t:'2030春季演示答辩',d:cn(Date.now()).slice(0,10),s:'隔离测试',body:'2030年3月3日10:00-11:00 文理教五答辩。',u:'https://www.whu.edu.cn/isolated-test'}
  homeFeed=[publicFixture]
  $('openJian').click()
  $('jianSource').value=publicFixture.body;$('jianParse').click()
  if(!document.querySelector('.jnOptIn').hidden)return false
  $('jianSource').value='';$('jianSource').oninput();$('jianPick').click()
  $('jianChoices').firstChild.click()
  const track=document.querySelector('.jnOptIn input')
  if(!track||track.checked||track.parentNode.hidden)return false
  track.click();$('jianSave').click()
  const original=nowPlans()[0]
  return original?.jianWatch?.u===publicFixture.u&&!JSON.stringify(original).includes(publicFixture.body)&&goBack()
 })()`)
 await check('one inbox row, no silent change',`(()=>{
  homeFeed=[{...publicFixture,body:'2030年3月4日 15:00-16:00 信部一教答辩。'}]
  $('openInbox').click()
  const rows=document.querySelectorAll('.messageRow.notice')
  if(rows.length!==1||!rows[0].innerText.includes('核对通知变更'))return false
  rows[0].click()
  const text=$('jnChanges').innerText
  document.querySelector('.jnApply').click()
  return nowPlans()[0].placeId===3291&&text.includes('2030-03-04')&&text.includes('2030-03-03')&&modal.scrollWidth<=modal.clientWidth+2
 })()`)
 await shot('notice-diff')
 await check('replacement feed cannot silently apply a stale suggestion',`(()=>{
  const changed=homeFeed
  homeFeed=[];messageCenter.refresh()
  document.querySelector('.jnApply').click()
  if(!modal.open||!$('jnChanges').innerText.includes('重新核对')||nowPlans()[0].placeId!==3291)return false
  goBack();homeFeed=changed;messageCenter.refresh()
  document.querySelector('.messageRow.notice').click()
  document.querySelector('.jnApply').click()
  return nowPlans().length===1&&nowPlans()[0].placeId===3291
 })()`)
 await check('late change and explicit conflict confirmation',`(()=>{
  const id=nowPlans()[0].id,at=LuoJian.time('2030-03-04T15:00')
  write('whu.plans',[...nowPlans(),{id:'busy',name:'预排课',at,until:at+3600000}])
  document.querySelector('.jnApply').click()
  if(!modal.open||!$('jnChanges').innerText.includes('重新核对')||nowPlans()[0].placeId!==3291)return false
  goBack();document.querySelector('.messageRow.notice').click()
  const apply=document.querySelector('.jnApply')
  if(!$('jnChanges').innerText.includes('预排课'))return false
  apply.click()
  if(!apply.innerText.includes('冲突'))return false
  apply.click()
  const p=nowPlans().find(p=>p.id===id)
  return !modal.open&&p.placeId===2679&&p.at===at&&p.early===-1&&nowPlans().length===2&&!$('messageList').innerText.includes('核对通知变更')
 })()`)
 await check('missing, cancellation, unlink keeps user plan',`(()=>{
  homeFeed=[];messageCenter.refresh()
  if(nowPlans().length!==2||$('messageList').innerText.includes('核对通知变更'))return false
  homeFeed=[{...publicFixture,body:'本次答辩取消。'}];messageCenter.refresh()
  document.querySelector('.messageRow.notice').click()
  if(document.querySelector('.jnApply')||!$('jnChanges').innerText.includes('取消'))return false
  const b=document.querySelector('.jnDetach')
  b.click();b.click()
  return nowPlans().length===2&&nowPlans().every(p=>!p.jianWatch)&&goBack()&&page==='lobby'
 })()`)
 await check('unlink even when source is missing',`(()=>{
  homeFeed=[publicFixture]
  $('openJian').click();$('jianPick').click();$('jianChoices').firstChild.click()
  document.querySelector('.jnOptIn input').click();$('jianSave').click()
  if($('jnLinks').hidden||nowPlans().length!==3)return false
  homeFeed=[];$('jnLinks').click()
  const b=document.querySelector('#jnChanges article button')
  b.click();b.click()
  return !modal.open&&$('jnLinks').hidden&&!nowPlans().some(p=>p.jianWatch)&&nowPlans().length===3&&goBack()
 })()`)
 await send('Browser.close');return
}
if(flags.includes('--prep')){
 await size(320,740)
 await check('deadline rehearsal with a real campus crossing',`(()=>{
  window.actualClock=Date.now
  const t=x=>LuoJian.time('2027-06-21T'+x)
  Date.now=()=>t('08:00')
  window.agenda=[{name:'上午课',at:t('08:00'),until:t('09:00'),placeId:3291},{name:'下一节',at:t('10:00'),until:t('11:00'),placeId:2679}]
  window.savedTask={id:4,name:'独立任务',cost:30,done:0}
  write('study.v1',{tasks:[savedTask],log:[],timer:null})
  write('whu.plans',agenda)
  $('openJian').click()
  $('jianSource').value='2027年6月21日 10:00 报名截止。'
  $('jianParse').click()
  document.querySelector('.jnPrep').click()
  $('prepMinutes').value=60
  $('prepForm').requestSubmit()
  const text=$('prepBlocks').innerText
  return text.includes('09:03')&&text.includes('09:37')&&$('prepNote').innerText.includes('还差 26')&&studyBridge.load().tasks.length===1&&document.body.scrollWidth<=320&&modal.scrollWidth<=modal.clientWidth+2
 })()`)
 await shot('prep')
 await check('uncheck, stale plan protection, save and undo',`(()=>{
  const box=$('prepBlocks').querySelector('input')
  box.click()
  if(!$('prepAdd').hidden)return false
  box.click()
  write('whu.plans',[])
  $('prepAdd').click()
  if(studyBridge.load().tasks.length!==1||!$('prepNote').innerText.includes('重新查找'))return false
  write('whu.plans',agenda)
  $('prepForm').requestSubmit();$('prepAdd').click()
  const [t,p]=studyBridge.load().tasks
  if(t.id!==4||p?.cost!==34||p?.source.kind!=='jian')return false
  $('prepForm').requestSubmit()
  if(!$('prepAdd').hidden||!$('prepNote').innerText.includes('已有 34'))return false
  $('prepUndo').click()
  return JSON.stringify(studyBridge.load().tasks)===JSON.stringify([savedTask])
 })()`)
 await check('preserve completed preparation, calendar and return',`(()=>{
  $('prepForm').requestSubmit();$('prepAdd').click()
  const s=studyBridge.load();s.tasks[1].done=Date.now()
  write('study.v1',s)
  $('prepUndo').click()
  if(!$('prepNote').innerText.includes('保留')||!studyBridge.load().tasks[1].done)return false
  if(!goBack()||page!=='jianPage'||!goBack()||page!=='lobby')return false
  studyBridge.enter('tasks','jian')
  Date.now=actualClock
  return $('studyPane').innerText.includes('建议准备时段')&&$('studyPane').innerText.includes('09:03')&&JSON.stringify(nowPlans())===JSON.stringify(agenda)&&goBack()
 })()`)
 await send('Browser.close');return
}
if(flags.includes('--rehearse')){
 await size(320,740)
 await check('two way, comparison and no writes',`(()=>{
  const t=x=>LuoJian.time('2027-06-21T'+x)
  window.formalDay=[{name:'上午课',courseSeries:'a',id:'a',at:t('08:00'),until:t('09:35'),placeId:3291},{name:'午前课',courseSeries:'b',id:'b',at:t('11:15'),until:t('12:00'),placeId:3291}]
  write('whu.plans',formalDay)
  $('openJian').click()
  $('jianSource').value='2027年6月21日 09:50-11:00 信部一教讲座。2027年6月21日 09:50-11:00 文理教五答辩。2027年6月22日 09:50 报名截止。'
  $('jianParse').click()
  $('jnDay').scrollIntoView()
  const text=$('jnLine').innerText
  return text.includes('09:58')&&text.includes('10:52')&&text.includes('54 分钟')&&$('jnDiff').innerText.includes('多 16 分钟')&&document.body.scrollWidth<=320&&JSON.stringify(nowPlans())===JSON.stringify(formalDay)
 })()`)
 await shot('rehearse')
 await check('preview both legs then return with draft',`(()=>{
  document.querySelector('#jianRows input').click()
  for(const i of [0,1]){
   const before=scrollY,b=document.querySelectorAll('#jnLine button.jnLeg')[i]
   b.click()
   if(page!=='geo'||!$('origin').value.includes(i?'信息':'文理')||!$('target').value.includes(i?'文理':'信息')||!goBack()||page!=='jianPage'||!document.querySelector('#jianRows input').checked||Math.abs(scrollY-before)>2)return false
  }
  return !$('jnDay').hidden&&$('jianSource').value.includes('信部')&&!localStorage.getItem('home.route')&&nowPlans().length===2
 })()`)
 await check('alternative, edits and dates',`(()=>{
  document.querySelectorAll('#jnDiff .jnChoice')[1].querySelector('button').click()
  const checks=document.querySelectorAll('#jianRows .jnChoose input[type=checkbox]')
  if(checks[0].checked||!checks[1].checked||!$('jnLine').innerText.includes('可全程'))return false
  const title=document.querySelectorAll('#jianRows .jnTitle')[0]
  title.value='答辩';title.oninput()
  if($('jnCompare').hidden)return false
  checks[0].click()
  if(!checks[0].checked||checks[1].checked||$('jnCompare').hidden)return false
  checks[1].click()
  const field=document.querySelectorAll('#jianRows select')[1]
  field.value='';field.onchange()
  if(!$('jnLine').innerText.includes('确定两处地点'))return false
  $('jnDate').value='2027-06-22';$('jnDate').onchange()
  if(!$('jnLine').innerText.includes('仅记时间')||$('jnLine').innerText.includes('上午课'))return false
  $('jianSave').click()
  if(nowPlans().length!==3||!$('jnDay').hidden||!nowPlans().some(x=>x.jian&&x.name==='答辩'))return false
  $('jianUndo').click()
  return JSON.stringify(nowPlans())===JSON.stringify(formalDay)&&goBack()&&!$('jnLine').textContent
 })()`)
 await check('dense schedule, candidate cap, rapid changes, reset and external edit protection',`(()=>{
  $('openJian').click()
  const busy=Array.from({length:70},(_,i)=>({...formalDay[0],id:'busy'+i,at:formalDay[0].at+i*60000,until:formalDay[0].at+(i+1)*60000}))
  write('whu.plans',busy)
  $('jianSource').value=Array.from({length:40},(_,i)=>'2027年6月21日 13:00-14:00 文理教五讲座'+i).join('。')
  $('jianParse').click()
  if($('jianRows').children.length!==24||!$('jianHint').innerText.includes('24')||document.body.scrollWidth>320)return false
  const field=document.querySelector('.jnTitle')
  for(let i=0;i<20;i++){field.value='模拟标题'+i;field.oninput()}
  if(!$('jnLine').innerText.includes('模拟标题19')||nowPlans().length!==70)return false
  document.querySelector('#jianRows input').click()
  $('jianSave').click()
  const plans=nowPlans()
  if(plans.length!==71||!plans.at(-1).jian)return false
  plans.at(-1).name='外部修正'
  write('whu.plans',plans);$('jianUndo').click()
  return nowPlans().at(-1).name==='外部修正'&&$('jianHint').innerText.includes('已被编辑')&&goBack()&&!$('jianSource').value
 })()`)
 await send('Browser.close');return
}
if(flags.includes('--jian')){
 await size(320,740)
 await check('entry fits and no initial network',`$('openJian').click();page==='jianPage'&&document.body.scrollWidth<=320&&!$('jianSource').value`)
 await shot('jian-sheet')
 await check('demo and evidence',`$('jianDemo').click();document.querySelectorAll('#jianRows article').length===2&&document.querySelectorAll('#jianRows input[type=time]')[1].value==='16:30'&&document.querySelectorAll('#jianRows select')[1].value==='3291'&&!nowPlans().length`)
 await run("$('jianRows').scrollIntoView();true")
 await shot('jian-review')
 await check('check a calendar collision',`(()=>{
  const at=Date.parse(document.querySelector('#jianRows input[type=datetime-local]').value+':00+08:00')
  window.formal={id:'course',courseSeries:'locked',name:'PRIVATE_COURSE',at,until:at+3600000,early:10,notified:true}
  write('whu.plans',[formal]);$('jianParse').click()
  document.querySelectorAll('#jianRows .jnChoose input[type=checkbox]').forEach(x=>x.click())
  $('jianSave').click()
  return nowPlans().length===1&&$('jianSave').textContent.includes('冲突')
 })()`)
 await check('explicit save, exact undo and state reset',`(()=>{
  $('jianSave').click()
  if(nowPlans().length!==3||nowPlans().filter(x=>x.jian&&!x.notified).length!==2)return false
  $('jianUndo').click()
  return JSON.stringify(nowPlans())===JSON.stringify([formal])&&goBack()&&page==='lobby'&&!$('jianSource').value
 })()`)
 await check('config, 401 and request privacy',`(async()=>{
  $('askHub').click();$('configureAI').click()
  $('lxApi').value='https://mock.invalid/v1';$('lxModel').value='sample';$('lxToken').value='TEST_ABC'
  window.captured=[];window.statusCode=401;window.reply='OK'
  function send(url,body,key){
   captured.push([url,body,key])
   return JSON.stringify({choices:[{message:{content:reply}}]})
  }
  if(native)Campus.request=(id,url,body,key)=>receive(id,send(url,body,key),statusCode===200?'':'HTTP '+statusCode)
  else window.fetch=async(url,o)=>{const s=send(url,o.body,o.headers.Authorization);return {ok:statusCode===200,status:statusCode,text:async()=>s}}
  await $('testAI').onclick()
  if(!$('aiStatus').textContent.includes('密钥'))return false
  statusCode=200;await $('testAI').onclick()
  return captured.length===2&&captured[0][0]==='https://mock.invalid/v1/chat/completions'&&captured[0][2].includes('TEST_ABC')&&$('aiStatus').textContent.includes('已收到')
 })()`)
 await check('explicit send only and safe rendering',`(async()=>{
  $('saveAI').click();$('adviceText').value='如何准备答辩';$('askModel').click()
  if(captured.length!==2)return false
  reply='<img src=x>准备三个问题';await $('confirmModel').onclick({currentTarget:$('confirmModel')})
  return $('adviceAnswer').innerText.includes('准备三个问题')&&!$('adviceAnswer').querySelector('img')&&captured.length===3&&!captured[2][1].includes('PRIVATE_COURSE')&&!JSON.stringify(localStorage).includes('TEST_ABC')
 })()`)
 await check('evidence gate and no calendar upload',`(async()=>{
  goBack();$('openJian').click();$('jianDemo').click()
  const title=document.querySelector('.jnTitle'),before=title.value
  reply='["虚构标题","虚构标题"]'
  await $('jianAI').onclick()
  if(captured.length!==3)return false
  await $('jianAI').onclick()
  if(title.value!==before||!$('jianHint').innerText.includes('原文'))return false
  reply='["报名截止","举行讲座"]';await $('jianAI').onclick();await $('jianAI').onclick()
  return title.value==='报名截止'&&captured.length===5&&!captured[4][1].includes('PRIVATE_COURSE')&&goBack()&&page==='lobby'
 })()`)
 await check('choose locally stored news and clear on exit',`(()=>{
  $('openJian').click();$('jianPick').click()
  const b=document.querySelector('#jianChoices button')
  if(!b)return false
  b.click()
  return !!$('jianRef').querySelector('a')&&!!$('jianSource').value&&goBack()&&!$('jianSource').value&&captured.length===5
 })()`)
 await check('answer with a real passage and verified source',`(async()=>{
  $('askHub').click();$('adviceText').value='封楼';$('checkNotices').click()
  const hits=LuoJian.evidence('封楼',revisions.current())
  if(!hits.length||!$('askWithSource')||captured.length!==5)return false
  reply=JSON.stringify({index:1,answer:'请核对考试日期',quote:hits[0].clip.slice(0,12)})
  await $('askWithSource').onclick({currentTarget:$('askWithSource')})
  return !!$('adviceAnswer').querySelector('blockquote')&&!captured.at(-1)[1].includes('PRIVATE_COURSE')&&!!$('jnQuestion')
 })()`)
 await check('follow up preview, evidence rejection and explicit retry',`(async()=>{
  const q='还有哪些材料？',hits=LuoJian.evidence('封楼',revisions.current())
  $('jnQuestion').value=q;$('jnPreview').click()
  if(captured.length!==6||!$('adviceAnswer').innerText.includes(q))return false
  reply=JSON.stringify({index:1,answer:'不可显示的假答案',quote:'不存在的引文'})
  const b=$('askWithSource'),first=b.onclick({currentTarget:b})
  await b.onclick({currentTarget:b});await first
  if(captured.length!==7||b.disabled||$('adviceAnswer').innerText.includes('不可显示的假答案')||!b.innerText.includes('重新发送'))return false
  const payload=JSON.parse(JSON.parse(captured.at(-1)[1]).messages[1].content)
  if(payload.question!==q||payload.previous.join()!=='封楼'||payload.notices.some(n=>n.title!==hits[0].title||n.url)||JSON.stringify(payload).includes('PRIVATE_COURSE'))return false
  reply=JSON.stringify({index:1,answer:'核对原文',quote:hits[0].clip.slice(0,12)})
  await b.onclick({currentTarget:b})
  if(!$('jnQuestion'))return false
  document.querySelector('#adviceAnswer section .noticeToJian').click()
  return page==='jianPage'&&$('jianSource').value.length>0&&!$('jianRef').hidden&&captured.length===8&&nowPlans().length===1&&goBack()&&page==='lobby'
 })()`)
 await check('credential never follows endpoint change',`(async()=>{
  $('askHub').click();$('configureAI').click();$('lxApi').value='https://another.invalid/v1';await $('testAI').onclick()
  const clean=!captured.at(-1)[2];$('forgetAI').click()
  return clean&&!campusAI.ready&&nowPlans().length===1&&goBack()
 })()`)
 await send('Browser.close');return
}
if(flags.includes('--sync-rooms')){
 await size(320,740)
 await check('unknown campus cannot trigger navigation',`(()=>{
  openClasses()
  window.syncRows=[{name:'地图学',date:'2027-03-01',from:'08:00',to:'09:35',room:'教五 201'},{name:'高数',date:'2027-03-03',from:'08:00',to:'09:35',room:'信部一教 301'}]
  window.pushSchool=rows=>receiveCourses(JSON.stringify(rows))
  pushSchool(syncRows)
  const note=$('syncDiff').innerText.includes('待关联')
  $('applySchool').click()
  return note&&nowPlans()[0].placeId==null&&nowPlans()[1].placeId===2679&&!document.querySelector('#classAgenda .classGo')
 })()`)
 await check('ambiguous change does not auto-save',`(()=>{
  write('whu.syncPrefs',{...read('whu.syncPrefs',{}),quick:true})
  pushSchool([{...syncRows[0],room:'教五 202'},syncRows[1]])
  const held=modal.open&&!!$('applySchool')&&nowPlans()[0].location==='教五 201'
  modal.close()
  return held
 })()`)
 await check('a manual room survives a duration update',`(()=>{
  document.querySelector('#classAgenda .classCard .classRow button').click()
  $('classPlace').value='6786';$('classForm').requestSubmit();$('classSave').click()
  if(!nowPlans()[0].schoolKey||nowPlans()[0].placeId!==6786)return false
  pushSchool([{...syncRows[0],to:'09:45'},syncRows[1]])
  if(modal.open&&$('applySchool'))$('applySchool').click()
  return nowPlans()[0].placeId===6786&&cn(nowPlans()[0].until).endsWith('09:45')
 })()`)
 await check('manual and school rooms differ without writing or rescheduling',`(()=>{
  const current=nowPlans()
  delete current[0].schoolKey
  current[0].early=10;current[0].notified=true
  write('whu.plans',current)
  window.nAlerts=0
  if(native)Campus.remind=Campus.remindCourse=()=>nAlerts++
  pushSchool([{...syncRows[0],to:'09:45',room:'信部一教 203'},syncRows[1]])
  const ok=modal.open&&!$('applySchool')&&$('syncDiff').textContent.includes('地点不同')&&$('syncDiff').textContent.includes('信部一教 203')
  modal.close()
  return ok&&JSON.stringify(current)===JSON.stringify(nowPlans())&&!nAlerts
 })()`)
 await check('manual import also requires a campus',`(()=>{
  $('classImport').click();$('classRows').value='试验课,2027-03-05,10:00,11:00,教三 101';$('classForm').requestSubmit()
  return $('classPreview').textContent.includes('未关联地点')&&!!$('classSave')&&nowPlans().length===2
 })()`)
 await run(`modal.close();pushSchool([{name:'甲班',period:'1-2',weekday:1,weeks:'1,3',room:'三教',from:'13:00',to:'14:00'},{name:'乙班',weekday:2,weeks:'2',room:'三教',from:'10:00',to:'11:00'}]);$('weekOne').value='2027-03-01';$('schoolForm').oninput();document.querySelector('.syncRooms').open=true;true`)
 await pause(250)
 await check('assign a source row without touching another class',`(()=>{
  const fields=document.querySelectorAll('[data-sync-room]')
  if(fields.length!==2||nowPlans().length!==2)return false
  fields[0].value='2679';fields[0].dispatchEvent(new Event('input',{bubbles:true}));fields[0].dispatchEvent(new Event('change'))
  if(!fields[0].isConnected||fields[1].value||nowPlans().length!==2)return false
  $('applySchool').click()
  return nowPlans().filter(p=>p.name==='甲班'&&p.placeId===2679).length===2&&nowPlans().some(p=>p.name==='乙班'&&p.placeId==null)&&document.body.scrollWidth<=320
 })()`)
 await check('leave and retain calendar',`goBack()&&page==='lobby'&&nowPlans().length===5&&!nAlerts`)
 await send('Browser.close');return
}
if(flags.includes('--trial-revision')){
 await size(320,720)
 await check('old saved choices and classroom',`(()=>{
  const at=Date.parse("2027-06-21T08:00:00+08:00")
  window.revisionCourse={name:'原必修',courseSeries:'g',id:'base1',location:'文理教五',schoolTerm:'2027-06-21',at,until:at+95*60000,notified:true}
  window.alarmCount=0
  if(native)Campus.remindCourse=Campus.remind=()=>alarmCount++
  write('whu.plans',[revisionCourse])
  $('classEntry').click();$('trialOpen').click()
  window.revisionAdd=(name,side,point)=>{
   $('trAdd').click();$('trName').value=name;$('trInto').value=side;$('trWeeks').value='1'
   $('trFrom').value='09:45';$('trTo').value='11:25';$('trLocation').value='三教'
   if(point)$('trPoint').value=point
   $('trCommit').click()
  }
  revisionAdd('测量 A','A')
  const room=document.querySelector('[data-room="1"]')
  room.value='2679';room.dispatchEvent(new Event('change'))
  return $('trialPane').innerText.includes('预计差 13 分钟')
 })()`)
 await check('same wording, separate explicit classroom',`(()=>{
  revisionAdd('测量 B','B','3291')
  return $('trialPane').innerText.includes('预计余 7 分钟')&&document.querySelectorAll('[data-room]').length===3
 })()`)
 await check('saved omissions cannot hide rescheduled lesson',`(()=>{
  document.querySelector('[data-repl]').click();document.querySelector('[data-omit]').click()
  $('trSave').click();goBack()
  window.beforeDraft=JSON.stringify(read('whu.courseTrial.v1',null))
  write('whu.plans',[{...revisionCourse,name:'新必修',until:revisionCourse.until+25*60000}])
  window.syncedPlans=JSON.stringify(nowPlans())
  $('trialOpen').click()
  return !!$('trReview')&&!document.querySelector('.trHero')&&!$('trialSetup')&&!$('trSave')&&document.body.scrollWidth<=320
 })()`)
 await shot('revision-review')
 await check('review restores conflict, leaves disk untouched',`(()=>{
  $('trReview').click()
  return $('trialPane').innerText.includes('1 次时间冲突')&&$('trialPane').innerText.includes('重叠 15 分钟')&&!document.querySelector('[data-repl]').checked&&!document.querySelector('[data-omit]').checked&&JSON.stringify(read('whu.courseTrial.v1',null))===beforeDraft
 })()`)
 await check('review retains both candidate choices without changing reminders',`(()=>{
  $('trSave').click();goBack();$('trialOpen').click()
  const values=Array.from(document.querySelectorAll('[data-room]'),x=>x.value)
  return !$('trReview')&&values.join(',')==='3291,2679,3291'&&JSON.stringify(nowPlans())===syncedPlans&&!alarmCount
 })()`)
 await check('live timetable change resets day exclusion only on review',`(()=>{
  $('trialSettings').open=true;$('trSkip').value='2027-06-21';$('trialSetup').requestSubmit()
  $('trSave').click()
  write('whu.plans',[{...revisionCourse,placeId:3291}])
  window.dispatchEvent(new Event('storage'))
  if(!$('trReview')||read('whu.courseTrial.v1',{}).skip.length!==1)return false
  $('trReview').click()
  return $('trSkip').value===''&&$('trialPane').innerText.includes('预计余 7 分钟')&&nowPlans()[0].notified&&!alarmCount
 })()`)
 await check('legacy links with duplicate names cannot override explicit associations',`(()=>{
  $('trSave').click();goBack()
  const old=read('whu.courseTrial.v1',{})
  delete old.extras[0].rows[0].trialPoint
  old.links=[['三教',2679]]
  write('whu.courseTrial.v1',old)
  $('trialOpen').click()
  const fields=document.querySelectorAll('[data-room]')
  return fields[1].value===''&&fields[2].value==='3291'&&$('trRooms').innerText.includes('分别核对')&&document.querySelector('.trStats').innerText.includes('待核对')
 })()`)
 await check('unique legacy link, missing room and changed dates',`(()=>{
  goBack()
  const old=read('whu.courseTrial.v1',{})
  const row=old.extras[1].rows[0]
  row.location='';delete row.placeId
  row.at+=86400000;row.until+=86400000
  write('whu.courseTrial.v1',old);$('trialOpen').click()
  const fields=document.querySelectorAll('[data-room]')
  if(fields[1].value!=='2679'||fields[2].value!==''||!$('trDays').textContent.includes('2027-06-22'))return false
  fields[2].value='3291';fields[2].dispatchEvent(new Event('change'))
  $('trSave').click()
  return document.querySelectorAll('[data-room]')[2].value==='3291'&&read('whu.courseTrial.v1',{}).links.length===0&&nowPlans()[0].placeId===3291&&!alarmCount
 })()`)
 await run("$('trRooms').open=true;$('trRooms').scrollIntoView();true")
 await shot('revision-rooms')
 await check('course update during map preview stops stale routes on return',`(()=>{
  document.querySelector('[data-side=A]').click()
  const leg=document.querySelector('.trLeg')
  leg.open=true
  return !!leg
 })()`)
 await pause(200)
 await run("document.querySelector('.trMap').click();write('whu.plans',[{...revisionCourse,name:'课程调整'}]);goBack()")
 await pause(150)
 await check('stale draft can be erased independently',`(()=>{
  if(!$('trReview')||document.querySelector('.trMap'))return false
  $('trClear').click();$('trClear').click()
  return !$('trReview')&&!read('whu.courseTrial.v1',null)&&nowPlans()[0].name==='课程调整'&&nowPlans()[0].notified&&!alarmCount
 })()`)
 await check('exit and return',`goBack()&&goBack()&&page==='lobby'`)
 await send('Browser.close');return
}
if(flags.includes('--student-flow')){
 await size(320,720)
 await check('locked timetable, two candidates and even-week trip',`(()=>{
  const first=Date.parse('2027-06-21T13:00:00+08:00')
  const plans=Array.from({length:16},(_,i)=>({name:'地图学',courseSeries:'base',id:'sample'+i,location:'文理教五 201',placeId:3291,schoolTerm:'2027-06-21',at:first+i*7*86400000,until:first+i*7*86400000+7200000,early:15,notified:true}))
  write('whu.plans',plans)
  window.reference=JSON.stringify(nowPlans())
  window.alarmCount=0
  if(native)Campus.remindCourse=Campus.remind=()=>alarmCount++
  window.oldRoute=JSON.stringify(read('home.route',null))
  $('classEntry').click();$('trialOpen').click()
  function add(side,weeks,from,location){
   $('trAdd').click();$('trInto').value=side;$('trName').value='测量实验';$('trWeeks').value=weeks
   $('trFrom').value=from;$('trTo').value='17:00';$('trLocation').value=location;$('trCommit').click()
  }
  add('A','1-15单','15:15','文理教四')
  add('A','2-16双','15:15','信部一教')
  add('B','1-16','15:30','信部一教')
  document.querySelector('[data-side=A]').click()
  document.querySelector('.trLeg summary').click()
  return $('trialPane').innerText.includes('8 次预计赶不上')&&nowPlans().length===16
 })()`)
 await pause(200)
 await check('select week 16',`(()=>{
  const f=$('leg0').querySelector('select');f.value='7';f.dispatchEvent(new Event('change'))
  const labels=Array.from($('leg0').querySelector('select').options,x=>x.textContent)
  return labels.length===8&&labels.every((v,i)=>v.includes('第 '+(i+1)*2+' 周'))&&$('leg0').innerText.includes('预计余 7 分钟')
 })()`)
 await run("document.querySelector('.trShade').click();true")
 await pause(700)
 await check('compare at selected date',`$('leg0').scrollIntoView({block:'center'});$('leg0').innerText.includes('直晒')&&$('leg0').innerText.includes('10-04 15:01')&&document.body.scrollWidth<=320`)
 await shot('student-leg')
 await check('view building, go back to selected week',`$('leg0').querySelector('.trArrival').click();page==='buildingPage'&&$('buildingPage').innerText.includes('12862472438')&&$('buildingPage').innerText.includes('10-04 15:01')&&$('doorInset0').width>160&&document.body.scrollWidth<=320`)
 await shot('student-entrance')
 await check('map departure, speed change and no saved route',`(()=>{
  if(!goBack()||$('leg0').querySelector('select').value!=='7')return false
  $('leg0').querySelector('.trMap').click()
  const at=Date.parse('2027-10-04T15:01:00+08:00')
  if(page!=='geo'||!$('add').disabled||selected.shadow.start!==at)return false
  $('speed').value='55';$('speed').onchange()
  if(selected.shadow.start!==at||JSON.stringify(read('home.route',null))!==oldRoute)return false
  weatherTried=Date.now()
  mapUI.choose(4)
  if($('cfDate').value!=='2027-10-04'||+$('cfSlider').value!==901||!$('cfLeave').hidden||selected.shadow.start!==at)return false
  return goBack()&&$('leg0').innerText.includes('直晒')&&$('speed').value==='72'&&$('origin').value==='梅园食堂'&&$('target').value==='万林艺术博物馆'
 })()`)
 await check('different occurrence indices matched by date',`$('leg0').querySelector('.trOther').click();$('leg0').querySelector('select').value==='15'&&$('leg0').innerText.includes('预计差 8 分钟')&&$('leg0').innerText.includes('15:30')`)
 await pause(220)
 await check('switch back via header',`document.querySelector('[data-side=A]').click();$('leg0').querySelector('select').value==='7'&&$('leg0').innerText.includes('15:15')`)
 await check('leave without altering timetable or alarms',`goBack()&&goBack()&&page==='lobby'&&JSON.stringify(nowPlans())===reference&&!alarmCount&&!read('whu.courseTrial.v1',null)`)
 await pause(300)
 await run("$('openInbox').click();$('messageTabs').lastElementChild.click();$('promptDemo').open=true;true")
 await pause(200)
 await check('two historical sources and no personal alert',`(()=>{
  const panel=$('promptDemo');panel.scrollIntoView()
  return panel.querySelectorAll('a').length===2&&!!panel.querySelector('a[href$="280604.htm"]')&&!!panel.querySelector('a[href$="129351.htm"]')&&panel.innerText.includes('16:30')&&panel.innerText.includes('教二')&&!read('lx.proactive.log.v1',null)&&document.body.scrollWidth<=320
 })()`)
 await shot('student-sources')
 await check('end to end return',`goBack()&&page==='lobby'&&JSON.stringify(nowPlans())===reference&&!alarmCount&&JSON.stringify(read('home.route',null))===oldRoute`)
 await send('Browser.close');return
}
if(flags.includes('--entrances')){
 await size(320,720)
 await check('alternative offered, original route still blocked',`(()=>{
  $('buildingEntry').click()
  document.querySelector('[data-btab=trip]').click()
  $('bFirst').value='103751588';$('bFirst').onchange({target:$('bFirst')})
  $('bGoal').value='10624';$('bGoal').onchange({target:$('bGoal')})
  if(!document.querySelector('.bvRoute'))return false
  $('bAvoid').click()
  return !!document.querySelector('.bBlocked .doorOffer')&&!document.querySelector('.bvRoute')
 })()`)
 await check('northwest entrance and return',`document.querySelector('.bBlocked .doorOffer').click();!!$('doorOverview')&&$('doorInset0').width>160&&$('buildingPage').innerText.includes('西北约 55 米')&&$('buildingPage').innerText.includes('156 米')&&document.body.scrollWidth<=320&&!$('walkTiming')`)
 await shot('door-overview')
 await run("scrollTo(0,document.body.scrollHeight);true")
 await shot('door-inset')
 await check('settings intact',`goBack()&&$('bGoal').value==='10624'&&$('bFirst').value==='103751588'&&$('bAvoid').checked&&!document.querySelector('.bvRoute')`)
 await check('two disconnected endpoints',`(()=>{
  const dorm=buildingView.matches('信部2舍')[0]
  $('bFirst').value=dorm.id;$('bFirst').dispatchEvent(new Event('change'))
  $('bGoal').value=3291;$('bGoal').dispatchEvent(new Event('change'))
  document.querySelector('.bBlocked .doorOffer').click()
  return !!$('doorInset1')&&goBack()&&goBack()&&page==='lobby'
 })()`)
 await pause(350)
 await check('timetable with two occurrences',`(()=>{
  const at=Date.parse('2027-06-21T08:00:00+08:00')
  const rows=[0,7].flatMap(d=>[0,1].map(i=>({name:i?'测量':'制图',courseSeries:'door'+i,id:'door'+d+i,at:at+d*86400000+i*4500000,until:at+d*86400000+i*4500000+3600000,schoolTerm:'2027-06-21',notified:true,early:10,location:i?'信部一教':'文理教五'})))
  write('whu.plans',rows);window.doorPlans=JSON.stringify(nowPlans())
  $('classEntry').click();$('trialOpen').click();$('trialSettings').open=true;$('trAvoid').click();$('trialSetup').requestSubmit()
  document.querySelector('.trLeg summary').click()
  return $('trAvoid').checked
 })()`)
 await pause(250)
 await check('no reranking or writes',`(()=>{
  const pick=$('leg0').querySelector('select')
  pick.selectedIndex=1;pick.dispatchEvent(new Event('change'))
  $('leg0').querySelector('.doorOffer').click()
  return page==='buildingPage'&&$('buildingPage').innerText.includes('还差 9 分钟')&&goBack()&&page==='classesPage'&&$('leg0').querySelector('select').value==='1'&&$('trAvoid').checked&&$('leg0').innerText.includes('暂无可靠步行估计')&&!read('whu.courseTrial.v1',null)&&JSON.stringify(nowPlans())===doorPlans
 })()`)
 await check('exit timetable',`goBack()&&goBack()&&page==='lobby'`)
 await pause(350)
 await check('manual route preview keeps stair filter and disables start',`(()=>{
  const old=$('locate').onclick
  $('locate').onclick=()=>{}
  try{enterFinder(byName('文理学部第五教学楼'))}finally{$('locate').onclick=old}
  $('avoid').checked=true
  manualStart(byName('文理学部第四教学楼'))
  window.doorHistory=JSON.stringify(read('home.route',null))
  return !selected&&!$('allowSteps').hidden&&$('findGo').hidden&&!!$('doorChoice').firstElementChild
 })()`)
 await shot('door-finder')
 await check('finder round trip and explicit opt out',`(()=>{
  $('doorChoice').firstElementChild.click()
  if(!goBack()||page!=='geo'||!finder?.manual||!$('avoid').checked||!$('findGo').hidden||selected||JSON.stringify(read('home.route',null))!==doorHistory)return false
  $('allowSteps').click()
  return selected.stairs>0&&!$('avoid').checked&&!$('doorChoice').firstElementChild&&!$('findGo').hidden&&$('walkPlannerTiming').contains($('schedule'))
 })()`)
 await check('planner preview and false positive blocked',`(()=>{
  $('walkTools').click();$('avoid').checked=true;recalc(false,null,false)
  $('why').querySelector('.doorOffer').click()
  if(!goBack()||page!=='geo'||selected||!$('guideStart').disabled||!$('avoid').checked)return false
  $('target').value='老图书馆';recalc(false,null,false)
  return !$('why').querySelector('.doorOffer')&&JSON.stringify(nowPlans())===doorPlans
 })()`)
 await send('Browser.close');return
}
if(flags.includes('--field-review')){
 await size(320,720)
 await check('invalid data is distinct from absent data',`write('lx.badFixture',null);read('lx.badFixture',[],null)===null&&read('lx.badFixture',42)===42&&(removeLocal('lx.badFixture'),read('lx.badFixture',42,null)===42)`)
 if(flags.includes('--pages'))await run(`localStorage.setItem('lx.shadePairs.v1','["other app"]');true`)
 await check('route review begins empty',`$('buildingEntry').click();document.querySelector('[data-btab=trip]').click();document.querySelector('.bvRoute').click();$('walkTiming').open=true;$('walkReview').hidden&&$('walkTiming').tagName==='DETAILS'&&!!$('walkPlannerTiming')&&document.querySelectorAll('#walkTiming').length===1`)
 await pause(200)
 await check('indoor time excluded, return direction locked',`(()=>{
  const real=Date.now
  let clock=real()-1020000
  try{
   Date.now=()=>clock
   $('wtDirection').selectedIndex=1
   $('wtStart').click();if(!$('wtDirection').disabled)return false
   clock+=120000;$('wtExit').click();clock+=720000;$('wtEntry').click();clock+=180000;$('wtFinish').click()
   document.querySelectorAll('.timerFields select').forEach(s=>s.selectedIndex=1)
   $('wtSave').click();$('walkTiming').open=false
   $('walkReview').scrollIntoView()
   return !$('wtDirection').disabled&&$('walkReview').innerText.includes('返程，普通时段')&&$('walkReview').innerText.includes('楼间实走 12 分')&&$('bNotes').innerText.includes('预计')&&document.body.scrollWidth<=320
  }finally{Date.now=real}
 })()`)
 await shot('walk-review')
 await check('concurrent update not lost, deletion rebuilds',`(()=>{
  const key='lx.building.notes.v1',[n]=read(key,[])
  write(key,[{...n,at:cn(Date.now()),timing:{...n.timing,fields:['普通时段','晴','没有台阶','临时绕行']}},n])
  $('bNotes').querySelector('button').click()
  if(read(key,[]).length!==2||!$('walkReview').innerText.includes('未计入'))return false
  $('bNotes').querySelector('button').click();$('bNotes').querySelector('button').click()
  return $('walkReview').hidden&&!read(key,[]).length&&goBack()&&goBack()&&page==='lobby'
 })()`)
 await pause(400)
 await check('future map offers two different walks',`weatherTried=Date.now();$('openFuture').click();$('cfDate').value='2026-12-21';$('cfSlider').value=900;$('cfSlider').oninput();$('cfSlider').onchange();window.pairPath=selected.path.join();$('cfChecks').click();$('pairPanel').open=true;!!$('pairForm')&&$('cfAdvice').innerText.includes('晒')`)
 await check('no projection persistence',`$('pairForm')&&$('pairRecords').childElementCount===0&&read('lx.shadePairs.v1',[]).length===0`)
 await check('paired round boundaries',`(()=>{
  window.pairKey='lx.shadePairs.v1'
  window.fillPair=()=>{
   $('pairDate').value='2026-12-21';$('pairTime0').value='10:00';$('pairTime1').value='10:45'
   $('pair0A').value=160;$('pair0B').value=60;$('pair1A').value=125;$('pair1B').value=44
   $('pairError').value=12;$('pairClear').checked=true
  }
  fillPair()
  $('pairClear').checked=false
  if($('pairForm').checkValidity())return false
  $('pairClear').checked=true;$('pairTime1').value='09:30';$('pairForm').requestSubmit()
  return !read(pairKey,[]).length&&$('pairStatus').innerText.includes('同一天')&&modal.scrollWidth<=modal.clientWidth+1
 })()`)
 await shot('shade-pair')
 await check('save private pair and prevent duplicates',`(()=>{
  fillPair();$('pairForm').requestSubmit()
  const list=read(pairKey,[])
  if(list.length!==1||!FieldReview.valid(list[0])||/coords|path|origin|target|location|latitude|longitude|name|courseSeries/.test(JSON.stringify(list)))return false
  fillPair();$('pairForm').requestSubmit()
  return read(pairKey,[]).length===1&&$('pairStatus').innerText.includes('已保存')&&$('pairRecords').innerText.includes('最短路晒了')&&!read('lx.shadeChecks.v1',[]).length
 })()`)
 if(flags.includes('--pages'))await check('personal records isolated on Pages',`localStorage.getItem(pairKey)==='["other app"]'&&JSON.parse(localStorage.getItem('whuhome.web.'+pairKey)).length===1`)
 await run("modal.scrollTop=0;true")
 await shot('shade-result')
 await check('remove pair and restore route',`goBack();$('cfChecks').click();$('pairPanel').open=true;$('pairRecords').querySelector('button').click();!read(pairKey,[]).length&&goBack()&&page==='geo'&&selected.path.join()===pairPath&&goBack()&&page==='lobby'`)
 await send('Browser.close');return
}
if(flags.includes('--contest-clocks')){
 await size(320,720)
 await check('consent off, no new inbox items',`(()=>{
  window.clockNow=Date.parse('2026-12-29T10:00:00+08:00')
  Date.now=()=>clockNow
  window.clockCiti='whu:2025:1:21'
  window.clockClass={id:'301',courseSeries:'a',name:'测量课',at:Date.parse('2027-01-04T11:30:00+08:00'),until:Date.parse('2027-01-04T12:20:00+08:00'),early:-1}
  write('whu.plans',[clockClass])
  write('lx.fav',[clockCiti,'whu:2025:2:15'])
  $('openInbox').click();$('messageTabs').children[2].click()
  return !$('raceCourseToggle').checked&&!$('raceCourseCheck').hidden&&!document.querySelector('.messageRow.contest')
 })()`)
 await check('one reference date not ranked',`$('raceCourseToggle').click();document.body.scrollWidth<=320&&$('raceCourseSummary').innerText.includes('1 项时间待核对')&&$('messageList').innerText.includes('测量课')&&$('messageList').innerText.includes('12:00')&&document.querySelectorAll('.messageRow.contest').length===1&&$('readMessages').disabled`)
 await shot('conflict')
 await check('source and class return',`document.querySelector('.messageRow.contest').click();!!$('clashLesson')&&!!modal.querySelector('a[href="https://citicup.scu.edu.cn/"]')&&($('clashLesson').click(),page==='classesPage'&&$('classAgenda').innerText.includes('测量课')&&goBack()&&page==='messagePage'&&$('raceCourseToggle').checked)`)
 await check('cancelled watch and moved course',`write('lx.fav',[]);messageCenter.refresh();const noWatch=!document.querySelector('.messageRow.contest');write('lx.fav',[clockCiti]);write('whu.plans',[{...clockClass,until:clockClass.at+1800000}]);messageCenter.refresh();noWatch&&!document.querySelector('.messageRow.contest')`)
 await check('no usable classes',`write('whu.plans',[]);messageCenter.refresh();$('raceCourseSummary').innerText.includes('暂无可对照的课程')`)
 await check('expiry and disable',`write('whu.plans',[clockClass]);clockNow=clockClass.until;messageCenter.refresh();!document.querySelector('.messageRow.contest')&&($('raceCourseToggle').click(),!$('raceCourseToggle').checked&&JSON.stringify(nowPlans())===JSON.stringify([clockClass]))`)
 await run(`write('lx.watch.v1',{seen:{},alerts:[{id:clockCiti,at:clockNow-300000,read:false,change:'报名资料有变更'}]});true`)
 // On Pages, the uncached bundle can take several seconds. Require a fresh
 // document and the same release before evaluating any of the inbox checks.
 const footer=await run("document.querySelector('footer').textContent")
 await run('window.beforeContestReload=true')
 await send('Page.reload',{ignoreCache:true})
 let reloaded=false
 for(let i=0;i<160&&!reloaded;i++){
  await pause(250)
  try{
   reloaded=await run(`!window.beforeContestReload&&document.readyState!=='loading'&&typeof nowPlans==='function'&&!!window.contestMessages&&document.querySelector('footer')?.textContent===${JSON.stringify(footer)}`)
  }catch{} // The previous document may still be unloading.
 }
 if(!reloaded)throw Error('Cannot confirm contest inbox after reload')
 await check('merge change, no duplicate',`Date.now=()=>Date.parse('2026-12-29T10:00:00+08:00');$('openInbox').click();$('messageTabs').children[2].click();$('raceCourseToggle').click();document.querySelectorAll('.messageRow.contest').length===1&&$('messageList').innerText.includes('报名资料有变更')&&$('messageList').innerText.includes('测量课')&&!$('readMessages').disabled`)
 await check('read state kept, no duplicate',`$('readMessages').click();$('readMessages').disabled&&document.querySelectorAll('.messageRow.contest').length===1&&read('lx.watch.v1').alerts[0].read&&($('messageTabs').firstElementChild.click(),$('raceCourseCheck').hidden&&!$('messageList').innerText.includes('测量课'))`)
 await send('Browser.close');return
}
if(flags.includes('--reminders')){
 await size(320,720)
 await check('existing courses, unrelated items preserved',`(()=>{
  window.testNow=Date.parse("2027-03-01T07:30:00+08:00");Date.now=()=>testNow
  const a={id:'123',name:'地图学',at:testNow+1800000,until:testNow+7200000,courseSeries:'1',placeId:3291,location:'文理教五 301',early:-1,notified:false}
  window.existing=[a,{...a,id:'124',name:'高等数学',early:15,notified:true,location:'文理教五 201',at:a.at+9000000,until:a.until+9000000},{...a,id:'125',courseSeries:null,name:'聚餐'},{...a,id:'126',name:'试排',sourceKind:'simulation'}]
  window.registered=[],window.removed=[],window.device={enabled:true}
  if(native){
   Campus.courseStatus=()=>JSON.stringify(device)
   Campus.remind=(id)=>removed.push(id)
   Campus.remindCourse=(id,due,start)=>{
    registered.push(id);device[id]={due,start,state:device.enabled?'scheduled':'blocked'}
    setTimeout(()=>classReminderResult(id,device.enabled,due),1)
   }
  }
  write('whu.plans',existing)
  $('classEntry').click();$('reminderOpen').click();$('remindPick').click()
  return document.body.scrollWidth<=320&&document.querySelectorAll('.remindRow').length===2&&document.querySelectorAll('.remindRow input:checked').length===1&&!registered.length
 })()`)
 await shot('remind')
 await check('save',`$('remindApply').click();nowPlans().find(p=>p.id==='123').early===10`)
 await pause(180)
 await check('no duplicate',`!classTools.busy()&&registered.length===(native?1:0)&&!removed.length&&existing.slice(1).every(p=>JSON.stringify(nowPlans().find(q=>q.id===p.id))===JSON.stringify(p))`)
 await check('stale snapshot',`document.querySelector('.remindRow input').click();write('whu.plans',nowPlans().map(p=>p.id==='123'?{...p,name:'地理信息系统'}:p));$('remindApply').click();$('remindApply').disabled&&nowPlans()[0].name==='地理信息系统'&&!removed.length`)
 await check('selective cancel',`$('remindTime').value='-1';$('remindTime').dispatchEvent(new Event('change'));document.querySelector('.remindRow input').click();$('remindApply').click();nowPlans()[0].early===-1&&nowPlans().find(p=>p.id==='124').notified&&removed.length===(native?1:0)`)
 await check('back',`goBack()&&page==='classesPage'&&!$('classMain').hidden&&$('reminderPane').hidden&&goBack()&&page==='lobby'`)
 await pause(300)
 await check('stale tap ignored',`openCourseAlert('123',testNow+1200000);page==='lobby'`)
 if(native){
  await check('revocation',`device.enabled=false;$('classEntry').click();$('reminderOpen').click();$('remindPick').click();$('remindApply').click();!!$('remindSettings')`)
  await pause(150)
  await check('fallback',`!classTools.busy()&&!nowPlans()[0].notified&&nowPlans()[0].early===10`)
  await check('retry',`device.enabled=true;document.querySelector('.remindRow input').click();$('remindApply').click();true`)
  await pause(150)
  await check('notification target',`goBack();goBack();testNow+=1200000;device['123'].state='posted';device['123'].changed=testNow+90000;device['123'].restored=true;openCourseAlert('123',testNow);page==='classesPage'&&document.activeElement.courseId==='123'`)
  await size(390,844)
  await check('system vs receipt',`$('reminderOpen').click();$('remindHistory').click();$('reminderPane').innerText.includes('90 秒')&&$('reminderPane').innerText.includes('重启后恢复')`)
  await check('receipt',`document.querySelector('.receipt select').value='1';document.querySelector('[data-rate=late]').click();$('reminderPane').innerText.includes('晚收到 1')&&!JSON.stringify(read('lx.classReceipts.v1')).includes('地理')`)
  await shot('receipt')
  await check('correct and erase',`document.querySelector('[data-rate=ok]').click();$('eraseRatings').click();!read('lx.classReceipts.v1').length&&nowPlans()[0].notified`)
  await check('two selected classes',`$('remindNext').click();write('whu.plans',existing.slice(0,2).map((p,i)=>({...p,at:testNow+5400000+i*3600000,until:testNow+7200000+i*3600000,early:-1,notified:false})));courseChecks.draw();registered.length=0;$('remindPick').click();$('remindApply').click();true`)
  await pause(240)
  await check('sequential ids exactly once',`registered.join(',')==='123,124'&&!classTools.busy()&&nowPlans().every(x=>x.notified)`)
 }else{
  await check('web due in inbox only',`testNow+=10000000;$('openInbox').click();$('messageTabs').children[3].click();!!document.querySelector('.messageRow.plan')&&!registered.length`)
 }
 await send('Browser.close');return
}
if(flags.includes('--proactive')){
 await size(320,720)
 await check('default off',`$('openInbox').click();$('messageTabs').lastElementChild.click();page==='messagePage'&&$('messageTools').hidden&&!$('promptCenter').hidden&&!$('assist-transfer').checked&&!read('lx.proactive.v1',null)`)
 await check('history only',`$('promptDemo').open=true;true`)
 await pause(200)
 await check('demo one building only',`$('promptDemo').innerText.includes('教五')&&$('promptDemo').innerText.includes('教二')&&!read('lx.proactive.log.v1',null)`)
 await shot('prompt-demo')
 await check('formal classes only',`(()=>{
  Date.now=()=>Date.parse('2026-12-06T09:10:00+08:00')
  const at=Date.now(),M=60000
  window.paFixture=[{name:'数据结构',id:'100',courseSeries:'1',placeId:3291,at:at-70*M,until:at+25*M,early:-1},{name:'地图学',id:'101',courseSeries:'2',placeId:2679,at:at+40*M,until:at+135*M,early:-1}]
  write('whu.plans',paFixture);$('promptDemo').open=false
  $('assist-transfer').click()
  return $('promptCenter').innerText.includes('差 5 分钟')&&document.body.scrollWidth<=320
 })()`)
 await shot('prompt-transfer')
 await check('classes and back',`document.querySelector('[data-plan]').click();page==='classesPage'&&goBack()&&page==='messagePage'&&!$('promptCenter').hidden`)
 await check('shortest route',`document.querySelector('#promptCenter [data-map]').click();page==='geo'&&$('origin').value.includes('第五教学楼')&&$('target').value.includes('信息学部')&&currentMode===0&&goBack()&&page==='messagePage'`)
 await check('today one suggestion',`goBack();page==='lobby'&&!!$('today-assist-0')&&!$('today-assist-1')`)
 await pause(400)
 await check('dismiss once',`$('today-assist-0').click();document.querySelector('#promptCenter [data-skip]').click();messageCenter.refresh();!$('promptCenter').querySelector('article')&&$('promptCenter').innerText.includes('已忽略')`)
 await check('title only no alert',`window.paNotice=DATA.notices.find(r=>r.u.endsWith('/129211.htm'));assistantFetchedAt=Date.now();assistantFeed=[{...paNotice,body:''}];$('assist-notice').click();!$('promptCenter').querySelector('article')`)
 await check('full notice',`assistantFeed=[paNotice,paNotice];messageCenter.refresh();$('promptCenter').querySelectorAll('article').length===1&&!!$('promptCenter').querySelector('[data-notice]')`)
 await size(390,844)
 await shot('prompt-notice')
 await check('course moved',`write('whu.plans',[paFixture[0],{...paFixture[1],placeId:3291}]);messageCenter.refresh();!$('promptCenter').querySelector('article')&&!$('promptCenter').innerText.includes('已忽略')`)
 await check('clear keeps timetable',`write('whu.plans',paFixture);messageCenter.refresh();$('assistErase').click();!read('lx.proactive.v1',null)&&!read('lx.proactive.log.v1',null)&&JSON.stringify(nowPlans())===JSON.stringify(paFixture)&&!$('assist-transfer').checked`)
 await check('voluntary shade only',`(()=>{
  const at=Date.parse('2027-06-21T08:00:00+08:00'),M=60000
  Date.now=()=>at-10*M
  hourlyWeather={at:Date.now(),modelTime:Date.now(),rows:{[at]:{chance:0,rain:0,feel:27,temp:25,cloud:10,sun:350}}}
  walkPrefs.detour=20
  write('whu.plans',[{...paFixture[0],at:at-60*M,until:at},{...paFixture[1],at:at+30*M,until:at+90*M}])
  $('assist-rain').click();$('compareShade').click()
  return $('compareResult').textContent.includes('478')&&!read('lx.proactive.log.v1',[]).length
 })()`)
 await check('rain and withdrawal',`(()=>{
  Object.values(hourlyWeather.rows)[0].chance=80
  messageCenter.refresh()
  if(!$('promptCenter').innerText.includes('80%'))return false
  $('assist-rain').click()
  return !$('promptCenter').querySelector('article')&&!!$('assistErase')
 })()`)
 await run("$('assistErase').click();true")
 await check('back to inbox',`$('messageTabs').firstElementChild.click();!$('messageTools').hidden&&!$('messageList').hidden&&$('promptCenter').hidden`)
 await send('Browser.close');return
}
if(flags.includes('--buildings')){
 await size(390,844)
 await check('open dorm',`$('buildingEntry').click();page==='buildingPage'&&!!$('bFirst')&&$('bFirst').options.length===67&&!!$('bCanvas103752740')`)
 await shot('build-light')
 await check('change sun and compare',`document.querySelector('[data-dir=北]').click();document.querySelector('[data-hour="9"]').click();document.querySelectorAll('#buildingPage [data-date]')[2].click();$('bCompare').click();$('bDate').value.endsWith('12-21')&&document.querySelector('[data-dir=北]').getAttribute('aria-pressed')==='true'&&document.querySelectorAll('[data-hour="9"][aria-pressed=true]').length===2&&$('buildingPage').innerText.includes('楼高未知')`)
 await size(320,720)
 await check('paired view',`$('bSummary').innerText.includes('北侧')&&$('bSummary').innerText.includes('本楼缺高')`)
 await check('narrow layout',`document.body.scrollWidth<=320&&$('buildingPage').scrollWidth<=$('buildingPage').clientWidth`)
 await check('trip opt in',`window.bFixture=Date.parse('2027-06-21T08:00:00+08:00');write('whu.plans',[{courseSeries:'demo',location:'文理教五',at:bFixture,until:bFixture+3600000}]);document.querySelector('[data-btab=trip]').click();!$('bAllow').checked&&!$('bWeek')&&!document.querySelector('.bvDay')`)
 await check('weekly paired walks',`$('bAllow').click();$('bWeek').value='2027-06-21';$('bWeek').dispatchEvent(new Event('change'));document.querySelectorAll('.bvDay').length===2&&$('buildingPage').innerText.includes('往返约 12 分钟')&&document.body.scrollWidth<=320`)
 await shot('build-week')
 await check('steps blocked',`$('bAvoid').click();!document.querySelector('.bvRoute')&&$('buildingPage').innerText.includes('没有完整往返')`)
 await check('walk map',`$('bAvoid').click();document.querySelector('.bvRoute').click();$('bRouteMap').width>200&&document.body.scrollWidth<=320`)
 await shot('build-path')
 await check('walk timer opens',`$('walkTiming').open=true;true`)
 await pause(150)
 await check('walk segment times',`(()=>{
  const real=Date.now
  let at=real()-840000
  try{
   Date.now=()=>at
   $('wtDirection').selectedIndex=1
   $('wtStart').click();at+=120000;$('wtExit').click();at+=540000;$('wtEntry').click();at+=180000;$('wtFinish').click()
   $('wtSave').click()
   if($('bNotes').children.length)return false
   document.querySelectorAll('.timerFields select').forEach(s=>s.selectedIndex=1)
   $('wtSave').click()
   const note=read('lx.building.notes.v1',[])[0]
   return note.timing.rev&&note.timing.walk===540&&note.timing.total===840&&!/latitude|longitude|courseSeries/.test(JSON.stringify(note))&&document.body.scrollWidth<=320
  }finally{Date.now=real}
 })()`)
 await check('walk note removable',`$('bNotes').querySelector('button').click();$('walkTiming').open=false;!$('bNotes').children.length`)
 await check('notes and back',`$('bSave').click();$('bSave').click();$('bNotes').children.length===1&&($('bNotes').querySelector('button').click(),!$('bNotes').children.length)&&goBack()&&$('bWeek').value==='2027-06-21'&&$('bAllow').checked`)
 await check('nearby library',`document.querySelector('[data-btab=near]').click();$('bKind').value='自习';$('bKind').dispatchEvent(new Event('change'));$('buildingPage').innerText.includes('武汉大学图书馆')&&goBack()&&page==='lobby'`)
 await pause(350)
 await check('global search',`$('openSearch').click();$('globalQuery').value='信部22舍';refreshSearchNotices();$('searchHits').querySelector('.searchHit').click();page==='buildingPage'&&$('buildingPage').innerText.includes('楼旁道路参考点')&&goBack()&&page==='searchPage'&&$('globalQuery').value==='信部22舍'`)
 await run("goBack();true")
 await pause(350)
 await check('finder return',`$('sense').click();$('findWhere').value='梅园1舍';searchCampus();$('findList').querySelector('.buildingHit').click();page==='buildingPage'&&goBack()&&page==='geo'&&!$('findList').hidden&&$('findWhere').value==='梅园1舍'`)
 await check('finder quick entry',`goBack();$('buildingFind').click();page==='buildingPage'&&goBack()&&page==='geo'&&nowPlans().length===1`)
 await send('Browser.close');return
}
if(flags.includes('--trial')){
 await size(320,720)
 await check('enter trial',`$('classEntry').click();$('trialOpen').click();!!$('trDemo')&&$('classMain').hidden`)
 await check('alternate weeks',`$('trDemo').click();$('trialPane').innerText.includes('8 次预计赶不上')&&document.body.scrollWidth<=320`)
 await shot('trial-demo')
 await check('switch plan',`document.querySelector('[data-side=B]').click();document.querySelector('.trLeg summary').click();$('trialPane').innerText.includes('预计余 7 分钟')`)
 await pause(150)
 await check('change occurrence',`let sel=$('leg0').querySelector('select');sel.selectedIndex=7;sel.dispatchEvent(new Event('change'));$('leg0').querySelector('select').value==='7'`)
 await run("document.querySelector('.trShade').click()")
 await pause(650)
 await check('dated shade estimate',`$('leg0').innerText.includes('直晒')&&document.body.scrollWidth<=320`)
 await check('route and return',`document.querySelector('.trMap').click();page==='geo'&&$('origin').value==='文理学部第五教学楼'&&$('target').value==='信息学部1号教学楼'&&goBack()&&!$('trialPane').hidden&&$('leg0').querySelector('select').value==='7'`)
 await check('no demo writes',`$('trSave').click();!nowPlans().length&&!read('whu.courseTrial.v1',null)&&goBack()&&goBack()&&page==='lobby'`)
 await size(390,844)
 await check('real calendar isolated',`window.testClass={id:'original',name:'必修',courseSeries:'g',schoolTerm:'2027-06-21',location:'文理教五',at:Date.parse('2027-06-21T08:00:00+08:00'),until:Date.parse('2027-06-21T09:35:00+08:00'),notified:true};write('whu.plans',[testClass]);$('classEntry').click();$('trialOpen').click();$('trAdd').click();$('trName').value='试排课';$('trLocation').value='三教';$('trWeeks').value='1';$('trFrom').value='09:45';$('trTo').value='11:25';$('trCommit').click();$('trialPane').innerText.includes('未识别')`)
 await check('resolve ambiguous classroom',`let room=document.querySelector('[data-room="1"]');room.value='2679';room.dispatchEvent(new Event('change'));$('trialPane').innerText.includes('预计差 13 分钟')`)
 await check('lock and replace',`document.querySelector('[data-repl]').click();!document.querySelector('.trLeg')&&nowPlans()[0].notified`)
 await check('save and reopen',`$('trSave').click();goBack();$('trialOpen').click();read('whu.courseTrial.v1',{}).extras.length===1&&document.querySelector('[data-repl]').checked`)
 await check('reconcile changes',`goBack();write('whu.plans',[{...testClass,name:'新课'}]);$('trialOpen').click();!!$('trReview')&&($('trReview').click(),!document.querySelector('[data-repl]').checked)`)
 await check('paste and conflict',`$('trAdd').click();$('trMode').value='paste';$('trMode').dispatchEvent(new Event('change'));$('trText').value='实验,2027-06-21,08:10,08:40,信部一教';$('trCommit').click();$('trialPane').innerText.includes('1 次时间冲突')`)
 await shot('trial-conflict')
 await check('skip single lesson in both drafts',`document.querySelector('[data-omit]').click();!$('trialPane').innerText.includes('1 次时间冲突')&&nowPlans().length===1`)
 await check('check timetable slot reuse',`write('whu.syncPrefs',{monday:'2027-06-21',times:{2:['08:50','09:35']}});$('trAdd').click();$('trStartSlot').value='2';$('trStartSlot').onchange();$('trFrom').value==='08:50'&&goBack()`)
 await check('clear only draft',`$('trClear').click();$('trClear').click();!read('whu.courseTrial.v1',null)&&nowPlans().length===1&&nowPlans()[0].notified&&nowPlans()[0].name==='新课'&&goBack()&&goBack()&&page==='lobby'`)
 await send('Browser.close');return
}
if(flags.includes('--trip-input')){
  let taps=0,swipes=0
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
  await run(`(()=>{window.trustedCount=0;addEventListener('click',e=>{if(e.isTrusted)trustedCount++},true);Date.now=()=>Date.parse('2027-06-21T10:00:00+08:00');return true})()`)
  const rect=async selector=>await run(`(()=>{
   const b=document.querySelector('${selector}'),m=$('sheet')
   if(!b||!b.getClientRects().length)return null
   const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
   const a=m.open?m.getBoundingClientRect():{top:0,bottom:innerHeight}
   const top=Math.max(0,a.top)+6,bottom=Math.min(innerHeight,a.bottom)-6
   return {x,y,w:r.width,h:r.height,top,bottom,hit:b.contains(document.elementFromPoint(x,y)),width:innerWidth}
  })()`)
  const touch=(type,x,y)=>send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
  async function tap(selector){
   for(let attempt=0;attempt<7;attempt++){
    const r=await rect(selector)
    if(!r)throw Error('missing '+selector+' after '+taps+' taps')
    if(r.hit&&r.y>=r.top&&r.y<=r.bottom){
     if(r.h<30||r.w<30)throw Error('small target '+selector+JSON.stringify(r))
     await touch('touchStart',r.x,r.y);await pause(50);await touch('touchEnd')
     await pause(190)
     taps++
     return
    }
    const height=r.bottom-r.top,mid=(r.top+r.bottom)/2
    const x=r.width/2,sign=r.y>mid?1:-1
    const delta=sign*Math.min(height*.56,Math.abs(r.y-mid)+18)
    const y=mid+delta/2
    await touch('touchStart',x,y)
    for(let i=1;i<=7;i++){
     await touch('touchMove',x,y-delta*i/7)
     await pause(28)
    }
    await pause(110);await touch('touchEnd');await pause(280)
    swipes++
   }
   throw Error('blocked '+selector+' '+JSON.stringify(await rect(selector)))
  }
  async function key(key,windowsVirtualKeyCode){
   for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode,text:key==='Enter'&&type==='keyDown'?'\r':''})
   await pause(110)
  }
  for(const [w,h] of [[320,640],[390,844],[740,360]]){
   await size(w,h)
   await tap('#askHub')
   await tap('#adviceText')
   await send('Input.insertText',{text:'从总图到教五，40分钟想吃饭15分钟'})
   await tap('#adviceAsk')
   await check('real input '+w,`$('adviceAnswer').innerText.includes('梅园食堂')&&!$('advicePlans').checked`)
   await tap('.adviceCard')
   await check('detail '+w,`!!$('gapMap')&&!nowPlans().length&&modal.scrollWidth<=modal.clientWidth+1`)
   await check('map allows vertical scroll '+w,`['pan-y','auto','manipulation'].includes(getComputedStyle($('gapMap')).touchAction)`)
   await tap('#gapSave')
   await check('confirmation visible '+w,`!!$('gapCommit')&&!nowPlans().length`)
   await shot('trip-confirm-'+w)
   await tap('#gapCancel')
   await check('cancel '+w,`!$('gapCommit')&&!!$('backToAdvice')&&!nowPlans().length`)
   await tap('#backToAdvice')
   await check('query returned '+w,`$('adviceText').value.includes('吃饭15分钟')`)
   await tap('#close')
   await check('close '+w,`!modal.open&&page==='lobby'&&!nowPlans().length&&document.documentElement.scrollWidth<=innerWidth+1`)
  }
  await check('trusted taps only',`trustedCount===${taps}`)
  console.log('real input events',taps,'taps',swipes,'swipes')
  await size(390,844)
  await tap('#askHub')
  for(let i=0;i<9&&!(await run(`document.activeElement.id==='adviceText'`));i++)await key('Tab',9)
  await check('tab to question',`document.activeElement.id==='adviceText'`)
  await send('Input.insertText',{text:'从总图到教五，40分钟想吃饭15分钟'})
  await key('Tab',9);await key('Tab',9);await check('submit focus',`document.activeElement.id==='adviceAsk'`);await key('Enter',13)
  await check('keyboard consent off',`!!document.querySelector('.adviceCard')&&!$('advicePlans').checked`)
  await key('Tab',9);await check('detail focus',`document.activeElement.classList.contains('adviceCard')`);await key('Enter',13)
  await check('keyboard details',`!!$('gapMap')&&modal.open`)
  await key('Escape',27)
  await check('escape no commit',`!modal.open&&page==='lobby'&&!nowPlans().length&&document.activeElement.id==='askHub'`)
  await send('Browser.close');return
 }
if(flags.includes('--compact-ui')){
 await run(`window.testDay=Date.parse("2027-06-21T10:00+08:00");Date.now=()=>testDay;write('whu.plans',[]);paintLobby();true`)
 await shot('compact-home')
 for(const width of [320,390,740]){
  await size(width,800)
  await check('stable row after refresh '+width,`(()=>{
   homeFeed=[];paintToday(testDay)
   const y=$('today-race-0').getBoundingClientRect().top
   homeFeed=[{t:'关于期末考试期间临时调整教学楼开放时间的通知和地图信息说明',d:'2027-06-21',u:'https://example.org/admin',s:'测试'}]
   paintToday(testDay)
   const row=$('today-notice-0'),r=row.getBoundingClientRect()
   return row.innerText.includes('期末考试')&&row.tagName==='BUTTON'&&r.height>=44&&Math.abs($('today-race-0').getBoundingClientRect().top-y)<1&&
    !row.querySelector('.due')&&document.documentElement.scrollWidth<=innerWidth
  })()`)
 }
 await size(390,850)
 await check('assistant options are single rows',`$('askHub').click();$('assistantMenu').children.length===3&&[...$('assistantMenu').children].every(b=>b.offsetHeight>=44&&!b.querySelector('span'))`)
 await shot('compact-ask')
 await check('results hide secondary navigation',`$('adviceText').value='从总图到教五，40分钟想吃饭15分钟';$('adviceAsk').click();$('assistantMenu').hidden&&$('adviceExamples').hidden&&!!document.querySelector('.adviceCard')`)
 await shot('compact-results')
 await check('return to a blank question',`$('adviceReset').click();!$('adviceText').value&&document.activeElement===$('adviceText')&&!$('assistantMenu').hidden&&!$('advicePlans').checked`)
 await check('inline save and cancellation',`(()=>{
  $('adviceText').value='从总图到教五，40分钟想吃饭15分钟';$('adviceAsk').click()
  document.querySelector('.adviceCard span').click();$('gapSave').click()
  const ok=!!$('gapMap')&&!!$('gapConfirm')&&document.activeElement===$('gapCommit')&&document.querySelectorAll('dialog[open]').length===1
  $('gapCancel').click()
  return ok&&!nowPlans().length&&document.activeElement===$('gapSave')
 })()`)
 await run("$('sheet').scrollTop=0;true")
 await shot('compact-trip')
 await check('inline removal can be undone before writing',`(()=>{
  $('gapSave').click();$('gapCommit').click()
  const map=$('gapMap')
  $('gapRemove').click()
  const ok=map===$('gapMap')&&document.activeElement===$('gapKeep')&&nowPlans().length===1
  $('gapKeep').click()
  return ok&&document.activeElement===$('gapRemove')&&nowPlans().length===1&&document.querySelectorAll('dialog[open]').length===1
 })()`)
 await check('explicit remove',`$('gapRemove').click();$('gapRemoveConfirm').click();!modal.open&&nowPlans().length===0`)
 await send('Browser.close');return
}
if(flags.includes('--advice')){
 await size(360,800)
 await check('ask without access',`(()=>{
  window.morning=Date.parse('2026-12-27T10:00:00+08:00')
  Date.now=()=>morning
  window.savedDay=[{id:'before',at:morning-3600000,until:morning,placeId:4838},{id:'later',at:morning+40*60000,placeId:3291}]
  write('whu.plans',savedDay)
  $('askHub').click()
  window.say=q=>{$('adviceText').value=q;$('adviceText').oninput();$('adviceAsk').click()}
  say('下节课前还有40分钟，想吃饭15分钟')
  return !!$('adviceConsent')&&!$('advicePlans').checked&&!document.querySelector('.adviceCard')
 })()`)
 await check('consent',`$('adviceConsent').click();$('adviceAnswer').innerText.includes('梅园食堂')&&$('advicePlans').checked`)
 await shot('advice-meal')
 await check('changed agenda',`write('whu.plans',[...savedDay,{at:morning+4*60000,placeId:3291}]);document.querySelector('.adviceCard').click();!$('gapSave')&&$('adviceAnswer').innerText.includes('已变')`)
 await check('trip and restore',`write('whu.plans',savedDay);$('adviceAsk').click();document.querySelector('.adviceCard').click();!!$('gapMap')&&!!$('backToAdvice')&&goBack()&&!!$('adviceText')&&$('advicePlans').checked&&nowPlans().length===2`)
 await check('dismiss resets consent',`goBack();$('askHub').click();!$('advicePlans').checked&&!$('adviceText').value`)
 await check('no silent position',`say('去教五');!!$('adviceFrom')&&!$('adviceRoute')`)
 await check('choose start',`$('adviceFrom').value='4838';$('adviceContinue').click();!!$('adviceRoute')`)
 await check('shade result',`say('两小时后从总图到教五，想走阴凉处');$('adviceAnswer').innerText.includes('12:00')`)
 await shot('advice-shade')
 await check('route restore',`$('adviceRoute').click();page==='geo'&&currentMode===1&&selected.shadow.start===morning+7200000&&goBack()&&modal.open&&!!$('adviceRoute')`)
 await check('talk restore',`say('近期有什么讲座？');document.querySelector('.adviceCard').click();!!$('lxActs')&&goBack()&&$('adviceAnswer').innerText.includes('557')`)
 await check('manual trip',`say('课间去哪儿');$('adviceConsent').click();$('advicePlans').click();say('40分钟想吃饭15分钟');$('adviceFrom').value='4838';$('adviceTo').value='return';$('adviceContinue').click();!!document.querySelector('.adviceCard')&&nowPlans().length===2`)
 for(const w of [320,390,768]){
  await size(w,800)
  await check('assistant layout '+w,'document.documentElement.scrollWidth<=innerWidth+1&&$("advice").scrollWidth<=$("advice").clientWidth+1')
 }
 await send('Browser.close');return
}
if(flags.includes('--gap-time')){
 await size(360,800)
 await check('time fixture',`(()=>{
  window.morning=Date.parse('2026-12-27T06:00:00+08:00')
  window.three=morning+9*3600000
  Date.now=()=>morning
  write('whu.plans',[])
  openGeo()
  $('origin').value='武汉大学图书馆'
  ask('下午三点去食堂，想尽量走阴凉处')
  return currentMode===1&&selected.shadow.start===three&&routePlan.at===three&&byName($('target').value).kind==='用餐'
 })()`)
 await check('second destination same clock',`$('choices').children[1].click();selected.shadow.start===three&&routePlan.at===three`)
 await check('switch route keeps departure',`ask('下午三点出发，从总图去教五，想走阴凉处');$('options').firstElementChild.click();$('speed').value='55';$('speed').onchange();routePlan.at===three&&selected.shadow.start===three`)
 await check('manual deadline releases departure',`$('arrival').value=cn(three+3600000);$('arrival').oninput();!askedDeparture&&routePlan.at!==three&&routePlan.until===three+3600000`)
 await check('two hours later means departure not budget',`ask('两小时后从总图去教五，想尽量走阴凉处');$('timePane').hidden&&routePlan.at===morning+7200000&&selected.shadow.start===routePlan.at`)
 await check('actual deadline',`ask('下午三点前到食堂，想走阴凉处');arrival()===three&&routePlan.at<three&&selected.shadow.start===routePlan.at`)
 await check('Sunday museum at intended time',`ask('下午三点去看展');$('choices').innerText.includes('万林艺术博物馆')&&routePlan.at===three`)
 await check('Monday museum omitted',`ask('明天下午三点去看展');!$('choices').innerText.includes('万林艺术博物馆')`)
 await check('past invalid clears old route',`ask('今天五点出发去食堂');!routePlan&&!selected&&$('answer').innerText.includes('已过')&&$('add').disabled`)
 await check('reject multiple clocks',`ask('下午三点或四点去食堂');!routePlan&&$('answer').innerText.includes('有效时刻')`)
 await check('future both legs',`ask('下午三点出发，从总图到教五，四点前到，吃饭12分钟，走阴凉处');$('mapGapStart').value.endsWith('T15:00')&&$('mapGapLimit').value.endsWith('T16:00')&&$('free').value==='60'&&!!areaResult?.legs`)
 await check('future first leg and return',`document.querySelector('.gapMapChoice').click();$('gapOut').click();selected.shadow.start===three&&goBack()&&$('mapGapStart').value.endsWith('T15:00')&&modal.open&&goBack()`)
 await check('future conflict',`write('whu.plans',[{at:three,name:'同一时刻'}]);windowQuery();$('result').innerText.includes('重叠')&&!selected&&!areaResult&&goBack()`)
 await check('constrain by lesson',`write('whu.plans',[{id:'after',name:'计算机基础',at:three+45*60000,placeId:3291}]);$('lx-gap').click();$('lxAsk').value='下午三点出发，从总图到教五，四点前到，吃饭12分钟，走阴凉处';$('lxGo').click();$('gapStart').value.endsWith('T15:00')&&$('gapLimit').value.endsWith('T16:00')&&$('lxFree').value==='45'&&$('gapContext').textContent.includes('更早')&&!!$('lxMatches').children.length`)
 await run('$("gapStart").scrollIntoView({block:"center"});true')
 await shot('gap-time')
 for(const w of [320,390,768]){
  await size(w,800)
  await check('time layout '+w,'document.documentElement.scrollWidth<=innerWidth+1')
 }
 await check('save exact slot',`$('lxMatches').firstElementChild.click();$('gapSave').click();$('gapCommit').click();nowPlans()[0].at===three&&nowPlans()[0].until===three+45*60000&&goBack()`)
 await check('expired custom query',`Date.now=()=>three+1000;$('lxGo').click();$('lxReason').innerText.includes('已过')&&!$('lxMatches').children.length&&nowPlans().length===2`)
 await check('manual time',`$('gapStart').value='2026-12-29T10:00';$('gapLimit').value='2026-12-29T10:38';$('lxGo').click();$('lxReason').innerText.includes('38 分钟')`)
 await send('Browser.close');return
}
if(flags.includes('--hours')){
 await size(360,800)
 const query=(date,stay=20,kind='展览')=>`(()=>{
  window.hoursStart=Date.parse('${date}:00+08:00')
  Date.now=()=>hoursStart
  $('lx-gap').click()
  $('lxFrom').value='武汉大学图书馆';$('lxTo').value='文理学部第五教学楼'
  $('lxFree').value=90;$('lxStay').value=${stay};$('lxTaste').value='${kind}'
  $('gapKnown').checked=true
  $('lxGo').click()
  return $('lxMatches').childElementCount
 })()`
 await check('no study at history museum',query('2026-12-27T10:00',20,'自习')+'===2&&!document.querySelector(\'[data-stop="4464"]\')')
 await check('night exam limited access',query('2026-12-27T23:00',20,'自习')+'===0&&$("lxReason").innerText.includes("3C 创客空间")&&$("lxReason").innerText.includes("入馆资格")')
 await check('expired exam exception',query('2027-01-17T23:00',20,'自习')+'===0&&!$("lxReason").innerText.includes("考试季局部")')
 await check('Monday no museum',query('2026-12-28T10:00')+'===0&&$("lxReason").textContent.includes("周一闭馆")')
 await check('admission at 16:30 excluded',query('2026-12-27T16:25')+'===0&&$("lxReason").textContent.includes("16:30")')
 await check('can shorten before closing',query('2026-12-27T16:24',45)+'===0&&$("lxReason").innerText.includes("改停 31 分钟")')
 await run('$("lxReason").scrollIntoView({block:"center"});true')
 await shot('hours-miss')
 await check('try without saving',`document.querySelector('#lxReason .skippedStops button').click();$('lxStay').value==='31'&&$('lxMatches').children.length===1&&$('lxMatches').innerText.includes('17:00')&&!nowPlans().length`)
 await check('proof on sheet',`$('lxMatches').firstElementChild.click();modal.querySelector('.visitRule').scrollIntoView({block:'center'});modal.innerText.includes('武汉文明网')&&modal.innerText.includes('16:30')&&modal.innerText.includes('17:00')&&!!$('gapSave')`)
 await shot('hours-rule')
 await check('late launch stops at entry cutoff',`$('gapSave').click();$('gapCommit').click();Date.now=()=>hoursStart+60000;$('gapOut').click();modal.open&&$('gapStatus').innerText.includes('入馆时限')&&nowPlans().length===1&&goBack()`)
 await check('keep onward walk',`openSavedGap(nowPlans()[0].id);$('gapBack').click();page==='geo'&&$('origin').value==='万林艺术博物馆'&&goBack()&&modal.open&&goBack()`)
 await check('place entry evidence',`$('lx-places').click();document.querySelector('[data-item="place:4464"]').click();modal.innerText.includes('樱顶校史馆')&&!!modal.querySelector('.route')&&goBack()`)
 await check('round trip excludes closed venue',`home();write('whu.plans',[]);openGeo();$('origin').value='武汉大学图书馆';toggleTime(true);setMapGap(false);$('kind').value='展览';$('stayFor').value=20;$('free').value=90;windowQuery();$('result').textContent.includes('16:30')&&!areaResult.fit.some(x=>x.p.id===3732)`)
 await send('Browser.close');return
}
if(flags.includes('--talks')){
 await size(360,790)
 await check('recent only',`(()=>{
  window.talkAt=Date.parse('2026-12-28T14:30:00+08:00')
  Date.now=()=>talkAt-3600000
  window.beforeTalk={id:'before',name:'上节课',at:talkAt-90*60000,until:talkAt-15*60000,placeId:4838}
  window.afterTalk={id:'after',name:'下一课',at:talkAt+44*60000,placeId:3291}
  write('whu.plans',[beforeTalk,afterTalk])
  $('lx-events').click()
  return $('lxList').children.length===1&&$('lxList').innerText.includes('吴宏伟')&&!$('lxList').innerText.includes('模拟')
 })()`)
 await shot('talk-list')
 await check('official and unknown end',`document.querySelector('[data-item="event:whu:281154"]').click();modal.innerText.includes('公告未列明')&&!modal.innerText.includes('可报名')&&modal.querySelector('a').href==='https://www.whu.edu.cn/info/5231/281154.htm'`)
 await check('no implicit hour',`$('planTalk').click();!$('talkStay').value&&!$('talkSave')&&nowPlans().length===2`)
 await check('limit by next walk',`$('talkStay').value=45;$('talkAssess').click();!$('talkSave')&&$('talkShorter').innerText.includes('30')&&$('talkResult').innerText.includes('下一课')`)
 await check('fits exactly',`$('talkShorter').click();$('talkResult').scrollIntoView({block:'center'});$('talkResult').innerText.includes('14:15')&&$('talkResult').innerText.includes('15:00')&&!!$('talkSave')&&nowPlans().length===2`)
 await shot('talk-fit')
 await check('first route back',`$('talkIn').click();$('target').value==='老图书馆'&&$('origin').value==='武汉大学图书馆'&&goBack()&&$('talkStay').value==='30'`)
 await check('next route back',`$('talkOut').click();$('origin').value==='老图书馆'&&$('target').value.includes('第五教学楼')&&goBack()&&!!$('talkSave')`)
 for(const w of [320,430,760]){
  await size(w,770)
  await check('talk viewport '+w,'modal.scrollWidth<=modal.clientWidth+1&&document.body.scrollWidth<=innerWidth+1')
 }
 await check('recheck changes',`write('whu.plans',[beforeTalk,afterTalk,{at:talkAt,name:'新增冲突'}]);$('talkSave').click();!$('talkSave')&&$('talkResult').innerText.includes('新增冲突')&&!nowPlans().some(p=>p.sourceId)`)
 await check('late departure',`write('whu.plans',[beforeTalk,afterTalk]);Date.now=()=>talkAt-14*60000;$('talkAssess').click();!$('talkSave')&&$('talkResult').innerText.includes('还差 1 分钟')`)
 await check('save just personal stay',`Date.now=()=>talkAt-3600000;$('talkAssess').click();$('talkSave').click();nowPlans().length===3&&nowPlans()[1].until===talkAt+30*60000&&nowPlans()[1].placeId===4464&&!$('planTalk')&&!modal.innerText.includes('有差异')`)
 await check('past event no node',`goBack();$('talkScope').value='past';$('talkScope').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-item="event:whu:280714"]').click();!$('planTalk')&&!modal.querySelector('.route')&&modal.innerText.includes('暂无对应路网')`)
 await check('archive from notice',`goBack();document.querySelector('[data-item="event:whu:280194"]').click();modal.innerText.includes('16:30')&&modal.innerText.includes('自动提取')&&!modal.querySelector('.prepare')`)
 await check('expired',`goBack();Date.now=()=>talkAt;$('talkScope').value='next';$('talkScope').dispatchEvent(new Event('input',{bubbles:true}));!$('lxList').children.length&&$('lxList').innerText.includes('暂无')`)
 await check('today opens announcement',`Date.now=()=>talkAt-5*60000;home();$('today-plan-0').click();modal.open&&$('sheetTitle').innerText.includes('557')&&!$('planTalk')&&goBack()`)
 await check('search by speaker',`$('openSearch').click();$('globalQuery').value='吴宏伟';refreshSearchNotices();$('searchHits').innerText.includes('557')`)
 await check('open and back',`$('searchHits').querySelector('.searchHit').click();modal.open&&$('sheetTitle').innerText.includes('557')&&goBack()&&page==='searchPage'&&$('globalQuery').value==='吴宏伟'`)
 await check('index conflict blocks new plan',`write('whu.plans',[]);homeFeed=[{t:'讲座变动',d:'2026-12-27',u:'https://www.whu.edu.cn/info/5231/281154.htm'}];openTalk('event:whu:281154');modal.innerText.includes('有差异')&&!$('planTalk')&&!modal.querySelector('.prepare')`)
 await send('Browser.close');return
}
if(flags.includes('--gap-study')){
 await size(360,800)
 await check('tasks preview only',`(()=>{
  window.baseTime=Date.parse('2027-06-21T10:00:00+08:00')
  Date.now=()=>baseTime
  write('whu.plans',[{at:baseTime+30*60000,name:'下一课',id:'lesson',placeId:3291}])
  write('study.v1',{tasks:[{name:'复核报名材料',cost:10,id:101,subject:'数学建模',source:{id:'race:test'},due:baseTime+16*60000},
   {name:'时间不够',cost:13,id:102},{name:'已超期',cost:5,id:103,due:baseTime}],timer:null,log:[]})
  $('lx-gap').click()
  $('lxAsk').value='从总图到教五，还有30分钟，吃饭12分钟，想走阴凉处'
  $('lxGo').click()
  $('lxMatches').firstElementChild.click()
  return $('gapStudy').textContent.includes('1 项可选')&&!document.querySelector('.gapFocus')&&nowPlans().length===1
 })()`)
 await check('not arrived',`$('gapSave').click();$('gapCommit').click();window.tripId=nowPlans()[0].id;!document.querySelector('.gapFocus')&&!!$('gapRefresh')&&!studyBridge.load().timer`)
 await check('ready only on arrival',`Date.now=()=>baseTime+5*60000;$('gapRefresh').click();$('gapStudy').scrollIntoView({block:'center'});$('gapStudy').innerText.includes('备赛')&&document.querySelectorAll('.gapFocus').length===1&&modal.scrollWidth<=modal.clientWidth+1`)
 await shot('visit-task')
 await check('recheck schedule',`window.planCopy=nowPlans();write('whu.plans',[...planCopy,{id:'extra',at:Date.now()}]);document.querySelector('.gapFocus').click();$('gapStatus').innerText.includes('重叠')&&!studyBridge.load().timer`)
 await check('recheck time',`write('whu.plans',planCopy);Date.now=()=>baseTime+7*60000;document.querySelector('.gapFocus').click();$('gapStatus').innerText.includes('重选')&&!studyBridge.load().timer`)
 await check('start linked timer',`Date.now=()=>baseTime+5*60000;document.querySelector('.gapFocus').click();page==='study'&&studyBridge.load().timer.taskId===101&&!modal.open&&$('studyVisit').innerText.includes('10:16')&&$('studyClock').textContent==='10:00'`)
 await shot('visit-focus')
 await check('return to trip',`goBack()&&page==='hub'&&!!$('gapResumeFocus')`)
 await check('resume and pause',`$('gapResumeFocus').click();Date.now=()=>baseTime+7*60000;document.querySelector('#studyActions button').click();studyBridge.load().timer.left===480000&&studyBridge.load().timer.end===0`)
 await send('Page.reload');await pause(1300)
 await check('pause retained, less time',`window.baseTime=Date.parse('2027-06-21T10:00:00+08:00');Date.now=()=>baseTime+12*60000;$('studyTimer').click();$('studyClock').textContent==='04:00'&&$('studyActions').innerText.includes('继续至')`)
 await check('cutoff excludes pause and walk',`document.querySelector('#studyActions button').click();Date.now=()=>baseTime+20*60000;document.dispatchEvent(new Event('visibilitychange'));!studyBridge.load().timer&&studyBridge.load().log[0].seconds===360&&studyBridge.load().log[0].status==='到点出发'&&!studyBridge.load().tasks[0].done&&nowPlans().length===2`)
 await check('next walk after reload',`document.querySelector('#studyVisit button').click();$('gapBack').click();page==='geo'&&$('target').value.includes('第五教学楼')&&goBack()&&page==='study'&&modal.open`)
 await send('Browser.close');return
}
if(flags.includes('--gap-shade')){
 await size(375,850)
 const demo=m=>`(()=>{
  window.baseTime=Date.parse('2027-06-21T10:00:00+08:00')
  Date.now=()=>baseTime
  write('whu.plans',[{at:baseTime+${m}*60000,name:'下一课',id:'lesson',placeId:3291}])
  $('lx-gap').click()
  $('lxAsk').value='从总图到教五，还有${m}分钟，吃饭12分钟，想走阴凉处'
  $('lxGo').click()
  $('lxMatches').firstElementChild.click()
  return $('gapShade').textContent
 })()`
 await check('map paired shade',`(()=>{
  const start=Date.parse('2027-06-21T10:00:00+08:00')
  Date.now=()=>start
  write('whu.plans',[{at:start+30*60000,placeId:3291}])
  openGeo()
  ask('从总图到教五，30分钟，吃饭12分钟，想走阴凉处')
  const initial=areaResult.legs.map(a=>a.join())
  document.querySelector('.gapMapChoice').click()
  window.shadedShape=areaResult.legs.map(a=>a.join())
  return shadedShape[0]!==initial[0]&&shadedShape[1]!==initial[1]&&$('result').innerText.includes('多遮阴')
 })()`)
 await check('map handed off actual path',`$('gapBack').click();selected.path.join()===shadedShape[1]&&goBack()&&areaResult.legs[1].join()===shadedShape[1]&&goBack()&&goBack()`)
 await check('no detour fits',demo(28)+'.includes("挤占")')
 await check('trial without editing',`$('gapTryLess').click();$('gapTrial').innerText.includes('停留 11 分钟')&&$('gapCool').getAttribute('aria-pressed')==='true'&&$('lxStay').value==='12'&&nowPlans().length===1`)
 await check('trial arrival unchanged',`modal.innerText.includes('提前 5 分到')&&modal.innerText.includes('10:23')`)
 await check('undo trial',`$('gapUndoTrial').click();!!$('gapTryLess')&&!$('gapCool')&&modal.innerText.includes('停留 12 分')`)
 await check('mixed pair',demo(29)+'.includes("去程最短，后段遮阴")')
 await check('mixed time',`$('gapCool').getAttribute('aria-pressed')==='true'&&$('gapCool').innerText.includes('58%')&&modal.innerText.includes('最晚 10:16')`)
 await check('actual mixed outgoing',`$('gapOut').click();currentMode===0&&engine.estimate(selected,72)===4&&goBack()`)
 await check('actual mixed last',`$('gapBack').click();currentMode===1&&selected.shadow.start===baseTime+16*60000&&engine.estimate(selected,72)===8&&goBack()`)
 await check('both legs',demo(30)+'.includes("去程遮阴，后段遮阴")')
 await check('gain',`$('gapTradeoff').innerText.includes('105 米')&&$('gapCool').innerText.includes('66%')`)
 await shot('visit-shade')
 for(const w of [320,430,768,1280]){
  await size(w,w===320?700:880)
  await check('shade sheet width '+w,'modal.scrollWidth<=modal.clientWidth+1')
 }
 await size(375,850)
 await check('switch baseline',`$('gapFast').click();$('gapFast').getAttribute('aria-pressed')==='true'&&modal.innerText.includes('最晚 10:18')&&!nowPlans().some(p=>p.gapTrip)`)
 await check('save pair',`$('gapCool').click();$('gapSave').click();$('gapCommit').click();nowPlans()[0].gapTrip.shade.modes.join()==='1,1'&&!!$('gapRemove')`)
 await send('Page.reload');await pause(1200)
 await check('resume shaded plan',`window.baseTime=Date.parse('2027-06-21T10:00:00+08:00');Date.now=()=>baseTime;paintLobby();$('today-plan-0').click();$('gapShade').innerText.includes('已选多遮阴')&&$('gapShade').innerText.includes('66%')`)
 await check('save respects detour',`walkPrefs.detour=0;$('gapOut').click();currentMode===1&&engine.estimate(selected,72)===5&&goBack()`)
 await check('late fallback',`Date.now=()=>baseTime+18*60000;$('gapBack').click();currentMode===0&&engine.estimate(selected,72)===7&&$('answer').innerText.includes('改用最短路')`)
 await send('Browser.close');return
}
if(flags.includes('--map-gap')){
 await size(375,850)
 await check('schedule from map',`(()=>{
  window.gapBase=Math.ceil(Date.now()/60000)*60000
  write('whu.plans',[{name:'高数',id:'m',placeId:3291,at:gapBase+45*60000}])
  $('freeTime').click()
  $('origin').value='武汉大学图书馆';$('kind').value='用餐';$('stayFor').value=15;$('speed').value=72;$('buffer').value=5
  window.lastRoute=JSON.stringify(read('home.route',null))
  $('useNext').click()
  return $('mapGapEnd').value==='文理学部第五教学楼'&&areaResult.legs[0][0]===4838&&areaResult.legs[1].at(-1)===3291&&areaResult.stop.id===3997&&$('legend').innerText.includes('下一段')&&$('result').innerText.includes('4 + 7')&&$('add').disabled&&!selected
 })()`)
 await run('$("mapPanel").scrollIntoView({block:"start"});true')
 await shot('map-gap-legs')
 for(const w of [320,430,768,1366]){
  await size(w,w<500?765:920)
  await check('itinerary width '+w,'document.documentElement.scrollWidth<=innerWidth&&$("result").scrollWidth<=$("result").clientWidth+1')
 }
 await size(375,850)
 await run('$("timePane").scrollIntoView({block:"center"});true')
 await shot('map-gap-results')
 await check('second stop preview',`document.querySelectorAll('.gapMapChoice')[1].click();areaResult.stop.n==='桂园食堂'&&modal.open`)
 await check('first leg',`$('gapOut').click();$('target').value==='桂园食堂'&&$('origin').value==='武汉大学图书馆'&&selected.path.length>1&&$('legend').innerText.includes('备选')`)
 await check('return to selected',`goBack()&&!!$('gapBack')&&page==='geo'&&!$('mapGapPick').hidden&&areaResult.stop.n==='桂园食堂'`)
 await check('return leg',`$('gapBack').click();$('origin').value==='桂园食堂'&&$('target').value==='文理学部第五教学楼'&&goBack()&&goBack()&&!modal.open&&JSON.stringify(read('home.route',null))===lastRoute`)
 await check('buffer recalculates',`$('buffer').value=15;$('buffer').onchange();$('result').innerText.includes('提前 15 分钟')&&areaResult.stop.id===3997`)
 await check('shortfall',`$('buffer').value=5;$('free').value=28;windowQuery();$('result').innerText.includes('还差 3 分钟')&&!areaResult&&!selected`)
 await check('direct and back',`$('result').lastElementChild.click();selected.path.length>1&&goBack()&&$('result').textContent.includes('还差 3 分钟')`)
 await check('shorten',`$('result').querySelector('button').click();$('stayFor').value==='12'&&areaResult.stop.n==='梅园食堂'`)
 await check('temporary origin',`appendRoutePoint({kind:'地图选点',n:'路点 4838',id:4838,offset:5});$('origin').value='路点 4838';$('origin').onchange();document.querySelector('.gapMapChoice').click();!$('gapSave')&&$('gapExtra').innerText.includes('临时路点')&&goBack()&&lastRoute===JSON.stringify(read('home.route',null))`)
 await check('round trip still works',`$('origin').value='武汉大学图书馆';$('useNext').click();$('mapGapPick').hidden&&$('result').innerText.includes('原路返回')`)
 await check('unknown meeting place',`write('whu.plans',[{name:'会面',at:gapBase+45*60000}]);$('useNext').click();!$('mapGapEnd').value&&!selected&&$('result').innerText.includes('选择')`)
 await check('pick end manually',`$('mapGapEnd').value='文理学部第五教学楼';$('mapGapEnd').onchange();areaResult.legs[1].at(-1)===3291`)
 await check('map natural language',`ask('从总图到教五，还有45分钟，想吃饭15分钟');$('free').value==='45'&&$('stayFor').value==='15'&&areaResult.stop.n==='梅园食堂'`)
 await check('default next class',`write('whu.plans',[{at:gapBase+45*60000,placeId:3291}]);ask('下一节课前还有40分钟，附近有什么值得去的地方？');$('free').value==='40'&&$('kind').value==='不限'&&areaResult.legs[1].at(-1)===3291`)
 await check('ordinary question after gap',`ask('从总图去教五');$('mapGapPick').hidden&&!!selected&&!$('kind').querySelector('[value="不限"]')`)
 await check('finish',`goBack()&&page==='lobby'`)
 await send('Browser.close');return
}
if(flags.includes('--gap')){
 const fixture=`(()=>{
  const base=Math.ceil(Date.now()/60000)*60000
  window.gapBase=base
  write('whu.plans',[{at:base-3600000,until:base+60000,placeId:4838,name:'上节课'},{at:base+46*60000,placeId:3291,name:'高数',courseSeries:'qa'}])
  window.gapBefore=JSON.stringify([nowPlans(),read('home.route',null)])
  $('lx-gap').click()
  return $('lxFrom').value==='武汉大学图书馆'&&$('lxTo').value==='文理学部第五教学楼'&&$('lxFree').value==='45'
 })()`
 await check('two classes',fixture)
 await check('two legs',`$('lxAsk').value='从总图到教五，45分钟想吃饭15分钟';$('lxGo').click();
  $('lxMatches').firstElementChild.dataset.stop==='3997'&&$('lxMatches').innerText.includes('步行 4 分')&&$('lxMatches').innerText.includes('再走 7 分')`)
 for(const w of [320,375,430,768,1280]){
  await size(w,w===320?700:880)
  await check('gap layout '+w,'document.documentElement.scrollWidth<=innerWidth&&$("lxMatches").firstElementChild.scrollWidth<=$("lxMatches").clientWidth+1')
  if([375,1280].includes(w))await shot('gap-picks-'+w)
  await check('gap detail '+w,`$('lxMatches').firstElementChild.click();modal.open&&modal.scrollWidth<=modal.clientWidth+1&&$('gapMap').offsetWidth>0&&modal.innerText.includes('提前 19 分到')`)
  if(w===375)await shot('gap-trip')
  await check('close trip','goBack()&&!modal.open')
 }
 await size(375,820)
 await check('first leg',`$('lxMatches').firstElementChild.click();$('gapOut').click();page==='geo'&&$('origin').value==='武汉大学图书馆'&&$('target').value==='梅园食堂'&&selected.path.length>1&&currentMode===0`)
 await check('resume',`goBack()&&page==='hub'&&modal.open&&!!$('gapBack')`)
 await check('second leg',`$('gapBack').click();page==='geo'&&$('origin').value==='梅园食堂'&&$('target').value==='文理学部第五教学楼'&&arrival()===gapBase+46*60000&&$('buffer').value==='5'`)
 await check('no passive writes',`goBack()&&goBack()&&gapBefore===JSON.stringify([nowPlans(),read('home.route',null)])`)
 await check('miss by three',`$('lxFree').value=28;$('lxGo').click();!$('lxMatches').children.length&&$('lxReason').innerText.includes('还差 3 分钟')`)
 await check('adjust to fit',`$('lxReason').querySelector('button').click();$('lxStay').value==='12'&&!!$('lxMatches').children.length`)
 await check('manual target',`write('whu.plans',[{at:gapBase+40*60000,name:'讲座'}]);$('lx-gap').click();!$('lxMatches').children.length&&$('lxTo').value===''&&$('lxReason').innerText.includes('地点')`)
 await check('return',`$('lxTo').value='return';$('lxGo').click();$('lxMatches').children.length>0`)
 await check('find breaks',`(()=>{
  const d=Date.parse(cn(Date.now()+86400000).slice(0,10)+'T10:00+08:00')
  const p=(a,b,placeId,courseSeries='')=>({at:d+a*60000,until:d+b*60000,placeId,courseSeries,name:'安排'+a,id:String(a)})
  write('whu.plans',[p(-50,0,4838,'a'),p(15,30,3997),p(75,135,3291,'b')])
  openClasses(d)
  return document.querySelector('.classGap').textContent.includes('45 分钟')
 })()`)
 await check('choose longest continuous break',`document.querySelector('.classGap').click();page==='hub'&&$('lxFrom').value==='梅园食堂'&&$('lxTo').value==='文理学部第五教学楼'&&$('lxFree').value==='45'&&$('gapSlot').options.length===3`)
 await shot('gap-selected')
 await check('choose earlier break',`$('gapSlot').selectedIndex=1;$('gapSlot').onchange();$('lxFrom').value==='武汉大学图书馆'&&$('lxTo').value==='梅园食堂'&&$('lxFree').value==='15'`)
 await check('return to class day',`goBack()&&page==='classesPage'&&document.activeElement.className==='classGap'`)
 await check('future itinerary',`document.querySelector('.classGap').click();$('lxMatches').firstElementChild.click();$('gapSave').click();!!$('gapCommit')&&nowPlans().length===3`)
 await check('no writes on reject',`$('gapCancel').click();!!$('gapSave')&&nowPlans().length===3`)
 await check('new conflict before commit',`$('gapSave').click();window.beforeGap=nowPlans();write('whu.plans',[...beforeGap,{at:beforeGap[1].until,name:'临时安排'}]);$('gapCommit').click();$('gapStatus').textContent.includes('重叠')&&!nowPlans().some(p=>p.gapTrip)`)
 await check('save once',`write('whu.plans',beforeGap);$('gapCommit').click();nowPlans().length===4&&nowPlans().filter(p=>p.gapTrip).length===1&&!!$('gapRemove')&&!!document.querySelector('.gapResume')`)
 const savedAt=await run('nowPlans().find(p=>p.gapTrip).at')
 await send('Page.reload')
 await pause(1200)
 await check('persist and resume',`window.realNow=Date.now;Date.now=()=>${savedAt}+40*60000;paintLobby();$('today-plan-0').click();!!$('gapBack')&&!!$('gapDirect')&&$('gapStatus').textContent.includes('最晚')`)
 await shot('gap-late')
 await check('continue via today',`$('gapBack').click();page==='geo'&&$('target').value==='文理学部第五教学楼'&&goBack()&&page==='lobby'&&!!$('gapRemove')`)
 await check('class rescheduled',`goBack();window.changed=nowPlans();changed[3].at+=60000;write('whu.plans',changed);$('today-plan-0').click();$('gapStatus').textContent.includes('更改')&&!$('gapBack')`)
 await check('remove only itinerary',`$('gapRemove').click();$('gapRemoveConfirm').click();!modal.open&&nowPlans().length===3&&!nowPlans().some(p=>p.gapTrip)`)
 await run('Date.now=realNow;true')
 await send('Browser.close');return
}
if(process.argv.includes('--departure')){
 const fixture=`(()=>{
  const at=Date.parse(cn(Date.now()+86400000).slice(0,10)+'T14:05:00+08:00')
  const p={name:'地图学',courseSeries:'qa',id:'qa1',at,until:at+3600000,placeId:byName('万林艺术博物馆').id,location:'万林'}
  write('whu.plans',[p]);openClasses(at);document.querySelector('.classDeparture').click()
  return page==='geo'&&!$('cfLeave').hidden&&$('cfWhen').innerText.includes('出发')&&$('cfLesson').innerText.includes('地图学')
 })()`
 await check('class departure',fixture)
 await check('preview time',`$('cfApply').click();$('cfTime').textContent.includes('13:')&&$('cfHint').textContent.includes('树荫')&&$('cfKey').innerText.includes('楼影')`)
 await run('$("cfLeave").scrollIntoView({block:"center"});true')
 await shot('class-departure')
 await check('departure pace and buffer',`(()=>{
  $('cfSpeed').value='55';$('cfSpeed').onchange()
  $('cfBuffer').value='15';$('cfBuffer').onchange()
  if($('speed').value!=='55'||$('buffer').value!=='15'||$('cfApply').hidden)return false
  return /提前 (1[5-9]|[2-9]\\d) 分钟/.test($('cfReason').textContent)&&$('cfFrom').textContent.includes('核对')
 })()`)
 await check('class route conflict and previous classroom',`(()=>{
  const p=nowPlans()[0],prev={...p,id:'qa0',name:'上节课',placeId:byName($('origin').value).id,at:p.at-3600000,until:p.at-60000}
  write('whu.plans',[prev,p]);$('cfBuffer').onchange()
  const ok=$('cfApply').hidden&&!$('cfLive').hidden&&$('cfReason').textContent.includes('冲突')&&$('cfFrom').textContent.includes('上节课')
  write('whu.plans',[p]);$('cfBuffer').onchange()
  return ok&&!$('cfApply').hidden
 })()`)
 await check('selected lesson live routes with manual fallback',`(()=>{
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(yes,no)=>{window.refuse=no}}})
  const mode=currentMode,p=nowPlans()[0],from=byName($('origin').value)
  $('cfLive').click();refuse({code:1})
  if(finder.goal.id!==p.placeId||finder.start||guideActive||currentMode!==mode)return false
  manualStart(from)
  return !guideActive&&!$('routeTray').hidden&&$('findStatus').innerText.includes('上课')&&currentMode===mode
 })()`)
 await check('arrival warning uses current walking time',`(()=>{
  const clock=Date.now,plan=nowPlans()[0],walk=engine.estimate(selected,+$('speed').value)
  try{
   Date.now=()=>plan.at-(walk+3)*60000
   courseArrival()
   if(!$('findStatus').textContent.includes('仅提前 3 分钟'))return false
   Date.now=()=>plan.at-(walk-1)*60000
   courseArrival()
   return $('findStatus').textContent.includes('预计迟到 1 分钟')
  }finally{Date.now=clock}
 })()`)
 await check('return to class','goBack()&&page==="classesPage"&&nowPlans().length===1')
 await send('Browser.close');return
}
if(process.argv.includes('--weather-live')){
 await run('$("openFuture").click();true')
 for(let i=0;i<65&&await run('waitingWeather');i++)await pause(250)
 await check('live hourly response','tripWeather.usable(hourlyWeather)&&!weatherFailed&&Object.keys(hourlyWeather.rows).length>=24')
 await run(`$('cfDate').value=cn(Date.now()+86400000).slice(0,10);$('cfSlider').value=720;$('cfSlider').oninput();$('cfSlider').onchange();$('cfCompare').open=true;true`)
 await pause(300)
 await check('tomorrow at noon',`$('cfConditions').innerText.includes('体感')&&$('cfSlots').innerText.includes('%')&&$('cfHint').innerText.includes('地表')`)
 await shot('weather-live')
 await send('Browser.close');return
}
if(process.argv.includes('--messages')){
 await size(320,700)
 await run(`(()=>{
  const id=DATA.signup.rows[0].id
  write('lx.fav',[id])
  write('lx.watch.v1',{seen:{},alerts:[{id,change:'报名截止调整',at:Date.now(),read:false}]})
  return true
 })()`)
 await send('Page.reload');await pause(1500)
 await check('inbox sources',`(()=>{
  const t=Date.now(),d=cn(t).slice(0,10)
  DATA.notices.length=0
  homeFeed=['a','b'].map(k=>({t:'实验室开放公告',d,u:'https://www.whu.edu.cn/'+k,s:'实验中心'}))
  homeFeed.push({t:'过期',d:'2001-01-01',u:'https://whu.edu.cn/old'})
  write('whu.plans',[{id:'x',name:'课程讨论',location:'教五 201',courseSeries:'fixture',early:10,at:t+300000},{id:'y',name:'未到',early:1,at:t+3600000},{id:'z',name:'关闭',early:-1,at:t-5000}])
  paintLobby()
  $('openInbox').click()
  return page==='messagePage'&&$('inboxBadge').textContent==='3'&&document.querySelectorAll('.messageRow').length===3
 })()`)
 await shot('inbox')
 await check('room','document.querySelector(".messageRow.plan").innerText.includes("教五 201")')
 await check('fits', 'document.documentElement.scrollWidth<=innerWidth')
 await check('contest dialog','(document.querySelector(".messageRow.contest").click(),modal.open&&goBack()&&page==="messagePage"&&$("inboxBadge").textContent==="2")')
 await check('category read','($("messageTabs").children[3].click(),$("readMessages").click(),$("unreadOnly").click(),!document.querySelector(".messageRow")&&$("inboxBadge").textContent==="1")')
 await run('$("messageTabs").children[0].click();document.querySelector(".messageRow.notice").click();true')
 await pause(600)
 await check('opens notice',native?'launchState==="notice"':'page==="reader"&&!!frame')
 if(!native)await run('readerAction("back");true')
 await check('read shared','page==="messagePage"&&read("whu.marked",[]).length===2&&$("inboxBadge").hidden&&goBack()&&page==="lobby"')
 await check('read persists','($("openInbox").click(),$("inboxBadge").hidden&&document.querySelectorAll(".messageRow.seen").length===3)')
 await check('class jump and return','(document.querySelector(".messageRow.plan").click(),page==="classesPage"&&goBack()&&page==="messagePage")')
 await check('notice revision',`(()=>{
  const a=homeFeed[0],b={...a,t:'实验室开放时间调整',deadline:'2027-05-01'}
  revisions.receive([a]);revisions.receive([b,a]);revisions.receive([b]);revisions.receive([])
  $('revisionLog').click()
  const button=$('revisionList').querySelector('.revisionCheck')
  button.click()
  if(!revisions.list()[0].reviewed)return false
  button.click()
  return !revisions.list()[0].reviewed&&revisions.list().length===1&&revisions.current()[0].t===b.t&&$('revisionList').innerText.includes(b.t)&&$('revisionList').innerText.includes('实验室开放公告')&&$('revisionList').querySelector('a').href===a.u&&goBack()
 })()`)
 await check('notice reversal',`(()=>{
  const b=homeFeed[0]
  revisions.receive([{...b,t:'实验室开放公告',deadline:''}])
  revisions.receive([b])
  return revisions.list().length===3
 })()`)
 await check('partial publisher outage and pending filter',`(()=>{
  const a={t:'临时公告',d:'2026-12-24',u:'https://example.edu/partial'}
  revisions.receive([a]);revisions.receive([{...a,u:'https://example.edu/other'}])
  revisions.receive([{...a,t:'恢复后调整'}])
  const first=revisions.list()[0]
  if(first.id!==a.u||!first.before.includes(a.t))return false
  revisions.show('notice',a.u)
  $('revisionPending').click()
  const row=$('revisionList').querySelector('details')
  row.querySelector('.revisionCheck').click()
  if(!row.hidden||!$('revisionList').innerText.includes('待核对 0 条'))return false
  $('revisionPending').click()
  return !row.hidden&&goBack()
 })()`)
 await check('partial metadata preserves search and avoids false withdrawal',`(()=>{
  const u='https://example.edu/metadata',t='开放日',d='2026-12-25'
  const full={u,t,d,s:'测试',body:'现场安排',digest:'摘要',event:'2026-12-31'}
  DATA.notices.push(full)
  revisions.receive([{url:u,title:t,date:d,source:'测试'}])
  const entry=revisions.current().find(r=>r.u===u)
  if(entry.body!==full.body||entry.digest!==full.digest||revisions.list().some(x=>x.id===u))return false
  revisions.receive([{u,t,d,s:'测试',event:''}])
  const changes=revisions.list().filter(x=>x.id===u)
  if(changes.length!==1||!changes[0].before.includes(full.event))return false
  revisions.receive([{u,t:t+'第二版',d}])
  return !revisions.current().find(r=>r.u===u).body
 })()`)
 await check('track time and quoted source history',`(()=>{
  const url='https://example.edu/entry',id='fixture:tracks'
  const f={id,name:'报名测试',sites:[{url}],notices:[],tracks:[{label:'甲组',until:'2027-03-01',time:'12:00'}]}
  const feed=(day,quote)=>({at:'2026-12-25T12:00:00+08:00',rows:{[url]:{ids:[id],nodes:[{day,kind:'报名截止',quote,url}]}}})
  const a=feed('2027-02-01','原始日期'),b=feed('2027-02-03','调整日期 <em>样例</em>')
  b.catalogue=[{...f,tracks:[{...f.tracks[0],time:'14:00'}]}]
  revisions.contests(new Map([[id,f]]),a,b)
  revisions.show('contest',id)
  const r=revisions.list()[0],box=$('revisionList')
  return r.before.includes('甲组 2027-03-01 12:00')&&r.after.includes('14:00')&&box.querySelectorAll('blockquote a').length===2&&!box.querySelector('em')&&box.innerText.includes('调整日期')&&goBack()
 })()`)
 await send('Browser.close');return
}
if(process.argv.includes('--sync')){
 await size(320,700)
 await run('openClasses();true')
 await shot('sync-entry')
 await run('document.documentElement.dataset.whuHelper="1";if(native)Campus.openSchool=()=>window.schoolRequested=true;$("schoolSync").click();$("connectPortal").click();true')
 await check('sync opens',native?'schoolRequested':'!!$("endPortal")')
 const collect=fs.readFileSync('schedule-table.js','utf8')
 const table='<table><tr><th>课程名称</th><th>上课日期</th><th>开始时间</th><th>结束时间</th><th>教室</th></tr><tr><td>地图学</td><td>2027/3/1</td><td>08:00</td><td>09:35</td><td>教五 201</td></tr></table>'
 const grid='<table><tr><th>节次</th><th>星期一</th><th>星期二</th><th>星期三</th></tr><tr><td>一</td><td></td><td><div class="timetable_con"><span class="title">线性代数</span><br>(1-2节)1-6周(单)<br>地点：教三 301</div></td><td></td></tr></table>'
 const take=async html=>run('(()=>{'+collect+';let el=document.createElement("div");document.body.append(el);el.innerHTML='+JSON.stringify(html)+';const rows=whuTables(el);el.remove();return rows})()')
 if(await take('<table><tr><td>无课程</td></tr></table>'))throw Error('unrelated table')
 const one=await take(table),many=await take(grid)
 if(!one||!many)throw Error('missing table rows')
 const payload=JSON.stringify([...one,...many])
 await run('window.sample='+JSON.stringify(payload)+';'+(native?'receiveCourses(sample)':'document.dispatchEvent(new CustomEvent("whu-classes",{detail:sample}))')+';true')
 await run(`window.fillTerm=()=>{
 $('weekOne').value='2027-03-01'
 $('sFrom1').value='08:00';$('sTo1').value='08:45'
 $('sFrom2').value='08:50';$('sTo2').value='09:35'
 $('schoolForm').oninput()
 };fillTerm();true`)
 await check('sync preview','!!$("applySchool")&&$("syncDiff").textContent.includes("新增 4")&&!nowPlans().length')
 await shot('sync')
 await check('sync apply',' $("applySchool").click();nowPlans().length===4&&cn(nowPlans()[3].at)==="2027-03-30T08:00"&&nowPlans()[1].location.includes("301")')
 await check('idempotent','receiveCourses(sample);!$("applySchool")&&$("syncDiff").textContent.includes("已有 4")')
 await check('preserve calendar','write("whu.plans",nowPlans().concat({id:"88",name:"手动日程",at:Date.now()}));receiveCourses(sample.replace("教五 201","教五 202"));$("applySchool").click();nowPlans().length===5&&nowPlans().some(p=>p.location==="教五 202")')
 await check('automatic update',`write('whu.syncPrefs',{...read('whu.syncPrefs',{}),quick:true});receiveCourses(sample.replace('教五 201','文理教五 203'));!modal.open&&nowPlans().some(p=>p.location==='文理教五 203'&&p.placeId===3291)`)
 await check('incomplete result protects calendar','receiveCourses("[]");nowPlans().length===5')
 await send('Browser.close');return
}
if(process.argv.includes('--classes')){
 await size(320,700)
 await check('empty calendar','$("classEntry").click();page==="classesPage"&&document.body.scrollWidth<=320')
 await check('preview invalid',' $("classImport").click();$("classRows").value="错误,2026-02-30,08:00,09:00";$("classForm").requestSubmit();!$("classSave")&&$("classPreview").textContent.includes("无效")')
 await check('preview duplicates and overlap',`window.classDateTest=cn(Date.now()+86400000).slice(0,10)
 const line="高等数学,"+classDateTest+",08:00,09:35,文理教五 201,3,2"
 $("classRows").value=[line,line,"大学英语,"+classDateTest+",09:00,10:00,教三 101"].join(String.fromCharCode(10))
 $("classEarly").value="10";$("classForm").requestSubmit()
 $("classPreview").innerText.includes("重复 3")&&$("classPreview").innerText.includes("冲突 1")&&!nowPlans().length`)
 await shot('class-preview')
 await check('save classes',' $("classSave").click();nowPlans().length===4&&nowPlans()[2].at-nowPlans()[0].at===14*86400000&&document.body.scrollWidth<=320')
 await pause(300)
 if(native)await check('registered','nowPlans().every(x=>x.notified)')
 await shot('class-week')
 await check('class navigation','document.querySelector(".classCard .classGo").click();page==="geo"&&finder.goal.n.includes("第五教学楼")&&goBack()&&page==="classesPage"&&$("classAgenda").innerText.includes("高等数学")')
 await check('class building details',`document.querySelector('.classBuilding').click();page==='buildingPage'&&goBack()&&page==='classesPage'`)
 await check('edit one','document.querySelector(".classCard .classRow button").click();$("className").value="微积分";$("classForm").requestSubmit();$("classSave").click();nowPlans().length===4&&nowPlans()[0].name==="微积分"')
 await pause(200)
 await check('remove one','document.querySelector(".classCard .classRow button:nth-child(2)").click();$("removeClass").firstChild.click();nowPlans().length===3&&goBack()&&page==="lobby"')
 await check('series only','openClasses(nowPlans()[1].at);document.querySelector(".classCard .classRow button:nth-child(2)").click();$("removeClass").children[1].click();nowPlans().length===1&&nowPlans()[0].name==="大学英语"')
 await check('add today','openClasses();$("classAdd").click();$("className").value="地图学";$("classRoom").value="教三 202";$("classFrom").value="00:00";$("classTo").value="23:59";$("classForm").requestSubmit();$("classSave").click();goBack();$("today-plan-0").textContent.includes("地图学")')
 await check('today to class',' $("today-plan-0").click();page==="classesPage"&&$("classAgenda").textContent.includes("地图学")')
 await send('Browser.close');return
}
if(process.argv.includes('--today')){
 await shot('lobby')
 await check('compact summary','$("todayRows").children.length===3&&$("recent").hidden')
 await check('today fixtures',`(()=>{
  const t=Date.parse('2026-12-30T10:00:00+08:00')
  window.fixtureTime=t
  write('whu.plans',[{name:'明天',at:t+86400000},{name:'过期',at:t-7200000},{name:'下午的实验课',at:t+7200000},{name:'跨日讨论',at:t-43200000,until:t+60000}])
  write('lx.fav',DATA.signup.rows.filter(f=>['2026-12-30','2026-10-31','2027-01-15'].includes(f.until)).map(f=>f.id))
  homeFeed=[{t:'关于期末考试期间临时调整教学楼开放时间的通知',d:'2026-12-30',u:'https://example.org/notice',s:'测试'},{t:'已办停电',d:'2026-12-30',u:'https://example.org/old'}]
  write('whu.finished',['https://example.org/old'])
  paintToday(t)
  return $('today-plan-0').textContent.includes('跨日讨论')&&$('today-notice-0').textContent.includes('期末考试')&&$('today-race-0').textContent.includes('今天截止')
 })()`)
 await shot('today')
 await size(320,700)
 await check('more and small screen',`$('todayToggle').click();paintToday(fixtureTime);document.body.scrollWidth<=320&&!!$('today-plan-1')&&!!$('today-race-1')&&!$('todayRows').textContent.includes('过期')&&!$('todayRows').textContent.includes('明天')`)
 await shot('today-more')
 await check('race detail',`$('today-race-0').click();page==='hub'&&modal.open&&goBack()&&goBack()&&page==='lobby'`)
 await pause(250)
 await run("paintToday(fixtureTime);$('today-notice-0').click();true")
 if(native)await check('notice action','launchState==="notice"')
 else{
  for(let i=0;i<50;i++){if(await run('!!frame?.contentDocument?.querySelector("dialog[open]")'))break;await pause(100)}
  await check('open notice','frame.contentDocument.querySelector("dialog").innerText.includes("期末考试")&&goBack()')
  await pause(350);await check('return to home','page==="lobby"')
 }
 await send('Browser.close');return
}
if(!process.argv.includes('--cross')){
await shot('lobby')
if(process.argv.includes('--sections')){
 await size(320,700)
 await check('four services','document.querySelectorAll("#destinations .dest").length===4&&document.body.scrollWidth<=320')
 const waitReader=async selector=>{
  if(native)return
  for(let i=0;i<50;i++){
   if(await run('!!frame?.contentDocument?.querySelector('+JSON.stringify(selector)+')'))return
   await pause(100)
  }
  throw Error('Reader failed to load '+selector)
 }
 await run('$("myHome").click();true');await waitReader('#edit43')
 if(native){
  await check('profile bridge','launchState==="profile"')
  await run('readerAction("back");$("luo").click();true')
  await check('contest bridge','launchState==="feed"&&(readerAction("contest"),page==="hub")')
 }else{
  await check('profile','frame.contentDocument.querySelector("#edit43")&&!frame.contentDocument.querySelector("[data-view=find]")&&frame.contentDocument.body.scrollWidth<=320')
  await shot('profile')
  await check('saved places return','frame.contentDocument.querySelector("[data-whu=favs]").click();page==="hub"&&goBack()&&page==="reader"&&!!frame.contentDocument.querySelector("#edit43")')
  await check('watched races return','frame.contentDocument.querySelector("[data-whu=stars]").click();page==="hub"&&goBack()&&page==="reader"')
  await check('profile dialog','frame.contentDocument.querySelector("#edit43").click();goBack()&&page==="reader"&&!frame.contentDocument.querySelector("dialog[open]")')
  await run('frame.contentDocument.querySelector(".whuBack").click();true');await pause(220)
  await check('profile exit','page==="lobby"&&document.activeElement.id==="myHome"')
  await run('$("luo").click();true');await waitReader('.newsSwitch')
  await shot('feed')
  await check('feed','frame.contentDocument.querySelector("[data-whu=contest]").click();page==="hub"&&!$("newsTabs").hidden')
 }
 await check('catalogue','document.body.scrollWidth<=320&&$("lxList").children.length===237')
 await shot('races')
 await check('filters', '$("lxMore").click();$("lxFilters").querySelector("select").getClientRects().length===1')
 await check('collapse filters', '$("lxMore").click();!$("lxFilters").querySelector("select").getClientRects().length')
 await check('tasks return','document.querySelector("#lx-plan").click();$("taskFilter").value==="race"&&goBack()&&page==="hub"&&document.activeElement.id==="lx-plan"')
 await run('$("feedTab").click();true');await pause(650)
 if(native)await check('return bridge','launchState==="feed"&&(readerAction("back"),page==="lobby")')
 else{
  await check('back to feed','page==="reader"&&!!frame.contentDocument.querySelector("#lookup")')
  await run('history.back();true');await pause(300)
  await check('browser back','page==="lobby"')
  await run('openGeo();luo(true);true');await waitReader('dialog[open]')
  await run('goBack()');await pause(400)
  await check('calendar origin','page==="geo"&&goBack()&&page==="lobby"')
 }
 await check('places',' $("lx-places").click();$("newsTabs").hidden&&!$("hubTabs").innerText.includes("发现")&&goBack()')
 await run('home();$("mealEnter").click();true');await shot('dinner')
 await run('home();$("studyList").click();true');await shot('tasks')
 await send('Browser.close');return
}
await check('synthetic isolated', '$("garden").click();modal.open&&modal.innerText.includes("模拟")&&page==="lobby"&&goBack()')
await check('garden paths','$("garden").click();$("gResult").innerText.includes("200 米")')
await check('garden map choice','document.querySelector("#gMap [data-place=d]").dispatchEvent(new MouseEvent("click",{bubbles:true}));$("gTo").value==="d"')
await check('garden empty','$("gList").closest("details").open=true;$("gText").value="无此地";$("gText").oninput();$("gList").innerText.includes("没有")')
await run('goBack()')
await check('winter shade','$("garden").click();$("gNoon").click();$("gResult").innerText.includes("250 米")')
await check('timeline changes','window.beforeMap=$("gMap").innerHTML;$("gTime").value=120;$("gTime").oninput();beforeMap!==$("gMap").innerHTML')
await run('goBack()')
await check('garden 2.5D state','$("garden").click();$("gNoon").click();$("gTime").value=60;$("gTime").oninput();window.oldSummary=$("gResult").innerText;$("gTilt").click();$("gShade").click();$("gShade").click();$("gTime").value==="60"&&$("gResult").innerText===oldSummary&&$("gAngle").innerText.includes("2.5D")')
await shot('garden')
await check('garden flat fallback','$("gTilt").click();$("gAngle").innerText.includes("二维")&&goBack()')
await check('assistant offline','(async()=>{$("garden").click();$("gChat").open=true;await $("gModel").onclick();return $("gAnswer").textContent.includes("本地规则")})()')
await check('apply suggestion','$("gApply").click();$("gTo").value==="e"&&$("gPref").value==="cool"&&goBack()')
if(process.argv.includes('--bench')){
 const os=require('os')
 console.log('host',os.platform(),os.release(),os.cpus()[0].model,(await send('Browser.getVersion')).product)
 const timings=[]
 for(let i=0;i<8;i++){
  await send('Page.reload')
  await pause(850)
  timings.push(await run('performance.getEntriesByName("first-contentful-paint")[0]?.startTime'))
 }
 console.log('FCP ms',timings)
 for(const [w,h] of [[375,812],[430,932],[768,1024],[1366,900]]){
  await size(w,h)
  await check('brand '+w,'document.title.startsWith("whuhome")&&$("brand").innerText.trim()==="whuhome"&&document.body.scrollWidth<=innerWidth')
  await run('$("garden").click();$("gNoon").click();$("gChat").open=true;true')
  await pause(450)
  console.log('widths',await run('[modal.clientWidth,modal.scrollWidth,$("lab").clientWidth,$("lab").scrollWidth,...Array.from($("lab").querySelectorAll("*")).filter(el=>el.getBoundingClientRect().right>$("lab").getBoundingClientRect().right+1).map(el=>el.id||el.tagName).slice(0,8)]'))
  await check('viewport '+w,'modal.scrollWidth<=modal.clientWidth+1&&$("lab").scrollWidth<=$("lab").clientWidth+1')
  await shot('garden-'+w)
  await run('goBack()')
 }
 await size(390,884)
 await run('$("garden").click();$("gNoon").click();true')
 await shot('comparison')
 await run('$("gChat").open=true;$("gAsk").click();$("gChat").scrollIntoView();true')
 await shot('assistant')
 await run('$("gChat").open=false;modal.scrollTop=0;true')
 const stats=await run(`(async()=>{
 const graph=Twin.graph(Twin.demo),t=Date.parse('2026-12-21T12:24:00+08:00')
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const routes=[],timeline=[],map=[]
 for(let i=0;i<40;i++){
  let now=performance.now()
  for(let j=0;j<100;j++)Twin.compare(graph,'a','c',t+j*60000)
  routes.push((performance.now()-now)/100)
  now=performance.now()
  $('gTime').value=i%9*15;$('gTime').oninput();await frame();await frame()
  timeline.push(performance.now()-now)
  now=performance.now()
  $('gTilt').click();await frame();await frame()
  map.push(performance.now()-now)
 }
 const p=a=>[a.sort((x,y)=>x-y)[19],a[37]]
 return {routes:p(routes),timeline:p(timeline),map:p(map),heap:performance.memory?.usedJSHeapSize}
 })()`)
 console.log('bench',JSON.stringify(stats))
 await check('cross midnight','$("gDate").value="2026-12-31T23:45";$("gTime").value=30;$("gTime").oninput();$("gStamp").innerText.includes("01-01 00:15")&&$("gResult").innerText.includes("夜间")')
 await check('rapid latest','for(let i=0;i<80;i++){$("gTime").value=i%9*15;$("gTime").oninput()}$("gStamp").innerText.includes("+105")')
 await send('Browser.close');return
}
await run('window.previousRoute=JSON.stringify(read("home.route",null));true')
if(process.argv.includes('--future')){
 await run('weatherTried=Date.now();true')
}
await check('real data entry','$("openFuture").click();!$("campForecast").hidden&&page==="geo"&&DATA.campus.rows.length>=200&&!modal.open')
if(process.argv.includes('--future')){
 await check('trip rain and radiation',`(()=>{
  const now=Date.now(),base=Math.floor(now/3600000)*3600000
  const time=Array.from({length:49},(_,i)=>cn(base+i*3600000))
  const series=n=>time.map(()=>n)
  receive(151,JSON.stringify({utc_offset_seconds:28800,current:{time:cn(now),precipitation:0,temperature_2m:25,cloud_cover:24},
   hourly:{time,temperature_2m:series(26),apparent_temperature:series(28),precipitation_probability:series(75),precipitation:series(1),direct_radiation:series(500),cloud_cover:series(55)}}),'')
  $('cfDate').value=cn(now+86400000).slice(0,10);$('cfSlider').value=720;$('cfSlider').oninput();$('cfSlider').onchange()
  return $('cfConditions').innerText.includes('75%')&&$('cfAdvice').innerText.includes('带伞')&&$('cfRoutes').innerText.includes('爬升')&&$('cfHint').innerText.includes('地表')
 })()`)
 await check('new forecast invalidates projection cache',`(()=>{
  const model=mapUI.shadePlan().model,old=model.estimate,cache=hourlyWeather
  let calls=0
  model.estimate=(...args)=>{calls++;return old(...args)}
  try{
   hourlyWeather={...cache};mapUI.refreshForecast()
   return calls>0&&$('cfConditions').innerText.includes('75%')
  }finally{model.estimate=old;hourlyWeather=cache}
 })()`)
 await check('weather fallback','(receive(151,"","offline"),$("cfStatus").innerText.includes("更新失败")&&$("cfConditions").innerText.includes("75%"))')
 await check('weather offline cache, reconnect and stale response',`(()=>{
  const original=window.fetch,bridge=window.Campus?.request,cache=hourlyWeather
  try{
   Object.defineProperty(navigator,'onLine',{configurable:true,value:false})
   updateWeather(false)
   if(waitingWeather||!$('cfStatus').innerText.includes('缓存')||!$('cfConditions').innerText.includes('75%'))return false
   window.fetch=()=>new Promise(()=>{})
   if(native)Campus.request=()=>{}
   Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
   window.dispatchEvent(new Event('online'))
   const first=weatherRequest?.id
   if(!waitingWeather||!(first<0))return false
   window.dispatchEvent(new Event('offline'))
   if(waitingWeather||weatherRequest)return false
   updateWeather(false)
   receive(first,'','offline')
   if(!waitingWeather||weatherRequest.id===first)return false
   stopWeather('timeout')
   return !waitingWeather&&!$('cfRefresh').disabled&&hourlyWeather===cache
  }finally{
   delete navigator.onLine;window.fetch=original
   if(native)Campus.request=bridge
   stopWeather('timeout')
  }
 })()`)
 await check('expired forecast','(hourlyWeather.at-=10800001,$("cfSlider").oninput(),$("cfSlider").onchange(),$("cfConditions").innerText.includes("离线")&&!$("cfAdvice").innerText.includes("带伞"))')
 await run('hourlyWeather=null;weatherFailed=false;true')
}
await check('real forecast','$("cfDate").value="2026-12-21";$("cfSlider").value=900;$("cfSlider").oninput();$("cfSlider").onchange();$("cfSky").textContent.includes(DATA.campus.rows.filter(b=>b[2]||b[3]||b[6]).length+"/"+DATA.campus.rows.length)&&$("cfRoutes").children.length===routes.length')
await pause(400)
await shot('campus-future')
await check('shade beats shortest',`(()=>{
 const r=routes.find(x=>x.modes.includes(1))
 window.sunPath=r.path.join()
 $('cfRoutes').children[routes.indexOf(r)].click()
 if(selected!==r||currentMode!==1||!$('cfAdvice').innerText.includes('遮阴多'))return false
 return r.shadow.ratio>routes[0].shadow.ratio+.20&&r.shadow.parts.some(x=>x.kind==='tree')&&!$('cfKey').hidden&&$('cfRoutes').innerText.includes('遮阴')&&!$('cfRoutes').innerText.includes('树多')
})()`)
await check('preference distance cap',`(()=>{
 $('cfPrefs').click()
 $('shadeLimit').value='0';$('slopeWeight').value='30';$('walkForm').requestSubmit()
 return !modal.open&&routes.find(x=>x.modes.includes(1)).length<=routes[0].length+.001&&read(prefsKey,null).effort===30
})()`)
await check('preference cancel and reset',`(()=>{
 $('cfPrefs').click();$('walkReset').click();goBack()
 if(walkPrefs.detour!==0)return false
 $('cfPrefs').click();$('walkReset').click();$('walkForm').requestSubmit()
 return walkPrefs.detour===30&&walkPrefs.effort===13&&routes.find(x=>x.modes.includes(1)).path.join()===sunPath
})()`)
await check('remote coverage',`$('cfModel').value==='remote'&&DATA.campus.rows.filter(b=>b[6]).length>400&&$('cfSource').textContent.includes('遥感补充')`)
await check('feature layers',`Array.from($('cfPlaces').children).every(b=>{b.click();const on=b.getAttribute('aria-pressed')==='true';b.click();return on&&b.getAttribute('aria-pressed')==='false'})`)
await check('shade field verification privacy and clock',`(()=>{
 const now=Date.now,day=Date.parse('2026-06-21T12:00:00+08:00')
 const key='lx.shadeChecks.v1'
 try{
  Date.now=()=>day+12*3600000
  $('cfVerify').click()
  if($('cfVerify').getAttribute('aria-pressed')!=='false')return false
  Date.now=()=>day
  $('cfVerify').click()
  if($('cancelVerify').hidden)return false
  $('cancelVerify').click()
  if(!$('cancelVerify').hidden)return false
  $('cfVerify').click();goBack()
  if($('cfVerify').getAttribute('aria-pressed')!=='false'||page!=='geo')return false
  $('cfVerify').click()
  mapUI.verifyPoint([-100,-100])
  if(modal.open)return false
  const sample=selected.shadow.parts.find(p=>p.kind==='sun').points
  const point=sample[0].map((x,j)=>(x+sample[1][j])/2)
  mapUI.verifyPoint(point)
  if(!$('shadeSeen')||$('shadeSeen').value)return false
  $('shadeSeen').value='tree';Date.now=()=>day+121000;$('shadeForm').requestSubmit()
  if(read(key,[]).length||!$('shadeStatus').innerText.includes('重新选点'))return false
  goBack();Date.now=()=>day
  $('cfVerify').click();mapUI.verifyPoint(point);$('shadeSeen').value='sun';$('shadeForm').requestSubmit()
  const [row]=read(key,[])
  if(!row||row.at!==day||row.seen!=='sun'||Object.keys(row).sort().join()!=='at,expected,seen')return false
  goBack();$('cfChecks').click()
  if(!$('checkRows').innerText.includes(row.expected==='sun'?'遮挡一致':'遮挡不符'))return false
  $('checkRows').querySelector('button').click();goBack()
  return read(key,[]).length===0&&selected.path.join()===sunPath
 }finally{Date.now=now}
})()`)
await check('gate provenance and access scope',`(()=>{
 const layer=$('cfPlaces').querySelector('[data-feature=gate]')
 layer.click()
 for(const [name,article] of [['凌波门','3353'],['弘毅门','16681'],['文澜门',null]]){
  const gate=DATA.campus.features.find(f=>f[3]===name)
  if(!mapUI.pickFeature(gate.slice(4,6)))return false
  const link=$('content').querySelector('a')
  if(article?link?.href!=='https://service.whu.edu.cn/info/1009/'+article+'.htm':!!link)return false
  goBack()
 }
 layer.click()
 return !modal.open
})()`)
await check('route facilities and map focus',`(()=>{
 $('cfAlong').click()
 const hits=campusFuture.alongRoute(selected.path.map(i=>DATA.net.pts[i]),DATA.campus.features)
 if(!hits.length||$('alongRows').children.length!==hits.length)return false
 $('alongRows').firstElementChild.click();$('alongReturn').click()
 $('alongRows').firstElementChild.click();$('alongFocus').click()
 const active=$('cfPlaces').querySelector('[aria-pressed=true]')
 if(modal.open||active?.dataset.feature!==hits[0].f[0])return false
 active.click();mapUI.fit()
 return selected.path.join()===sunPath
})()`)
await check('local field log',`(()=>{
 const gate=DATA.campus.features.find(f=>f[0]==='gate')
 const layer=$('cfPlaces').querySelector('[data-feature=gate]')
 layer.click()
 if(!mapUI.pickFeature(gate.slice(4,6)))return false
 $('fieldState').selectedIndex=1;$('fieldForm').requestSubmit()
 if(!$('fieldRows').innerText.includes('可通过'))return false
 goBack();$('cfRecords').click()
 const rows=read('lx.field.v1',[])
 if(rows.length!==1||Object.keys(rows[0]).sort().join()!=='at,id,state')return false
 $('fieldRows').querySelector('button').click()
 const empty=$('fieldRows').innerText.includes('暂无记录')
 goBack();layer.click()
 return empty&&!modal.open&&!read('lx.field.v1',[]).length
})()`)
await run('$("cfCompare").open=true;true')
await pause(300)
await shot('departure-slots')
await check('compare times',`$('cfBest').textContent.length>0&&$('cfSlots').children.length===6&&($('cfSlots').children[2].click(),selected.modes.includes(1)&&selected.path.join()!==sunPath&&($('cfLater').click(),true)&&$('cfTime').innerText.includes('14:00'))`)
await run('$("cfCompare").open=false;$("cfSlider").value=900;$("cfSlider").oninput();$("cfSlider").onchange();true')
await check('slider burst coalesced on release',`(()=>{
 const slider=$('cfSlider'),old=engine.alternatives
 let count=0
 engine.alternatives=(...args)=>{count++;return old(...args)}
 try{
  for(let i=0;i<36;i++){slider.value=865+i;slider.dispatchEvent(new Event('input'))}
  if(count!==0||!$('cfTime').textContent.includes('15:00')||!$('cfRoutes').hasAttribute('aria-busy'))return false
  slider.dispatchEvent(new Event('change'));slider.dispatchEvent(new Event('change'))
  return count===1&&!$('cfRoutes').hasAttribute('aria-busy')&&selected.path.join()===sunPath
 }finally{engine.alternatives=old}
})()`)
await run('$("cfSlider").value=865;$("cfSlider").dispatchEvent(new Event("input"));true')
await pause(320)
await check('slider idle commit',`!$('cfRoutes').hasAttribute('aria-busy')&&$('cfTime').textContent.includes('14:25')&&cn(selected.shadow.start).endsWith('14:25')`)
await run('$("cfSlider").value=900;$("cfSlider").oninput();$("cfSlider").onchange();true')
await check('unchanged projection reuse',`(()=>{
 const model=mapUI.shadePlan().model,old=model.estimate
 let calls=0
 model.estimate=(...args)=>{calls++;return old(...args)}
 try{
  mapUI.refreshForecast();mapUI.refreshForecast()
  return calls===0&&$('cfHint').textContent.includes('树荫')
 }finally{model.estimate=old}
})()`)
await check('future whatif','$("cfModel").value="whatif";$("cfModel").onchange();$("cfTilt").click();$("cfSky").innerText.includes("假设模拟")&&$("cfTime").textContent.includes("15:00")')
await check('future endpoints','$("cfA").value="武汉大学牌楼";$("cfA").onchange();$("cfB").value="工学部图书馆";$("cfB").onchange();$("cfRoutes").lastElementChild.click();selected===routes.at(-1)&&$("cfB").value===$("target").value')
await check('night fallback','$("cfSlider").value=0;$("cfSlider").oninput();$("cfSlider").onchange();$("cfSky").textContent.includes("夜间")&&$("cfRoutes").textContent.includes("无直射光")')
await check('layer restore','$("cfModel").value="levels";$("cfTilt").click();$("cfNow").click();mapUI.choose(0);$("campForecast").hidden&&goBack()')
await check('no forecast history','JSON.stringify(read("home.route",null))===previousRoute')
if(process.argv.includes('--future')){
 for(const w of [320,375,430,768,1366]){
  await size(w,w<500?760:950)
  await check('campus width '+w,'$("openFuture").click();$("cfModel").value="whatif";$("cfModel").onchange();$("cfSlider").value=540;$("cfSlider").oninput();$("cfSlider").onchange();$("cfTilt").click();document.body.scrollWidth<=innerWidth&&$("campForecast").scrollWidth<=$("campForecast").clientWidth')
  await shot('campus-'+w)
  await run('goBack()')
 }
}
await check('no forecast history','JSON.stringify(read("home.route",null))===previousRoute')
if(process.argv.includes('--future')){await send('Browser.close');return}
if(process.argv.includes('--garden')){await send('Browser.close');return}
await size(320,700)
await check('homepage modules','document.querySelectorAll("#destinations .dest").length===4&&$("sense").getClientRects().length===1')
await check('home tools', `(()=>{
 const toggles=document.querySelectorAll('.expandTools')
 if($('planWalk').getClientRects().length||$('lx-places').getBoundingClientRect().bottom>700)return false
 toggles[0].click()
 if(!$('findNews').getClientRects().length)return false
 toggles[1].click()
 if(!$('tools0').hidden||!$('planWalk').getClientRects().length)return false
 $('planWalk').click()
 if(page!=='geo')return false
 home()
 if(document.activeElement!==$('planWalk'))return false
 toggles[1].click()
 return $('tools5').hidden
})()`)
await check('assistant routes','$("askHub").click();$("routeChat").click();page==="geo"&&document.activeElement===$("ask")&&goBack()')
await check('race filter','$("lx-plan").click();$("taskFilter").value==="race"&&goBack()&&$("studyList").click()===undefined&&$("taskFilter").value==="all"&&goBack()')
await check('four groups visible','document.body.scrollWidth<=320&&$("studyList").getBoundingClientRect().bottom<=700')
await size(1366,900);await shot('desktop-home')
await size(390,884)
await check('course list','$("studyLibrary").click();document.querySelectorAll(".courseCard").length===3')
await shot('library')
if(!native){
 for(const [code,path] of [['calc','/calculus-atlas/'],['exam','/calculus-atlas/practice.html'],['english','/review/#/english']]){
  await check('open '+code,'document.querySelector("[data-course='+code+']").click();$("courseView").open&&$("courseBody").firstChild.src==="https://aaconad.github.io'+path+'"')
  if(process.argv.includes('--online')){
   await pause(5000)
   const tree=(await send('Page.getFrameTree')).frameTree
   console.log('remote',code,tree.childFrames?.[0]?.frame?.url)
  }
  await run('$("courseClose").click();true');await pause(100)
 }
}
await check('course task','document.querySelector(".courseCard.english button").click();$("studyForm").requestSubmit();read("study.v1").tasks[0].course==="english"')
await check('course timer','document.querySelector(".studyHero .solid").click();document.querySelector(".focusFace .taskCourse").textContent.includes("英语复习")')
await run('write("study.v1",null);home();true')
await check('study add','$("studyNew").click();$("studyName").value="复习遥感原理";$("studyCost").value=15;$("studyForm").requestSubmit();$("studyPane").innerText.includes("复习遥感原理")')
await check('study gap','write("whu.plans",[{name:"高数课",at:Date.now()+12*60000}]);$("studyList").click();!document.querySelector(".studyHero .solid")')
await check('study override','document.querySelector(".studyRow button:nth-child(3)").click();!!$("studyOverride")&&goBack()')
await check('study fit','write("whu.plans",[{name:"高数课",at:Date.now()+45*60000}]);$("studyList").click();!!document.querySelector(".studyHero .solid")')
await shot('study')
await check('study start','document.querySelector(".studyHero .solid").click();!!$("studyClock")')
await shot('focus')
await check('study pause','document.querySelector("#studyActions button").click();home();$("studyTimer").click();read("study.v1").timer.end===0')
await check('study resume','document.querySelector("#studyActions button").click();read("study.v1").timer.end>Date.now()')
await run('let studyTest=read("study.v1");studyTest.timer.end=Date.now()-10;write("study.v1",studyTest)')
await pause(1500)
await check('study report','$("studyList").click();document.querySelector(".studyRow .mark").click();$("studyWeek").click();$("studyPane").innerText.includes("15 分钟")&&$("studyPane").innerText.includes("完成 1 项")')
await run('write("whu.plans",[]);write("study.v1",null);home();true')
await check('meal first','write("whu.bites44",[{area:"桂园",place:"旧食堂",day:"2026-12-18",dish:"原有记录"}]);true')
await run("window.oldMealDocument=true")
await send('Page.reload')
for(let i=0;i<120;i++){
 await pause(100)
 try{if(await run("!window.oldMealDocument&&document.readyState==='complete'&&typeof document.getElementById('mealHistory')?.onclick==='function'"))break}catch{}
}
await check('journal preserved','$("mealHistory").click();$("logs44").textContent.includes("原有记录")&&goBack()')
await check('standalone meal','$("mealPick").click();page==="meals"&&!frame&&$("pick44").querySelector("strong")!==null')
await shot('meal')
await run(`Object.defineProperty(navigator,"geolocation",{configurable:true,value:{getCurrentPosition:(yes,no)=>{window.gYes=yes;window.gNo=no},watchPosition:(yes,no)=>{window.gWatch=yes;window.gWatchNo=no;return 7},clearWatch:(id)=>{window.gCleared=id}}});true`)
await run('window.testCoords=(accuracy)=>{let {mx,my,west,north}=DATA.raster,[x,y]=engine.pts[900];return {coords:{longitude:west+(x+2)/mx/12000,latitude:north-y/my/12000,accuracy}}};true')
await check('meal to map','window.mealBefore=$("pick44").textContent;window.canteen=document.querySelector("#pick44 .mealPlace span").textContent;document.querySelector("#pick44 .mealPlace").click();page==="geo"&&$("target").value===canteen&&!$("mealTrip").hidden')
await shot('meal-map')
await check('meal return','goBack()&&page==="meals"&&$("pick44").textContent===mealBefore')
await check('offsite map','let area=document.querySelector("#fields44 select");area.value="8";area.onchange();document.querySelector("#pick44 a.mealPlace").hostname==="uri.amap.com"')
await check('second cafeteria','area.value="5";area.onchange();document.querySelector("#pick44 button.mealPlace")!==null')
await check('reset area','area.value="0";area.onchange();true')
await check('swap dish','let oldDish=$("pick44").querySelector("strong").textContent;$("actions44").firstChild.click();$("pick44").querySelector("strong").textContent!==oldDish')
await check('log meal','home();$("mealLog").click();$("dish44").value="测试餐";$("place44").value="工学部二食堂";$("content").querySelector(".picked").click();$("logs44").textContent.includes("测试餐")')
await check('journal to map','document.querySelector("#logs44 .mealPlace").click();let awaitingFix=finder.pending&&!selected;gYes(testCoords(8));awaitingFix&&$("target").value==="工学部二食堂"&&selected.path[0]===900&&selected.path.at(-1)===finder.goal.id')
await check('journal return','$("backMeal").click();$("logs44").textContent.includes("测试餐")')
await check('undo meal','$("logs44").querySelector("div>button:not(.mealPlace)").click();$("nav44").lastChild.click();$("logs44").textContent.includes("测试餐")&&goBack()')
if(!native){
 await run('luo();true');await pause(800)
 await check('no meal in Luo','!frame.contentDocument.getElementById("food44")&&!frame.contentDocument.body.innerText.includes("吃什么")')
 await run('home();true')
}
for(const [id,action,selector] of [['findNews','quickSearch','#fast4'],['today-plan-0','planner','dialog[open]'],['helpAI','chat','#qa'],['freshGuide','openRights','#qxmenu']]){
 await run('$("'+id+'").click();true');if(!native)for(let i=0;i<50;i++){
  if(await run('!!frame?.contentDocument?.querySelector('+JSON.stringify(selector)+')'))break
  await pause(100)
 }
 await check(id,native?'launchState==="'+action+'"':'!!frame.contentDocument.querySelector("'+selector+'")')
 await run('home();true')
}
await check('time entry','$("freeTime").click();!$("timePane").hidden&&goBack()')
await check('sun entry','$("sunView").click();!$("solarStrip").hidden&&goBack()')
await check('route entry','$("planWalk").click();document.activeElement===$("findWhere")&&goBack()&&goBack()')
await check('no fake history','$("shortcut").hidden&&$("next").hidden')
await check('map entry','$("sense").click();!!finder&&$("findWhere").clientWidth>100&&$("map").clientHeight>300')
await shot('map')
await check('boundary', '$("wide").click();DATA.context.border.length===6&&DATA.context.major.length>0')
await shot('campus')
await run('$("fit").click();true')
await check('denied', 'home();$("sense").click();gNo({code:1});$("fixInfo").textContent.includes("权限")&&$("fixStart").hidden')
await check('outside', '$("locate").click();gYes({coords:{latitude:31,longitude:114,accuracy:20}});$("fixInfo").textContent.includes("超出")&&$("fixStart").hidden')
await check('expired GPS','$("locate").click();gYes({...testCoords(10),timestamp:Date.now()-90000});!fixPoint&&$("fixInfo").textContent.includes("过旧")')
await check('coarse position', '$("locate").click();gYes(testCoords(150));$("fixStart").hidden&&$("fixInfo").textContent.includes("精度较低")')
await check('cancel stale fix', '$("locate").click();$("fixClear").click();gYes(testCoords(10));$("fixPanel").hidden&&!fixPoint')
await check('auto start','home();$("sense").click();gYes(testCoords(12));finder.start.id===900&&$("origin").value==="路点 900"&&$("findList").hidden')
await shot('finder')
await check('search by alias','$("findWhere").value="总图";$("findWhere").oninput();$("findList").innerText.includes("武汉大学图书馆")')
await shot('finder-search')
await check('search previews choices','$("findList").querySelector(".findResult button:last-child").click();!guideActive&&$("target").value==="武汉大学图书馆"&&selected.path[0]===900&&$("routeChoices").children.length===routes.length&&routes.length>=2&&routes.flatMap(r=>r.modes).sort().join()==="0,1,2"&&new Set(routes.map(r=>r.path.join())).size===routes.length')
await check('choose alternate',' $("routeChoices").children[1].click();selected===routes[1]&&$("routeChoices").children[1].getAttribute("aria-pressed")==="true"&&!guideActive')
await shot('route-pick')
async function swipeRoute(dy,handle='routeGrip'){
 const [x,y]=await run('(()=>{const r=$("'+handle+'").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
 for(let i=0;i<=6;i++){
  await send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y:y+dy*i/6}]})
  await pause(20)
 }
 await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await pause(420)
}
await swipeRoute(-150)
await check('swipe details','sheetOpen&&$("routeDetails").clientHeight>200&&$("walkTurns").children.length>1&&$("findGo").getBoundingClientRect().bottom<=innerHeight')
await shot('route-expanded')
await check('drawer avoid',' $("avoid").checked=true;$("avoid").onchange();sheetOpen&&(!selected.stairs||!$("avoid").checked)')
await run('$("avoid").checked=false;$("avoid").onchange();true')
await check('drawer route switch',' $("routeChoices").children[0].click();sheetOpen&&selected===routes[0]&&$("walkTurns").children.length===guideOf().steps(selected).length+1')
await check('drawer speed',' $("speed").value="55";$("speed").onchange();$("routeChoices").children[0].innerText.includes(String(engine.estimate(selected,55)))')
await check('drawer calendar',' $("speed").value="72";$("speed").onchange();$("arrival").value=cn(Date.now()+7200000);$("arrival").oninput();$("add").click();modal.open&&goBack()&&sheetOpen')
await run('$("routeChoices").children[1].click();true')
await swipeRoute(130)
await check('swipe restores map','!sheetOpen&&$("routeDetails").clientHeight===0&&selected===routes[1]&&!guideActive')
await size(320,640)
await run('$("routeMore").click();true')
await pause(380)
await check('compact details',' $("routeDetails").scrollTop=$("routeDetails").scrollHeight; $("routeDetails").scrollTop>0&&$("findGo").getBoundingClientRect().bottom<=innerHeight&&$("findDock").scrollWidth<=320')
await shot('route-turns')
await run('goBack()')
await size(390,884)
await check('drawer back',' $("routeMore").click();sheetOpen&&goBack()&&!sheetOpen&&finder.goal&&!!selected')
await pause(360)
await run(`window.camCtx=$("map").getContext("2d");window.prevScale=camCtx.scale;camCtx.scale=function(x,y){if(x>0&&x===y){const t=this.getTransform();if(Math.abs(t.e-this.canvas.width/2)<1&&Math.abs(t.f-this.canvas.height/2)<1)window.lastFrame=[x,Math.atan2(t.b,t.a)]}return prevScale.call(this,x,y)};$("findTrial").click();$("navPause").click();true`)
await pause(600)
await check('trial heading up','nav.demo&&nav.paused&&Math.abs(lastFrame[1])>0.8')
// Select a turn, a long straight and its next turn from this route. Their
// distances change with departure time, so fixed path percentages are invalid.
await run(`(()=>{
 const g=guideOf(),m=nav.m
 const frames=Array.from({length:95},(_,i)=>{
  const p=g.pointAt(m,m.total*i/100)
  return {...g.framing(m,g.progress(selected,p.xy)),seek:i*10}
 })
 for(const a of frames.filter(x=>x.ahead<120)){
  const b=frames.find(x=>x.seek>a.seek&&x.ahead>165&&Math.cos(x.angle-a.angle)<.6)
  const c=b&&frames.find(x=>x.seek>b.seek&&x.ahead<115)
  if(!c)continue
  window.cameraProbes=[a,b,c].map(f=>f.seek)
  $('navSeek').value=a.seek;$('navSeek').oninput();return true
 }
 throw Error('Test route lacks turn / straight / turn')
})()`)
await pause(650)
await run('window.initialFrame=lastFrame;$("navSeek").value=cameraProbes[1];$("navSeek").oninput();true')
await pause(650)
await check('zoom out on straight and rotate','lastFrame[0]<initialFrame[0]*.8&&Math.abs(lastFrame[1]-initialFrame[1])>.7')
await shot('nav-straight')
await run('window.straightFrame=lastFrame;$("navSeek").value=cameraProbes[2];$("navSeek").oninput();true')
await pause(650)
await check('zoom in before turn','lastFrame[0]>straightFrame[0]*1.3')
await shot('nav-close')
await check('trial restores choice','camCtx.scale=prevScale;goBack()&&!guideActive&&selected===routes[1]&&!$("routeTray").hidden')
await check('start chosen route','let chosen=selected;$("findGo").click();guideActive&&guideRoute===chosen&&nav.g.on&&goBack()')
await check('pending preview','home();$("sense").click();chooseDestination(places[0]);gYes(testCoords(10));!guideActive&&finder.goal===places[0]&&selected.path[0]===900')
await shot('finder-route')
await check('reject low accuracy','home();$("sense").click();chooseDestination(places[0]);gYes(testCoords(55));!guideActive&&!finder.start')
await check('wait for fix','home();$("planWalk").click();$("findWhere").value="万林";$("findWhere").oninput();$("findForm").requestSubmit();!guideActive&&finder.pending&&finder.goal.n.includes("万林")')
await check('no auto launch','gYes(testCoords(9));!guideActive&&selected.path[0]===900&&!$("routeTray").hidden')
await check('stale fix refresh','finder.at=0;$("findGo").click();gYes(testCoords(8));!guideActive&&!$("routeTray").hidden')
await check('trial chosen',' $("findTrial").click();nav.demo&&goBack()')
await check('denied prevents launch','home();$("sense").click();chooseDestination(places[0]);gNo({code:1});!guideActive&&!finder.start&&$("findStatus").textContent.includes("权限")')
await check('failed fix preserves manual choice',`(()=>{
 manualStart(places[1]);$('locate').click()
 const delayed=gYes
 gNo({code:3});delayed(testCoords(8))
 return finder.manual&&finder.start===places[1]&&selected.path[0]===places[1].id&&!guideActive&&!$('routeTray').hidden
})()`)
await check('old location requires explicit confirmation',`(()=>{
 $('locate').click();gYes(testCoords(9));$('locate').click();gYes({coords:null})
 if(finder.start||!$('routeTray').hidden||guideActive)return false
 $('findOrigin').click()
 if(!$('reusePoint')||!$('reusePoint').textContent.includes('非实时'))return false
 $('reusePoint').click()
 return finder.manual&&finder.start.id===900&&!guideActive&&!finder.previous
})()`)
await check('expired previous point blocked',`(()=>{
 $('locate').click();gYes(testCoords(9));$('locate').click();gNo({code:3})
 $('findOrigin').click();finder.previous.at-=16*60000;$('reusePoint').click()
 $('findOrigin').click();const blocked=!$('reusePoint')&&!finder.start;goBack()
 return blocked&&!guideActive
})()`)
await check('manual fallback','manualStart(places[1]);$("findGo").click();guideActive&&selected.path[0]===places[1].id&&goBack()')
await check('preview from route','home();$("sense").click();manualStart(places[0]);chooseDestination(places[1]);$("routeGrip").click();$("cfTrip").click();!finder&&!$("campForecast").hidden&&$("cfA").value===places[0].n&&$("cfB").value===places[1].n')
await check('explicit planner','home();$("sense").click();window.lateFix=gYes;manualStart(places[0]);chooseDestination(places[1]);$("routeGrip").click();$("walkTools").click();lateFix(testCoords(15));!finder&&!fixPoint&&document.activeElement===$("ask")')
await check('pin', '$("locate").click();gYes(testCoords(12));!$("fixStart").hidden&&fixPoint.offset<=2&&fixPoint.xy[0]===engine.pts[fixPoint.id][0]')
await shot('location')
await check('locate origin', '$("fixStart").click();$("origin").value===fixPoint.n&&selected.length>0')
await check('clear pin', '$("fixClear").click();!fixPoint&&$("fixPanel").hidden')
await run('window.coordAt=(i,accuracy,dx=0)=>{let {mx,my,west,north}=DATA.raster,[x,y]=engine.pts[i];return {coords:{longitude:west+(x+dx)/mx/12000,latitude:north-y/my/12000,accuracy}}};true')
await run('ask("从梅园食堂到万林艺术博物馆，树多些");true')
await check('guide start','$("guideStart").click();guideActive&&typeof gWatch==="function"&&!$("guideBar").hidden&&$("guideStart").hidden')
await check('expired watch','gWatch({...coordAt(selected.path[0],10),timestamp:Date.now()-30000});nav.stale&&$("navMain").innerText.includes("过期")')
await check('GPS dropout and reordered samples',`(()=>{
 const at=Date.now(),i=selected.path[0]
 gWatch({coords:null})
 if(!nav.stale||!$('navMain').innerText.includes('不完整'))return false
 gWatch({...coordAt(i,10),timestamp:at})
 const previous=guideLastXY
 gWatch({...coordAt(i,10,65),timestamp:at-1000})
 return !nav.stale&&guideLastXY===previous&&nav.count===0
})()`)
await check('guide progress','gWatch(coordAt(selected.path[0],10));$("guideInfo").textContent.includes("剩余")||$("guideInfo").textContent.includes("前方")')
await run(`window.feedBearing=d=>{
 if(native)window.campusBearing(window.sensorSession,d)
 else window.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"),{alpha:(360-d)%360,beta:0,gamma:0,absolute:true}))
};window.readAngle=el=>new DOMMatrix(getComputedStyle(el).transform);true`)
await check('live phone heading','feedBearing(90);!$("phoneArrow").hidden&&$("phoneStatus").textContent.includes("90°")')
await run('window.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"),{alpha:null,absolute:true}));true')
await pause(480)
await check('null event ignored','!$("phoneArrow").hidden&&$("phoneStatus").textContent.includes("90°")')
await shot('phone-course')
await check('north mode',' $("navCompass").click();nav.north&&nav.follow')
await pause(600)
await check('east arrow on north map','Math.abs(readAngle($("northDial")).a-1)<0.01&&readAngle($("phoneArrow")).b>.98')
await shot('phone-north')
await swipeRoute(-140,'navStatsOpen')
await check('live settings swipe','nav.settings&&$("navSettings").clientHeight>200')
await shot('live-settings')
await swipeRoute(120,'navGrip')
await check('live reroute switch','$("navGear").click();$("autoReroute").click();let off=!nav.autoReroute;$("autoReroute").click();$("navShade").click();off&&nav.autoReroute&&!nav.settings')
await run('feedBearing(180);true')
await pause(550)
await check('stationary phone turns','readAngle($("phoneArrow")).a<-.98&&$("phoneStatus").textContent.includes("南")')
await check('heading up mode',' $("navCompass").click();!nav.north&&nav.follow')
await pause(620)
await check('sensor and camera independent','let rNorth=readAngle($("northDial")),rPhone=readAngle($("phoneArrow"));Math.abs(rNorth.a+rPhone.a)<.02&&Math.abs(rNorth.b+rPhone.b)<.02')
await check('missing sensor shows dot','window.oldToken=nav.token;campusBearing(nav.token,null);$("phoneArrow").hidden')
await check('guide off','gWatch(coordAt(selected.path[0],10,60));guideBar.classList.contains("off")&&$("guideInfo").textContent.includes("偏离")&&!$("guideReplan").hidden')
await check('guide replan','$("guideReplan").click();$("origin").value.startsWith("路点 ")&&guideActive&&selected&&$("guideInfo").textContent.includes("剩余")&&$("guideBar").classList.contains("off")===false')
await check('guide stop','$("guideStop").click();!guideActive&&gCleared===7&&$("guideBar").hidden&&!$("guideStart").hidden')

await check('withdraw permission','$("guideStart").click();gCleared=null;gWatchNo({code:1});let released=nav.ended&&gCleared===7&&guideWatch===null;$("guideStop").click();released')
await check('sensor cleanup','campusBearing(oldToken,90);$("phoneArrow").hidden&&(!native||sensorSession===0)')
await check('nav preview',' $("navTrial").click();$("navPause").click();nav.paused&&$("geo").classList.contains("walk")&&$("map").clientHeight>150')
await pause(400)
await shot('walk')
await swipeRoute(-160,'navGrip')
await check('nav settings swipe','nav.settings&&$("navSettings").clientHeight>200&&!$("navShade").hidden')
await shot('nav-settings')
await check('nav switches','$("upNorth").click();$("autoZoom").click();$("largeText").click();nav.north&&$("geo").classList.contains("bigTurns")&&$("autoZoom").getAttribute("aria-checked")==="false"')
await swipeRoute(125,'navGrip')
await check('nav settings collapse','!nav.settings&&guideActive&&$("navSettings").clientHeight===0&&$("map").clientHeight>=innerHeight*.95')
await check('nav settings back','$("navGear").click();$("upTravel").click();$("autoZoom").click();$("largeText").click();goBack()&&!nav.settings&&!nav.north&&guideActive')
await check('nav steps',' $("navStatsOpen").click();$("navSteps").click();modal.innerText.includes("距起点")&&goBack()&&goBack()&&guideActive')
await size(320,640)
await check('nav compact',' $("map").clientHeight>190&&$("geo").scrollWidth<=320')
await size(390,844)
await check('zoom detaches',' $("zi").click();!nav.follow&&$("navCenter").textContent.includes("回到")')
await check('nav follow',' $("navOverview").click();let detached=!nav.follow;$("navCenter").click();detached&&nav.follow')
await check('nav arrival',' $("navSeek").value=1000;$("navSeek").dispatchEvent(new Event("input"));nav.ended&&$("navMain").innerText.includes("终点")&&goBack()&&!guideActive')
await check('weak signal',' $("guideStart").click();gWatch(coordAt(selected.path[0],75));nav.stale&&$("guideReplan").hidden')
await check('auto reroute','let old=selected;for(let i=0;i<3;i++)gWatch(coordAt(old.path[0],10,60));nav.replanAt>0&&selected!==old&&goBack()')
await check('real 2D width','document.body.scrollWidth<=390')
await check('custom','showPoint({kind:"地图选点",n:"路点 900",id:900,offset:6});$("useFrom").click();$("origin").value==="路点 900"&&selected.length>0')
await check('invalid time','ask("从梅园去教五，25:60");$("add").disabled&&!$("arrival").value')
await check('departure','ask("明早八点三十分出发，从梅园去教五");routePlan&&cn(routePlan.at).endsWith("T08:30")')
await check('spoken gap','ask("从总图出发，四十五分钟吃饭");$("free").value==="45"&&!$("timePane").hidden')
await check('reject invalid gap','$("free").value=0;windowQuery();$("add").disabled&&!routePlan')
await check('time Chinese','ask("明天上午八点半从梅园去教五，树多些");[$("arrival").value,$("target").value,$("origin").value]')
await run('ask("从总图出发，半小时吃饭");true')
await check('meal from library','$("result").innerText.includes("梅园食堂")')
await shot('trip')
await run('ask("从梅园食堂去万林艺术博物馆，树多些");$("play").click();true')
await pause(610)
await check('track','$("probe").textContent.includes("距起点")')
await run('$("play").click();true')
await check('duplicates','[...document.querySelectorAll("[id]")].filter((e,i,ar)=>ar.findIndex(a=>a.id===e.id)!==i).length===0')
await check('gap','ask("我只有半小时，想去吃饭");$("result").innerText')
await shot('gap')
await check('gap fits','$("free").value=60;windowQuery();$("result").innerText')
await run('$("timeTool").click();ask("从武汉大学牌楼到工学部图书馆，想要树荫");mapUI.choose(3);$("solarHour").value="8";$("solarHour").oninput();true')
await shot('solar')
await check('solar','$("sunOutput").innerText')
await run('ask("从梅园食堂到万林艺术博物馆，偏好树多");true')
await run('document.querySelectorAll("[data-l]")[2].click();$("zi").click();$("fit").click();window.scrollTo(0,document.body.scrollHeight);true')
await shot('control')
await check('intent','ask("我想找图书馆自习");[$("answer").innerText,$("target").value,$("choices").childElementCount]')
await check('unknown','ask("宿舍怎么走");$("answer").innerText')
await check('equal','$("target").value=$("origin").value;recalc();$("add").disabled&&!routes.length')
await check('access','ask("从武汉大学牌楼去老图书馆，避开台阶");[$("avoid").checked,routes.map(r=>r.stairs)]')
await check('past','openGeo();$("avoid").checked=false;ask("从梅园食堂到万林，走树多的路");$("arrival").value=cn(Date.now()-60000);$("arrival").oninput();$("add").disabled')
await run('scrollTo(0,0);$("arrival").value=cn(Date.now()+7200000);$("arrival").oninput();document.querySelector("[data-l]").click();true')
await size(1366,900);await shot('large')
await check('plan','$("add").click();$(native?"saveNotify":"savePlan").click();nowPlans().length===1')
await pause(180)
await check('duplicate','timing();$("add").disabled')
await check('calendar','document.getElementById("openCal").click();true')
await pause(1500)
if(native)await check('mock reminder','nowPlans()[0].notified&&window.launchState==="planner"')
else{
 await check('embedded calendar','[frame?.contentWindow?.document?.title,frame?.contentWindow?.document?.querySelector("dialog")?.innerText?.slice(0,150)]')
 await check('record visible','frame.contentWindow.document.querySelector("dialog").innerText.includes("出发 · 梅园食堂")')
 await shot('luo');await run('home();true')
}
await send('Page.reload');await pause(1100)
await check('resume last route','$("resume").click();$("answer").textContent.includes("已恢复")&&goBack()')
await check('reload','nowPlans().length===1&&$("next").textContent.includes("出发")')
await check('restore trip','document.querySelector("#next button:last-child").click();page==="geo"&&$("origin").value==="梅园食堂"&&$("target").value==="万林艺术博物馆"&&+$("speed").value===nowPlans()[0].trip.speed&&arrival()===nowPlans()[0].until&&$("add").disabled')
await size(360,800)
await check('narrow','openGeo();document.documentElement.scrollWidth<=360')
await size(320,720)
await check('small screen','document.documentElement.scrollWidth<=320&&$("timeTool").getBoundingClientRect().height>=44')
await size(360,800)
await check('same destination and arrival after buffer change',`(()=>{
 const orig=$('buffer').value,booked=nowPlans()[0]
 $('buffer').value=orig==='15'?'5':'15';$('buffer').onchange()
 const ok=$('add').disabled&&routePlan.at!==booked.at&&$('leave').innerText.includes('日历仍为')&&nowPlans()[0].at===booked.at
 $('buffer').value=orig;$('buffer').onchange()
 return ok
})()`)
await check('conflict','let booked=nowPlans()[0];$("arrival").value=cn(booked.until+180000);$("arrival").oninput();$("add").click();modal.open&&$("content").textContent.includes("时间冲突")')
await check('cancel conflict','goBack()&&nowPlans().length===1')
await check('solar after dark','mapUI.choose(3);$("solarHour").value="20";$("solarHour").oninput();$("sunOutput").textContent.includes("地平线下")')
await check('unknown routing','ask("从火星去总图");$("answer").innerText.includes("未识别")')
await check('land cover labels','mapUI.choose(1);$("legend").textContent.includes("其他地表")')
await check('back','goBack()&&page==="lobby"')
await check('root exit','window.whuHomeReady===true&&window.goBack()===false')
await check('older clock','String.prototype.at=undefined;!!engine.parseClock("明天十一点半")')
if(!native){
 await run('luo(true);true');await pause(1200)
 await check('remove','let inside=frame.contentWindow.document;inside.querySelector("#mine4 .own4 button").click();Array.from(inside.querySelectorAll("#dlg button")).find(x=>x.innerText==="移除").click();nowPlans().length===0')
 await run('home();true')
 await check('back to empty','!$("next").textContent.includes("出发 · ")')
}
// 2.3.0 global search: local notices feed, contests and places, plus restore state.
await run(`home();homeFeed=[{t:'测试全局搜索通知',d:'2026-12-21',u:'https://example.org/search-fixture',s:'测试',c:'测试'}];true`)
await check('search entry','$("openSearch").click();page==="searchPage"&&document.activeElement===$("globalQuery")&&$("searchTabs").children.length===4&&$("searchSummary").textContent.includes("所有筛选仅在本机完成")')
await run('$("globalQuery").value="全局搜索通知";$("globalQuery").dispatchEvent(new Event("input"));true')
await pause(150)
await check('search notice','$("searchSummary").textContent.includes("找到")&&$("searchHits").innerText.includes("测试全局搜索通知")&&!!$("searchHits").querySelector("mark")')
await run('$("searchHits").querySelector(".searchHit").click();true')
await check('search notice open',native?'searchReturn==="notice"&&launchState==="notice"':'searchReturn==="notice"&&page==="reader"&&!!frame')
await run('readerAction("back");true')
await check('search notice restore','page==="searchPage"&&$("globalQuery").value==="全局搜索通知"&&$("searchHits").innerText.includes("测试全局搜索通知")')
await check('search clear','$("clearQuery").click();$("globalQuery").value===""&&$("searchHits").children.length===0&&$("searchSummary").textContent.includes("输入关键词")&&$("clearQuery").hidden')
await run('window.__contest=searchableContests().find(x=>x.name.length>3);window.__cq=window.__contest.name.slice(0,4);window.__sf=window.fetch;window.fetch=(u,o)=>String(u).includes("contest-feed/live.json")?Promise.resolve({ok:true,text:()=>Promise.resolve("{}")}):window.__sf(u,o);$("globalQuery").value=window.__cq;$("globalQuery").dispatchEvent(new Event("input"));true')
await pause(150)
await check('search contest tab','document.querySelector("[data-search-tab=contest]").click();$("searchTabs").querySelector("[aria-current]").dataset.searchTab==="contest"&&$("searchHits").innerText.includes(window.__contest.name)')
await run('$("searchHits").querySelector(".searchHit").click();window.fetch=window.__sf;true')
await check('search contest open','modal.open&&modal.innerText.includes(window.__cq)')
await run('goBack();true')
await check('search contest back','page==="searchPage"&&$("globalQuery").value===window.__cq')
await run('$("clearQuery").click();$("globalQuery").value="万林";$("globalQuery").dispatchEvent(new Event("input"));true')
await pause(150)
// The earlier reload drops the location mock. Hold the callback to check both states.
await run('Object.defineProperty(navigator,"geolocation",{configurable:true,value:{getCurrentPosition:(yes,no)=>{window.searchDenied=no}}});true')
await check('search place tab','document.querySelector("[data-search-tab=place]").click();document.querySelector("[data-search-tab=place]").getAttribute("aria-current")==="page"&&$("searchHits").innerText.includes("万林")')
await run('$("searchHits").querySelector(".searchHit").click();true')
await pause(200)
await check('search place open','page==="geo"&&!!finder&&finder.goal.n.includes("万林")&&finder.pending')
await check('search location denied','searchDenied({code:1});!finder.pending&&!finder.start&&finder.goal.n.includes("万林")&&!guideActive')
await check('search place back','goBack();page==="searchPage"&&$("globalQuery").value==="万林"&&$("searchHits").innerText.includes("万林")')
await run('$("globalQuery").value="无此关键词xyz";$("globalQuery").dispatchEvent(new Event("input"));true')
await pause(150)
await check('search empty','$("searchSummary").textContent.includes("未找到")&&$("searchHits").children.length===0')
await run('document.querySelector("[data-search-tab=notice]").click();write("whu.live",[{t:"测试直播节点通知",d:"2026-12-21",u:"https://example.org/live-search",s:"测试"}]);$("globalQuery").value="直播节点";$("globalQuery").dispatchEvent(new Event("input"));true')
await pause(150)
await check('search live cache','$("searchHits").innerText.includes("测试直播节点通知")')
await run('write("whu.live",[]);$("globalQuery").value="万林";$("globalQuery").dispatchEvent(new Event("input"));true')
await pause(150)
await size(320,700)
await check('search small screen','page==="searchPage"&&document.body.scrollWidth<=320&&$("searchHits").querySelector(".searchHit").getBoundingClientRect().right<=320')
await shot('search')
await size(390,884)
await run('home();homeFeed=[];paintToday();true')
await check('search exit','page==="lobby"&&$("searchPage").hidden')
await send('Page.reload');await pause(1100)
if(process.argv.includes('--core')){await send('Browser.close');return}
}
// Isolated profile. Exercise all three handoff scenarios after original tests.
await run('write("whu.plans",[]);write("study.v1",null);home();true')
await size(390,844)
{
 const liveJson=JSON.stringify({version:1,at:'2026-12-19T21:51:24+08:00',checked:1,total:1,rows:{'https://jwc.cugb.edu.cn/c/2026-11-03/860350.shtml':{ids:['whu:2025:5:2'],checked:'2026-12-19',nodes:[{day:'2027-03-15',kind:'报名截止',quote:'2027年3月15日 报名截止',url:'https://jwc.cugb.edu.cn/c/2026-11-03/860350.shtml'},{day:'2027-05-20',kind:'作品提交',quote:'2027年5月20日 作品提交截止',url:'https://jwc.cugb.edu.cn/c/2026-11-03/860350.shtml'}]}}})
 await run(`window.__liveJson=JSON.stringify({...JSON.parse(${JSON.stringify(liveJson)}),catalogue:DATA.signup.rows,asOf:DATA.signup.asOf});window.__realFetch=window.fetch.bind(window);window.fetch=(u,o)=>String(u).includes('contest-feed/live.json')?Promise.resolve({ok:true,text:()=>Promise.resolve(window.__liveJson)}):window.__realFetch(u,o);if(native){window.__realRequest=Campus.request;Campus.request=(id,u,b,k)=>String(u).includes('contest-feed/live.json')?setTimeout(()=>receive(id,window.__liveJson,''),5):window.__realRequest(id,u,b,k)};true`)
}
await check('2025 catalogue',' $("lx-races").click();$("lxList").children.length===237&&$("lxCount").innerText.includes("237")')
await pause(180)
await check('live detail','document.querySelector("[data-item=\\"whu:2025:5:2\\"]").click();modal.innerText.includes("自动检查节点")&&modal.innerText.includes("2027-03-15")&&!!modal.querySelector(".lxLive .lxRef")&&goBack()')
await check('watch and parse',`document.querySelector('[data-item="whu:2025:5:2"]').click();modal.querySelector('.bookmark').click();modal.querySelector('.cwPaste').click();$('cwText').value='报名截止2028年3月1日';$('cwExtract').click();$('cwResults').querySelector('button').click();$('cwDate').value==='2028-03-01'&&goBack()`)
await run(`window.__liveJson=window.__liveJson.replace('21:51:24','21:52:24').replace('2027-03-15','2027-03-16');$('cwSync').click();true`)
await pause(200)
await check('watch change',`$('cwInbox').click();page==="messagePage"&&$("messageList").innerText.includes('2027-03-16')&&goBack()&&page==="hub"`)
await check('contest revision',`(()=>{
 const r=revisions.list().find(x=>x.id==='whu:2025:5:2')
 if(!r||!r.before.includes('2027-03-15')||!r.after.includes('2027-03-16'))return false
 $('cwInbox').click();$('revisionLog').click()
 return !!$('revisionList').querySelector('a')&&goBack()&&goBack()&&page==='hub'
})()`)
await check('stale recovery',`(()=>{
 const prev=JSON.parse(__liveJson),stale=JSON.parse(__liveJson)
 const count=revisions.list().length
 Object.values(stale.rows)[0].stale=true
 const feeds=new Map(prev.catalogue.map(x=>[x.id,x]))
 revisions.contests(feeds,prev,stale)
 revisions.contests(feeds,stale,prev)
 revisions.contests(feeds,prev,{...prev,rows:{}})
 return revisions.list().length===count
})()`)
await run("window.__liveJson='{}';$('cwSync').click();true")
await pause(200)
await check('offline fallback',"$('cwNote').textContent.includes('同步失败')&&read('lx.latest',null).catalogue.length===237&&$('cwInbox').textContent==='提醒 1'")
await check('watch cancel',`document.querySelector('[data-item="whu:2025:5:2"]').click();modal.querySelector('.bookmark').click();$('cwInbox').textContent==='提醒'&&goBack()`)
await check('P1 deadlines',' $("lxSoon").click();$("lxList").children.length<237&&$("lxSoon").getAttribute("aria-pressed")==="true"')
await shot('deadlines')
await check('P1 restore',' $("lxSoon").click();$("lxList").children.length===237')
await check('P1 tracks','document.querySelector("[data-item=\\"whu:2025:5:2\\"]").click();modal.innerText.includes("视觉艺术")&&modal.innerText.includes("2027-04-26")&&goBack()')
await check('P1 archive','document.querySelector("[data-item=\\"whu:2025:1:18\\"]").click();modal.innerText.includes("往届参考")&&!!modal.querySelector(".lxRef a")&&goBack()')
await check('2025 filter','let lxLevel=$("lxFilters").querySelector("select");lxLevel.value="国家级";lxLevel.dispatchEvent(new Event("input",{bubbles:true}));$("lxList").children.length===101')
await check('2025 lookup','$("lxQ").value="计算机";$("lxQ").dispatchEvent(new Event("input",{bubbles:true}));$("lxList").children.length>0&&document.body.scrollWidth<=390')
await shot('recognition')
await check('P1 feed mapping', 'DATA.signup.rows.length===237&&DATA.signup.rows.every((f,i)=>f.name===DATA.recognition.rows[i].name)')
await check('P1 detail', 'document.querySelector(".lxCard").click();!!modal.querySelector(".lxNews")&&goBack()')
await check('P1 sources', 'let qf=$("lxFilters").querySelectorAll("select")[3];qf.value="有相关网站";qf.dispatchEvent(new Event("input",{bubbles:true}));$("lxList").children.length>0&&document.querySelector(".lxCard").click()===undefined&&!!modal.querySelector(".lxRef")&&goBack()')
await check('P1 reset', 'qf.selectedIndex=0;qf.dispatchEvent(new Event("input",{bubbles:true}));$("lxList").children.length>0')
await check('2025 provenance','document.querySelector(".lxCard").click();modal.innerText.includes("2025年")&&modal.innerText.includes("页")&&!document.querySelector(".schedule")&&!!document.querySelector(".prepare")&&goBack()')
await check('A race states',' $("hubTabs").children[1].click();["即将截止","待核实","已结束"].every(x=>$("lxList").innerText.includes(x))')
await check('horizontal status','Array.from(document.querySelectorAll(".lxBadge")).every(b=>b.offsetHeight<36&&b.scrollWidth<=b.offsetWidth)')
await shot('contest')
await check('A reject','document.querySelector(".lxCard").click();document.querySelector(".bookmark").click();document.querySelector(".prepare").click();goBack()&&studyBridge.load().tasks.length===0')
await check('A save','document.querySelector(".lxCard").click();document.querySelector(".prepare").click();$("lxDraft").requestSubmit();studyBridge.load().tasks.length===3&&page==="study"')
await check('A duplicate','document.querySelector(".taskCourse").click();document.querySelector(".prepare").click();$("lxDraft").requestSubmit();$("lxResult").innerText.includes("重复")&&goBack()')
await check('A schedule','document.querySelector(".lxCard").click();document.querySelector(".schedule").click();$("lxCommit").click();nowPlans().length===1')
await check('A timer','studyBridge.enter("tasks");document.querySelector(".studyHero .solid").click();document.querySelector("#studyActions button").click();studyBridge.load().timer.taskId>0')
await send('Page.reload');await pause(1100)
await check('A paused reload','$("studyTimer").click();studyBridge.load().timer.end===0&&studyBridge.load().tasks.length===3')
await run('let lxState=studyBridge.load();lxState.timer.end=Date.now()-500;write("study.v1",lxState)')
await pause(1600)
await send('Page.reload');await pause(1000)
await check('A log reload','studyBridge.load().log.length===1&&studyBridge.load().log[0].taskId===studyBridge.load().tasks[0].id')
await check('A import',' $("lx-import").click();$("lxText").value="名称|届次|报名截止\\n校赛|2027|2027-02\\n校赛|2027|2027-02\\n坏行";$("previewLX").click();$("previewRows").innerText.includes("重复")&&$("previewRows").innerText.includes("无法识别")&&!read("lx.imports",[]).length')
await check('A import confirm','document.querySelector("#previewRows input").click();document.querySelector("#previewRows button").click();read("lx.imports",[])[0].deadline.at===null')
await size(1366,900)
await check('B discover',' $("lx-places").click();document.querySelector(".lxCard").click();document.querySelector(".bookmark").click();goBack()&&$("lxList").innerText.includes("★")')
await shot('discovery')
await size(320,700)
await check('B fit',' $("lx-gap").click();$("lxAsk").value="下一节课前还有40分钟，附近有什么值得去的地方？";$("lxGo").click();$("lxMatches").children.length>0&&document.documentElement.scrollWidth<=320')
await shot('explore')
await check('B limit','$("lxAsk").value="";$("lxFree").value=5;$("lxGo").click();!$("lxMatches").children.length')
await check('B route','$("lxFree").value=40;$("lxGo").click();document.querySelector("#lxMatches button").click();document.querySelector(".route").click();page==="geo"&&selected.path.length>1')
await check('B search','$("poiQuery").value="总图";$("poiQuery").oninput();$("poiHits").innerText.includes("武汉大学图书馆")')
await check('C cancelled','home();$("lx-events").click();$("talkScope").value="demo";$("talkScope").dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("[data-item=\\"event:4\\"]").click();!document.querySelector(".schedule")&&goBack()')
await check('C calendar','document.querySelector(".lxCard").click();document.querySelector(".schedule").click();$("lxCommit").click();nowPlans().some(p=>p.sourceId==="event:0")')
await check('C dedup','document.querySelector(".lxCard").click();!document.querySelector(".schedule")&&!!document.querySelector(".prepare")')
await check('C task','document.querySelector(".prepare").click();$("lxDraft").requestSubmit();studyBridge.load().tasks.some(x=>x.source.id==="event:0")')
await check('linked POI','document.querySelector("#taskFilter").value="event";$("taskFilter").onchange();document.querySelectorAll(".studyRow").length===1&&studyBridge.load().tasks.find(x=>x.source.id==="event:0").source.placeId===nowPlans().find(x=>x.sourceId==="event:0").placeId')
await check('event focus','document.querySelector(".studyRow button:nth-last-child(2)").click();document.querySelector("#studyActions button").click();studyBridge.load().timer?.taskId===studyBridge.load().tasks.find(x=>x.source.id==="event:0").id')
await run('let evStudy=studyBridge.load();evStudy.timer.end=Date.now()-500;write("study.v1",evStudy)')
await pause(1600)
await send('Page.reload');await pause(1100)
await check('event persisted','studyBridge.load().log.some(l=>l.taskId===studyBridge.load().tasks.find(x=>x.source.id==="event:0").id)&&nowPlans().some(x=>x.sourceId==="event:0")&&read("lx.fav",[]).some(k=>k.startsWith("place:"))')
await check('C map',' $("lx-events").click();$("talkScope").value="demo";$("talkScope").dispatchEvent(new Event("input",{bubbles:true}));document.querySelector(".lxCard").click();document.querySelector(".route").click();$("target").value==="武汉大学牌楼"')
await check('event round trip','goBack()&&page==="hub"&&modal.open&&!!modal.querySelector(".route")&&goBack()')
await check('AI setup',`home();$("lx-races").click();$("hubTabs").children[1].click();$("lxAI").click();$("lxApi").value="https://test.invalid/v1/chat/completions";$("lxModel").value="mock";$("saveAI").click();document.querySelector(".lxCard").click();document.querySelector(".prepare").click();!!$("lxSuggest")`)
await check('AI preview and fallback',`(async()=>{
 const reply=JSON.stringify({choices:[{message:{content:JSON.stringify([{name:'练习与复盘',cost:12}])}}]})
 const count=studyBridge.load().tasks.length
 let bad=false, sent
 if(native) Campus.request=(id,url,body)=>{sent=body;receive(id,reply,bad?'offline':'')}
 else window.fetch=async(url,opt)=>{sent=opt.body;return {ok:!bad,text:async()=>reply}}
 const ask=async()=>{$('lxSuggest').click();await new Promise(r=>setTimeout(r,100))}
 await ask()
 if(!$('lxMode').textContent.includes('AI 草稿')||$('lxLines').children.length!==1||sent.includes('event:0'))return false
 bad=true;await ask()
 return $('lxMode').textContent.includes('不可用')&&$('lxLines').querySelectorAll('input')[1].value==='练习与复盘'&&goBack()&&studyBridge.load().tasks.length===count
})()`)
await send('Browser.close')
}
main().catch(e=>{ok=false;console.error(String(e).slice(0,500))}).finally(()=>{edge.kill();process.exit(ok?0:1)})


