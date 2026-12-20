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
   // Compare approach and exit bearings over several metres to suppress tiny bends.
   const inbound=pointAt(m,m.cum[k]-9).xy,outbound=pointAt(m,m.cum[k]+9).xy
   const d1=Math.atan2(p.by-inbound[1],p.bx-inbound[0]),d2=Math.atan2(outbound[1]-q.ay,outbound[0]-q.ax)
   const diff=Math.atan2(Math.sin(d2-d1),Math.cos(d2-d1))
   if(Math.abs(diff)>0.62&&m.total-m.cum[k]>5)return {kind:diff>0?'right':'left',at:m.cum[k],away:Math.max(0,m.cum[k]-s),road:roadOf(q.a,q.b)}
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
 function pointAt(m,s){
  s=Math.max(0,Math.min(m.total,s))
  const g=m.segments.find(g=>g.start+g.d>s)||m.segments.at(-1)
  const t=g.d?(s-g.start)/g.d:0
  return {xy:[g.ax+(g.bx-g.ax)*t,g.ay+(g.by-g.ay)*t],angle:Math.atan2(g.bx-g.ax,g.ay-g.by),road:roadOf(g.a,g.b)}
 }
 function steps(route){
  const m=measure(route),list=[]
  if(!m)return list
  let s=0
  while(s<m.total){
   const n=nextTurn(m,s)
   list.push(n)
   if(n.at<=s)break
   s=n.at
  }
  return list
 }
 function assess(g,accuracy,previous=0){
  if(accuracy>40)return {state:'weak',count:0}
  if(!g.on)return {state:'off',count:accuracy<=25?previous+1:0}
  if(g.remain<=12&&g.off<=15&&accuracy<=20)return {state:'arrived',count:0}
  return {state:'on',count:0}
 }
 // Look along the path, not the handset. Sample both sides of bends to
 // prevent a short connector or a noisy fix flipping the map.
 function framing(m,g){
  const a=pointAt(m,g.dist-3),b=pointAt(m,g.dist+Math.min(14,5+g.next.away*.18))
  const dx=b.xy[0]-a.xy[0],dy=b.xy[1]-a.xy[1]
  const angle=Math.hypot(dx,dy)>1?Math.atan2(dx,-dy):pointAt(m,g.dist).angle
  // Metres to show ahead. Widen gradually after leaving a junction.
  const distance=Math.min(g.next.away,g.remain)
  const ahead=Math.min(310,88+distance*.92)
  return {angle,ahead}
 }
 function bearing(e,screenAngle=0){
  const rad=Math.PI/180
  if(Number.isFinite(e.webkitCompassHeading)){
   if(e.webkitCompassHeading<0||e.webkitCompassAccuracy<0||e.webkitCompassAccuracy>45)return null
   return (e.webkitCompassHeading+screenAngle+360)%360
  }
  if(!(e.absolute||e.type==='deviceorientationabsolute')||!Number.isFinite(e.alpha))return null
  // Project the screen's top edge into the horizontal plane, including landscape.
  const a=e.alpha*rad,b=(e.beta||0)*rad,c=(e.gamma||0)*rad,d=screenAngle*rad
  const x=Math.sin(d)*Math.cos(c),y=Math.cos(d)*Math.cos(b)+Math.sin(d)*Math.sin(b)*Math.sin(c)
  if(Math.hypot(x,y)<.18)return null
  return (Math.atan2(x,y)/rad-e.alpha+720)%360
 }
 function shortTurn(from,to){return ((to-from)%360+540)%360-180}
 return {bearing,shortTurn,framing,progress,nearest,measure,roadOf,steps,pointAt,assess}
}
if(typeof module!=='undefined')module.exports=createGuide
