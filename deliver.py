from release_info import APK, VERSION
from pathlib import Path as P
from zipfile import ZipFile, ZIP_DEFLATED
import shutil,sys,tempfile,subprocess,json,re,hashlib
out=P(sys.argv[1] if len(sys.argv)>1 else 'delivery').resolve()
out.mkdir(exist_ok=True,parents=True)
apk=APK
web='WHUHome.html'
source='WHUHome-Source.zip'
def sha(data):return hashlib.sha256(data).hexdigest()
def read(f):return P(f).read_text(encoding='utf-8-sig')
with ZipFile('release/'+apk) as z:
 for n in ('assets/index.html','assets/home.html'):
  assert z.read(n)==P(n).read_bytes(),n
 from split_luo import embedded
 assert z.read('assets/index.html')==embedded('luo')
 assert sha(P('original/luo.html').read_bytes())=='7f954475cb585fbe10534b95df1f45883e932dbf80831bb7e5527386674fda85'
if (out/'LuoZhi-4.5.0.apk').exists():
 with ZipFile(out/'LuoZhi-4.5.0.apk') as z:assert z.read('assets/index.html')==P('original/luo.html').read_bytes()
items="""release_info.py verify_release.py docs/competition/campus-future.png course-rooms.js course-rooms.test.cjs building_access.py building-access.json buildings.js buildings.test.cjs proactive.js proactive-ui.js proactive.css reminders.js reminders-ui.js reminders.css reminders.test.cjs contest-clocks.js contest-clocks.test.cjs walk-timing.js field-review.js field-review-ui.js field-review.test.cjs docs/COURSE_PILOT.md ReminderPolicyTest.java src/ReminderPolicy.java src/CourseAlarm.java proactive.test.cjs building-ui.js buildings.css trial.js trial-ui.js trial.css trial.test.cjs forecast.js forecast.test.cjs campus.js campus.test.cjs campus_buildings.py campus-buildings.json canopy.py canopy.json docs/ACCEPTANCE.md garden.js twin.js twin.test.cjs .env.example HANDOVER.md signup.json P1-REPORT.md recognition.json recognition.py README.md WHUHome.md context.py context.json data/context-query.txt data/avenues.json data/surround.npy docs/ARCHITECTURE.md docs/PRODUCT_SCOPE.md docs/DATA_SOURCES.md docs/DEMO_SCRIPT.md docs/WHUHOME_PROGRESS.md docs/competition/PRODUCT.md docs/competition/garden.png docs/competition/assistant.png docs/competition/comparison.png deliver.py P0-PLAN.md P0-REPORT.md example.md domain.js hub.js gap.js gap-ui.js gap.css gap.test.cjs talks.js talks.json talks.test.cjs hours.js hours.test.cjs advice.js advice-ui.js advice.test.cjs domain.test.cjs study.js meal.js split_luo.py pages.py home.html home.css reader.css section.css core.js history.js today.js messages.js messages.css search.js classes.js classes.css schedule-table.js sync.js sync.test.cjs src/School.java extension/home.js extension/worker.js extension/detect.js extension/manifest.json app.js map.js guide.js build.py bundle.py test.cjs guide.test.cjs qa.cjs report.json geo.py network.json raster.json places.json original/luo.html original/browser.html original/Main.java original/Reader.java original/Updates.java original/AndroidManifest.xml src/Main.java src/Reader.java src/Updates.java src/Home.java AndroidManifest.xml res/drawable/gate.xml assets/index.html assets/home.html release/WHUHome.html data/esa.npy data/dem.npy contest_scan.py scan.test.py .github/workflows/contests.yml""".split()
items.append('docs/RELEASE_REVIEW.md')
data=json.loads(read('data/data2.raw'))
ids=set(map(int,re.findall(r'\b\d{7,}\b',read('geo.py'))))
rows=[]
for o in data['elements']:
 row={k:v for k,v in o.items() if k in 'type id geometry nodes bounds lat lon'.split()}
 tags={k:v for k,v in o.get('tags',{}).items() if k in 'building highway foot oneway:foot indoor area access'.split()}
 if 'highway' in tags or o['id'] in ids:
  if 'name' in o.get('tags',{}):tags['name']=o['tags']['name']
 if tags:row['tags']=tags
 if o['type']=='relation' and o['id']==10717504:
  row['members']=[dict(role=m['role'],geometry=m['geometry']) for m in o['members']]
  rows.append(row)
 elif tags:rows.append(row)
