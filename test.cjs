const fs=require('fs'),assert=require('node:assert/strict')
const data={net:require('./network.json'),raster:require('./raster.json'),places:require('./places.json')}
const m=require('./core.js')(data)
const poi=m.places
let report={places:poi.length,nodes:m.pts.length,edges:m.edges.length}
let good=0,reachable=0,count=0,nosteps=0,green=0,soft=0
for(let a of poi){
 let all=[0,1,2].map(mode=>m.solve(a.id,mode)),avoid=m.solve(a.id,0,true)
 for(let b of poi){
  if(a===b)continue
  count++
  for(let x of all){assert(Number.isFinite(x.dist[b.id]));let u=b.id,n=0,total=0;while(u!==a.id){let edge=m.edges[x.via[u]];assert(edge);total+=edge.d;u=x.prev[u];assert(++n<m.pts.length)}assert(total+.001>=all[0].dist[b.id])}
  if(Number.isFinite(avoid.dist[b.id])){nosteps++;let u=b.id;while(u!==a.id){assert(!m.edges[avoid.via[u]].steps);u=avoid.prev[u]}}
  good++
 }
}
report.orderedPairs=count;report.reachable=good;report.stepFilteredReachable=nosteps
const tests={'自习':['想找个地方复习','哪里适合背单词','准备考研想去自习','图书馆怎么走','我要去看书'],'运动':['我想打羽毛球','我要锻炼身体','找个跑步的地方','今天去打球吧','哪个体育馆最近'],'展览':['我想去看看展览','怎么走能到博物馆','附近有艺术展吗','适合逛展的地方','带同学看展'],'教学':['找间教室上课','附近有教学楼吗','我要去教室'],'用餐':['去哪儿吃饭','离我近的食堂','晚上想干饭','午饭吃什么','肚子饿了'],'地标':['哪里拍照好看','校园里适合打卡的景点','想逛逛校园'],'未知':['？？？','最近的打印店','帮我放音乐','宿舍怎么走','天气预报','洗衣服','附近药店']}
report.misses=[];report.questions=0
for(let [kind,items]of Object.entries(tests))for(let s of items){
 report.questions++;let k=m.classify(s);if(k.kind!==kind)report.misses.push([s,kind,k.kind])
}
const forecast=require('./campus.js')(require('./campus-buildings.json').rows,require('./twin.js').sun,m.elevation,require('./canopy.json'))
report.shadeScenario='2026-12-21T15:00:00+08:00'
report.sampleFields=['modes','distanceM','shadePercent','riseM','stairsM']
let sample=[]
for(let [a,b]of [['梅园食堂','万林艺术博物馆'],['武汉大学牌楼','老图书馆'],['武汉大学图书馆','枫园食堂'],['武汉大学牌楼','工学部图书馆'],['桂园食堂','行政楼'],['信息学部图书馆','武汉大学图书馆']]){
 let p=m.parse('从'+a+'到'+b+'尽量走树多的路');assert.equal(p.matches.length,2);assert.equal(p.mode,1)
 let list=m.alternatives(...p.matches,false,{model:forecast,time:Date.parse(report.shadeScenario),speed:72,mode:'remote'})
 sample.push([a,b,list.map(r=>[r.modes.join('+'),Math.round(r.length),Math.round(r.shadow.ratio*100),Math.round(r.rise),Math.round(r.stairs)])])
}
report.sample=sample
console.log(JSON.stringify(report))
assert.deepEqual(report.misses,[])

