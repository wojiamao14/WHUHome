'use strict'
// Pure route-progress helpers for 行进模式. No DOM, no network; shared by app.js and guide.test.cjs.
function createGuide(net){
 const pts=(net&&net.pts)||[],lines=(net&&net.lines)||[],names=(net&&net.names)||[]
 const roads=new Map()
 for(const [i,j,,r] of lines)if(r&&names[r])roads.set(i<j?i+'-'+j:j+'-'+i,names[r])
 const roadOf=(a,b)=>roads.get(a<b?a+'-'+b:b+'-'+a)||''
 function measure(route){
  if(!route||!Array.isArray(route.path)||route.path.length<2)return null
  const segments=[],cum=[0]
  for(let i=1;i<route.path.length;i++){
   const a=pts[route.path[i-1]],b=pts[route.path[i]]
   if(!a||!b)return null
   const d=Math.hypot(b[0]-a[0],b[1]-a[1])
   segments.push({a:route.path[i-1],b:route.path[i],ax:a[0],ay:a[1],bx:b[0],by:b[1],d,start:cum[i-1]})
   cum.push(cum[i-1]+d)
  }
  return {segments,cum,total:cum[cum.length-1]}
 }
 function nextTurn(m,s){
  const seg=m.segments
  let ci=seg.length-1
  for(let i=0;i<seg.length;i++)if(s<m.cum[i+1]){ci=i;break}
  for(let k=ci+1;k<seg.length;k++){
   const p=seg[k-1],q=seg[k]
   const d1=Math.atan2(p.by-p.ay,p.bx-p.ax),d2=Math.atan2(q.by-q.ay,q.bx-q.ax)
   const diff=Math.atan2(Math.sin(d2-d1),Math.cos(d2-d1))
   if(Math.abs(diff)>0.45)return {kind:diff>0?'right':'left',at:m.cum[k],away:Math.max(0,m.cum[k]-s),road:roadOf(q.a,q.b)}
  }
  return {kind:'end',at:m.total,away:Math.max(0,m.total-s),road:''}
 }
 function progress(route,xy,opts){
  if(!route||!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1]))return null
  const m=measure(route)
  if(!m)return null
  let best=Infinity,s=0
  for(const g of m.segments){
   const dx=g.bx-g.ax,dy=g.by-g.ay,L=dx*dx+dy*dy
   let t=L?((xy[0]-g.ax)*dx+(xy[1]-g.ay)*dy)/L:0
   t=Math.max(0,Math.min(1,t))
   const qx=g.ax+dx*t,qy=g.ay+dy*t,d=Math.hypot(xy[0]-qx,xy[1]-qy)
   if(d<best){best=d;s=g.start+t*g.d}
  }
  const limit=(opts&&opts.limit)||40
  return {total:m.total,dist:s,remain:Math.max(0,m.total-s),off:best,on:best<=limit,next:nextTurn(m,s)}
 }
 function nearest(xy,limit=45){
  if(!Array.isArray(xy))return null
  let id=-1,best=Infinity
  for(let i=0;i<pts.length;i++){
   const p=pts[i],d=Math.hypot(xy[0]-p[0],xy[1]-p[1])
   if(d<best){best=d;id=i}
  }
  return id<0||best>limit?null:{id,dist:best}
 }
 return {progress,nearest,measure,roadOf}
}
if(typeof module!=='undefined')module.exports=createGuide
