// Local observations only. A missing source is not a cancellation.
const revisions=(()=>{
 const key='lx.revisions.v1'
 function list(){
  const rows=read(key,[])
  return Array.isArray(rows)?rows:[]
 }
 function save(events){
  if(!events.length)return
  const rows=list()
  for(const e of events){
   const prev=rows.find(x=>x.id===e.id)
   if(prev&&prev.after===e.after&&prev.before===e.before)continue
   rows.unshift(e)
  }
  if(!write(key,rows.slice(0,160)))toast('存储空间不足，变更记录未保存')
 }
 function notices(...sources){
  const seen=new Map(),out=[]
  for(const source of sources){
   if(!Array.isArray(source))continue
   for(const row of source){
    const t=String(row?.t||row?.title||'').trim(),u=row?.u||row?.url
    const d=String(row?.d||row?.date||'').slice(0,10)
    if(!t||typeof u!=='string'||!LX.link(u)||!Number.isFinite(Date.parse(d))||seen.has(u))continue
    seen.set(u,true)
    out.push({...row,t,u,d,s:row.s||row.source||'',c:row.c||row.category||''})
   }
  }
  return out
 }
 function current(){
  return notices(homeFeed,read('whu.live',[]),DATA.notices)
 }
 function fields(x){
  return [x.t,x.d,x.s,x.deadline||'',x.event||''].map(v=>String(v).slice(0,240))
 }
 function receive(rows){
  const next=notices(rows).slice(0,600)
  if(!next.length)return
  const prior=read('lx.noticeBaseline.v1',[])
  const baseline=new Map(current().map(x=>[x.u,fields(x)]))
  if(Array.isArray(prior))for(const pair of prior)if(Array.isArray(pair)&&Array.isArray(pair[1]))baseline.set(pair[0],pair[1])
  const events=[]
  for(const x of next){
   const old=baseline.get(x.u),now=fields(x)
   if(!old)continue
   const labels=['标题','发布日期','发布方','截止日期','活动日期']
   const changes=labels.map((_,i)=>i).filter(i=>old[i]!==now[i])
   if(!changes.length)continue
   const format=v=>changes.map(i=>labels[i]+' · '+(v[i]||'未注明')).join('\n')
   events.push({id:x.u,title:x.t,type:'notice',at:Date.now(),before:format(old),after:format(now),sources:[x.u]})
  }
  save(events)
  if(!write('lx.noticeBaseline.v1',next.map(x=>[x.u,fields(x)])))toast('公告比对记录未保存')
  homeFeed=next
 }
 function race(f,live){
  const nodes=LX.liveNodes(f,live)
  const links=LX.liveLinks(f,live)
  const values=[f.info,f.from&&'报名开始 '+f.from,f.until&&'报名截止 '+f.until,
   ...(f.tracks||[]).map(x=>(x.name||'赛道')+' '+(x.until||'')),
   ...nodes.map(x=>x.kind+' '+x.day),...links.map(x=>x.title+' '+x.url),
   ...[...f.sites,...f.notices].map(x=>x.title+' '+x.url)]
  return {values:[...new Set(values.filter(Boolean).map(x=>String(x).slice(0,300)))].sort(),
   sources:[...new Set([...nodes,...links,...f.notices,...f.sites].map(x=>x.url).filter(x=>LX.link(x)))].slice(0,8)}
 }
 function contests(feeds,previous,next){
  if(!previous)return
  // Compare only pages successfully checked on this scan. The scanner
  // carries forward the last good nodes in stale rows for later recovery.
  const usable=url=>next.rows[url]&&!next.rows[url].stale
  const comparable=feed=>({rows:Object.fromEntries(Object.entries(feed.rows).filter(([url])=>usable(url)))})
  const before=comparable(previous),after=comparable(next)
  const events=[]
  for(const f of next.catalogue||feeds.values()){
   const old=feeds.get(f.id)
   if(!old)continue
   const a=race(old,before),b=race(f,after)
   const removed=a.values.filter(v=>!b.values.includes(v)),added=b.values.filter(v=>!a.values.includes(v))
   if(!removed.length&&!added.length)continue
   events.push({id:f.id,type:'contest',title:f.name,at:Date.parse(next.at),
    before:removed.join('\n').slice(0,1500),after:added.join('\n').slice(0,1500),
    sources:[...new Set([...b.sources,...a.sources])]})
  }
  save(events)
 }
 function show(type='all',id=null){
  const rows=list().filter(x=>(type==='all'||x.type===type)&&(!id||x.id===id))
  openSheet('变更记录','<div id="revisionList"><p>仅记录本机观察到的变化，最多保留 160 条。未检出不代表取消，请核对原文。</p></div>')
  const box=$('revisionList')
  if(!rows.length)box.insertAdjacentHTML('beforeend','<p>暂无变更。首次获取作为比对基准。</p>')
  for(const x of rows){
   const el=document.createElement('details')
   el.open=rows.length===1
   el.innerHTML='<summary><small>'+(x.type==='notice'?'通知':'竞赛')+' · '+esc(cn(x.at).replace('T',' '))+'</small>'+esc(x.title)+'</summary>'+
    '<p>变更前</p><div>'+esc(x.before||'此前未检出')+'</div><p>变更后</p><div>'+esc(x.after||'本次未检出')+'</div>'
   for(const url of x.sources){
    const href=LX.link(url)
    if(!href)continue
    const a=document.createElement('a')
    a.href=href;a.target=native?'_self':'_blank';a.rel='noopener noreferrer'
    a.textContent='核对来源 · '+new URL(href).hostname+' ↗'
    el.append(a)
   }
   const review=document.createElement('button')
   review.className='revisionCheck'
   function paint(){
    review.textContent=x.reviewed?'我已核对 · '+stamp(x.reviewed)+' · 撤销':'标记为我已核对'
    review.setAttribute('aria-pressed',String(!!x.reviewed))
   }
   review.onclick=()=>{
    const entries=list()
    const match=entries.find(y=>y.id===x.id&&y.at===x.at&&y.before===x.before&&y.after===x.after)
    if(!match)return toast('记录已更新，请重新打开')
    match.reviewed=match.reviewed?0:Date.now()
    if(!write(key,entries))return toast('未能保存核对状态')
    x.reviewed=match.reviewed;paint()
   }
   paint();el.append(review)
   box.append(el)
  }
 }
 return {current,receive,contests,show,list}
})()
