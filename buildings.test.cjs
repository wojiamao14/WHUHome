const assert=require('node:assert/strict')
const B=require('./buildings.js'),data={places:require('./places.json'),net:require('./network.json'),raster:require('./raster.json'),campus:require('./campus-buildings.json'),access:require('./building-access.json'),canopy:require('./canopy.json')},engine=require('./core.js')(data),model=require('./campus.js')(data.campus.rows,require('./twin.js').sun,engine.elevation,data.canopy),list=B.list(data)
const match=require('./course-rooms.js').index(data.places)
assert.equal(list.length,67)
assert.equal(new Set(list.map(x=>x.name)).size,67)
assert.equal(list.filter(x=>x.housing).length,44)
assert.equal(list.flatMap(x=>x.doors).length,78)
assert.equal(list.filter(x=>x.doors.length).length,60)
assert.equal(B.search(list,'梅园1舍')[0].node,5304)
assert.equal(B.search(list,'信部二十二舍')[0].basis,'楼旁道路参考点')
assert.equal(B.search(list,'工学部四教')[0].node,6786)
assert.equal(B.search(list,'梅园三舍')[0].node,5399)
assert(!B.list({...data,access:{...data.access,snapshot:'old'}}).some(x=>x.doors.length))
let samples=0,canopy=0,changed=0,missing=0,night=0
for(const x of list){
 const b=model.buildings.find(b=>b.id===x.id)
 const points=B.samples(b,model,data.net)
 assert(points.length>=2,x.name)
 for(const p of points)assert(!model.at(...p.xy)&&p.d>=2&&p.d<=32)
 for(const day of ['2027-06-21','2027-12-21']){
  const light=B.sun(model,points,day)
  for(const p of light){
   assert.equal(p.times.length,14)
   for(const q of p.times){
    samples++
    if(q.canopy)canopy++
    if(q.unstable)changed++
    if(q.kind==='unknown')missing++
    if(q.kind==='night')night++
   }
  }
 }
 const to=B.walk(engine,x.node,false,72)
 for(const p of data.places){
  const r=to(p)
  assert(r,x.name+' to '+p.n)
  assert.equal(r.path[0],x.node)
  assert.equal(r.path[r.path.length-1],p.id)
 }
}
assert(canopy&&changed&&missing&&night)
const walk=B.walk(engine,5304,false,72),p=data.places.find(x=>x.id===3291)
const at=Date.parse('2027-06-21T08:00:00+08:00'),fixture=(d,location)=>({courseSeries:'g',at:at+d*86400000,until:at+d*86400000+3600000,location})
const courses=[fixture(-1,'总图'),fixture(0,'文理教五'),fixture(3,'未定'),fixture(4,'线上'),fixture(7,'总图')]
const w=B.week(courses,'2027-06-21',data.places,match,walk)
assert.equal(w.days.length,2)
assert.equal(w.complete,1)
assert.equal(w.total,2*walk(p).minutes)
assert.equal(walk(p).minutes,Math.ceil(engine.route({id:5304},p).length/72))
assert.equal(B.walk(engine,5304,true,72)(p),null)
console.log({buildings:list.length,samples,canopy,changed,missing,night,minutes:w.total})


// No new geometry or hidden change of start. Alternatives remain read-only.
const step=(a,b)=>B.alternative(engine,list,a,b,72)
const building=n=>{const x=B.search(list,n)[0];return {id:x.node,n:x.name,way:x.id}}
const five=match('文理教五'),four=match('文理教四'),three=match('文理教三'),info=match('信部一教')
const defaultNodes=JSON.stringify(list)
assert.equal(engine.route(five,four,0,true),null)
assert.equal(engine.route(five,four,0,false).path[0],3291)
const withoutSteps=new Set(data.net.lines.filter(e=>!e[2]).flatMap(([i,j])=>[i+'-'+j,j+'-'+i]))
for(const [q,metres] of [[four,156],[three,446],[info,1443]]){
 const out=step(five,q),back=step(q,five)
 assert.equal(out.a.id,3267)
 assert.equal(out.a.node,13239306784)
 assert.equal(out.a.dir,'西北')
 assert.equal(out.a.offset,55)
 assert.equal(out.b.id,q.id)
 assert.equal(Math.round(out.length),metres)
 assert.deepEqual(out.path,back.path.slice().reverse())
 assert(out.path.slice(1).every((v,i)=>withoutSteps.has(out.path[i]+'-'+v)))
 assert.equal(out.minutes,Math.ceil(out.length/72))
 assert.equal(out.changes,1)
}
assert.equal(JSON.stringify(list),defaultNodes)
assert.equal(step(building('信部2舍'),five).changes,2)
assert.equal(step(building('信部6舍'),info).a.id,5322)
assert.equal(step(building('信部22舍'),info),undefined)
assert.equal(step(four,info),undefined)
assert.equal(step(five,five),undefined)
assert.equal(step({...five,n:'我的位置'},four),undefined)
assert.equal(step({...five,n:'路点 3291'},four),undefined)
assert.equal(step({...five,id:9999999},four),undefined)
assert.equal(step(match('文理教一'),four),undefined)
assert.equal(B.alternative(engine,B.list({...data,access:{...data.access,snapshot:'old'}}),five,four,72),undefined)
for(const [col,value] of [[2,'private'],[4,[0,0]],[0,12345]]){
 const changed=JSON.parse(defaultNodes)
 changed.find(x=>x.node===3291).doors[1][col]=value
 assert.equal(B.alternative(engine,changed,five,four,72),undefined)
}
const shared=JSON.parse(defaultNodes)
shared.find(x=>x.node===6699).doors.push(shared.find(x=>x.node===3291).doors[1])
assert.equal(B.alternative(engine,shared,five,four,72),undefined)
console.log('Matched map doors, stair-free graph edges, both directions, stale data and isolated pins passed.')


// Keep the pilot checklist in sync with the linked building catalog, not only the classroom POIs.
const pilot=require('node:fs').readFileSync(require('node:path').join(__dirname,'docs','COURSE_PILOT.md'),'utf8')
const matrix=pilot.split(/\r?\n/).filter(line=>/^\| [^|]+ \|\d+\|/.test(line))
assert.equal(matrix.length,7)
for(const line of matrix){
 const [,label,way,node,offset,status]=line.split('|')
 const x=B.search(list,label.trim())[0]
 assert(x&&x.id===+way&&x.node===+node&&String(x.poi?.offset??'未知')===offset&&status.includes(x.basis),line)
}
console.log('Pilot reference nodes and entrance provenance match the current building catalog.')
