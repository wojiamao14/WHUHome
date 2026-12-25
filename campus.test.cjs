const assert=require('node:assert/strict'),future=require('./campus.js')
const T=require('./twin.js'),D=require('./campus-buildings.json'),pts=require('./network.json').pts
assert.ok(D.credit.includes('ODbL'))
assert.equal(new Set(D.rows.map(b=>b[0])).size,D.rows.length)
for(const [id,source,h,l,name,ring] of D.rows){
 assert.ok(Number.isInteger(id)&&D.sources[source]&&(!h||h>0)&&(!l||l>0)&&ring.length>=3&&ring.flat().every(Number.isFinite))
}
const campus=future(D.rows,T.sun),museum=campus.buildings.find(b=>b.id===103752732)
assert.equal(museum.height,28)
const t=Date.parse('2026-12-21T12:24:00+08:00'),frame=campus.frame(t,'levels')
assert.ok(frame.shift(museum)[1]<-36)
const mock=future([[1,0,20,null,'',[[0,0],[10,0],[10,10],[0,10]]]],()=>({alt:45,az:180}))
const f=mock.frame(t,'levels')
assert.equal(mock.hit(5,-12,mock.buildings[0],f),true)
assert.equal(mock.hit(5,-22,mock.buildings[0],f),false)
assert.equal(mock.estimate([0,1],[[5,-20],[5,0]],t,72,'levels').shade,20)
assert.equal(campus.estimate([0,1],pts,t+43200000,72,'levels').shade,null)
const data={net:require('./network.json'),places:require('./places.json'),raster:require('./raster.json')}
const m=require('./core.js')(data),a=data.places.find(p=>p.n==='梅园食堂'),b=data.places.find(p=>p.n==='万林艺术博物馆')
const path=m.alternatives(a,b,false)[0].path
const samples=[9,12,15,17].map(h=>campus.estimate(path,pts,t+(h-12)*3600000,72,'levels').shade)
console.log('campus',D.rows.length,'museum',museum.name,'shadow lengths',samples)
assert.ok(new Set(samples).size>1)

assert.match(D.heightCredit,/CNBH-10m 2020/)
const extra=campus.buildings.filter(b=>!b.height&&!b.levels&&b.remote)
assert.ok(extra.length>350)
for(const b of extra){
 assert.ok(b.remote[1]>=3&&b.remote[1]*2>=b.remote[2]&&b.remote[1]<=b.remote[2])
 assert.equal(campus.elevation(b,'remote'),b.remote[0])
 assert.equal(campus.elevation(b,'levels'),0)
 assert.equal(campus.elevation(b,'tags'),0)
}
for(const b of campus.buildings){
 if(b.height||b.levels)assert.equal(campus.elevation(b,'remote'),b.height||b.levels*3.2)
 else if(!b.remote)assert.equal(campus.elevation(b,'remote'),0)
}
assert.equal(new Set(D.features.map(x=>x[1]+x[2])).size,D.features.length)
assert.ok(['gate','steps','toilets'].every(k=>D.features.some(x=>x[0]===k)))
for(const [k,type,id,name,x,y,line] of D.features)assert.ok([x,y,...line.flat()].every(Number.isFinite))
console.log('CNBH additional buildings',extra.length,'map features',D.features.length)

// Green land cover is not shade. Exercise routing itself, not just the legend.
const shaded=future(D.rows,T.sun,m.elevation)
function optionsAt(h,avoid=false){
 const time=Date.parse('2026-12-21T00:00:00+08:00')+h*3600000
 const endpoints=avoid?['武汉大学牌楼','工学部图书馆'].map(n=>data.places.find(p=>p.n===n)):[a,b]
 const list=m.alternatives(...endpoints,avoid,{model:shaded,time,speed:72,mode:'remote'})
 const best=list.find(r=>r.modes.includes(1))
 assert.ok(best.length<=list[0].length*1.3)
 assert.ok(best.shadow.ratio>=list[0].shadow.ratio-1e-8)
 assert.equal(new Set(best.path).size,best.path.length)
 if(avoid)assert.equal(best.stairs,0)
 return {best,shortest:list[0]}
}
const noon=optionsAt(12),afternoon=optionsAt(15),night=optionsAt(22)
assert.ok(afternoon.best.shadow.ratio>afternoon.shortest.shadow.ratio+.35)
assert.notDeepEqual(noon.best.path,afternoon.best.path)
assert.equal(night.shortest,night.best)
assert.equal(night.best.shadow.metres,null)
optionsAt(15,true)
assert.equal(m.alternatives(a,b,true,{model:shaded,time:t,speed:72,mode:'remote'}).length,0)
assert.equal(m.parse('从梅园食堂去万林艺术博物馆，遮阴最大化').mode,1)
console.log('Shade route at 15:00',afternoon.shortest.shadow,afternoon.best.shadow)

