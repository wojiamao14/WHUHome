function campusMap(m,data,onPoint){
 const cv=document.querySelector('#map'),ctx=cv.getContext('2d'),plot=document.querySelector('#profile')
 const {w,h,mx,my}=data.raster,worldW=w*mx,worldH=h*my
 const {pts,lines,shapes}=data.net
 let zoom=1,center=[worldW/2,worldH/2],width=0,height=0,layer=0,routes=[],selected=null,A,B,probe=null,profile=[],dist=0,frame=0,labels=[],background=[],scale=1
 let sunlight=null,scope=null,runFrame=0
 let fix=null
 function locate(point){
  fix=point
  if(fix){
   stopRun();center=fix.xy.slice()
   zoom=scale=clamp(Math.min(cv.clientWidth,cv.clientHeight)/Math.max(finder?460:220,fix.accuracy*3),.1,2)
  }
  request()
 }
 function track(point,follow=true){
  fix=point
  if(point&&follow){center=fix.xy.slice();bound()}
  request()
 }
 function stopRun(){
  cancelAnimationFrame(runFrame);runFrame=0
  $('play').textContent='沿线预览'
 }
 function play(){
  if(runFrame){stopRun();return}
  if(!profile.length)return
  const t0=performance.now(),duration=clamp(dist*5,4000,11000)
  function step(t){
   let x=clamp((t-t0)/duration,0,1)
   probe=profile.find(p=>p.s>=x*dist)||profile[profile.length-1]
   request();profileDraw()
   if(x<1)runFrame=requestAnimationFrame(step);else stopRun()
  }
  $('play').textContent='暂停预览';runFrame=requestAnimationFrame(step)
 }
 $('play').onclick=play
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
 function setup(c){
  const k=Math.min(devicePixelRatio||1,2),rw=c.clientWidth,rh=c.clientHeight
  let x=c.getContext('2d')
  if(c.width!==Math.round(rw*k)||c.height!==Math.round(rh*k)){c.width=Math.round(rw*k);c.height=Math.round(rh*k)}
  x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,rw,rh)
  return x
 }
 const water=[152,205,218]
 function base(){
  if(background[layer])return background[layer]
  const c=document.createElement('canvas');c.width=w;c.height=h
  const x=c.getContext('2d'),img=x.createImageData(w,h)
  let ramp=[[185,221,201],[105,182,155],[220,212,130],[234,160,98],[183,95,79]]
  for(let i=0;i<w*h;i++){
   let k=m.land[i],z=m.dem[i],rgb
   if(layer===2){
    let t=clamp((z-19)/100*4,0,3.99),a=Math.floor(t),r=t-a
    rgb=ramp[a].map((v,j)=>v*(1-r)+ramp[a+1][j]*r)
   }else if(layer===1)rgb=k===10?[45,128,89]:k===30?[183,207,136]:[240,238,220]
   else rgb=k===10?[184,214,169]:k===30?[211,227,177]:k===50?[239,236,223]:[229,227,200]
   if(layer===3)rgb=sunlight.alt<=0?[86,106,132]:[[206,212,209],[254,221,150],[100,126,154]][sunlight.sky[i]]
   if(k===80&&layer!==2&&layer!==3)rgb=water
   let shade=layer===1?0:clamp(((m.dem[i+1]||z)-(m.dem[i-1]||z)+(m.dem[i+w]||z)-(m.dem[i-w]||z))*1.6,-22,17)
   for(let j=0;j<3;j++)img.data[i*4+j]=clamp(rgb[j]+shade,0,255)
   img.data[i*4+3]=255
  }
  x.putImageData(img,0,0);background[layer]=c;return c
 }
 const roadPath=new Path2D(),stepsPath=new Path2D(),buildings=new Path2D()
 for(let [i,j,st]of lines){let p=st?stepsPath:roadPath;p.moveTo(...pts[i]);p.lineTo(...pts[j])}
 for(let g of shapes){if(g.length<3)continue;buildings.moveTo(...g[0]);for(let p of g.slice(1))buildings.lineTo(...p);buildings.closePath()}
 let walking=null,rotation=0,anim=0
 let handset=null,northUp=false
 function syncPointer(){
  $('northDial').style.transform='rotate('+rotation+'rad)'
  const arrow=$('phoneArrow')
  arrow.hidden=!walking||handset==null
  if(arrow.hidden)return
  const [x,y]=screen(walking.xy)
  arrow.style.transform='translate3d('+(x-24)+'px,'+(y-24)+'px,0) rotate('+(rotation+handset*Math.PI/180)+'rad)'
 }
 function setHandset(degrees){
  handset=degrees
  syncPointer()
 }
 function setNorth(enabled,refocus=false){
  northUp=enabled
  if(refocus&&walking){walking.follow=true;camera()}
 }
 function camera(immediate=false){
  cancelAnimationFrame(anim)
  if(!walking?.follow)return
  const from=center.slice(),r0=rotation,z0=zoom
  const turn=northUp?0:walking.angle==null?r0:-walking.angle
  const delta=Math.atan2(Math.sin(turn-r0),Math.cos(turn-r0))
  const view=Math.min(cv.clientHeight*.58,cv.clientWidth*.8)
  const z1=fixedZoom??clamp(view/Math.max(walking.ahead,walking.accuracy*4),.85,3.4)
  const start=performance.now()
  function move(t){
   const ratio=immediate?1:clamp((t-start)/420,0,1)
   const k=1-(1-ratio)**3
   rotation=r0+delta*k
   zoom=scale=z0+(z1-z0)*k
   const lead=northUp||walking.angle==null?0:cv.clientHeight*.13/zoom
   const target=[walking.xy[0]-lead*Math.sin(rotation),walking.xy[1]-lead*Math.cos(rotation)]
   center=from.map((v,i)=>v+(target[i]-v)*k)
   request()
   if(ratio<1)anim=requestAnimationFrame(move)
  }
  move(start)
 }
 let fixedZoom=null
 function setAutoZoom(on){
  fixedZoom=on?null:zoom
  if(walking?.follow)camera()
 }
 function navigate(point){
  if(!point)fixedZoom=null
  const first=!walking
  walking=point;probe=null;fix=null
  if(!point){cancelAnimationFrame(anim);rotation=0;setHandset(null);request();return}
  if(point.follow)camera(first)
  request()
 }
 function overview(){
  cancelAnimationFrame(anim)
  if(walking)walking.follow=false
  rotation=0;fit()
 }
 function resume(){
  if(!walking)return
  walking.follow=true;camera()
 }
 function freeCamera(){
  if(!walking)return
  navFree();walking.follow=false;cancelAnimationFrame(anim)
 }
 function rotate(x,y,r){return [x*Math.cos(r)-y*Math.sin(r),x*Math.sin(r)+y*Math.cos(r)]}
 function screen([x,y]){
  const [u,v]=rotate((x-center[0])*scale,(y-center[1])*scale,rotation)
  return [u+width/2,v+height/2]
 }
 function world(x,y){
  const [u,v]=rotate(x-width/2,y-height/2,-rotation)
  return [center[0]+u/scale,center[1]+v/scale]
 }
 function request(){if(!frame)frame=requestAnimationFrame(paint)}
 function circle(x,y,r,fill,stroke,sw=2){
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill()
  if(stroke){ctx.lineWidth=sw;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 function badge(x,y,text,color,important){
  let size=important?12:11
  ctx.font=(important?'bold ':'')+size+'px system-ui'
  let tw=ctx.measureText(text).width+13,th=important?24:19
  let ax=clamp(x-tw/2,4,width-tw-4),ay=y-th-10
  if(ay<55)ay=y+10
  if(ax+tw>width-58&&ay<145)ax=width-60-tw
  if(ay+th>height-18)ay=y-th-12
  if(labels.some(([l,t,r,b])=>ax<r+5&&ax+tw>l-5&&ay<b+4&&ay+th>t-4)){
   if(!important)return
   ay=ay<y?y+12:y-th-12
  }
  labels.push([ax,ay,ax+tw,ay+th])
  ctx.beginPath()
  if(ctx.roundRect)ctx.roundRect(ax,ay,tw,th,7);else ctx.rect(ax,ay,tw,th)
  ctx.fillStyle=color;ctx.fill();ctx.fillStyle=important?'white':'#254b40';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(text,ax+tw/2,ay+th/2)
 }
 const scenery=data.context
 function trace(groups,closed=false,round=0){
  const path=new Path2D()
  for(const g of groups){
   if(g.length<2)continue
   if(!closed){path.moveTo(...g[0]);for(let i=1;i<g.length;i++)path.lineTo(...g[i]);continue}
   for(let i=0;i<g.length;i++){
    const [x,y]=g[i]
    const towards=([a,b])=>{
     const t=Math.min(.47,round/(Math.hypot(a-x,b-y)||1))
     return [x+(a-x)*t,y+(b-y)*t]
    }
    const enter=towards(g[(i+g.length-1)%g.length])
    if(i)path.lineTo(...enter);else path.moveTo(...enter)
    path.quadraticCurveTo(x,y,...towards(g[(i+1)%g.length]))
   }
   path.closePath()
  }
  return path
 }
 const outline=trace(scenery.border,true,7),rim=trace(scenery.border.slice(0,1),true,7)
 const lakes=trace(scenery.lakes,true,42),parks=trace(scenery.parks,true,40)
 const major=trace(scenery.major),minor=trace(scenery.minor)
 function stroke(line,color,px){
  ctx.strokeStyle=color;ctx.lineWidth=px/scale;ctx.stroke(line)
 }
 function surroundings(){
  ctx.fillStyle='#f3f0e8';ctx.fillRect(center[0]-width/scale,center[1]-height/scale,2*width/scale,2*height/scale)
  ctx.fillStyle='#dce8d9';ctx.fill(parks,'evenodd')
  ctx.fillStyle='#bedee7';ctx.fill(lakes,'evenodd')
  stroke(lakes,'#afd3de',1)
  const size=clamp(scale*8,1.4,8)
  stroke(minor,'#fffefa',size*.75)
  stroke(major,'#ddd9cd',size*1.55+1.6)
  stroke(major,'#fffdf8',size*1.55)
  stroke(rim,'rgba(47,117,100,.12)',10)
 }
 function border(){
  stroke(outline,'#fffef7dc',3.2)
  stroke(outline,'#428378',1.1)
  stroke(rim,'#fffef7ed',5)
  stroke(rim,'#227768',2.1)
 }
 function paint(){
  frame=0;width=cv.clientWidth;height=cv.clientHeight;if(!width||!height)return
  scale=zoom;setup(cv);ctx.save()
  ctx.translate(width/2,height/2);ctx.rotate(rotation);ctx.scale(scale,scale);ctx.translate(-center[0],-center[1])
  ctx.lineCap='round';ctx.lineJoin='round'
  surroundings()
  ctx.save();ctx.clip(outline,'evenodd')
  ctx.imageSmoothingEnabled=layer!==1
  ctx.drawImage(base(),0,0,worldW,worldH)
  ctx.lineCap='round';ctx.lineJoin='round'
  const overview=scale<.21
  if(overview){
   stroke(roadPath,'#fffffbb0',.68)
  }else{
  if(!layer){ctx.fillStyle='#c8c9bacc';ctx.fill(buildings);ctx.lineWidth=.65/scale;ctx.strokeStyle='#b4bcb2';ctx.stroke(buildings)}
  ctx.strokeStyle=layer?'#ffffff85':'#aebdab';ctx.lineWidth=(layer?1:Math.min(7,1.6+scale*3))/scale;ctx.stroke(roadPath)
  if(!layer||layer===4){ctx.strokeStyle='#fffff8';ctx.lineWidth=Math.max(1,Math.min(6,scale*3+.5))/scale;ctx.stroke(roadPath)}
  ctx.strokeStyle='#9e7953';ctx.lineWidth=1.7/scale;ctx.setLineDash([2/scale,3/scale]);ctx.stroke(stepsPath);ctx.setLineDash([])
  }
  if(layer===4){futurePaint();if(instant)paintFeatures()}
  ctx.restore()
  border()
  if(scope&&!scope.legs){
   ctx.strokeStyle='#1c8b66a8';ctx.lineWidth=3/scale;ctx.beginPath()
   for(let [i,j,s] of lines){
    if(s&&scope.avoid)continue
    const lo=Math.min(scope.dist[i],scope.dist[j])
    if(!Number.isFinite(lo)||lo>=scope.budget)continue
    let [u,v]=scope.dist[i]<=scope.dist[j]?[i,j]:[j,i]
    let [x,y]=pts[u],[x2,y2]=pts[v],ratio=Math.min(1,(scope.budget-lo)/Math.max(.01,Math.hypot(x2-x,y2-y)))
    ctx.moveTo(x,y);ctx.lineTo(x+ratio*(x2-x),y+ratio*(y2-y))
   }
   ctx.stroke()
  }
  function path(r,color,size){
   ctx.beginPath();ctx.moveTo(...pts[r.path[0]])
   for(let k of r.path)ctx.lineTo(...pts[k])
   ctx.strokeStyle=color;ctx.lineWidth=size/scale;ctx.stroke()
  }
  if(scope?.legs){
   const [first,last]=scope.legs
   ctx.save()
   path({path:first},'#fff',8);path({path:last},'#fff',8)
   path({path:first},'#137561',5)
   ctx.setLineDash([8/scale,6/scale]);path({path:last},'#6751ab',4)
   ctx.restore()
  }else if(walking&&selected){
   path(selected,'#ffffff',12);path(selected,'#005446',9);path(selected,'#00ac83',6)
   ctx.beginPath();ctx.moveTo(...pts[selected.path[0]])
   for(const g of walking.measure.segments){
    if(g.start>walking.dist)break
    const t=Math.min(1,(walking.dist-g.start)/(g.d||1))
    ctx.lineTo(g.ax+(g.bx-g.ax)*t,g.ay+(g.by-g.ay)*t)
   }
   ctx.strokeStyle='#879c9d';ctx.lineWidth=9/scale;ctx.stroke()
   let mark=walking.dist+38/scale
   for(const g of walking.measure.segments){
    while(mark<=g.start+g.d&&g.d>0){
     const t=(mark-g.start)/g.d
     ctx.save();ctx.translate(g.ax+t*(g.bx-g.ax),g.ay+t*(g.by-g.ay))
     ctx.rotate(Math.atan2(g.by-g.ay,g.bx-g.ax));ctx.scale(1/scale,1/scale)
     ctx.beginPath();ctx.moveTo(-3,-2);ctx.lineTo(0,0);ctx.lineTo(-3,2);ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke();ctx.restore()
     mark+=54/scale
    }
   }
  }else{
   for(let r of routes)if(r!==selected)path(r,'#7663acb8',3.4)
   if(selected){
    path(selected,'#ffffffee',9)
    const segments=selected.shadow?.parts
    if(segments?.length&&selected.shadow.metres!==null&&(layer===4||layer===0&&selected.modes.includes(1))){
     const colors={tree:'#07834f',building:'#3846ac',hill:'#007682',sun:'#e87912',unknown:'#737e85',night:'#737e85'}
     ctx.save();ctx.lineCap='butt';ctx.lineWidth=5.8/scale
     for(const run of segments){
      ctx.strokeStyle=colors[run.kind];ctx.beginPath()
      for(const p of run.points)ctx.lineTo(...p)
      ctx.stroke()
     }
     ctx.restore()
    }else path(selected,'#006659',4.7)
   }
  }
  ctx.restore();labels=[]
  if(overview){
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
   for(const [name,u,v] of [['工学部',1120,420],['文理学部',1690,1250],['信息学部',880,2010],['东  湖',2510,535]]){
    let [x,y]=screen([u,v])
    if(x<34||x>width-35||y<58||y>height-44||x>width-85&&y<155)continue
    if([A,B].some(p=>p&&Math.abs(screen(pts[p.id])[0]-x)<35&&Math.abs(screen(pts[p.id])[1]-y)<16))continue
    const lake=name.startsWith('东')
    ctx.font=lake?'600 13px system-ui':'600 11px system-ui'
    ctx.strokeStyle=lake?'#d2e9ef':'#f9fff7ed';ctx.lineWidth=3;ctx.strokeText(name,x,y)
    ctx.fillStyle=lake?'#507f91':'#355848';ctx.fillText(name,x,y)
   }
  }
  for(let [p,color,txt]of [[A,'#07564d',A===B&&mealReturn?'目的地':'起'],[B===A?null:B,scope?.legs?'#594393':'#ad4722','终'],[scope?.stop,'#a0551b','停']]){
   if(!p||walking&&p===A)continue
   let [x,y]=screen(pts[p.id]);if(x<0||y<0||x>width||y>height)continue
   if(overview){circle(x,y,4.6,color,'#fff',2);continue}
   circle(x,y,7,color,'#fff',3);badge(x,y,p===A&&finder&&!finder.manual?'我的位置':txt+' · '+p.n,color,true)
  }
  if(walking){const [u,v]=screen(walking.xy);labels.push([u-26,v-24,u+26,v+25])}
  if(!overview)for(let p of m.places){
   if(p===A||p===B||p===scope?.stop)continue
   let [x,y]=screen(pts[p.id]);if(x<12||x>width-12||y<58||y>height-34||x>width-60&&y<160)continue
   if(labels.some(([l,t,r,b])=>x>l-5&&x<r+5&&y>t-6&&y<b+6))continue
   circle(x,y,3.5,'#537467','#fff',1.6)
   if(scale>.32||['地标','自习','展览'].includes(p.kind))badge(x,y,p.n,'#ffffffda',false)
  }
  if(finder&&!walking&&scale>.32){
   const shown=new Set()
   ctx.font='600 11px system-ui';ctx.textBaseline='middle';ctx.textAlign='center'
   for(const [a,b,,id] of lines){
    if(!id||shown.has(id))continue
    const label=data.net.names[id]
    if(!label||label.length>9)continue
    const [u,v]=screen(pts[a]),[x,y]=screen(pts[b]),cx=(u+x)/2,cy=(v+y)/2
    if(cx<45||cy<100||cy>height-65||cx>width-52||Math.hypot(x-u,y-v)<label.length*8)continue
    if(labels.some(([l,t,r,b])=>cx>l-38&&cx<r+38&&cy>t-22&&cy<b+22))continue
    if(fix){const [fx,fy]=screen(fix.xy);if(Math.hypot(cx-fx,cy-fy)<55)continue}
    shown.add(id);labels.push([cx-38,cy-18,cx+38,cy+18])
    ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.atan2(y-v,x-u)+(x<u?Math.PI:0))
    ctx.lineWidth=3;ctx.strokeStyle='#fffffa';ctx.strokeText(label,0,0);ctx.fillStyle='#647369';ctx.fillText(label,0,0);ctx.restore()
   }
  }
  if(fix){
   const [x,y]=screen(fix.xy)
   circle(x,y,Math.max(9,fix.accuracy*scale),'#1978f01c','#186de462',1)
   circle(x,y,7,'#116bec','#fff',3)
  }
  if(walking){
   const [x,y]=screen(walking.xy)
   ctx.save();ctx.translate(x,y)
   circle(0,0,Math.max(24,walking.accuracy*scale),'#167afa24','#2264ce50',1)
   if(!walking.demo||walking.angle==null)circle(0,0,8,'#166cf5','#fff',3)
   else{
    ctx.rotate(rotation+walking.angle);ctx.beginPath()
    ctx.moveTo(0,-19);ctx.lineTo(14,14);ctx.lineTo(0,8);ctx.lineTo(-14,14);ctx.closePath()
    ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#1465ed';ctx.fill()
   }
   ctx.restore()
  }
  if(probe){let [x,y]=screen(probe.p);circle(x,y,9,'#f8a23a','#fff',3)}
  let unit=[10,20,50,100,200,500,1000].filter(n=>n*scale<=78).pop()||10
  ctx.save()
  if(guideActive)ctx.translate(0,-110)
  ctx.fillStyle='#ffffffe6';ctx.fillRect(8,height-42,unit*scale+14,33);ctx.fillStyle='#21473e';ctx.fillRect(15,height-18,unit*scale,2)
  ctx.font='11px system-ui';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(unit+' m',15,height-28)
  ctx.restore()
  if(guideActive)syncPointer()
  else{ctx.fillStyle='#133b32';ctx.fillText('↑ N',16,finder?110:66)}
 }
 function fit(){
  if(!cv.clientWidth)return
  if(!A){if(fix)locate(fix);else $('wide').click();return}
  width=cv.clientWidth;height=cv.clientHeight
  let list=scope?.legs?scope.legs.flat().map(i=>pts[i]):walking&&selected?selected.path.map(i=>pts[i]):routes.length?routes.flatMap(r=>r.path.map(i=>pts[i])):[pts[A.id],pts[B.id]]
  let xs=list.map(p=>p[0]),ys=list.map(p=>p[1]),lowX=Math.min(...xs),hiX=Math.max(...xs),lowY=Math.min(...ys),hiY=Math.max(...ys)
  const preview=!guideActive&&finder&&finder.goal&&selected&&!walking
  const left=preview&&width>=820?430:0
  const top=guideActive?Math.min(150,height*.23):preview?130:0
  zoom=clamp(Math.min((width-left-124)/Math.max(hiX-lowX,100),(Math.max(45,height-top-(guideActive?top:100)))/Math.max(hiY-lowY,100)),.045,2.1)
  center=[(hiX+lowX)/2+(14-left/2)/zoom,(hiY+lowY)/2-(guideActive?0:15+top*.35)/zoom];scale=zoom;request()
 }
 function setZoom(k,x=width/2,y=height/2){
  let fixed=world(x,y)
  scale=zoom=clamp(zoom*k,Math.min((width-66)/2230,(height-100)/2350)*.9,4)
  if(fixedZoom!==null)fixedZoom=zoom
  const [u,v]=rotate(x-width/2,y-height/2,-rotation)
  center=[fixed[0]-u/zoom,fixed[1]-v/zoom];bound();request()
 }
 function bound(){center=[clamp(center[0],0,worldW),clamp(center[1],0,worldH)]}
 function profileDraw(){
  let g=setup(plot),ww=plot.clientWidth,hh=plot.clientHeight
  if(!profile.length||!ww)return
  let low=Math.min(...profile.map(p=>p.z)),high=Math.max(...profile.map(p=>p.z))
  document.querySelector('#plotTitle').textContent=Math.round(low)+' – '+Math.round(high)+' m · DSM'
  let x=p=>p.s/dist*ww,y=p=>hh-5-(p.z-low)/Math.max(1,high-low)*(hh-14)
  let grad=g.createLinearGradient(0,0,0,hh);grad.addColorStop(0,'#55ae85a0');grad.addColorStop(1,'#55ae8515')
  g.beginPath();g.moveTo(0,y(profile[0]))
  for(let p of profile)g.lineTo(x(p),y(p))
  g.strokeStyle='#29836b';g.lineWidth=2;g.stroke();g.lineTo(ww,hh);g.lineTo(0,hh);g.closePath();g.fillStyle=grad;g.fill()
  if(probe){
   g.fillStyle='#e28c29';g.fillRect(x(probe),0,1.5,hh)
   document.querySelector('#probe').textContent='距起点 '+Math.round(probe.s)+' m · 地表约 '+Math.round(probe.z)+' m · 邻近树木 '+Math.round(probe.t*100)+'%'
  }
 }
 function set(a,b,list,r,reset=true){
  if(r!==selected)cancelVerify()
  stopRun();$("play").disabled=!r;
  A=a;B=b;routes=list;selected=r;probe=null;profile=[];dist=0
  document.querySelector('#probe').textContent=r?'拖动剖面，查看沿线位置':'未计算出路线'
  document.querySelector('#plotTitle').textContent=''
  if(r){
   let last=pts[r.path[0]]
   for(let i of r.path){
    let p=pts[i],d=Math.hypot(p[0]-last[0],p[1]-last[1]),n=Math.max(1,Math.ceil(d/5))
    for(let j=1;j<=n;j++){let q=[last[0]+(p[0]-last[0])*j/n,last[1]+(p[1]-last[1])*j/n];profile.push({p:q,s:dist+d*j/n,z:m.elevation(...q),t:m.value(m.green,...q)})}
    dist+=d;last=p
   }
  }
  if(reset)fit()
  if(layer===3)solar()
  if(layer===4)redrawFuture()
  request();profileDraw()
 }
 function scrub(e){
  if(runFrame&&e.buttons===0)return
  stopRun()
  if(!profile.length)return
  let x=(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth*dist
  probe=profile.reduce((a,b)=>Math.abs(b.s-x)<Math.abs(a.s-x)?b:a)
  request();profileDraw()
 }
 plot.onpointermove=scrub;plot.onpointerdown=scrub
 let fingers=new Map(),first=null
 const touch=e=>[e.clientX-cv.getBoundingClientRect().left,e.clientY-cv.getBoundingClientRect().top]
 const pinch=()=>{let [a,b]=[...fingers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);fingers.set(e.pointerId,touch(e));first=fingers.size===1?touch(e):null}
 cv.onpointermove=e=>{
  let old=fingers.get(e.pointerId);if(!old)return
  freeCamera()
  let p=touch(e),n=fingers.size===2?pinch():0
  fingers.set(e.pointerId,p)
  if(n>0){setZoom(pinch()/n,p[0],p[1]);return}
  if(first&&Math.hypot(p[0]-first[0],p[1]-first[1])>6)first=null
  const [du,dv]=rotate(p[0]-old[0],p[1]-old[1],-rotation)
  center[0]-=du/scale;center[1]-=dv/scale;bound();request()
 }
 cv.onpointerup=e=>{
  fingers.delete(e.pointerId)
  if(first&&!guideActive&&verifying){
   verifyPoint(world(...first));first=null;return
  }
  if(first&&!guideActive){let best=18,hit=null
   if(scale>=.21)for(let p of m.places){let [x,y]=screen(pts[p.id]),d=Math.hypot(x-first[0],y-first[1]);if(d<best){best=d;hit=p}}
   if(layer===4&&instant&&pickFeature(world(...first))){first=null;return}
   if(layer===4&&!hit&&inspectFuture(world(...first))){first=null;return}
   if(hit)onPoint(hit)
   else{
    const co=world(...first)
    let nearest=-1,offset=45
    if(co[0]>=0&&co[1]>=0&&co[0]<=worldW&&co[1]<=worldH)
     for(let i=0;i<pts.length;i++){
      let d=Math.hypot(pts[i][0]-co[0],pts[i][1]-co[1])
      if(d<offset){offset=d;nearest=i}
     }
    if(nearest<0)toast(co[0]<0||co[1]<0||co[0]>worldW||co[1]>worldH?'周边简图仅供参考，请在校园路网内选点。':'45 米内没有路网节点，请放大后选择路口。')
    else onPoint(m.places.find(p=>p.id===nearest)||{id:nearest,n:'路点 '+nearest,offset:Math.round(offset),kind:'地图选点',xy:co})
   }
  }first=null
 }
 cv.onpointercancel=e=>{fingers.delete(e.pointerId);first=null}
 cv.addEventListener('wheel',e=>{e.preventDefault();freeCamera();setZoom(e.deltaY<0?1.2:1/1.2,...touch(e))},{passive:false})
 document.querySelector('#zi').onclick=()=>{freeCamera();setZoom(1.45)}
 document.querySelector('#zo').onclick=()=>{freeCamera();setZoom(1/1.45)}
 document.querySelector('#fit').onclick=fit
 $('wide').onclick=()=>{
  zoom=scale=Math.min((cv.clientWidth-66)/2230,(cv.clientHeight-100)/2350)
  center=[1370+12/zoom,1280-12/zoom];request()
 }
 function solarText(){
  if(!sunlight)return
  const r=m.solarSummary(sunlight,selected)
  let prefix=$('solarHour').value+':00 · 太阳高度 '+Math.round(sunlight.alt)+'°'
  $('sunOutput').textContent=prefix+(sunlight.alt<=0?' · 太阳已在地平线下':r?' · 地表遮挡约 '+r.ratio+'%（有效路段 '+r.coverage+'%）':' · 缺少有效路段')
 }
 function solar(){
  sunlight=m.sunMask(($('arrival').value||cn(Date.now())).slice(0,10),+$('solarHour').value)
  background[3]=null;solarText();request()
 }
 $('solarHour').oninput=solar
 const mask=document.createElement('canvas')
 let forecast=null,instant=null,raised=false
 const shownFeatures=new Set()
 const featureNames={steps:'台阶',toilets:'卫生间',gate:'门点'}
 const featureColors={steps:'#9c4d20',toilets:'#1852a4',gate:'#095448'}
 const features=data.campus.features||[]
 for(const button of $('cfPlaces').children){
  const k=button.dataset.feature
  button.textContent=featureNames[k]+' '+features.filter(f=>f[0]===k).length
  button.onclick=()=>{
   if(shownFeatures.has(k))shownFeatures.delete(k)
   else shownFeatures.add(k)
   button.setAttribute('aria-pressed',String(shownFeatures.has(k)))
   request()
  }
 }
 function paintFeatures(){
  if(!shownFeatures.size)return
  ctx.save()
  ctx.font='bold '+12/scale+'px sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(const [kind,,,name,x,y,line] of features){
   if(!shownFeatures.has(kind))continue
   ctx.strokeStyle=featureColors[kind]
   if(kind==='steps'){
    ctx.lineWidth=3/scale;ctx.beginPath()
    for(const [u,v] of line)ctx.lineTo(u,v)
    ctx.stroke()
    if(scale<.8)continue
   }
   ctx.beginPath();ctx.arc(x,y,9/scale,0,2*Math.PI)
   ctx.fillStyle=featureColors[kind];ctx.fill()
   ctx.strokeStyle='white';ctx.lineWidth=1.3/scale;ctx.stroke()
   ctx.fillStyle='white';ctx.fillText(kind==='steps'?'阶':kind==='gate'?'门':'厕',x,y)
  }
  ctx.restore()
 }
 function pickFeature([u,v]){
  let best=15,found
  for(const f of features){
   if(!shownFeatures.has(f[0]))continue
   for(const [x,y] of [[f[4],f[5]],...f[6]]){
    const d=Math.hypot(u-x,v-y)*scale
    if(d<best){best=d;found=f}
   }
  }
  if(!found)return false
  showFeature(found)
  return true
 }
 let verifying=false
 const checkKey='lx.shadeChecks.v1'
 const shadeNames={tree:'树荫',building:'楼影',hill:'地形遮挡',sun:'日晒',other:'有阴影，来源不明'}
 const knownShade=k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(shadeNames,k)
 function checks(){
  const list=read(checkKey,[])
  return Array.isArray(list)?list.filter(r=>r&&Number.isSafeInteger(r.at)&&r.at>0&&r.at<8640000000000000&&knownShade(r.seen)&&knownShade(r.expected)):[]
 }
 function cancelVerify(){
  if(!verifying)return false
  verifying=false
  $('cancelVerify').hidden=true
  $('cfVerify').setAttribute('aria-pressed','false')
  $('cfVerify').textContent='现场核验遮阴'
  cv.style.cursor=''
  return true
 }
 $('cancelVerify').onclick=cancelVerify
 $('cfVerify').onclick=()=>{
  if(cancelVerify())return
  if(!selected||!instant)return toast('请先选择一条有效路线')
  if(forecast.frame(Date.now(),'remote').alt<=0)return toast('当前已无直射阳光，请在白天现场核验')
  verifying=true
  $('cancelVerify').hidden=false
  $('cfVerify').setAttribute('aria-pressed','true')
  $('cfVerify').textContent='取消选点'
  cv.style.cursor='crosshair'
  cv.scrollIntoView({block:'nearest'})
  toast('请放大地图，点选路线上你现在所在的位置')
 }
 function verifyPoint([x,y]){
  if(!verifying||!selected||layer!==4)return
  const spot=campusFuture.alongRoute(selected.path.map(i=>pts[i]),[['probe',null,null,null,x,y,[]]])[0]
  if(!spot||spot.gap>10||spot.gap*scale>18)return toast('请放大后点选路线，或点取消选点')
  const at=Date.now(),expected=forecast.shadeAt(...spot.onRoute,forecast.frame(at,'remote'))
  if(expected==='unknown')return toast('选点落在建筑范围内，请换一个室外路段')
  cancelVerify()
  if(expected==='night')return toast('当前已无直射阳光')
  openSheet('现场核验遮阴','<p>距起点约 '+Math.round(spot.at)+' 米 · '+stamp(at)+' 北京时间</p><p>请在晴天按眼前情况选择。阴天、树影斑驳难辨或不在现场时，请关闭退出。</p><form id="shadeForm"><label>路面实际情况<select id="shadeSeen" required><option value="">请选择</option>'+Object.entries(shadeNames).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><button class="primary">保存并对照</button></form><p id="shadeStatus" role="status">按选点当下的太阳位置和含遥感估高模型计算，与预览时间无关。本机只记时间、估计和观察，不保存坐标或路线。</p>')
  $('shadeForm').onsubmit=e=>{
   e.preventDefault()
   const seen=$('shadeSeen').value,age=Date.now()-at
   if(!knownShade(seen))return
   if(age<0||age>120000){$('shadeStatus').textContent='时间已变化，请关闭后重新选点。';return}
   if(!write(checkKey,[{at,expected,seen},...checks()])){$('shadeStatus').textContent='未保存，请检查本机存储。';return}
   showChecks()
  }
 }
 function showChecks(){
  const rows=checks(),diff=r=>(r.seen==='sun')!==(r.expected==='sun')
  const exposed=rows.filter(r=>diff(r)&&r.seen==='sun').length
  openSheet('遮阴记录','<p>'+ (rows.length?'现场选点 '+rows.length+' 次。预计有阴影却直晒 '+exposed+' 次，预计直晒却有阴影 '+(rows.filter(diff).length-exposed)+' 次。只比较有无遮挡。':'暂无单点记录。白天在现场可点选路线核验遮阴。')+'</p><div id="checkRows"></div><small id="checkStatus">记录只用于个人对照，不影响选路。</small>')
  const mount=document.createElement('div')
  $('checkRows').before(mount)
  const base=routes[0],shade=routes.find(r=>r.modes.includes(1)),speed=+$('speed').value
  const first=Date.parse($('cfDate').value+'T00:00:00+08:00')+(+$('cfSlider').value)*60000
  FieldReviewUI.shade(mount,{base,shade,speed,first,
   active:()=>routes[0]===base&&routes.includes(shade)&&speed===+$('speed').value,
   project:at=>[base,shade].map(r=>forecast.estimate(r.path,pts,at,speed,'remote'))
  })
  rows.forEach((r,i)=>{
   const row=document.createElement('div')
   row.innerHTML='<span><strong>'+(diff(r)?'遮挡不符':'遮挡一致')+'</strong><small>'+cn(r.at).replace('T',' ')+'</small>估计'+esc(shadeNames[r.expected])+' · 现场'+esc(shadeNames[r.seen])+'</span><button>删除</button>'
   row.querySelector('button').onclick=()=>{
    if(JSON.stringify(checks())!==JSON.stringify(rows))return showChecks()
    if(write(checkKey,rows.filter((_,j)=>i!==j)))showChecks()
    else $('checkStatus').textContent='未能删除，请检查本机存储。'
   }
   $('checkRows').append(row)
  })
 }
 $('cfChecks').onclick=()=>{cancelVerify();showChecks()}
 const fieldKey='lx.field.v1'
 const fieldOptions={gate:['可通过','限制通行','已关闭','标注有误'],steps:['存在台阶','有替代坡道','施工封闭','标注有误'],toilets:['开放','暂未开放','标注有误']}
 const featureId=f=>f.slice(0,3).join('/')
 const fieldIndex=new Map(features.map(f=>[featureId(f),f]))
 function observations(){
  const rows=read(fieldKey,[])
  return Array.isArray(rows)?rows.filter(r=>r&&Number.isSafeInteger(r.at)&&r.at>0&&typeof r.id==='string'&&typeof r.state==='string'):[]
 }
 function renderRecords(id,xy=null){
  const list=$('fieldRows')
  const rows=observations()
  rows.forEach((r,i)=>{
   if(id&&r.id!==id)return
   const f=fieldIndex.get(r.id),entry=document.createElement('div')
   const name=f?(f[3]||featureNames[f[0]]+' #'+f[2]):'旧地图点'
   entry.innerHTML='<span>'+esc(name)+' · '+esc(r.state)+'<br><small>'+cn(r.at).replace('T',' ')+'（北京时间）</small></span><button type="button">删除</button>'
   entry.querySelector('button').onclick=()=>{
    const fresh=observations()
    if(JSON.stringify(rows)!==JSON.stringify(fresh)){renderAgain();return}
    fresh.splice(i,1)
    if(write(fieldKey,fresh))renderAgain()
    else $('fieldStatus').textContent='未能删除，请检查本机存储权限。'
   }
   list.append(entry)
  })
  function renderAgain(){id?showFeature(fieldIndex.get(id),xy):showRecords()}
  if(!list.childElementCount)list.textContent='暂无记录'
 }
 function showRecords(){
  openSheet('我的现场记录','<p id="fieldStatus">开启门点、台阶或卫生间图层，点地图上的标记即可记录。仅保存在本机，记录只反映当时情况，不影响选路。</p><div id="fieldRows"></div>')
  renderRecords()
 }
 $('cfRecords').onclick=showRecords
 function gateSource(name){
  if(name==='凌波门')return '<p>2023-02-27 校方通知曾列出行人通行时段 07:00–22:00。时间可能已调整，出发前请向门岗确认。<a target="_blank" rel="noopener noreferrer" href="https://service.whu.edu.cn/info/1009/3353.htm">查看历史通知</a></p>'
  if(name==='珞珈门'||name==='弘毅门')return '<p>2024-09-24 校方答疑曾将这里列为公众步行参观入口。访客规则与师生通行不同，请以当日安排为准。<a target="_blank" rel="noopener noreferrer" href="https://service.whu.edu.cn/info/1009/16681.htm">查看访客答疑</a></p>'
  return '<p>暂无经核实的开放时间，请以现场为准。</p>'
 }
 $('cfAlong').onclick=showAlong
 function showAlong(){
  const hits=campusFuture.alongRoute(selected?.path.map(i=>pts[i])||[],features)
  openSheet('沿途设施与通行','<p>按出发顺序列出距路线 15 米内的门点和台阶、80 米内的卫生间。直线距离不代表可达，附近标注也可能位于另一条路上。</p><div id="alongRows"></div>')
  const list=$('alongRows')
  if(!hits.length)list.textContent=selected?'附近暂无相关标注，请留意现场。':'请先选择一条路线。'
  const records=observations()
  for(const {f,gap,at,xy} of hits){
   const entry=document.createElement('button'),r=records.find(row=>row.id===featureId(f))
   entry.innerHTML='<strong>'+esc(f[3]||featureNames[f[0]])+'</strong><small>走约 '+Math.round(at)+' 米 · 离路线约 '+Math.round(gap)+' 米</small>'+(r?'<small>本机记录 · '+cn(r.at).replace('T',' ')+' '+esc(r.state)+'</small>':'')
   entry.onclick=()=>showFeature(f,xy)
   list.append(entry)
  }
 }
 function showFeature(f,xy=null){
  const [kind,type,id,name]=f
  openSheet(name||featureNames[kind],'<p>'+featureNames[kind]+' · 地图标注，开放情况和通行条件请现场确认。</p><small>© OpenStreetMap contributors · '+esc(type)+' '+esc(id)+'</small><form id="fieldForm"><label>现场看到的情况<select id="fieldState" required><option value="">请选择</option>'+fieldOptions[kind].map(v=>'<option>'+v+'</option>').join('')+'</select></label><button class="primary">记录到本机</button></form><p id="fieldStatus" role="status">只记录此点、所选情况和当前时间，不改变路线。</p><div id="fieldRows"></div>')
  const key=featureId(f)
  if(kind==='gate')$('fieldForm').insertAdjacentHTML('beforebegin',gateSource(name))
  if(xy){
   $('fieldForm').insertAdjacentHTML('beforebegin','<div class="fieldLinks"><button id="alongReturn">返回沿途列表</button><button id="alongFocus">在地图上看</button></div>')
   $('alongReturn').onclick=showAlong
   $('alongFocus').onclick=()=>{
    modal.close()
    if(!shownFeatures.has(kind))$('cfPlaces').querySelector('[data-feature="'+kind+'"]').click()
    center=xy.slice();zoom=scale=2;request()
   }
  }
  renderRecords(key,xy)
  $('fieldForm').onsubmit=e=>{
   e.preventDefault()
   const state=$('fieldState').value
   if(!fieldOptions[kind].includes(state))return
   if(!write(fieldKey,[{id:key,state,at:Date.now()},...observations()])){
    $('fieldStatus').textContent='未保存，请检查本机存储空间。'
    return
   }
   showFeature(f,xy)
   $('fieldStatus').textContent='已保存在本机，仅反映记录时的情况。'
  }
 }
 function shadePlan(){
  if(!forecast)forecast=campusProjection()
  const preview=layer===4&&$('cfDate').validity.valid
  const t=preview?Date.parse($('cfDate').value+'T00:00:00+08:00')+(+$('cfSlider').value)*60000:NaN
  return {model:forecast,mode:preview?$('cfModel').value:'remote',time:Number.isFinite(t)?t:Date.now(),speed:+$('speed').value}
 }
 // The slider can fire dozens of inputs per gesture. Commit on release or a short pause.
 let sliderTimer=null
 function clearSlider(){
  clearTimeout(sliderTimer)
  sliderTimer=null
  $('cfRoutes').removeAttribute('aria-busy')
 }
 function replanPreview(){
  clearSlider()
  if(layer===4&&A&&B&&!guideActive)recalc(false)
  else redrawFuture()
 }
 // Route identity changes on replan. Do not retain routes after they leave the map.
 const projections=new WeakMap()
 function projection(route,time){
  const speed=+$('speed').value
  const wx=tripWeather.trip(hourlyWeather,time,route.length*60000/speed)
  const weather=wx?hourlyWeather:null
  const key=time+'|'+speed+'|'+instant.mode
  let cache=projections.get(route)
  if(!cache||cache.weather!==weather){
   cache={weather,items:new Map()}
   projections.set(route,cache)
  }
  if(!cache.items.has(key)){
   if(cache.items.size>=20)cache.items.delete(cache.items.keys().next().value)
   cache.items.set(key,forecast.estimate(route.path,pts,time,speed,instant.mode,weather))
  }
  return {time,wx,q:cache.items.get(key)}
 }
 function tripSummary(current,choices){
  const wx=current?.wx,q=current?.q
  const valid=tripWeather.usable(hourlyWeather)
  $('cfRefresh').disabled=waitingWeather
  $('cfRefresh').textContent=waitingWeather?'查询中':'刷新'
  $('cfConditions').textContent=wx?wx.temp+'℃ · 体感 '+Math.round(wx.feel)+'℃ · '+(wx.hours>1?'最高降水概率 ':'降水概率 ')+wx.chance+'%':
   !current?'请选择路线':!valid?(waitingWeather?'正在获取校园预报':'暂无有效预报 · 离线推演'):'所选时段超出预报范围'
  $('cfStatus').textContent=(wx?'云量 '+wx.cloud+'% · '+wx.rain+' mm · ':'')+
   (navigator.onLine===false?'离线 · ':weatherFailed?'更新失败 · ':'')+(valid?((weatherFailed||navigator.onLine===false)?'缓存 · ':'')+'Open-Meteo · '+stamp(hourlyWeather.at)+' 获取':'仅推演路线和遮阴')
  const tips=[]
  if(wx){
   if(wx.wet||wx.chance>=50)tips.push(wx.wet?'预计途中有降水，建议带伞':'降水概率较高，建议带伞')
   if(wx.feel>=30)tips.push('体感偏热，可优先少晒路线')
   if(wx.feel<=5)tips.push('体感偏冷，注意保暖')
  }
  if(q){
   const best=choices.filter(x=>x.q.energy!==null&&x.q.day>=x.q.length-.01).sort((a,b)=>a.q.energy-b.q.energy)[0]
   const gentle=choices.slice().sort((a,b)=>a.q.climb-b.q.climb)[0]
   const shade=choices.find(x=>x.shadeMode)
   const baseline=shade===current?choices[0]:current
   const gain=shade&&Math.round(shade.q.covered/shade.q.length*100)-Math.round(baseline.q.covered/baseline.q.length*100)
   if(q.day&&shade&&shade!==baseline){
    const delta=Math.round(shade.q.length-baseline.q.length)
    tips.push((shade===current?'比最短路':'选「遮阴」')+(delta>0?'多走 '+delta+' 米，':delta<0?'少走 '+(-delta)+' 米，':'')+(gain===0?'遮阴占比相近':'遮阴'+(gain>0?'多 ':'少 ')+Math.abs(gain)+' 个百分点'))
    const span=FieldReview.delta(baseline.q,shade.q)
    if(span){
     const amount=(a,b)=>b-a<=5?'约 '+Math.round((a+b)/2)+' 米':'约 '+a+' 至 '+b+' 米'
     tips.push(span[0]>0?'预计少晒'+amount(...span):span[1]<0?(gain>0?'但预计反而多晒':'预计多晒')+amount(-span[1],-span[0]):'直晒距离差异不明确')
    }
   }else if(q.day&&shade===current)tips.push('遮阴路线与最短路重合')
   else if(best&&q.energy!==null&&q.energy-best.q.energy>=2)tips.push('换「'+best.label+'」直射量约少 '+(q.energy-best.q.energy)+' Wh/㎡')
   else if(gentle&&q.climb-gentle.q.climb>=3)tips.push('换「'+gentle.label+'」少爬约 '+(q.climb-gentle.q.climb)+' 米')
   if(!q.day)tips.push('夜间请结合照明和开放情况选路')
  }
  $('cfAdvice').textContent=tips.join('。')
 }
 for(const [local,main] of [['cfSpeed','speed'],['cfBuffer','buffer']]){
  $(local).innerHTML=$(main).innerHTML
  $(local).onchange=()=>{
   $(main).value=$(local).value
   if(main==='speed')replanPreview()
   else{timing();suggestDeparture()}
  }
 }
 function suggestDeparture(){
  const panel=$('cfLeave')
  if(classOrigin?.trial){
   panel.hidden=true
   $('cfApply').onclick=$('cfLive').onclick=null
   return
  }
  const now=Date.now(),plans=nowPlans()
  const assigned=classOrigin?.courseId
  const lesson=plans.find(p=>p.courseSeries&&p.at>now&&p.placeId===B?.id&&(!assigned||p.id===assigned))
  panel.hidden=!lesson&&!assigned
  if(panel.hidden)return
  const apply=$('cfApply'),live=$('cfLive')
  apply.hidden=true;apply.onclick=null
  live.hidden=!lesson;live.onclick=null
  $('cfPace').hidden=!lesson
  $('cfSpeed').value=$('speed').value
  $('cfBuffer').value=$('buffer').value
  $('cfLesson').textContent=lesson?lesson.name+' · '+stamp(lesson.at)+' 上课':'课前出发建议'
  const linked=assigned&&plans.find(p=>p.id===assigned)
  $('cfWhen').textContent=lesson?'请先选择可达的起点':!linked?'课程已移除':linked.at<=now?'已过上课时间':'请选回课程对应的教学楼'
  $('cfReason').textContent=''
  $('cfFrom').textContent=''
  if(!lesson)return
  const previous=previousLesson(lesson)
  $('cfFrom').textContent=(previous&&previous.placeId===A?.id?'起点与上节课地点一致，请核对。':'请核对上方起点，预览不会自动定位。')+'步行时间不含进楼。'
  live.onclick=()=>{
   if(!nowPlans().some(p=>p.id===lesson.id&&p.at===lesson.at&&p.placeId===B.id&&p.at>Date.now())){
    redrawFuture();return
   }
   const destination=B,mode=currentMode
   enterFinder(destination,false,mode,lesson.id)
   $('mapPanel').scrollIntoView({block:'start'})
  }
  if(lesson&&A&&B&&A.id===B.id){
   $('cfWhen').textContent='起点已在目标教学楼'
   $('cfReason').textContent='如需从其他位置出发，请修改上方起点。'
   return
  }
  if(!lesson||!selected||!A)return
  const walk=m.estimate(selected,+$('speed').value),buffer=+$('buffer').value
  const busy=plans.filter(p=>p.id!==lesson.id&&!(p.trip&&p.trip.to===B.n&&p.until===lesson.at)).map(p=>({at:p.at,end:endOf(p)}))
  const choice=tripWeather.departure({deadline:lesson.at,walk,buffer,busy,now,project:t=>projection(selected,t)})
  if(!choice){
   $('cfWhen').textContent='当前路线没有合适的出发时间'
   const latest=lesson.at-(walk+buffer)*60000
   const conflict=busy.some(p=>p.at<lesson.at&&p.end>latest)
   $('cfReason').textContent='步行约 '+walk+' 分钟，需提前 '+buffer+' 分钟到楼。'+(latest<now?'已过最晚出发时间。':conflict?'与已有日程冲突，请检查课间空档。':'请尝试更短的路线。')
   return
  }
  const {time,arrival:eta,wx,q,complete}=choice
  $('cfWhen').textContent=stamp(time)+' 从'+A.n+'出发'
  $('cfReason').textContent='步行约 '+walk+' 分钟 · '+cn(eta).slice(11)+' 到'+B.n+' · 提前 '+Math.floor((lesson.at-eta)/60000)+' 分钟。'+
   (complete?'降水概率 '+wx.chance+'% · 体感 '+Math.round(wx.feel)+'℃。'+(wx.wet||wx.chance>=50?'建议带伞。':''):'预报不完整，按课表和步速建议。')+
   (q.day?'预计遮阴 '+Math.round(q.covered/q.length*100)+'%。':'夜间无直射光。')
  apply.hidden=false
  apply.onclick=()=>{
   if(time<Date.now()){redrawFuture();return}
   setFuture(time)
   if(selected&&time+m.estimate(selected,+$('speed').value)*60000>lesson.at-buffer*60000)
    toast('路线用时已变化，请查看新的出发建议')
   $('mapPanel').scrollIntoView({block:'start'})
  }
 }
 function compareTimes(){
  const box=$('cfSlots')
  box.replaceChildren();$('cfBest').textContent=''
  if(!$('cfCompare').open||!instant||!selected)return
  const start=Date.parse($('cfDate').value+'T00:00:00+08:00')
  const hours=[8,10,12,14,16,18]
  const samples=hours.map(hour=>projection(selected,start+hour*3600000))
  const max=Math.max(1,...samples.map(x=>x.q.shade||0))
  const best=tripWeather.pick(samples)
  $('cfBest').textContent=best?'可选 '+cn(best.time).slice(11)+' 出发 · 降水概率 '+best.wx.chance+'% · 遮挡约 '+best.q.minutes+' 分钟':'暂无可推荐的未来白天时段，可查看几何遮挡。'
  samples.forEach(({q,wx},i)=>{
   const b=document.createElement('button')
   b.innerHTML='<b>'+(q.shade===null?'夜间':q.shade+'m')+'</b><i style="height:'+Math.max(2,32*q.shade/max)+'px"></i>'+hours[i]+'时<small>'+(wx?wx.chance+'%':'—')+'</small>'
   b.setAttribute('aria-pressed',String(+$('cfSlider').value===hours[i]*60))
   b.onclick=()=>setFuture(start+hours[i]*3600000)
   box.append(b)
  })
 }
 $('cfRefresh').onclick=()=>{forecastRefresh(true);redrawFuture()}
 $('cfCompare').ontoggle=compareTimes
 function redrawFuture(){
  if(layer!==4||sliderTimer!==null)return
  if(!forecast)shadePlan()
  for(const [local,main] of [['cfA','origin'],['cfB','target']]){
   if($(local).innerHTML!==$(main).innerHTML)$(local).innerHTML=$(main).innerHTML
   $(local).value=$(main).value
  }
  const day=$('cfDate').value,minutes=+$('cfSlider').value
  const time=Date.parse(day+'T00:00:00+08:00')+minutes*60000,mode=$('cfModel').value
  const cards=$('cfRoutes')
  cards.replaceChildren()
  instant=null;compareTimes();$('cfLeave').hidden=true;$('cfKey').hidden=true
  request()
  $('mapPanel').classList.toggle('assumed',mode==='whatif')
  if(!day||!$('cfDate').validity.valid||!Number.isFinite(time)){
   $('cfTime').textContent='日期无效'
   $('cfSky').textContent='请选择 2000 至 2099 年内的日期'
   $('cfHint').textContent='';tripSummary(null,[])
   return
  }
  instant=forecast.frame(time,mode)
  const all=forecast.buildings,tagged=all.filter(b=>b.height).length,levels=all.filter(b=>!b.height&&b.levels).length
  const active=all.filter(b=>forecast.elevation(b,mode)).length
  const remote=all.filter(b=>!b.height&&!b.levels&&b.remote).length
  $('cfSource').textContent=data.campus.retrieved+' 整理 · '+all.length+' 栋轮廓，'+tagged+' 栋标注高度，'+levels+' 栋仅层数，'+remote+' 栋遥感补充，'+(all.length-tagged-levels-remote)+' 栋未知。'
  $('cfTime').textContent=(Math.abs(time-Date.now())<60000?'现在':time>Date.now()?'未来':'回看')+' · '+cn(time).slice(11)
  $('cfSky').textContent=(mode==='whatif'?'假设模拟':'规则估算')+' · '+(instant.alt>0?'太阳高度 '+instant.alt.toFixed(1)+'° · 蓝紫为投影':'夜间，无直射阳光')+' · '+active+'/'+all.length+' 栋参与计算'
  const speed=+$('speed').value,choices=[]
  let current
  for(const r of routes){
   const result=projection(r,time),q=result.q
   result.label=routeName(r,'/')
   result.shadeMode=r.modes.includes(1)
   choices.push(result)
   if(r===selected)current=result
   const el=document.createElement('button')
   el.setAttribute('aria-pressed',String(r===selected))
   el.innerHTML='<span>'+result.label+'</span><b>'+m.estimate(r,speed)+' 分 <span>'+Math.round(r.length)+'米</span></b><span>爬升约 '+q.climb+' 米</span><span>'+(q.shade===null?'无直射光':'遮阴 '+Math.round(q.covered/q.length*100)+'%')+'</span>'
   el.onclick=()=>$('options').children[routes.indexOf(r)]?.click()
   cards.append(el)
  }
  $('cfKey').hidden=!current?.q.day
  suggestDeparture()
  tripSummary(current,choices)
  compareTimes()
  if(!current){$('cfHint').textContent='请选择连通且不同的起终点。';return}
  const q=current.q,later=projection(selected,time+7200000)
  $('cfHint').textContent=(q.day?'建筑遮挡 '+q.buildings+' 米 · 树荫 '+q.trees+' 米 · 地表另挡 '+q.hills+' 米'+(q.energy!==null?' · 直射约 '+q.energy+' Wh/㎡':'')+'。':'')+
    '晚两小时：'+(later.wx?'降水概率 '+later.wx.chance+'% · ':'')+(later.q.shade===null?'无直射光':'遮挡约 '+later.q.shade+' 米')
 }
 let followClock=true
 function setFuture(ms,follow=false){
  clearSlider()
  followClock=follow
  const iso=cn(ms)
  $('cfDate').value=iso.slice(0,10)
  const same=$('cfSlider').value===String(+iso.slice(11,13)*60+(+iso.slice(14)))&&instant?.time===Math.floor(ms/60000)*60000
  $('cfSlider').value=+iso.slice(11,13)*60+(+iso.slice(14))
  if(!same)return replanPreview()
  redrawFuture()
 }
 $('cfNow').onclick=()=>setFuture(Date.now(),true)
 $('cfLater').onclick=()=>setFuture((instant?.time??Date.now())+7200000)
 const slider=$('cfSlider')
 slider.oninput=()=>{
  followClock=false
  clearSlider()
  const mins=+slider.value
  $('cfTime').textContent=pad(Math.floor(mins/60))+':'+pad(mins%60)+' · 待更新'
  $('cfRoutes').setAttribute('aria-busy','true')
  sliderTimer=setTimeout(()=>page==='geo'&&layer===4?replanPreview():clearSlider(),150)
 }
 slider.onchange=()=>{
  if(sliderTimer!==null)replanPreview()
 }
 $('cfDate').onchange=()=>{followClock=false;replanPreview()}
 $('cfModel').onchange=replanPreview
 $('cfTilt').onclick=()=>{
  raised=!raised;$('cfTilt').setAttribute('aria-pressed',String(raised));request()
 }
 $('cfSwap').onclick=()=>$('exchange').click()
 $('cfDemo').onclick=()=>$('garden').click()
 for(const [local,main] of [['cfA','origin'],['cfB','target']])$(local).onchange=()=>{
  $(main).value=$(local).value;$(main).onchange()
 }
 function futurePaint(){
  if(!instant)return
  const visible=forecast.buildings.filter(b=>b.u+120>center[0]-width/2/scale&&b.x-120<center[0]+width/2/scale&&b.v+120>center[1]-height/2/scale&&b.y-120<center[1]+height/2/scale)
  const colors=['#c5cece','#528e84','#93bfb8','#ddb881','#6da2d0']
  const polygon=(p,lift=0)=>{
   ctx.beginPath()
   for(const [x,y] of p)ctx.lineTo(x,y-lift)
   ctx.closePath()
  }
  function sides(p,dx,dy){
   for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [x,y]=p[j],[a,b]=p[i]
    polygon([[x,y],[a,b],[a+dx,b+dy],[x+dx,y+dy]]);ctx.fill()
   }
  }
  ctx.save()
  if(instant.alt>0){
   // Draw the swept footprint as a union on a transparent offscreen layer.
   const dest=ctx.getTransform()
   if(mask.width!==cv.width||mask.height!==cv.height){mask.width=cv.width;mask.height=cv.height}
   const shadow=mask.getContext('2d')
   shadow.resetTransform();shadow.clearRect(0,0,mask.width,mask.height);shadow.setTransform(dest);shadow.fillStyle='#464f98'
   for(const b of visible){
    const [dx,dy]=instant.shift(b)
    if(!dx&&!dy)continue
    const p=b.ring
    for(let i=0,j=p.length-1;i<p.length;j=i++){
     const [x,y]=p[j],[a,c]=p[i]
     shadow.beginPath();shadow.moveTo(x,y);shadow.lineTo(a,c);shadow.lineTo(a+dx,c+dy);shadow.lineTo(x+dx,y+dy);shadow.fill()
    }
   }
   ctx.save();ctx.resetTransform();ctx.globalAlpha=.56;ctx.drawImage(mask,0,0);ctx.restore()
  }
  ctx.lineWidth=.6/scale
  for(const b of visible.sort((a,b)=>a.v-b.v)){
   const h=forecast.elevation(b,instant.mode)
   const lift=raised?h*.55:0
   if(lift){ctx.fillStyle='#62817f';sides(b.ring,0,-lift)}
   polygon(b.ring,lift)
   ctx.fillStyle=colors[!h?0:b.height?1:b.levels?2:b.remote?4:3]
   ctx.fill();ctx.strokeStyle='#6b868590';ctx.stroke()
  }
  ctx.restore()
 }
 function inspectFuture(p){
  if(!instant)return false
  const b=forecast.at(...p)
  if(!b){
   const c=forecast.crown(...p)
   if((c&7)<4)return false
   openSheet('树冠估计','<p>树冠高度约 '+(c>>3)+' 米 · 网格覆盖约 '+Math.round((c&7)*100/7)+'%</p><small>Meta / WRI · 4 米汇总网格，非单株实测。</small>')
   return true
  }
  const h=forecast.elevation(b,instant.mode)
  const [dx,dy]=instant.shift(b)
  const basis=b.height?'OSM 标注 '+b.height+' 米':b.levels?'OSM 标注 '+b.levels+' 层'+(h?' · 估算 '+h.toFixed(1)+' 米':' · 未计入投影'):b.remote?(h?'遥感估高约 '+h+' 米':'本模式未使用遥感估高'):h?'假设高度 15 米':'高度未知 · 未计入投影'
  openSheet(b.name||'校园建筑','<p>'+basis+'</p>'+(b.remote?'<p>CNBH 2020 · 约 '+b.remote[0]+' 米 · 有效像元 '+b.remote[1]+'/'+b.remote[2]+'。遥感估算，非实测。</p>':'')+'<p>'+(!h?'当前未参与投影':instant.alt<=0?'夜间无直射光':stamp(instant.time)+' · 平地投影长约 '+Math.hypot(dx,dy).toFixed(1)+' 米，最长计 120 米')+'</p><small>© OpenStreetMap contributors · way '+b.id+' · 未现场复核</small>')
  if(window.buildingView?.has(b.id)){
   const detail=document.createElement('button')
   detail.textContent='查看楼栋日照与通勤';detail.className='primary'
   detail.onclick=()=>{modal.close();window.buildingView.open(b.id)}
   $('content').append(detail)
  }
  return true
 }
 function paintLegend(){
  let l=[[['#b8d6a9','树木'],['#98cdda','水体']],[['#2d8059','树木'],['#f0eedc','其他地表']],[['#b9ddc9','低'],['#dcd482','中'],['#b75f4f','高']],[['#fedc96','明'],['#647e9a','挡'],['#ced4d1','未知']],[]][layer]
  const key=scope?.legs?[['#137561','去程'],['#6751ab','下一段']]:[['#006659','所选'],['#7663ac','备选']]
  document.querySelector('#legend').innerHTML=[...key,...l].map(([c,t])=>'<span><i style="background:'+c+'"></i>'+t+'</span>').join('')+'<small>青线为校界示意</small>'
 }
 function choose(k){
  if(k===4&&!$('mapGapPick').hidden){toggleTime(false);recalc(false,null,false)}
  $('campForecast').hidden=k!==4
  $('geo').classList.toggle('forecasting',k===4)
  const leaving=layer===4&&k!==4
  layer=k
  if(leaving){clearSlider();cancelVerify();instant=null;if(A&&B&&!guideActive&&!openingMap&&!finder)recalc(false,null,false)}
  if(k===4){
   forecastRefresh()
   const course=classOrigin?.courseId&&nowPlans().find(p=>p.id===classOrigin.courseId)
   if(classOrigin?.trial&&classOrigin.depart)setFuture(classOrigin.depart)
   else if(course&&course.at>Date.now()&&selected)setFuture(Math.max(Date.now(),course.at-(m.estimate(selected,+$('speed').value)+ +$('buffer').value)*60000))
   else if(!$('cfDate').value||followClock)setFuture(Date.now(),true)
   else replanPreview()
  }
  $('solarStrip').hidden=k!==3
  if(k===3)solar()
  document.querySelectorAll('[data-l]').forEach(b=>{b.classList.toggle('chosen',+b.dataset.l===k);b.setAttribute('aria-pressed',String(+b.dataset.l===k))})
  paintLegend()
  request()
 }
 document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>choose(+b.dataset.l))
 choose(0)
 new ResizeObserver(()=>{if((A||finder)&&cv.clientWidth){if(walking?.follow)camera(true);else fit();profileDraw()}}).observe(cv)
 // A trial is temporary. Restore the planner and its forecast cursor on return.
 function trialReturn(){
  const values=['origin','target','arrival','speed','buffer','cfDate','cfSlider','cfModel'].map(id=>[id,$(id).value])
  const wasAvoid=$('avoid').checked,clock=followClock,mode=currentMode
  return ()=>{
   clearSlider()
   if(layer===4)choose(0)
   for(const [id,v] of values)$(id).value=v
   $('avoid').checked=wasAvoid;currentMode=mode;followClock=clock
  }
 }
 return {trialReturn,cancelVerify,verifyPoint,pickFeature,shadePlan,refreshForecast:()=>{if(layer===4&&followClock)setFuture(Date.now(),true);else redrawFuture()},profileDraw,setAutoZoom,setNorth,setHandset,navigate,overview,resume,locate,track,stopRun,set,fit,choose,updateSun:()=>{if(layer===3)solar()},reach:(area,avoid)=>{
  const previous=!!scope?.legs
  scope=area?{...area,avoid}:null
  if(previous!==!!scope?.legs){
   paintLegend()
   $('geo').classList.toggle('gapPreview',!!scope?.legs)
  }
  if(scope?.legs)fit()
  else if(scope&&scope.budget>0){
   scale=zoom=clamp(Math.min((cv.clientWidth-45)/(scope.budget*2),(cv.clientHeight-86)/(scope.budget*2)),.09,2.2)
   center=pts[A.id].slice();center[1]-=12/zoom
  }
  request()
 }}
}
