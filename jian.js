// A notice is untrusted text. Only a user-selected, dated row can become a plan.
const LuoJian=(()=>{
 const actions=['报名截止','报名开始','材料提交','签到','答辩','面试','讲座','会议','考试','活动','待核对']
 const local=t=>new Date(t+28800000).toISOString().slice(0,16)
 function time(s){
  if(!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(s))return null
  const t=Date.parse(s+':00+08:00')
  return Number.isFinite(t)&&local(t)===s?t:null
 }
 function label(s){
  if(/截止|截至|之前|前提交|前报名/.test(s)&&/报名|注册/.test(s))return actions[0]
  if(/报名|注册/.test(s))return /起|开始|开放/.test(s)?actions[1]:'报名'
  if(/提交|上交|上传|交材料/.test(s))return actions[2]
  return actions.slice(3,-1).find(x=>s.includes(x))||'待核对'
 }
 const pad=n=>String(n).padStart(2,'0')
 const change=/取消|作废|改期|延期|推迟|调整为|更正|原定|改为|提前至|顺延|暂停|暂缓|变更|改至|延至/
 const calendar=/(?<!\d)(?:(\d{4})\s*[年.\/-]\s*)?(\d{1,2})\s*[月.\/-]\s*(\d{1,2})(?!\d)\s*[日号]?/g
 function datesIn(line){
  return [...line.matchAll(calendar)].filter(d=>d[1]||!(/[:：]/.test(line[d.index-1])&&/^\d+\s*-\s*\d+$/.test(d[0].trim())&&/[:：]/.test(line[d.index+d[0].length])))
 }
 // Only inherit a full date within a continuous list of explicit, timed actions.
 function pieces(original){
  const single=[{line:original,source:original}]
  const dates=datesIn(original)
  if(change.test(original)){
   if(dates.length!==2||dates.some(d=>!d[1])||/取消|作废|暂停|暂缓|待定|暂定|另行|拟|可能|是否|或|计划/.test(original))return single
   const mid=original.slice(dates[0].index+dates[0][0].length,dates[1].index)
   if(!/(?:改为|调整为|推迟至|延期至|提前至|更正为|改至|延至)\s*$/.test(mid))return single
   return [{line:original.slice(dates[1].index),source:original,revised:true}]
  }
  if(!dates[0]?.[1]||/次日|翌日|隔日|次天|明天|后天|次周|周[一二三四五六日天]|待定|另行/.test(original))return single
  const parts=original.split(/[,，、]/).map(s=>s.trim()).filter(Boolean)
  if(parts.length<2)return single
  let prefix=''
  const result=[]
  for(const source of parts){
   const ds=datesIn(source)
   if(ds.length>1||label(source)==='待核对'||!/(?:\d{1,2}[:：]\d{2}|[\d零一二两三四五六七八九十][点时])/.test(source.normalize('NFKC')))return single
   if(ds.length){
    prefix=ds[0][1]?ds[0][0].trim():''
    result.push({line:source,source})
   }else if(prefix){
    result.push({line:prefix+' '+source,source,inherited:prefix})
   }else return single
  }
  return result
 }
 function extract(input){
  const rows=[]
  const topic=input.match(/[《【]([^》】\n]{1,24})[》】]/)?.[1]
  const heading=s=>topic&&label(s)!=='待核对'?topic+' '+label(s):label(s)
  for(const chunk of input.split(/[\n。；;！？]+/)){
   const original=chunk.trim()
   if(!original)continue
   for(const {line,source,revised,inherited} of pieces(original)){
   const dates=datesIn(line)
   if(!dates.length){
    if(/今晚|明天|后天|本周|下周|周[一二三四五六日天]|今天|截止|延期|取消/.test(line))rows.push({source:line,title:heading(line),when:'',end:'',note:'需要确认日期和时间'})
    continue
   }
   for(const [i,d] of dates.entries()){
    const [raw,y,m,day]=d
    const after=line.slice(d.index+raw.length,dates[i+1]?.index??line.length)
    const numeric=after.normalize('NFKC').replace(/([零一二两三四五六七八九十]{1,3})(?=[点时分])/g,(_m,word)=>{
     const digit=s=>'零一二三四五六七八九'.indexOf(s.replace('两','二'))
     const parts=word.split('十')
     if(parts.length===1)return word.length===1?digit(word):_m
     if(parts.length!==2||parts.some(x=>x.length>1))return _m
     return 10*(parts[0]?digit(parts[0]):1)+(parts[1]?digit(parts[1]):0)
    })
    const clocks=[...numeric.matchAll(/(?<!\d)(凌晨|早上|上午|中午|下午|晚上)?\s*(\d{1,2})(?:[:：](\d{2})(?!\d)|[点时](?:(半)|(\d{1,2})分?)?)/g)]
    const clock=(v,period=v?.[1])=>{
     if(!v)return ''
     let h=+v[2]
     if(period&&h>12&&v[1])return ''
     if(/下午|晚上|中午/.test(period)&&h<12)h+=12
     if(/凌晨|上午/.test(period)&&h===12)h=0
     return pad(h)+':'+pad(v[4]?30:+(v[3]||v[5]||0))
    }
    const date=y+'-'+pad(m)+'-'+pad(day),from=clock(clocks[0])
    const range=clocks.length===2&&/^\s*[-—–~～至到]\s*$/.test(numeric.slice(clocks[0].index+clocks[0][0].length,clocks[1].index))
    const end=range?clock(clocks[1],clocks[1][1]||clocks[0][1]):''
    const when=date+'T'+from
    const note=change.test(line)||/待定|另行通知/.test(line)?'有变更，请核对最新安排':
     !y?'缺少年份':!from?'缺少时间':time(when)==null?'日期或时间无效':
     clocks.length>1&&(!range||time(date+'T'+end)==null||end<=from)?'多个时间，请核对起止':
     dates.length>1?'同句有多个日期，请核对':''
    const title=revised&&label(line)==='待核对'?heading(original):heading(line)
    rows.push({source,title,when:note?'':when,end:note?'':end,note,
     ...(inherited?{context:'沿用同句日期 '+inherited}:{}),
     ...(revised?{placeSource:line,context:'按更正后的时间试排，请核对原句和新地点'}:{})})
    if(dates.length>1)break
   }
   }
  }
  return rows
 }
 function draft(row){
  const at=time(row.when),until=row.end?time(row.when.slice(0,10)+'T'+row.end):at+60000
  const name=row.title.trim()
  if(!name||name==='待核对'||name.length>80||at==null||until==null||until<=at)return null
  return {name,at,until,location:row.place?.n||'',placeId:row.place?.id??null,early:-1,notified:false,url:''}
 }
 function check(p,plans){
  const duplicate=plans.some(x=>x.name===p.name&&x.at===p.at)
  const clash=plans.find(x=>x.at<p.until&&(x.until>x.at?x.until:x.at+3600000)>p.at)
  return {duplicate,clash}
 }
 function titles(answer,rows){
  const result=JSON.parse(answer.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''))
  if(!Array.isArray(result)||result.length!==rows.length)throw Error('返回的条数与原文不同')
  return result.map((x,i)=>{
   if(typeof x!=='string'||!x.trim()||x.length>60||!rows[i].source.includes(x))throw Error('标题未能在原文中找到')
   return x.trim()
  })
 }
 function evidence(query,notices){
  const tokens=new Set()
  for(const part of query.toLowerCase().match(/[a-z0-9]+|[\u4e00-\u9fa5]+/g)||[]){
   if(/^[a-z0-9]+$/.test(part))tokens.add(part)
   else for(let i=1;i<part.length;i++)tokens.add(part.slice(i-1,i+1))
  }
  for(const stop of ['什么','么时','时间','时候','通知','怎么','请问','有没有','有没','没有','如何','可以','哪些','哪里','在哪'])tokens.delete(stop)
  if(!tokens.size)return []
  const score=s=>Array.from(tokens).filter(t=>s.toLowerCase().includes(t)).length
  const hits=[]
  for(const n of notices){
   if(typeof n.body!=='string'||!n.body.trim())continue
   const name=score(n.t)
   let best=0,clip=''
   for(const chunk of n.body.slice(0,16000).split(/[。\n]/)){
    const count=score(chunk)
    if(count>best){
     const pos=Math.min(...Array.from(tokens,t=>chunk.toLowerCase().indexOf(t)).filter(i=>i>=0))
     clip=chunk.slice(Math.max(0,pos-70),pos+180).trim();best=count
    }
   }
   if(name+best===0)continue
   hits.push({title:n.t,date:n.d,url:n.u,clip:clip||n.body.trim().slice(0,220),rank:name*3+best})
  }
  return hits.sort((a,b)=>b.rank-a.rank||b.date.localeCompare(a.date)).slice(0,3)
 }
 function grounded(raw,hits){
  const data=JSON.parse(raw.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''))
  const hit=Number.isInteger(data?.index)?hits[data.index-1]:null
  if(!hit||typeof data.answer!=='string'||!data.answer.trim()||data.answer.length>500||
     typeof data.quote!=='string'||data.quote.trim().length<6||!hit.clip.includes(data.quote))throw Error('没有找到能支持回答的原句，请核对下方通知。')
  return {answer:data.answer,quote:data.quote,hit}
 }
 return {extract,draft,check,titles,time,evidence,grounded}
})()
if(typeof module!=='undefined')module.exports=LuoJian
