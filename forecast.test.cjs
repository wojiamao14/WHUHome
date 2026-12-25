const assert=require('node:assert/strict'),wx=require('./forecast.js'),future=require('./campus.js')
const now=Date.parse('2027-03-01T10:00:00+08:00'),hour=3600000
const source={utc_offset_seconds:28800,current:{time:'2027-03-01T10:00'},hourly:{
 time:['10','11','12'].map(h=>'2027-03-01T'+h+':00'),
 temperature_2m:[23,22,20],apparent_temperature:[24,23,21],cloud_cover:[5,80,90],
 precipitation_probability:[90,5,70],precipitation:[5,0,1],direct_radiation:[200,600,0]}}
const d=wx.decode(source,now)
assert.equal(wx.trip(d,now,hour,now).chance,5)
assert.equal(wx.trip(d,now,hour+1,now).chance,70)
assert.equal(wx.trip(d,now,2*hour,now).wet,true)
assert.equal(wx.trip(d,now,2*hour+1,now),null)
assert.equal(wx.trip(d,now,10,now+3*hour),null)
assert.equal(wx.decode({...source,utc_offset_seconds:0},now),null)
assert.equal(wx.decode(source,now+3*hour),null)
source.hourly.precipitation_probability[1]=null
assert.equal(wx.decode(source,now),null)
const sun=()=>({alt:10,az:180})
const path=[[0,0],[600,0]],flat=future([],sun,()=>0),ridge=future([],sun,(x,y)=>y>25?50:0)
const estimate=c=>c.estimate([0,1],path,now,72,'remote',d)
assert.equal(estimate(flat).energy,83)
assert.equal(estimate(ridge).energy,0)
assert.equal(estimate(ridge).hills,600)
const overlap=estimate(future([[1,0,20,null,'',[[0,2],[600,2],[600,5],[0,5]]]],sun,(x,y)=>y>25?50:0))
assert.equal(overlap.buildings,600)
assert.equal(overlap.hills,0)
const slope=future([],sun,(x,y)=>x/30)
assert.equal(estimate(slope).climb,20)
assert.equal(slope.estimate([1,0],path,now,72,'remote').climb,0)
assert.equal(flat.estimate([0,1],path,now+hour-250000,72,'remote',d).energy,42)
const options=[now,now+hour].map(time=>({time,q:estimate(flat),wx:wx.trip(d,time,60,now)}))
assert.equal(wx.pick(options,now).time,now)
assert.equal(wx.pick(options,now+1).time,now+hour)
assert.equal(wx.pick(options,now+2*hour),undefined)
console.log('Hourly alignment, rain, expiry, elevation, terrain overlap and radiation OK')

const min=60000,deadline=now+65*min
const spec={deadline,walk:10,buffer:5,now,project:time=>({q:{energy:10},wx:{feel:23,chance:time>=now+45*min?95:0,wet:time>=now+45*min}})}
const advised=wx.departure(spec)
assert.equal(advised.time,now+40*min)
assert.ok(advised.arrival<=deadline-5*min)
assert.equal(wx.departure({...spec,busy:[{at:now,end:now+51*min}]}),null)
assert.equal(wx.departure({...spec,now:deadline}),null)
assert.equal(wx.departure({...spec,project:()=>({q:{},wx:null})}).time,now+50*min)
assert.equal(wx.departure({...spec,project:time=>({q:{energy:time===now+50*min?100:0},wx:{feel:24,chance:0,wet:false}})}).time,now+45*min)
console.log('Departure: deadlines, rain, timetable conflicts, sun and fallback OK')

const midnight=Date.parse('2027-01-01T00:03:00+08:00')
const crossYear={deadline:midnight,walk:7,buffer:5,now:midnight-60*min,project:()=>({q:{},wx:null})}
const latest=midnight-12*min
assert.equal(wx.departure(crossYear).time,latest)
assert.equal(wx.departure({...crossYear,now:latest}).time,latest)
assert.equal(wx.departure({...crossYear,now:latest+1}),null)
assert.equal(wx.departure({...crossYear,busy:[{at:latest-min,end:latest}]}).arrival,midnight-5*min)
assert.equal(wx.departure({...crossYear,busy:[{at:latest-min,end:latest+1}]}),null)
assert.equal(wx.departure({...crossYear,busy:[{at:midnight,end:midnight+min}]}).time,latest)
console.log('Cross-year departure and exact conflict boundaries OK')
