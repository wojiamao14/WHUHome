// Conservative classroom resolution. Route nodes are only references, never verified entrances.
const CourseRooms=(()=>{
 const digits=['','一','二','三','四','五','六','七','八','九','十','十一']
 const prefixes={文理学部:['文理学部','文理','本部'],信息学部:['信息学部','信部','信息部'],工学部:['工学部','工部']}
 function aliases(name){
  const a=[name]
  for(const [campus,keys] of Object.entries(prefixes)){
   if(!name.startsWith(campus))continue
   const n=digits.findIndex((d,i)=>i&&(name.endsWith('第'+d+'教学楼')||name.slice(campus.length)===i+'号教学楼'))
   if(n<1)continue
   for(const k of keys)for(const v of [digits[n],n]){
    for(const stem of ['教'+v,'第'+v+'教学楼',v+'教',v+'号教学楼',v+'教学楼'])a.push(k+stem)
   }
  }
  const extra={'武汉大学图书馆':['总图','图书馆总馆','文理学部图书馆总馆'],'工学部图书馆':['工图'],'信息学部图书馆':['信图'],'老图书馆':['老图']}
  return [...new Set(a.concat(extra[name]||[]))]
 }
 function index(places){
  const names=places.flatMap(p=>aliases(p.n).map(n=>({n,p}))).sort((a,b)=>b.n.length-a.n.length)
  return (raw,legacy=false)=>{
   const s=String(raw||'').normalize('NFKC').trim().replace(/^武汉大学(?=文理|信息|工学|枫园)/,'')
   if(!s||/[、,;\/]|线上|网络授课|待定|腾讯会议/.test(s))return
   for(const {n,p} of names){
    if(!s.startsWith(n))continue
    const rest=s.slice(n.length)
    if(/\d$/.test(n)&&/^\d/.test(rest))continue
    if(/学部|教学楼|图书馆/.test(rest))return
    if(!rest||/^[\s楼室号区栋A-Za-z0-9()\-东南西北附第层一二三四五六七八九十培训教阶梯报告厅会议大小多媒体机房]+$/.test(rest))return p
   }
   // Keep explicit historical 教五 etc. in the existing import flow only.
   const m=legacy&&s.match(/^教([一二三四五六])楼?(?:\s*[-A-Za-z0-9]+室?)?$/)
   if(m)return places.find(p=>p.n==='文理学部第'+m[1]+'教学楼')
  }
 }
 return {index,aliases}
})()
if(typeof module!=='undefined')module.exports=CourseRooms