const june=m.sunPosition('2026-06-21',12.4),winter=m.sunPosition('2026-12-21',12.4)
assert(june.alt>82&&june.alt<84);assert(winter.alt>35&&winter.alt<37)
assert(m.sunPosition('2026-12-19',0).alt<0)
assert(m.sunPosition('2026-03-20',9).az<180)
assert(m.sunPosition('2026-03-20',15).az>180)
const a=poi.find(p=>p.n==='梅园食堂'),b=poi.find(p=>p.n==='万林艺术博物馆')
let night=m.sunMask('2026-06-21',2),noon=m.sunMask('2026-06-21',12),dawn=m.sunMask('2026-06-21',6)
assert.equal(m.solarSummary(night,m.route(a,b)),null)
assert(dawn.sky.filter(k=>k===2).length>noon.sky.filter(k=>k===2).length)
assert.equal(m.windowFind(a,'用餐',5,15,72,false).fit.length,0)
for(let k of ['教学','用餐','活动','展览','自习','运动','地标']){
 let n=0
 for(let mins=5;mins<=125;mins+=10){
  let f=m.windowFind(a,k,mins,15,72,false)
  assert(f.fit.length>=n);n=f.fit.length
  for(let c of f.fit)assert(c.walk*2+20+c.spare===mins&&c.spare>=0)
 }
}
report.solar=[june.alt,winter.alt];report.gapRuns=91
console.log('Window trial',m.parse('我只有半小时，想去吃饭'),m.windowFind(a,'用餐',30,15,72,false).fit.map(c=>[c.p.n,c.walk]))
assert.deepEqual(report.misses,[])

const extra={'我只有半个小时吃饭，帮我安排路线和时间':'用餐','今天下午想跑步，帮我规划一条坡度比较小的路线':'运动','我想找个有阳光、能背英语的地方':'自习','从总图出发，半小时吃饭':'用餐'}
for(let [text,kind] of Object.entries(extra)){console.log(text,m.parse(text));assert.equal(m.parse(text).kind,kind)}
const day=Date.parse('2026-12-31T17:00:00+08:00')
assert.equal(m.parseClock('明天上午八点半去教五',day),'2027-01-01T08:30')
assert.equal(m.parseClock('今晚19:10',day),'2026-12-31T19:10')
assert.equal(m.parseClock('后天下午三点一刻',day),'2027-01-02T15:15')
assert.equal(m.parseClock('今天25:83',day),null)
assert.equal(m.parseClock('只有30分钟',day),null)
const vs=m.places.find(p=>p.n==='武汉大学图书馆')
assert(m.windowFind(vs,'用餐',30,15,72,false).fit.some(x=>x.p.n==='梅园食堂'))
console.log('time and scenarios OK')


for(const [q,t] of [['明早八点三十分','01T08:30'],['明晚七点零五','01T19:05'],['今晚九点','31T21:00'],['后天凌晨十二点','02T00:00'],['明天下午两点一刻','01T14:15']])assert(m.parseClock(q,day).endsWith(t),q)
for(const q of ['25:30','十点六十分','12:','十三点九十九分'])assert.equal(m.parseClock(q),null)
for(const [q,t] of [['一个半小时',90],['只有四十五分钟',45],['两小时十分钟',130],['八点30分',null],['明天八点三十分去吃饭，只有半小时',30],['0分钟',0]])assert.equal(m.duration(q),t,q)
let {w,h,mx,my}=data.raster
assert.equal(m.land.length,w*h);assert.equal(m.dem.length,w*h)
let codes=[...new Set(m.land)]
assert(codes.every(x=>[10,20,30,40,50,60,70,80,90,95,100].includes(x)))
for(let i=0;i<w*h;i++){
 let x=(i%w+.5)*mx,y=(Math.floor(i/w)+.5)*my
 assert(Math.abs(m.elevation(x,y)-m.dem[i])<1e-6)
}
for(let p of poi){
 let nearest=Math.min(...m.pts.map(([x,y])=>Math.hypot(x-p.xy[0],y-p.xy[1])))
 assert.equal(Math.round(nearest),p.offset)
 assert(Math.abs(Math.hypot(m.pts[p.id][0]-p.xy[0],m.pts[p.id][1]-p.xy[1])-nearest)<1e-5)
}
for(let e of m.edges)assert(e.d>0&&Number.isFinite(e.d))
report.audit={pixels:w*h,classes:codes,maxOffset:Math.max(...poi.map(p=>p.offset)),extraTimeCases:15}
console.log(report.audit)
fs.writeFileSync('report.json',JSON.stringify(report,null,2))
