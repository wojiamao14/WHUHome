const L=require('./domain.js'),a=require('node:assert/strict')
const now=Date.parse('2026-12-19T16:00:00+08:00')
a.equal(L.date('2026-02-29').precision,'unknown')
a.equal(L.date('2027-02').at,null)
a.equal(L.date('2026-12-19 16:00').at,now)
let c={demo:true,deadline:L.date('2026-12-20 12:00')}
a.equal(L.status(c,now),'即将截止')
a.equal(L.status({...c,demo:false},now),'待核实')
a.equal(L.status({...c,end:L.date('2026-12-18')},now),'已结束')
let rows=L.parse('名称|年度|报名截止|来源\n赛|2026|2026-12|javascript:bad\n赛|2026||\n赛|2027|错误|\n坏行')
a.equal(rows.length,4);a.equal(rows[0].c.url,null);a.equal(rows[0].c.deadline.at,null);a(rows[1].error);a(rows[3].error);a.equal(rows[2].c.deadline.precision,'unknown')
let s={log:[],timer:{n:25,end:0,left:900000,taskId:2}}
L.finish(s,'主动结束',now);a.equal(s.log[0].seconds,600);a.equal(s.log[0].taskId,2);L.finish(s,'中断');a.equal(s.log.length,1)
s.timer={n:10,end:now-20};L.finish(s,'中断',now);a.equal(s.log[1].status,'完成')
a.throws(()=>L.validate([42],'rank',[3]))
a.throws(()=>L.validate([{name:'x',cost:-1}],'tasks'))
a.equal(L.ranked({solve:()=>({dist:[0,721,720]})},{id:0},[{id:1},{id:2}],40,15,'').length,1)
console.log('domain OK')

const directory=require('./recognition.json').rows
a.deepEqual(['国家级','省部级','校级'].map(level=>directory.filter(x=>x.level===level).length),[101,105,31])
a.equal(new Set(directory.map(x=>x.page+'-'+x.row)).size,237)
a.equal(directory.filter(x=>!x.unit).length,9)
a.equal(directory.filter(x=>x.note).length,26)
const example=L.parse(require('fs').readFileSync('example.md','utf8').split('\n').filter(l=>l.startsWith('|')).join('\n'))
a.equal(example.length,3)
a.equal(example[1].c.deadline.precision,'month')
a.equal(example[2].error,'重复届次')
console.log('catalogue OK')
const feeds=require('./signup.json').rows
a.equal(feeds.length,directory.length)
feeds.forEach((f,i)=>{
 const r=directory[i]
 a.equal(f.id,'whu:2025:'+r.page+':'+r.row)
 a.equal(f.name,r.name)
 if(f.until){a.equal(L.date(f.until).precision,'date');a(f.notices.length);a(f.info)}
 if(f.from)a(f.until&&f.from<=f.until)
 a([...f.sites,...f.notices,f.background].some(x=>x?.url.startsWith('https://')))
 for(const track of f.tracks||[])a.equal(L.date(track.until).precision,'date')
 for(const entry of [...f.sites,...f.notices,...(f.background?[f.background]:[])]){
  const u=new URL(entry.url)
  a(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)
  a(entry.title&&entry.scope)
  if(entry.scope.includes('武汉大学'))a(/(^|[.])whu[.]edu[.]cn$/.test(u.hostname))
 }
})
console.log('signup OK')

