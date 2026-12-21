// Only visible, structured schedule cells. No form values, account data, HTML or requests.
function whuTables(doc){
 const found=[]
 const text=el=>el?.getClientRects().length?el.innerText.trim().normalize('NFKC'):''
 const day=s=>{const m=s.match(/(?:星期|周|礼拜)([一二三四五六日天1-7])/);return m?Number(m[1])||'一二三四五六日'.indexOf(m[1].replace('天','日'))+1:0}
 const keep=(name,room,when,weekday,week,slot)=>{
  name=name.replace(/^课程名称?[:：]?\s*/,'').trim()
  if(!name||name.length>80||room.length>100||/密码|登录|验证码|学号|身份证/.test(name+room))return
  const hours=when.match(/(\d{1,2}:\d\d)\s*[-~—至–]\s*(\d{1,2}:\d\d)/)
  const period=slot||when.match(/(?:第|\()?([\d]+(?:\s*[-~至]\s*\d+)?)\s*节/)?.[1]||''
  const date=when.match(/20\d\d[-/.]\d{1,2}[-/.]\d{1,2}/)?.[0]||''
  const weeks=week||when.match(/(?:第)?(\d{1,2}(?:\s*[-~至—]\s*\d{1,2})?(?:[,、]\s*\d{1,2}(?:[-~至—]\d{1,2})?)*\s*周(?:\s*\([单双]周?\))?)/)?.[1]||''
  if(!hours&&!period)return
  if(!date&&!(weekday&&weeks))return
  found.push({name,room,date,weekday,weeks:weeks.slice(0,100),period:period.slice(0,16),from:hours?.[1]||'',to:hours?.[2]||''})
 }
 for(const table of doc.querySelectorAll('table')){
  if(!table.getClientRects().length||table.querySelector('input[type=password]'))continue
  const rows=[...table.rows].slice(0,350)
  for(let h=0;h<Math.min(5,rows.length);h++){
   const labels=[...rows[h].cells].map(text)
   const title=labels.findIndex(s=>/^(课程名称|课程名|课程|科目)$/.test(s))
   if(title>=0&&labels.some(s=>/节次|上课时间|开始时间|上课日期|时间段/.test(s))){
    for(const row of rows.slice(h+1)){
     const field=re=>text(row.cells[labels.findIndex(s=>re.test(s))])
     const when=[field(/上课日期|^日期$/),field(/上课时间|时间段/),field(/开始时间/ )+'-'+field(/结束时间/)].join(' ')
     const wd=field(/^星期|^周几|上课日$/)
     keep(text(row.cells[title]),field(/教室|地点/),when,day(when)||day('周'+wd),field(/周次|上课周/),field(/节次|上课节/))
    }
    break
   }
   if(labels.filter(day).length<3)continue
   const occupied=[]
   for(const row of rows.slice(h+1)){
    let col=0
    for(const cell of row.cells){
     while(occupied[col]>row.rowIndex)col++
     const wd=day(labels[col]||'')
     for(let n=0;n<cell.colSpan;n++)occupied[col+n]=row.rowIndex+cell.rowSpan
     col+=cell.colSpan
     if(!wd||!text(cell))continue
     const blocks=cell.querySelectorAll('.timetable_con,.course-item,.kbcontent')
     for(const el of blocks.length?blocks:[cell]){
      const lines=text(el).split(/\n+/).map(s=>s.trim()).filter(Boolean)
      const get=selector=>text(el.querySelector(selector))
      const name=get('.title,.course-name,.kcmc')||lines[0]||''
      const room=get('[title*="地点"],[title*="教室"],.room,.cdmc')||(lines.find(s=>/^(教室|地点|上课地点)[:：]/.test(s))||'').replace(/^[^:：]+[:：]/,'')
      keep(name,room,lines.slice(1).join(' '),wd,'','')
     }
    }
   }
   break
  }
 }
 return found.length&&found.length<=350?found:null
}
