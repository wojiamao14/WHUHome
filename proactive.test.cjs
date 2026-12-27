const assert=require('node:assert/strict'),P=require('./proactive.js'),W=require('./forecast.js')
const places=require('./places.json'),engine=require('./core.js')({places,net:require('./network.json'),raster:require('./raster.json')})
const raw=require('node:fs').readFileSync('original/browser.html','utf8').split('const items=')[1]
const archive=JSON.parse(raw.slice(0,raw.indexOf('];')+1))
const rows=[20,55,70,111,206,210,242,259,283,27,32,45,46,47,50,51,52,53,56,63,64].map(i=>archive[i])
assert.equal(new Set(rows.map(r=>r.u)).size,21)
assert.ok(rows.every(r=>r.body?.length>100))
assert.deepEqual(P.events(rows).map(e=>e.row.u),['129351','129251','129211'].map(id=>'https://uc.whu.edu.cn/info/1520/'+id+'.htm'))
assert.equal(P.events(archive).length,3)
assert.equal(P.events([archive.find(r=>/6月13日教学楼/.test(r.t))]).length,0)
const time=t=>Date.parse('2026-12-'+t+':00+08:00'),M=60000
const prefs={notice:true,transfer:true,rain:true}
const lesson=(id,placeId,at,until)=>({id,placeId,at,until,courseSeries:id,name:'课程'+id})
const p=lesson('2',2679,time('06T09:50'),time('06T11:25'))
const first=lesson('1',3291,time('06T08:00'),time('06T09:35'))
const route=(a,b)=>engine.route(a,b,0,false)?.length
const evaluate=(options={})=>P.evaluate({now:time('06T09:10'),plans:[p],prefs,places,rows,route,forecast:()=>null,...options})
assert.equal(evaluate()[0].kind,'notice')
const one=rows[2]
for(const patch of [{body:''},{body:one.body+'撤销'},{u:one.u.replace('uc.','other.')},{t:'机动车管控'},{body:one.body.replace('8:00','25:00')},{d:'2026-12-07'}]){
 assert.deepEqual(evaluate({rows:[{...one,...patch}]}),[])
}
assert.deepEqual(evaluate({rows:[one,{...one,body:one.body+'更正'}]}),[])
assert.equal(evaluate({rows:[one,one,{...one,u:rows[1].u}]}).length,1)
for(const patch of [{placeId:5384},{placeId:null},{draft:true},{trial:true},{sourceKind:'simulation'},{courseSeries:null},{location:'线上'},{until:p.at},{at:time('06T18:00'),until:time('06T19:00')}]){
 assert.deepEqual(evaluate({plans:[{...p,...patch}]}),[])
}
assert.equal(evaluate({now:p.at}).length,0)
const day=(d,at,until,placeId)=>evaluate({now:time(d+'T07:00'),plans:[lesson('3',placeId,time(d+'T'+at),time(d+'T'+until))]})
assert.equal(day('12','08:00','09:00',6786).length,1)
assert.equal(day('18','15:00','16:30',3291).length,0)
assert.equal(day('18','16:00','17:30',3291).length,1)
assert.equal(day('20','19:00','20:00',2679).length,0)
assert.equal(day('21','08:30','09:30',2679).length,0)
const plans=[first,p],before=JSON.stringify(plans)
assert.equal(evaluate({plans})[0].kind,'notice')
const tight=evaluate({plans,rows:[]})[0]
assert.deepEqual([tight.kind,tight.walk,tight.gap],['transfer',20,15])
for(const opts of [{prefs:{}},{now:first.until+1},{route:()=>null},{plans:[first,{...p,placeId:3291}]},{plans:[first,p,{at:first.until,until:p.at-1}]}]){
 assert.deepEqual(evaluate({plans,rows:[],...opts}),[])
}
assert.equal(JSON.stringify(plans),before)
const now=time('06T09:10'),h=time('06T09:00'),wx={chance:80,rain:0,feel:6,temp:7,cloud:80}
const wet=(data,at=now)=>evaluate({now:at,plans:[{...first,until:h+45*M},{...p,at:h+70*M}],rows:[],forecast:(t,d)=>W.trip(data,t,d,at)})
const data={at:now,modelTime:now,rows:{[h]:wx,[h+60*M]:wx}}
assert.equal(wet(data)[0].kind,'rain')
assert.equal(wet({...data,rows:{[h]:wx}}).length,0)
assert.equal(wet({...data,at:now-181*M}).length,0)
assert.equal(wet({...data,rows:{[h]:{...wx,chance:50},[h+60*M]:{...wx,chance:40}}}).length,0)
const items=[tight,{...tight,key:'2'},{...tight,key:'3'}]
const result=P.admit(items,prefs,[],now)
assert.equal(result.log.length,2)
assert.equal(result.visible.length,2)
assert.deepEqual(P.admit(items,prefs,result.log,now),result)
assert.equal(P.admit(items,prefs,[],time('06T22:00')).log.length,0)
assert.equal(P.admit(items,prefs,[],time('06T06:59')).visible.length,0)
result.log[0].ignored=true
assert.deepEqual(P.admit(items,prefs,result.log,now).visible,[items[1]])
assert.equal(P.admit([],prefs,result.log,now).visible.length,0)
assert.equal(P.admit([],prefs,result.log,time('07T07:30')).log.length,0)
assert.equal(P.admit(items,{},result.log,now).visible.length,0)
assert.ok(!JSON.stringify(result.log).includes('课程'))
console.log('21 archived notices: 3 applicable templates, 18 negatives. Transfer, forecast, opt-in, expiry and daily cap passed.')

const model=require('./campus.js')(require('./campus-buildings.json').rows,require('./twin.js').sun,engine.elevation,require('./canopy.json'))
const summer=Date.parse('2027-06-21T08:00:00+08:00')
const choices=engine.alternatives(tight.from,tight.to,false,{model,time:summer,mode:'remote',detour:20,speed:72})
const sunny=()=>({hours:1,sun:350,chance:0,wet:false})
const leg={...tight,a:{...first,until:summer},gap:30}
assert.deepEqual(P.shade(leg,choices,sunny),{minutes:23,less:478,exposed:728})
assert.equal(P.shade({...leg,gap:25},choices,sunny),undefined)
assert.equal(P.shade(leg,choices,()=>null),undefined)
assert.equal(P.shade(leg,choices,()=>({...sunny(),wet:true})),undefined)
assert.equal(P.shade(leg,choices,()=>({...sunny(),hours:2})),undefined)
choices[1].shadow.unknown=5
assert.equal(P.shade(leg,choices,sunny),undefined)
console.log('Voluntary shade comparison and uncertainty fallbacks passed.')


// Run the reviewed traffic clause separately, then jointly with the exam closure.
const replay=P.replay(archive,places)
assert.equal(replay.start,time('18T16:30'))
assert.equal(replay.traffic.u,'https://www.whu.edu.cn/info/5231/280604.htm')
assert.equal(P.events([replay.traffic]).length,0)
assert.deepEqual(P.events([replay.traffic,replay.exam]).map(x=>x.row.u),[replay.exam.u])
assert.equal(P.replay([],places),undefined)
assert.equal(P.replay([{...replay.exam,body:replay.exam.body+'撤销'}],places),undefined)
console.log('Traffic, closure, simultaneous notices, mismatched building and time boundary passed.')