// live feed: merge by catalogue URL, ignore invalid nodes, derive dates.
const online={version:1,at:'2026-12-19T21:51:24+08:00',checked:2,total:2,rows:{
 'https://example.edu/notice':{ids:['whu:2025:1:1'],checked:'2026-12-19',nodes:[
  {day:'2027-03-15',kind:'报名截止',quote:'报名截止 2027年3月15日',url:'https://example.edu/notice'},
  {day:'2027-04-26',kind:'作品提交',quote:'作品提交 2027年4月26日',url:'https://example.edu/notice'},
  {day:'not-a-date',kind:'报名截止',quote:'bad',url:'https://example.edu/notice'},
  {day:'2027-05-01',kind:'乱写',quote:'bad kind',url:'https://example.edu/notice'},
  {day:'2027-05-02',kind:'报名截止',quote:'',url:'https://example.edu/notice'},
  {day:'2027-05-03',kind:'报名截止',quote:'http url',url:'http://example.edu/notice'}]},
 'https://example.edu/a#top':{ids:['whu:2025:1:2'],nodes:[{day:'2026-12-15',kind:'报名开始',quote:'开始报名',url:'https://example.edu/a'}]}
}}
const f1={id:'whu:2025:1:1',sites:[{url:'https://example.edu/notice'}],notices:[]}
const f2={id:'whu:2025:1:2',sites:[{url:'https://example.edu/a#top'}],notices:[],until:'2026-12-20'}
const liveNodes=L.liveNodes(f1,online)
a.equal(liveNodes.length,2)
a.deepEqual(liveNodes.map(n=>n.kind),['报名截止','作品提交'])
a.deepEqual(L.contestDates(f1,online).due,['2027-03-15','2027-04-26'])
a.deepEqual(L.contestDates(f2,online).starts,['2026-12-15'])
a.deepEqual(L.contestDates(f2,online).untils,['2026-12-20'])
a.equal(L.liveNodes(f1,null).length,0)
a.equal(L.liveNodes(f1,{rows:{}}).length,0)
a.equal(L.validNode({day:'2027-01-01',kind:'报名截止',quote:'x',url:'https://example.edu/x'}),true)
a.equal(L.validNode({day:'2027-01-01',kind:'报名截止',quote:'x',url:'javascript:bad'}),false)
const parsed=L.extractDates('报名时间：2027年1月1日至2027年2月10日 12:00。截止2027-02-29')
a.deepEqual(parsed.map(n=>n.kind),['报名开始','报名截止'])
a.equal(L.labelDates(['报名开始','延期截止'],parsed)[1].time,'12:00')
a.throws(()=>L.labelDates(['2027年','其他'],parsed))
const snap=L.digest(f1,online)
a.equal(L.diffFeed(null,snap),'')
a.equal(L.diffFeed(snap,snap),'')
a.ok(L.diffFeed(L.digest(f1,null),snap).includes('报名截止'))
online.rows[f1.sites[0].url].stale=true
a.deepEqual(L.contestDates(f1,online).due,[])
console.log('live OK')

{
 const id='ref-priority'
 const refs=['mirror','archive','primary'].map((name,i)=>({url:'https://example.edu/'+name,scope:i===1?'转载参考':'组委会'}))
 const feed={id,sites:refs,notices:[]}
 const rows=Object.fromEntries(refs.map(({url},i)=>[url,{ids:[id],stale:i===0,nodes:[{url,kind:'报名截止',day:'2027-02-01',quote:'样例'}]}]))
 for(const sites of [refs,[...refs].reverse()]){
  const nodes=L.liveNodes({...feed,sites},{rows})
  a.equal(nodes.length,1)
  a.equal(nodes[0].url,refs[2].url)
  a.deepEqual(L.contestDates({...feed,sites},{rows}).due,['2027-02-01'])
 }
 delete rows[refs[2].url]
 a.deepEqual(L.contestDates(feed,{rows}).due,[])
 console.log('Duplicate deadlines prefer current non-reference evidence')
}

{
 for(const [end,left,seconds,status] of [[0,480000,120,'到点出发'],[now+180000,0,420,'到点出发'],[now-1000,0,600,'完成']]){
  const visit={timer:{n:10,end,left,stopAt:now,visitId:'test'},log:[]}
  L.finish(visit,'主动结束',now+300000)
  a.equal(visit.log[0].seconds,seconds)
  a.equal(visit.log[0].status,status)
  a.equal(visit.log[0].visitId,'test')
  a(visit.log[0].at<=now)
 }
 console.log('Paused and late visit timers stop before onward walk')
}
