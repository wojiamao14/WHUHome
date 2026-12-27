// Global local search over notices, contests and campus places. No network, no persistence.
;(()=>{
 const TABS=[['all','全部'],['notice','通知'],['contest','竞赛'],['place','地点']]
 let tab='all',debounce=null,searchState=null
 const input=()=>$('globalQuery')
 function terms(){
  const q=input().value.trim().toLowerCase()
  return q?q.split(/\s+/).filter(Boolean):[]
 }
 function allNotices(){
  const out=new Map()
  for(const row of revisions.current()){
   if(!row)continue
   const t=String(row.t||row.title||'').trim()
   const u=String(row.u||row.url||'')
   if(!t||!u||out.has(u))continue
   out.set(u,{t,u,d:String(row.d||row.date||'').slice(0,10),s:String(row.s||''),c:String(row.c||''),body:String(row.body||''),digest:String(row.digest||'')})
  }
  for(const talk of window.searchableTalks?.()||[]){
   const notice=out.get(talk.u)
   // Never replace a changed notice with its old announcement.
   if(!notice||notice.t===talk.t&&notice.d===talk.d)out.set(talk.u,{...notice,...talk})
  }
  return [...out.values()]
 }
 function hit(text,ts){
  const e=esc(text)
  if(!ts.length)return e
  const re=new RegExp(ts.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).map(t=>esc(t)).join('|'),'gi')
  return e.replace(re,m=>'<mark>'+m+'</mark>')
 }
 function where(text,ts,width=46){
  const s=String(text||'').replace(/\s+/g,' ').trim()
  if(!s)return ''
  const lower=s.toLowerCase()
  let at=-1
  for(const t of ts){const i=lower.indexOf(t);if(i>=0&&(at<0||i<at))at=i}
  if(at<0)return s.length>width*2?s.slice(0,width*2)+'…':s
  const start=Math.max(0,at-width),end=Math.min(s.length,at+width)
  return (start?'…':'')+s.slice(start,end)+(end<s.length?'…':'')
 }
 function renderedTab(){
  const notices=allNotices(),contests=window.searchableContests?window.searchableContests():[],places=DATA.places||[]
  return {notices,contests,places}
 }
 function tabs(c){
  const nav=$('searchTabs');nav.replaceChildren()
  for(const [key,label] of TABS){
   const b=document.createElement('button')
   b.type='button';b.dataset.searchTab=key
   b.textContent=label+(key==='notice'?' '+c.notices.length:key==='contest'?' '+c.contests.length:key==='place'?' '+c.places.length:'')
   if(key===tab)b.setAttribute('aria-current','page')
   b.onclick=()=>{tab=key;render()}
   nav.append(b)
  }
 }
 function group(box,name,count,rows){
  if(!rows.length)return
  const h=document.createElement('h2');h.className='searchGroup'
  h.innerHTML=esc(name)+' <small>'+count+'</small>'
  box.append(h)
  for(const r of rows)box.append(r)
 }
 function hitButton(tag,titleHtml,metaHtml,onclick){
  const b=document.createElement('button')
  b.type='button';b.className='searchHit'
  b.innerHTML='<span class="hitTag">'+esc(tag)+'</span><b>'+titleHtml+'</b>'+(metaHtml?'<span class="hitMeta">'+metaHtml+'</span>':'')+icon('arrow')
  b.onclick=onclick
  return b
 }
 function render(){
  if(!$('searchPage')||$('searchPage').hidden)return
  const c=renderedTab(),ts=terms(),q=input().value.trim()
  $('clearQuery').hidden=!input().value
  tabs(c)
  const box=$('searchHits'),sum=$('searchSummary')
  box.replaceChildren()
  const count=label=>'可搜 '+c.notices.length+' 条通知、'+c.contests.length+' 条竞赛资料、'+c.places.length+' 个校园地点。'
  if(!ts.length){
   sum.textContent='输入关键词，搜索通知、竞赛与校园地点。'+count()+'所有筛选仅在本机完成，不上传关键词。'
   return
  }
  const has=(text,list)=>list.every(t=>text.includes(t))
  const noticeHits=c.notices.filter(n=>has((n.t+' '+n.s+' '+n.c+' '+n.digest+' '+n.body).toLowerCase(),ts))
   .sort((a,b)=>Number(has(b.t.toLowerCase(),ts))-Number(has(a.t.toLowerCase(),ts))||b.d.localeCompare(a.d)).slice(0,30)
  const contestHits=c.contests.filter(x=>has((x.name+' '+x.meta+' '+x.keywords).toLowerCase(),ts))
   .sort((a,b)=>Number(has(b.name.toLowerCase(),ts))-Number(has(a.name.toLowerCase(),ts))).slice(0,30)
  const placeHits=c.places.filter(p=>has((p.n+' '+p.kind).toLowerCase(),ts)).slice(0,30)
  const buildings=window.buildingView?.matches(q).slice(0,30)||[]
  const total=noticeHits.length+contestHits.length+placeHits.length+buildings.length
  sum.textContent=total?'找到 '+total+' 条结果 · 通知 '+noticeHits.length+' · 竞赛 '+contestHits.length+' · 地点 '+(placeHits.length+buildings.length)+'。':'未找到与「'+q+'」相关的内容，试试更短的关键词或换一个范围。'
  const show=k=>tab==='all'||tab===k
  if(show('notice')&&noticeHits.length)group(box,'通知',noticeHits.length,noticeHits.map(n=>hitButton(n.open?'讲座':'通知',hit(n.t,ts),
   [n.d?hit(n.d,ts):'',n.s?hit(n.s,ts):'',n.c?hit(n.c,ts):''].filter(Boolean).join(' · ')+(n.digest||n.body?'<span class="hitSnippet">'+hit(where(n.digest||n.body,ts),ts)+'</span>':''),
   n.open||(()=>openNotice(n)))))
  if(show('contest')&&contestHits.length)group(box,'竞赛',contestHits.length,contestHits.map(x=>hitButton('竞赛',hit(x.name,ts),
   hit(x.meta||'',ts)+(x.keywords?'<span class="hitSnippet">'+hit(where(x.keywords,ts),ts)+'</span>':''),()=>x.open())))
  if(show('place')&&buildings.length)group(box,'楼栋与宿舍',buildings.length,buildings.map(x=>hitButton('楼栋',hit(x.name,ts),'楼外日照与步行对比',()=>window.buildingView.open(x.id))))
  if(show('place')&&placeHits.length)group(box,'地点',placeHits.length,placeHits.map(p=>hitButton('地点',hit(p.n,ts),
   hit((p.kind||'')+(p.offset?' · 距路网节点约 '+p.offset+' 米':''),ts),()=>openPlace(p))))
 }
 function snapshot(){
  return {q:input().value,tab,y:scrollY}
 }
 function openNotice(row){
  searchState=snapshot()
  searchReturn='notice'
  if(!write('whu.homeNotice',{...row,u:row.u})){searchReturn=null;searchState=null;toast('存储不可用');return}
  luo('notice')
 }
 function openPlace(p){
  searchState=snapshot()
  searchReturn='place'
  enterFinder(p,false)
 }
 function restoreSearch(){
  const s=searchState
  searchState=null
  searchReturn=null
  if(!s)return false
  if(modal.open)modal.close()
  if(frame){frame.remove();frame=null}
  if(page==='geo')exitFinder()
  tab=s.tab||'all'
  input().value=s.q||''
  proceed('searchPage')
  render()
  scrollTo(0,s.y||0)
  input().focus({preventScroll:true})
  return true
 }
 window.restoreSearch=restoreSearch
 window.refreshSearchNotices=()=>{if(page==='searchPage')render()}
 $('globalQuery').addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(render,60)})
 $('clearQuery').onclick=()=>{input().value='';input().focus({preventScroll:true});render()}
 $('globalQuery').addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();clearTimeout(debounce);render();input().blur()}
 })
 $('openSearch').onclick=()=>{searchReturn=null;proceed('searchPage');render();input().focus({preventScroll:true})}
})()