with tempfile.TemporaryDirectory(dir='.') as tmp:
 t=P(tmp);archive=t/source
 with ZipFile(archive,'w',ZIP_DEFLATED) as z:
  for file in items:z.write(file,file)
  z.writestr('data/data2.raw',json.dumps(dict(osm3s=data['osm3s'],elements=rows),ensure_ascii=False))
  z.writestr('data/query.txt',next(s for s in read('data/roads.py').splitlines() if s.startswith('q='))[3:-1] if P('data/roads.py').exists() else read('data/query.txt'))
 with ZipFile(archive) as z:
  assert z.testzip() is None
  z.extractall(t)
 for cmd in ([sys.executable,'geo.py'],[sys.executable,'context.py'],[sys.executable,'bundle.py'],['node','test.cjs'],['node','domain.test.cjs'],['node','gap.test.cjs'],['node','talks.test.cjs'],['node','hours.test.cjs'],['node','advice.test.cjs'],['node','guide.test.cjs'],['node','twin.test.cjs'],['node','campus.test.cjs'],['node','forecast.test.cjs'],['node','sync.test.cjs'],['node','course-rooms.test.cjs'],['node','trial.test.cjs'],['node','buildings.test.cjs'],['node','proactive.test.cjs'],['node','reminders.test.cjs'],['node','contest-clocks.test.cjs'],['node','field-review.test.cjs'],[sys.executable,'scan.test.py']):
  subprocess.run(cmd,cwd=t,check=True,stdout=subprocess.DEVNULL)
 for file in ('context.json','network.json','places.json','raster.json','assets/home.html','assets/index.html','release/'+web):
  assert (t/file).read_bytes()==P(file).read_bytes(),file
 import os
 rebuilt=os.environ.get('WHU_REBUILD')=='1'
 if rebuilt:
  root=P(os.environ.get('WHU_TOOLCHAIN','../apk')).resolve()
  subprocess.run([sys.executable,'build.py'],cwd=t,check=True,env=dict(os.environ,WHU_TOOLCHAIN=str(root)),stdout=subprocess.DEVNULL)
  with ZipFile(t/'release'/apk) as test,ZipFile('release/'+apk) as current:
   for part in ['assets/index.html','assets/home.html','classes.dex','AndroidManifest.xml','resources.arsc']:
    assert test.read(part)==current.read(part),part
  print('Clean APK rebuild passed')
 print('Offline reproduction passed')
 shutil.copyfile(archive,out/source)
if rebuilt and os.environ.get('WHU_PUBLISH_APK')=='1' and P('docs').is_dir():subprocess.run([sys.executable,'verify_release.py','--stage'],check=True)
for file in (apk,web):shutil.copyfile('release/'+file,out/file)
shutil.copyfile('WHUHome.md',out/'WHUHome.md')
for name in ['campus-future','garden','assistant','comparison','deadlines','recognition','discovery','contest','explore','library','study','focus','meal','meal-map','lobby','desktop-home','large','trip','solar','gap','luo','location','campus']:
 shutil.copyfile('release/web-'+name+'.png',out/('WHUHome-'+name+'.png'))
