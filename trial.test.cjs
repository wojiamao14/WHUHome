const assert=require('node:assert/strict'),T=require('./trial.js')
const places=require('./places.json'),match=require('./course-rooms.js').index(places)
const engine=require('./core.js')({places,net:require('./network.json'),raster:require('./raster.json')})
const analyze=T.analyzer(engine),term={first:'2027-06-21',count:16,speed:72,buffer:3,early:0,avoid:false}
const series=(weeks,room,from='08:00',to='09:35',wd=1)=>T.expand({name:'课',wd,weeks,room,from,to},term).map(x=>({...x,place:match(room)}))
const a=series('1-16','文理教五'),b=series('1-16双','信部一教','09:50','11:25')
const all=a.concat(b),copy=JSON.stringify(all),normal=analyze(all,term)
assert.equal(JSON.stringify(all),copy)
assert.deepEqual(normal.weeks,[2,4,6,8,10,12,14,16])
assert.equal(normal.late,8)
assert.equal(normal.early,16)
assert.equal(normal.groups[0][0].slack,-8)
assert.equal(normal.minutes,160)
assert.equal(analyze(a.concat(series('1-16单','信部一教','10:05','11:30')),term).late,0)
assert.equal(analyze(all,{...term,avoid:true}).unknown,8)
assert.equal(analyze(a.concat(series('2','文理教五','09:37','10:00')),term).late,1)
assert.equal(analyze(a.concat(series('2','文理教五','09:38','10:00')),term).late,0)
assert.equal(analyze(a.concat(series('2','线上','09:35','10:00')),term).legs,0)
assert.equal(analyze(a.concat(series('2','三教','09:35','10:00')),term).unknown,1)
assert.equal(analyze(a.concat(series('2','三教')),term).conflicts,1)
assert.equal(analyze(a.concat(series('2','线上')),term).conflicts,1)
assert.equal(analyze(series('1-16单','').concat(series('1-16双','')),term).conflicts,0)
assert.equal(analyze(a.concat(series('2','信部一教','10:00','11:00')),term).tight,1)
assert.equal(analyze(a.concat(series('2','信部一教','10:00','11:00')),{...term,early:5}).late,1)
assert.equal(analyze(a.concat(series('2','信部一教','10:00','11:00')),{...term,speed:55}).late,1)
assert.equal(analyze(a.concat(series('2','文理教三','12:00','14:00')),term).lunch,15)
assert.equal(analyze(a.concat(series('1','三教'),series('1','线上')),term).conflicts,3)
assert.equal(series('1-11周(单)','信息学部图书馆五楼培训教室').length,6)
assert.equal(series('1,1,2,4-6双','总图').length,4)
assert.equal(series('1-11','总图','18:30','20:30',2).length,11)
assert.equal(T.ymd(series('1','总图','18:30','20:30',7)[0].at),'2027-06-27')
assert.equal(T.paste('课,2027-06-21,08:00,09:00,总图,8,2\n实验\t2027-06-22\t10:00\t12:00\t信图',term).length,9)
for(const bad of ['','1-17','2-1','1双','一','0','30','1-2，32'])assert.throws(()=>series(bad,''))
for(const bad of ['课,2027-06-31,08:00,09:35','课,2027-06-22,08:00,25:30','课,2027-06-22,18:00,09:35','课,2027-06-21,08:00,09:00,,9,2','课,2027-06-21,08:00,09:00,,1,3'])assert.throws(()=>T.paste(bad,term))
assert.throws(()=>T.expand({name:'x',wd:2,weeks:'1',from:'08:00',to:'09:00'},{...term,first:'2027-06-22'}))
const late=a[0].at+15*3600000
assert.equal(analyze([{at:late,until:late+120*60000},{at:late+90*60000,until:late+110*60000}],term).conflicts,1)
console.log('Course trial: recurrence, alternate weeks, overlapping intervals, unknown locations, walking, lunch and paste passed')


// A and B may order groups differently or change the second class's time and building.
const source=normal.groups[0][7]
const target={...source,b:{...source.b,at:source.b.at+15*60000,place:match('文理教四')}}
assert.deepEqual(T.counterpart([[normal.groups[0][0]],[target]],source),{i:1,j:0,y:target})
assert.equal(T.counterpart([[target,target]],source),undefined)
assert.equal(T.counterpart([[normal.groups[0][0]]],source),undefined)
assert.equal(T.counterpart([[{...target,a:{...target.a,name:'另一门'}}]],source),undefined)
console.log('Same-day section matching handles reordered groups and refuses ambiguous pairs.')

// Corrections must not leak across two sections with the same shorthand.
const mandatory={id:'first',courseSeries:'series',name:'必修',location:'三教',at:a[0].at}
const later={...mandatory,id:'later',at:a[1].at}
const assigned={...later,id:'assigned',placeId:3291}
const candidate={name:'候选',location:'三教',at:b[0].at}
const extra=[{side:'A',rows:[candidate]},{side:'B',rows:[{...candidate,placeId:2679}]}]
const roomGroups=T.classrooms([mandatory,later,assigned,{...later,location:'线上直播'}],extra)
assert.deepEqual(roomGroups.map(g=>g.rows.length),[2,1,1,1])
const draft={links:[['三教',3291]]}
assert.equal(T.migrateRooms(draft,roomGroups),1)
assert.deepEqual(draft.links,[])
assert.equal(candidate.trialPoint,undefined)
assert.equal(T.migrateRooms({links:[['三教',2679]]},[roomGroups[2]]),0)
assert.equal(candidate.trialPoint,2679)
T.correctRoom(draft,roomGroups[2],3291)
assert.equal(extra[1].rows[0].placeId,2679)
assert.equal(extra[1].rows[0].trialPoint,undefined)
T.correctRoom(draft,roomGroups[0],2679)
assert.deepEqual(draft.points,[['first',2679]])
assert.equal(mandatory.placeId,undefined)
assert.equal(assigned.placeId,3291)
T.correctRoom(draft,roomGroups[0],null)
assert.deepEqual(draft.points,[])
assert.deepEqual(T.changedDays([a[0],a[1],a[0]],[a[1],a[2]]),{added:['2027-07-05'],removed:['2027-06-21']})
console.log('Classroom corrections stay within each section, old links require unique matches, changed days use calendar dates.')

const night={...a[0],at:late,until:late+90*60000}
const nextLab={...b[0],at:night.until+15*60000,until:night.until+60*60000}
assert.equal(analyze([night,nextLab],term).late,1)
assert.equal(analyze([{...night,until:late+59*60000},nextLab],term).legs,0)
assert.equal(analyze([{...night,until:nextLab.at+1},nextLab],term).conflicts,1)