const canopy=require('./canopy.json')
assert.equal(atob(canopy.grid).length,canopy.w*canopy.h)
const planted=future(D.rows,T.sun,m.elevation,canopy)
const sunny=Date.parse('2026-12-21T15:00+08:00')
const shadedWalk=planted.estimate(path,pts,sunny,72,'remote',null,true)
const bareWalk=shaded.estimate(path,pts,sunny,72,'remote')
assert.ok(shadedWalk.trees>40&&shadedWalk.covered>bareWalk.covered)
assert.ok(shadedWalk.covered<=shadedWalk.length+.001)
assert.ok(shadedWalk.parts.some(p=>p.kind==='tree')&&shadedWalk.parts.some(p=>p.kind==='sun'))
let traced=0
for(const run of shadedWalk.parts)for(let i=1;i<run.points.length;i++){
 const [x,y]=run.points[i-1],[u,v]=run.points[i]
 traced+=Math.hypot(u-x,v-y)
}
assert.ok(Math.abs(traced-shadedWalk.length)<.01)
const sampleGrid={cell:4,margin:0,w:3,h:1,grid:btoa(String.fromCharCode(0,8*10+7,0))}
const ray=future([],()=>({alt:45,az:90}),null,sampleGrid)
assert.ok(ray.treeHit(1,2,ray.frame(t,'remote')))
assert.ok(!ray.treeHit(10,2,ray.frame(t,'remote')))
assert.equal(planted.estimate(path,pts,t+43200000,72,'remote').trees,0)
console.log('Canopy and continuous route segments OK',shadedWalk.trees)

const settings={model:planted,time:sunny,speed:72,mode:'remote'}
for(const detour of [0,10,20,30,50]){
 const routes=m.alternatives(a,b,false,{...settings,detour})
 const chosen=routes.find(x=>x.modes.includes(1))
 assert.ok(chosen.length<=routes[0].length*(1+detour/100)+.001)
 assert.ok(chosen.shadow.ratio>=routes[0].shadow.ratio-1e-8)
}
const gentleAt=effort=>m.alternatives(a,b,false,{...settings,effort}).find(x=>x.modes.includes(2))
assert.ok(gentleAt(30).rise<=gentleAt(5).rise+.001)
console.log('Walk preferences: detour bounds and terrain weighting OK')

const near=future.alongRoute([[0,0],[0,0],[100,0]],[
 ['gate','node',1,'',20,15,[]],['gate','node',2,'',20,16,[]],
 ['toilets','node',3,'',40,80,[]],['steps','way',4,'',60,30,[[60,90],[60,-30]]],
 ['steps','way',5,'',30,12,[[-90,12],[150,12]]]
])
assert.deepEqual(near.map(h=>[h.f[2],h.at,h.gap]),[[5,0,12],[1,20,15],[3,40,80],[4,60,0]])
assert.deepEqual(future.alongRoute([],D.features),[])
console.log('Along-route proximity bounds, crossing and parallel steps OK')

assert.equal(mock.shadeAt(5,-12,f),'building')
assert.equal(mock.shadeAt(5,5,f),'unknown')
assert.equal(mock.shadeAt(5,-22,f),'sun')
assert.equal(mock.shadeAt(5,-12,{alt:-1}),'night')
assert.deepEqual(near[1].onRoute,[20,0])
console.log('Shade field check classification and route snapping OK')

const scoredPaths=new Set()
const countedModel={estimate(...args){
 if(args[6]){
  const key=[args[2],...args[0]].join()
  assert.ok(!scoredPaths.has(key),'duplicate full-route shade calculation')
  scoredPaths.add(key)
 }
 return planted.estimate(...args)
}}
const ranked=m.alternatives(a,b,false,{...settings,model:countedModel})
assert.ok(scoredPaths.size>=ranked.length&&scoredPaths.size<=4)
console.log('Distinct route scores',scoredPaths.size)