r=json.loads(read('report.json'))
qa=f"""# whuhome {VERSION} 验收记录

作者 我家猫 · Android 8.0 及以上，建议更新系统 WebView。

## 包体与隔离
- cn.whuhome.preview，启动页 Home，目标 API 35。Android 构建流程执行 apksigner 校验。
- 原版快照与珞知 4.5.0 一致。whuhome 内嵌版本移除了选餐模块，由首页独立提供。独立安装的珞知原有数据不会迁移。
- 离线解压源码，从裁剪数据重建四个 JSON、安卓两个入口及单文件网页，逐字节对比通过。源码不含签名密钥。

{"- 全新目录离线编译 APK，使用临时测试签名，两个页面、DEX、清单、资源表与交付 APK 逐字节一致。签名不同，整包哈希不同。" if rebuilt else ""}

## 核心回归\n- P1 赛事库按页码行号与名称核对 237 条，测试筛选、分赛道日期和来源。
- 对照 {r['audit']['pixels']} 个像元中心的高程及所有地表类别编码，复测全部地点最近路网节点。最大接入偏差 {r['audit']['maxOffset']} 米。只验证程序内部一致性。
- 新增 {r['audit']['extraTimeCases']} 个时刻与时长用例。网页和安卓模拟页面还验证了无效时间拦截、按出发时间推算、重载后恢复路线和 320 像素布局。
- {r['places']} 个预设地点，{r['nodes']} 个节点，{r['edges']} 条边。普通图 {r['reachable']}/{r['orderedPairs']} 个有向地点组合可达，排除标记台阶后 {r['stepFilteredReachable']} 个可达。其余不强行给路径。
- {r['questions']} 句自编测试和时间、环境、路线代价检查。见源码 test.cjs、report.json。
- Edge 无界面测试覆盖网页版和模拟安卓接口的页面，包含窄屏、宽屏、地图选点、路线剖面、日程及重复冲突。网页还检查了珞知内删除日程后的联动。

- 使用模拟坐标验证授权拒绝、校外、低精度、取消、蓝点、设为起点及清除。未经实地定位测试。
- 行进模式（持续定位）用模拟 watchPosition 验证开始、进度文案、偏离提醒、从当前位置重新规划与停止注销；guide.test.cjs 离线回归通过。仅前台运行，不含语音、后台定位和自动打卡，未经实地行走测试。

- 全区图核对 1 条闭合外环与 5 条内环，浏览器及安卓模拟页面验证边界与校外简图加载。

- 选餐和足迹跳转珞境、原页面返回、校外链接生成与撤销移除，以及首页其他八个快捷入口、320 像素首屏、空历史和路线恢复已纳入回归。原生端仅验证模拟桥接参数和 APK 编译。

- 全局搜索检查首页入口、四个范围页签、通知/竞赛/地点打开与返回后搜索词和结果恢复、清空、空结果、本机缓存命中、标题片段高亮和 320 像素小屏；搜索只在本机过滤，不上传关键词。网页版与模拟安卓接口均通过。

- 珞习检查任务保存、空档筛选、冲突提示、暂停恢复、模拟到时和七日统计。

- 复习资料检查三个页面链接、任务关联和专注入口。未在安卓真机上验证外站渲染。

- P0 新增竞赛导入、备赛拒绝和去重、专注重载、路网时间约束、活动联动与 AI 模拟响应检查。详见 P0-REPORT.md。

- 自动赛事数据源：网页版与模拟安卓接口均验证读取 contest-feed/live.json、合并站内 URL 节点、分类与日期截断修复、离线/失败静默回退静态快照；scan.test.py 离线回归通过。

## 待真机与现场验证
没有连接安卓设备。尚未确认真机冷启动、物理返回键、系统通知、进程回收、外部登录和各厂商 WebView。尚未实地验证每个入口或通行限制。绿量、坡度、光照均为估算，不能保证遮阴或无障碍。天气和外部链接需要网络。

## SHA-256
"""
for f in [apk,web,source,'WHUHome.md']:
 qa+='\n- '+f+'  `'+sha((out/f).read_bytes())+'`\n'
(out/'WHUHome-QA.md').write_text(qa,encoding='utf8')
print(out, (out/source).stat().st_size)

