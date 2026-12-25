// Local observations only. A missing source is not a cancellation.
const revisions=(()=>{
 const key='lx.revisions.v1'
 function list(){
  const rows=read(key,[])
  return Array.isArray(rows)?rows.filter(x=>x&&['notice','contest'].includes(x.type)&&typeof x.id==='string'&&Number.isSafeInteger(x.at)&&x.at>0&&x.at<8640000000000000&&Array.isArray(x.sources)).slice(0,160):[]
 }
 function save(events){
  if(!events.length)return
  const rows=list()
  for(const e of events){
   const prev=rows.find(x=>x.type===e.type&&x.id===e.id)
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
    if(!t||typeof u!=='string'||!LX.link(u)||!Number.isFinite(Date.parse(d)))continue
    const top=seen.get(u)
    if(top){
     // The online index has no full text. Search may use the matching local edition.
     if(top.t===t&&top.d===d)for(const k of ['body','digest']){
      if(top[k]===undefined&&typeof row[k]==='string')top[k]=row[k]
     }
     continue
    }
    const item={...row,t,u,d,s:row.s||row.source||'',c:row.c||row.category||''}
    seen.set(u,item);out.push(item)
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
  const events=[],recent=new Map()
  for(const x of next){
   const old=baseline.get(x.u),now=fields(x)
   recent.set(x.u,now)
   if(!old)continue
   // A summary feed omitting a field is not evidence of a date being withdrawn.
   const missing=[false,false,x.s==='',x.deadline===undefined,x.event===undefined]
   if(old[0]===now[0]&&old[1]===now[1]){
    for(let i=2;i<missing.length;i++)if(missing[i])now[i]=old[i]||''
   }
   const labels=['标题','发布日期','发布方','截止日期','活动日期']
   const changes=labels.map((_,i)=>i).filter(i=>!missing[i]&&old[i]!==now[i])
   if(!changes.length)continue
   const format=v=>changes.map(i=>labels[i]+' · '+(v[i]||'未注明')).join('\n')
   events.push({id:x.u,title:x.t,type:'notice',at:Date.now(),before:format(old),after:format(now),sources:[x.u]})
  }
  save(events)
  // Keep recently observed notices when one publisher misses a refresh.

  if(Array.isArray(prior))for(const pair of prior){
   if(recent.size>=1200)break
   if(Array.isArray(pair)&&typeof pair[0]==='string'&&Array.isArray(pair[1])&&!recent.has(pair[0]))recent.set(pair[0],pair[1])
  }
  if(!write('lx.noticeBaseline.v1',[...recent]))toast('公告比对记录未保存')
  homeFeed=next
 }
 function nodeLabel(n){return [n.kind,n.day,n.scope,n.url].filter(Boolean).join(' ').slice(0,300)}
 function evidence(nodes,changed){
  return nodes.filter(n=>changed.includes(nodeLabel(n))).slice(0,5).map(n=>({
   url:n.url,quote:n.quote.slice(0,160),label:[n.kind,n.day,n.scope].filter(Boolean).join(' · ').slice(0,100)
  }))
 }
 function race(f,live){
  const nodes=LX.liveNodes(f,live)
  const links=LX.liveLinks(f,live)
  const values=[f.info,f.from&&'报名开始 '+f.from,f.until&&'报名截止 '+f.until,
   ...(f.tracks||[]).map(x=>(x.label||x.name||'赛道')+' '+[x.until,x.time].filter(Boolean).join(' ')),
   ...nodes.map(nodeLabel),...links.map(x=>x.title+' '+x.url),
   ...[...f.sites,...f.notices].map(x=>x.title+' '+x.url)]
  return {nodes,values:[...new Set(values.filter(Boolean).map(x=>String(x).slice(0,300)))].sort(),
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
   const oldProof=evidence(a.nodes,removed),newProof=evidence(b.nodes,added)
   events.push({oldProof,newProof,id:f.id,type:'contest',title:f.name,at:Date.parse(next.at),
    before:removed.join('\n').slice(0,1500),after:added.join('\n').slice(0,1500),
    sources:[...new Set([...newProof,...oldProof].map(n=>n.url).concat(b.sources,a.sources))]})
  }
  save(events)
 }
 function show(type='all',id=null){
  const rows=list().filter(x=>(type==='all'||x.type===type)&&(!id||x.id===id))
  openSheet('变更记录','<div id="revisionList"><p>仅记录本机观察到的变化，最多保留 160 条。未检出不代表取消，请核对原文。</p></div>')
  const box=$('revisionList')
  let only=false
  const filter=document.createElement('button'),count=document.createElement('small')
  filter.id='revisionPending'
  filter.textContent='只看待核对'
  count.setAttribute('role','status')
  if(rows.length)box.append(filter,count)
  function refresh(){
   const pending=rows.filter(x=>!x.reviewed).length
   count.textContent='共 '+rows.length+' 条 · 待核对 '+pending+' 条'
   filter.setAttribute('aria-pressed',String(only))
   box.querySelectorAll('details').forEach((el,i)=>{el.hidden=only&&!!rows[i].reviewed})
  }
  filter.onclick=()=>{only=!only;refresh()}
  if(!rows.length)box.insertAdjacentHTML('beforeend','<p>暂无变更。首次获取作为比对基准。</p>')
  for(const x of rows){
   const el=document.createElement('details')
   el.open=rows.length===1
   el.innerHTML='<summary><small>'+(x.type==='notice'?'通知':'竞赛')+' · '+esc(cn(x.at).replace('T',' '))+'</small>'+esc(x.title)+'</summary>'+
    '<p>变更前</p><div>'+esc(x.before||'此前未检出')+'</div><p>变更后</p><div>'+esc(x.after||'本次未检出')+'</div>'
   const shown=new Set()
   for(const [when,proof] of [['变更前',x.oldProof],['变更后',x.newProof]]){
    if(!Array.isArray(proof))continue
    for(const n of proof){
     const href=LX.link(n?.url)
     if(!href||typeof n.quote!=='string')continue
     const quote=document.createElement('blockquote'),a=document.createElement('a')
     quote.textContent=when+' · '+n.label+' · 提取片段（请核对）'
     a.href=href;a.target=native?'_self':'_blank';a.rel='noopener noreferrer'
     a.textContent=n.quote+' ↗'
     quote.append(a);el.append(quote);shown.add(href)
    }
   }
   for(const url of x.sources){
    const href=LX.link(url)
    if(!href||shown.has(href))continue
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
    x.reviewed=match.reviewed;paint();refresh();if(el.hidden)filter.focus()
   }
   paint();el.append(review)
   box.append(el)
  }
  refresh()
 }
 return {current,receive,contests,show,list}
})()
