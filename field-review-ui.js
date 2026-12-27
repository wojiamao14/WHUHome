const FieldReviewUI=(()=>{
 const format=n=>{
  const sec=Math.round(Math.abs(n)),m=Math.floor(sec/60)
  return (m?m+' 分':'')+(sec%60||!m?(m?' ':'')+sec%60+' 秒':'')
 }
 function review(list,from,to){
  const {items,stats,skipped}=FieldReview.walks(list,from,to,Date.now())
  const summary=$('walkReview')
  summary.hidden=!stats.length&&!skipped
  summary.innerHTML=stats.map(g=>'<div><b>'+g.label+'</b><span>'+g.count+' 次</span><small>'+
    (g.count===1?'楼间实走 ':'楼间用时中位数 ')+format(g.typical)+'，'+(g.count===1?'与预计相差 ':'绝对误差中位数 ')+format(g.error)+
    (g.late?'。地图低估超过 3 分钟的有 '+g.late+' 次，请核对入口和道路。':'')+'</small></div>').join('')+
    (skipped?'<small>'+skipped+' 条通行异常、待核实或无效计时未计入。</small>':'')+
    (stats.length?'<small>只比较楼门之间的用时和当次预计。进出楼另计。</small>':'')
  return n=>{
   const w=items.get(n)
   if(!w)return ''
   const text=w.access!=='可通行'?'未计入对照':w.delta===0?'与预计相同':(w.delta>0?'多走 ':'少走 ')+format(w.delta)
   return '<b>预计 '+w.estimate+' 分钟，'+text+'</b>'
  }
 }
 const key='lx.shadePairs.v1'
 function shade(target,{base,shade,speed,first,project,active}){
  const snapshot=()=>read(key,[],null)
  const rows=snapshot()
  const paired=Array.isArray(rows)?rows.filter(FieldReview.valid):[]
  const intact=Array.isArray(rows)&&paired.length===rows.length
  const routeReady=base&&shade&&base.path.join()!==shade.path.join()&&Number.isFinite(first)
  const label=n=>n>0?'遮阴路线少晒':n<0?'最短路线少晒':'难以区分'
  const input=(i,k,name,length)=>'<label>'+name+'<input type="number" inputmode="numeric" id="pair'+i+k+'" min="0" max="'+Math.round(length)+'" placeholder="最多 '+Math.round(length)+' 米" required></label>'
  const field=(i,title)=>'<div class="pairRound"><label>'+title+'出发时间<input type="time" id="pairTime'+i+'" required value="'+(i?'':cn(first).slice(11))+'"></label>'+
   '<div>'+input(i,'A','最短路直晒米数',base.length)+input(i,'B','遮阴路直晒米数',shade.length)+'</div></div>'
  const form=routeReady?'<form id="pairForm"><p>两人同时出发，沿图中两条路同向步行。按固定路标累计直晒距离，一小时内交换路线再走一轮。</p>'+
   '<label>实走日期（北京时间）<input type="date" id="pairDate" min="2000-01-01" max="'+cn(Date.now()).slice(0,10)+'" value="'+cn(Math.min(first,Date.now())).slice(0,10)+'" required></label>'+
   field(0,'首轮')+field(1,'换路后')+
   '<label>每条路直晒总长的误差上限（米）<input id="pairError" type="number" inputmode="numeric" min="1" required></label>'+
   '<label class="pairConfirm"><input type="checkbox" id="pairClear" required>两轮按图实走，已交换路线，全程无云遮</label>'+
   '<small>按这两条路线、实际时间和每分钟 '+speed+' 米重算，使用含遥感估高模型。本机仅保存日期、小时、步速、直晒距离、误差和推演差值。</small>'+
   '<button class="primary">保存并比较</button></form>':'<p>请先在白天的预览中选出不同的最短路和遮阴路。</p>'
  target.innerHTML='<details id="pairPanel"><summary>两条路实走对照'+(paired.length?'（'+paired.length+' 组）':'')+'</summary>'+
   '<div id="pairRecords"></div><p id="pairStatus" role="status"></p>'+form+'</details>'
  const status=$('pairStatus')
  function replace(next){
   if(!intact){status.textContent='本机记录格式异常，已保留原数据。';return false}
   if(JSON.stringify(snapshot())!==JSON.stringify(rows)){status.textContent='记录有更新，请重新打开遮阴记录。';return false}
   if(!write(key,next)){status.textContent='未保存，请检查存储空间。';return false}
   rows.splice(0,rows.length,...next)
   render();return true
  }
  function render(){
   const records=$('pairRecords')
   target.querySelector('summary').textContent='两条路实走对照'+(rows.length?'（'+rows.length+' 组）':'')
   records.replaceChildren()
   const older=document.createElement('details')
   older.innerHTML='<summary>更早的对照（'+Math.max(0,rows.length-1)+' 组）</summary>'
   rows.forEach((r,i)=>{
    if(!FieldReview.valid(r))return
    const {seen,estimate,reason,result}=FieldReview.verdict(r.rounds,r.error)
    const el=document.createElement('div')
    el.innerHTML='<b>'+r.date+' '+r.hour+' 时，'+result+'</b><small>实测'+label(seen)+'，推演'+label(estimate)+'。每条路误差上限 '+r.error+' 米。</small>'+
     r.rounds.map((x,j)=>'<small>'+(j?'换路后':'首轮')+'，最短路晒了 '+x.a+' 米，遮阴路晒了 '+x.b+' 米。</small>').join('')+
     (reason?'<small>'+reason+'</small>':'')+
     '<button type="button">删除这组</button>'
    el.querySelector('button').onclick=()=>{if(replace(rows.filter((_,j)=>j!==i)))status.textContent='已删除这组对照。'}
    if(i===0)records.append(el)
    else older.append(el)
   })
   if(rows.length>1)records.append(older)
  }
  if(intact)render()
  else status.textContent='本机记录格式异常，已保留原数据。'
  if(!intact||!routeReady){
   if($('pairForm'))$('pairForm').hidden=true
   return
  }
  const formNode=$('pairForm')
  formNode.onsubmit=e=>{
   e.preventDefault()
   if(!active()){status.textContent='路线或步速已改变，请重新打开遮阴记录。';status.scrollIntoView({block:'nearest'});return}
   const starts=[0,1].map(i=>Date.parse($('pairDate').value+'T'+$('pairTime'+i).value+':00+08:00'))
   const samples=[0,1].map(i=>['A','B'].map(k=>$('pair'+i+k).valueAsNumber))
   const {record,issue}=FieldReview.pair({starts,samples,error:$('pairError').valueAsNumber,clear:$('pairClear').checked,speed,now:Date.now()},project)
   if(issue)status.textContent=issue
   else if(rows.length>=60)status.textContent='已保存 60 组，请先清理旧记录。'
   else if(rows.some(r=>JSON.stringify(r)===JSON.stringify(record)))status.textContent='这组已保存。'
   else if(replace([record,...rows])){
    formNode.reset()
    status.textContent='仅供个人回看，不计入独立验收。'
    $('pairPanel').scrollIntoView({block:'start'})
    return
   }
   status.scrollIntoView({block:'nearest'})
  }
 }
 return {review,shade}
})()
