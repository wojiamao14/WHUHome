// Foreground only. Never edits a course or schedules an alarm.
const CampusPrompts=(()=>{
 const minute=60000,day=86400000
 const cn=t=>new Date(t+480*minute).toISOString().slice(0,16)
 const kinds=['notice','transfer','rain']
 const active=(prefs)=>kinds.some(k=>prefs?.[k]===true)
 // Only the undergraduate school's explicit building lists and single continuous
 // time ranges. Unmapped rooms, exceptions and ambiguous years fail closed.
 function closure(row){
  if(typeof row?.t!=='string'||!/^https:\/\/uc\.whu\.edu\.cn\/info\/1520\/\d+\.htm$/.test(row?.u)||!/^关于.*教学楼.*封(楼|闭).*通知$/.test(row.t)||!/^\d{4}-\d\d-\d\d$/.test(row.d)||typeof row.body!=='string')return
  const body=row.body.normalize('NFKC').replace(/\s/g,'')
  if(!body.startsWith('各教学单位:')||!body.includes('本科生院')||!body.includes('教学楼内所有课程一律停课')||/调整|变更|解除|撤销|撤回|更正|取消|部分|除外|例外|暂缓|延期|作废|恢复|另行|不再|仅限|勘误|补充/.test(body))return
  const year=row.d.slice(0,4)
  if(!body.startsWith('各教学单位:'+year+'年')&&!body.startsWith('各教学单位:学校将于'+year+'年'))return
  const m=body.match(/(?:封闭|封楼)时间:(\d{1,2}月\d{1,2}日)(?:\(周[一二三四五六日]\))?(\d\d?:\d\d)[—\-至](?:(\d{1,2}月\d{1,2}日)(?:\(周[一二三四五六日]\))?)?(\d\d?:\d\d)。?(?:考试\(封楼\)|封闭)期间,?(?:上述)?教学楼内所有课程一律停课/)
  if(!m||body.match(/时间:/g)?.length!==1)return
  const parse=(date,time)=>{
   const [month,d]=date.match(/\d+/g).map(x=>x.padStart(2,'0'))
   const stamp=year+'-'+month+'-'+d+'T'+time.padStart(5,'0'),at=Date.parse(stamp+':00+08:00')
   return Number.isFinite(at)&&cn(at)===stamp?at:NaN
  }
  const start=parse(m[1],m[2]),end=parse(m[3]||m[1],m[4]),published=Date.parse(row.d+'T00:00:00+08:00')
  if(!(start>=published&&start-published<=31*day&&end>start&&end-start<=4*day))return
  const scope=body.slice(0,m.index)
  const single=scope.match(/届时将对((?:信息|工|文理)学部[^。,]+)进行封闭。$/)
  const list=single?.[1]||scope.split(/对以下教学楼(?:实施封闭管理|进行封闭):/)[1]
  if(!list)return
  const names=[]
  let campus=''
  for(const part of list.replace(/。$/,'').replace(/([一二三四]区):/g,';$1').split(/[;、]/).filter(Boolean)){
   const prefix=part.match(/^(文理学部|信息学部|工学部|[一二三四]区)/)?.[0]
   if(prefix)campus=({一区:'文理学部',二区:'工学部',三区:'信息学部',四区:'医学部'})[prefix]||prefix
   if(!campus)return
   const token=part.slice(prefix?.length||0),a=token.match(/^教([一二三四五六])楼$/),b=token.match(/^0?([1-9]\d?)教学楼$/)
   if(a&&campus==='文理学部')names.push(campus+'第'+a[1]+'教学楼')
   else if(b&&campus!=='文理学部')names.push(campus+Number(b[1])+'号教学楼')
   else if(!['计科楼','枫园楼','附3教学楼','B4教学楼'].includes(token))return
  }
  if(names.length)return {start,end,names,row}
 }
 function events(rows){
  const urls=new Map()
  for(const row of rows){
   if(!row?.u)continue
   const old=urls.get(row.u)
   if(!old&&!urls.has(row.u))urls.set(row.u,row)
   else if(old&&(old.t!==row.t||old.body!==row.body||old.d!==row.d))urls.set(row.u,null)
  }
  return Array.from(urls.values(),closure).filter(Boolean)
 }
 function identify(values){
  // Non-security identifier for matching a local dismissal, no raw class text.
  let n=0
  for(const c of JSON.stringify(values))n=(Math.imul(n,31)+c.charCodeAt(0))>>>0
  return n.toString(36)
 }
 function evaluate({now,plans,prefs,places,rows=[],route,speed=72,forecast,preview}){
  const out=[]
  if(!active(prefs))return out
  if(![55,72,90].includes(speed))speed=72
  const today=cn(now).slice(0,10)
  const valid=p=>Number.isSafeInteger(p.at)&&p.at>0&&p.at<8640000000000000-day&&cn(p.at).startsWith(today)
  const list=plans.filter(p=>p&&valid(p)).sort((a,b)=>a.at-b.at)
  function place(p){
   if(!p?.courseSeries||!p.id||!Number.isSafeInteger(p.until)||p.until<=p.at||p.until-p.at>12*60*minute||p.trial||p.draft||/demo|simulation|trial/.test(p.sourceKind)||/线上|网络授课|网课|腾讯会议|待定/.test(p.location))return
   return places.find(x=>x.id===p.placeId)
  }
  const news=prefs.notice===true?events(rows.filter(r=>r?.d<=today)):[]
  const version=p=>[p.id,p.at,p.until,p.placeId,p.location,p.name]
  for(let i=0;i<list.length;i++){
   const p=list[i],to=place(p)
   if(!to||p.at<=now)continue
   const key=identify(version(p)),hit=news.find(e=>e.names.includes(to.n)&&e.start<p.until&&e.end>p.at)
   if(hit){
    out.push({kind:'notice',key,p,to,hit,rev:identify([hit.start,hit.end,to.id])})
    continue
   }
   if(!(prefs.transfer===true||prefs.rain===true)||p.at-now>90*minute)continue
   const a=list[i-1],from=place(a)
   if(!from||from.id===to.id||a.until<now||a.until-now>45*minute||a.until>p.at||p.at-a.until>60*minute||list.some(x=>x!==a&&x!==p&&x.at<p.at&&x.until>a.at))continue
   if(news.some(e=>e.names.includes(from.n)&&e.start<a.until&&e.end>a.at))continue
   const metres=route(from,to)
   if(!Number.isFinite(metres)||metres<=0)continue
   const walk=Math.ceil(metres/speed),gap=Math.floor((p.at-a.until)/minute)
   const leg={p,to,a,from,speed,walk,gap,metres:Math.round(metres),key,rev:identify([version(a),speed,metres])}
   if(walk>gap){
    if(prefs.transfer===true)out.push({...leg,kind:'transfer'})
   }else if(prefs.rain===true){
    const wx=forecast(a.until,walk*minute)
    if(wx?.chance>=70&&wx.chance<=100)out.push({...leg,kind:'rain',wx})
    else if(wx&&!wx.wet&&wx.chance<30&&wx.sun>=250&&gap>=walk+3)preview?.(leg)
   }
  }
  return out
 }
 // Voluntary estimate only. Don't produce a notification for a modelled shadow.
 function shade(leg,routes,forecast){
  const direct=routes[0],cool=routes.find(r=>r.modes.includes(1))
  if(!cool||cool===direct||![cool,direct].every(r=>r.shadow?.metres!=null&&r.shadow.unknown===0&&r.shadow.day>=r.length-.01))return
  const minutes=Math.ceil(cool.length/leg.speed)
  if(minutes+3>leg.gap)return
  const wx=forecast(leg.a.until,minutes*minute)
  if(!wx||wx.hours!==1||wx.wet||wx.chance>=30||!(wx.sun>=250))return
  const exposed=Math.round(direct.shadow.exposed),less=exposed-Math.round(cool.shadow.exposed)
  if(less>=150&&less>=exposed*.15)return {minutes,less,exposed}
 }
 // Keep at most two distinct decisions a day. A stale record is never rendered.
 function admit(items,prefs,history,now){
  const date=cn(now).slice(0,10),hour=Number(cn(now).slice(11,13))
  const quiet=prefs.quiet!==false&&(hour>=22||hour<7)
  const log=Array.isArray(history)?history.filter(x=>x?.date===date&&kinds.includes(x.kind)).slice(0,2):[]
  const visible=[],ignored=[]
  for(const item of items){
   if(prefs[item.kind]!==true)continue
   let old=log.find(x=>x.key===item.key&&x.kind===item.kind&&x.rev===item.rev)
   if(!old&&!quiet&&log.length<2){
    old={date,key:item.key,kind:item.kind,rev:item.rev,at:now}
    log.push(old)
   }
   if(old?.ignored)ignored.push(item)
   else if(old&&!quiet)visible.push(item)
  }
  return {visible,ignored,log,quiet}
 }
 // Offline replay only. The security office's second traffic clause is paraphrased.
 function replay(archive,places){
  const traffic={u:'https://www.whu.edu.cn/info/5231/280604.htm',d:'2026-12-17',
   t:'关于2027年硕士研究生招生考试期间校园部分路段临时管控的通知',
   body:'第 2 条摘要。12 月 19 日至 20 日每天 7 时至 18 时，信息学部一教南北侧指定道路及四教至五教路段限制非考务机动车通行和停放。'}
  const exam=archive.find(x=>x.u==='https://uc.whu.edu.cn/info/1520/129351.htm')
  if(!exam)return
  const overlap=(stamp,placeId,minutes,rows)=>{
   const at=Date.parse('2026-12-'+stamp+':00+08:00')
   const p={id:'sample',courseSeries:'sample',name:'示例课',at,until:at+minutes*minute,placeId}
   return evaluate({plans:[p],places,rows,now:at-3600000,prefs:{notice:true}})
  }
  const road=overlap('19T10:00',2679,90,[traffic])
  const both=overlap('19T10:00',2679,90,[traffic,exam])
  const hit=overlap('18T16:00',3291,90,[exam])
  const other=overlap('18T16:00',4871,90,[exam])
  const early=overlap('18T16:00',3291,30,[exam])
  if(road.length||other.length||early.length||both.length!==1||both[0].hit?.row!==exam||
     hit.length!==1||hit[0].hit?.row!==exam)return
  return {traffic,exam,start:hit[0].hit.start}
 }
 return {evaluate,shade,active,admit,closure,events,kinds,replay}
})()
if(typeof module!=='undefined')module.exports=CampusPrompts
