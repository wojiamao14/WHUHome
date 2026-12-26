// Only normal access windows for the named areas. No inference about
// live occupancy, special events, card privileges or building-wide hours.
const CampusHours=(()=>{
 const M=60000
 const library={publisher:'武大图书馆 · 旧版开放时间表',url:'https://oldwww.lib.whu.edu.cn/webfile/category/Open_Hours.html',
  close:1350,note:'限所列学习区。请核对读者权限、座位和本学期通知，未计考试季延长开放。'}
 const entries={
  4838:{...library,name:'武汉大学图书馆',area:'总馆 A1 多功能学习区',open:480},
  7266:{...library,name:'工学部图书馆',area:'工学分馆 103 支点空间',open:420},
  2767:{...library,name:'信息学部图书馆',area:'信息分馆一楼东创新学习讨论区',open:420},
  3732:{name:'万林艺术博物馆',area:'万林艺术博物馆',open:540,last:990,close:1020,off:1,
   publisher:'武汉文明网 · 2025 年场馆介绍',url:'https://hbwh.wenming.cn/zt2025/wcnrxwhdcs/wuchangqu/202509/t20250923_9033443.html',
   note:'节假日及临时调整须查馆方公告，请提前核对入馆条件。'},
  4464:{name:'老图书馆',area:'樱顶校史馆',publisher:'武汉大学 · 文体场馆',url:'https://www.whu.edu.cn/info/8871/208384.htm',
   note:'馆内设校史展区和讲坛，未核实日常自习或自由参观时段。参加讲座请以活动公告为准。'}
 }
 const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 function rule(p){
  const v=entries[p?.id]
  if(!v||p.n!==v.name)return null
  const hours=v.open==null?'日常开放待核实':(v.off?'周二至周日 ':'')+time(v.open)+'–'+time(v.close)+(v.last?'，'+time(v.last)+' 停止入馆':'')
  return {...v,hours,checked:'2026-12-27'}
 }
 // An announced extended area is not proof of a seat or a valid reservation.
 function extension(p,arrive){
  const area=({4838:'总馆 A1 及大厅',2767:'信息分馆一楼西 3C 创客空间'})[p?.id]
  const start=Date.parse('2026-12-21T00:00:00+08:00'),end=Date.parse('2027-01-16T00:00:00+08:00')
  if(!area||!rule(p)||!(arrive>=start&&arrive<end))return null
  return {area,url:'https://mp.weixin.qq.com/s/Wmkc9Wz5aY4pdY3d1WCR7w',
   text:'考试季局部延时 · 2026.12.21 至 2027.01.15，'+area+'公告为 24 小时服务。请先核对预约、夜间入口与交接时段。'}
 }
 function visit(p,arrive,stay){
  const v=rule(p)
  const unknown={state:'unknown',why:p?.kind==='运动'?'场次和预约资格待核对':p?.kind==='地标'?'仅考虑公共道路上的室外停留':'开放时段待核对'}
  if(!v)return unknown
  const skip=why=>({rule:v,state:'skip',why,extension:extension(p,arrive)})
  if(v.open==null)return skip('日常开放待核实，仅提供地点和公告')
  if(!Number.isFinite(arrive)||!Number.isFinite(stay)||stay<0)return skip('到达时间待核实')
  const local=new Date(arrive+480*M),midnight=Math.floor((arrive+480*M)/86400000)*86400000-480*M
  if(local.getUTCDay()===v.off)return skip('常规周一闭馆，节假日请另核对')
  if(arrive<midnight+v.open*M)return skip('预计到得太早，常规 '+time(v.open)+' 开放')
  if(v.last&&arrive>=midnight+v.last*M)return skip('预计到达已过入馆时限（'+time(v.last)+' 起停止入馆）')
  const limit=midnight+v.close*M,max=Math.floor((limit-arrive)/M)
  if(max<1)return skip('常规开放至 '+time(v.close))
  if(stay>max)return {...skip('常规 '+time(v.close)+' 结束，最多停 '+max+' 分钟'),limit,max}
  return {rule:v,state:'regular',limit,max,why:'常规时段内 · '+time(v.close)+' 前离开'}
 }
 return {rule,visit,extension}
})()
if(typeof module!=='undefined')module.exports=CampusHours
