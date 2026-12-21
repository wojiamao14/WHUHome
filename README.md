# whuhome

[2.0 开发进度](docs/WHUHOME_PROGRESS.md) · [架构](docs/ARCHITECTURE.md) · [产品材料](docs/competition/PRODUCT.md)

## 2.7.0 · 珞境出行天气与地形遮阴

[在线体验](https://wojiamao14.github.io/WHUHome/?v=2.7.0) · [下载 whuhome 2.7.0 预览 APK](https://wojiamao14.github.io/WHUHome/Luoxu-P1.apk?v=2.7.0)

在首页打开「未来预览」，选目的地、日期和时间。对比路线的时长、爬升和遮挡，展开「比较出发时段」对比六个时段的降水概率和日照。进入预览或点天气时向 [Open-Meteo](https://open-meteo.com/) 查询固定校园坐标，不发送个人定位或路线。缓存超过三小时或选择超出预报范围的日期时仅保留几何推演。可叠加门点、台阶、卫生间，点楼体查看估高依据。461 栋参与默认投影，其中 386 栋使用 2020 年遥感估高。详见[数据说明](docs/DATA_SOURCES.md)。

在消息中心点「变更记录」可对照旧值、新值与来源。竞赛详情可单独查该赛事。个人核对标记可撤销，仅保存在本机。

点首页右上角铃铛，按时间查看近七天通知、关注赛事变更和已触发且未结束的日程提醒。可只看未读、按分类标为已读，记录保存在本机。今日速览继续展示当天安排和临近截止事项。

### 智慧珞珈课表同步试用

在「今日速览 → 课表 → 智慧珞珈课表」发起本次同步。在[校方门户](https://zhlj.whu.edu.cn/)自行登录并打开个人课表，保持课程表格可见。首次核对学期和节次后确认。可选自动保存已匹配课程的无冲突变化。登录、验证码仍由校方处理。不会在后台代登录。

- 安卓使用独立校方窗口。桌面 Chrome 或 Edge [下载本地扩展](https://wojiamao14.github.io/WHUHome/WHUHome-Sync.zip?v=2.7.0)，解压，在扩展管理中开启开发者模式并加载该目录，刷新 WHUHome。同步窗口为 10 分钟。另开标签时在对应课表标签点扩展图标。
- 仅读取支持的课程表格，按日期和开始时间比对同名课程。完整版学期课表优先，换时段、退课请人工核对旧条目。未识别课程不会清空本地日历。尚未在真实登录页和安卓设备验收，不保证所有校方页面都能识别。此为个人开发的本地工具。
- 学校页面不提供具体时间时需核对节次。网页版无扩展时仍保留原文件和粘贴入口。

[下载课表空白模板](docs/timetable.csv)。首页「今日速览」右侧打开「课表」，可添加单次、每周、隔周课程，或从表格粘贴多行。网页也可读取 UTF-8 CSV / TSV。每行按课程名、首次日期、开始时间、结束时间、教室、次数、间隔周数排列，最后两列可省略。示例 `高等数学,2027-03-01,08:00,09:35,教五 201,16,1`。导入前核对冲突和楼栋匹配。课程保存在本机，与日历、学习和选餐共用。安卓可设置课前提醒，网页可从「我的 → 我的日历」导出日历文件。

首页四项服务下方的「今日速览」默认各显示一条日程、重点通知和关注赛事截止提醒。点标题查看详情，展开可看更多及上次路线。重要通知按近两周的关键词和阅读状态筛选，截止日期请核对当届原文。

首页顶部新增「全局搜索」，在本机同时搜索校园通知（含本机缓存与关注列表）、学科竞赛资料和 48 个校园地点。输入关键词即出结果，可按全部、通知、竞赛、地点切换范围，命中的标题和正文片段会高亮。点通知打开珞知阅读器，返回后回到原来的搜索词和结果；点竞赛打开赛事详情；点地点进入地图并等待定位。所有筛选只在本机完成，不上传关键词，也不写入新的存储。见 [演示脚本](docs/DEMO_SCRIPT.md) 和 [开发进度](docs/WHUHOME_PROGRESS.md)。

首页右上角「我的」管理游客信息、通知收藏、阅读记录、关注赛事和地点收藏。顶部直达全局搜索、未来预览和珞智助手。下方点服务名称直接进入，点右侧箭头展开快捷操作。路线规划并入地图导航。备赛任务自动筛选，查看活动路线后可返回原详情。未来预览基于部分公开楼高和估算，未实地核验。见 [演示步骤](docs/DEMO_SCRIPT.md) 和 [数据来源](docs/DATA_SOURCES.md)。新增测试为 node twin.test.cjs、node campus.test.cjs、node qa.cjs --future 和 node qa.cjs --bench。Android versionCode 22。独立重建同时指定 WHU_PUBLISH_APK=1 才更新 docs 下的 APK。

## 功能与本地构建

入口测试可运行 node qa.cjs --sections、node qa.cjs --native --sections 和 node qa.cjs --reader。后两条使用模拟安卓接口。完整测试可加 --no-shots 跳过截图。长时间运行遇到浏览器断连时，分别用 --core 和 --cross 在独立浏览器中运行基础与跨模块用例。

首页保留通知与竞赛、地图导航、吃什么和学习计划。原发现页已移除，校园地点与活动收进地图导航的快捷操作。请直接打开本地 release/WHUHome.html 体验本轮版本，也可运行 python -m http.server 8080 --bind 127.0.0.1 后访问 http://127.0.0.1:8080/release/WHUHome.html 。安卓预览包 cn.whuhome.preview 使用独立签名和存储。

- 进入「通知与竞赛」，切到「学科竞赛」查看赛事库。点「近期截止」查看已知报名节点，点详情核对官网、通知和 2025 年认定记录。参见 [P1 数据覆盖与限制](P1-REPORT.md)。按级别、推荐单位或名称查找，点详情查看页码、原表备注。只记录历史认定。切换「自建」查看标注的模拟届次或本机导入的数据。复制 example.md 中的表格到「导入」，预览后勾选保存。可选用 PyMuPDF 1.26.5 执行 python recognition.py "原表.pdf" 从指定的 2025 年附件重建 recognition.json。源码包只含结构化数据，不含用户 PDF。赛事库会额外读取公开的 `contest-feed/live.json`（.github/workflows/contests.yml 定时生成），把官网/通知页自动提取的日期节点显示在详情「自动检查节点」中；网页版直接请求，安卓走现有的 Campus.request 桥。同步失败时优先读取本机缓存，再使用随包资料。关注后在前台检查变更，点「提醒」核对记录。也可点「提取通知日期」粘贴通知，在本地解析或使用已配置的 AI 代理复核，再确认加入珞知。
- 地图导航下的「空档推荐」可手选起点，路网随包提供，无需地图密钥。进入珞境地图会请求一次定位。珞习学习与短、长休息均可配置，暂停不累计，主动结束计实际时长，中断和休息不计入周报。
- 学科竞赛或校园地点与活动右上角「AI 设置」可填可信 HTTPS 聊天补全代理完整 URL 与模型。服务端管理密钥、限制调用和允许的来源。浏览器需允许跨域访问，建议从本机 HTTP 预览。网页不持久化代理设置。响应 choices[0].message.content 为 JSON 数组字符串，拆解返回 1 至 5 个含 name 和 cost 的对象，排序返回至多 5 个候选数字 ID。未配置、超时或格式错误时保留本地方案。
- 使用 Python 3.9+ 和 Node 22+。依次运行 python bundle.py、node test.cjs、node domain.test.cjs、node guide.test.cjs、python scan.test.py、node qa.cjs、node qa.cjs --native 和 python pages.py。后两组界面测试需 Windows 上的 Edge。安卓及源码包验证见下文。无新增运行时依赖。

详见 [实施计划](P0-PLAN.md) 与 [验收记录](P0-REPORT.md)，接手请看 [交接说明](HANDOVER.md)。

**珞习** 根据珞知日程和学习任务的截止时间，推荐当前空档能做完的事，提供专注计时与近七日学习周报。

**吃什么** 已从珞知独立，首页可直接选餐、记一餐、查看美食足迹或打开美食地图。

武汉大学学生自制的校园生活工具，作者 **我家猫**。项目与校方无隶属关系。

**珞知** 集中查看校园通知、智慧珞珈入口与个人日程。**珞境** 结合校园路网和遥感数据，帮你在课间找食堂、比较步行路线，并把出发时间加入珞知日历。

**[在线使用 whuhome](https://wojiamao14.github.io/WHUHome/)** · [下载单文件网页版](https://github.com/wojiamao14/WHUHome/raw/refs/heads/main/release/WHUHome.html) · [设计与数据说明](WHUHome.md) · [自动化测试数据](report.json)

<img src="docs/lobby.png" alt="whuhome 首页" width="300"> <img src="docs/solar.png" alt="珞境光照实验" width="300">

打开珞境自动请求一次前台定位。点搜索结果或「路线」先比较步行方案。只有一个匹配结果时，键盘搜索也只预览。相同路线会合并。可切换路线，点「模拟」试走，返回保留所选方案。只有点「开始导航」才启动实时导航。导航地图支持切换朝向，接近转弯或终点时放大，长直路上缩小。权限不足、精度不足或超出范围时可手选起点。上滑路线卡片或点「上滑看详情」，调整步速和台阶偏好、安排到达时间、加入珞知日历并查看路况和转向。下滑或返回收起。面板底部保留更多出行工具。点「模拟」可免定位试走，暂停、拖动进度或跳到下一步。实走时蓝箭头指向手机屏幕顶部朝向，绿色路线上的白箭头指示前进方向。点左上角指南针切换正北朝上和行进朝上。行进模式优先参考可靠的 GPS 移动方向，低速时沿路线朝上。无有效传感器数据时显示蓝点，可点朝向提示重试。模拟试走仅演示路线方向。拖动地图后点「回到位置」恢复跟随。设备支持时可开启语音。离开导航或到达终点附近后停止定位。详见[定位与隐私说明](WHUHome.md#我的位置)。

## 试试这几句话

- 从总图出发，半小时吃饭
- 明早八点三十分出发，从梅园去教五，树多些
- 从牌坊到老图，避开台阶

珞境使用本地中文意图识别，支持 48 个预设地点和地图选点。路网、地表覆盖和高程可离线使用。天气、在线通知和外部服务需要网络。树木比例不能代表实时树荫，排除已标台阶也无法保证无障碍通行。请以现场入口和学校通知为准。

![桌面版路线对比](docs/large.png)

## 运行与验证

点击在线入口即可使用，也可以下载 HTML 后用浏览器打开。在线版使用独立的本地存储键，不会自动继承独立版珞知的日程。开发者可克隆本仓库，按下方步骤构建 Android 版本。预览版已通过浏览器模拟和离线重建测试，尚未完成 Android 真机及现场路线验证。


双击 release/WHUHome.html 可本地试用，建议 Edge。浏览器的本地文件存储受浏览器策略影响，改文件路径可能看到新的日程空间。APK 可单独安装。设计、数据归属和限制见 WHUHome.md。

## Windows 重建
在解压目录执行，测试使用 Python 3.9、Node 26、JDK 17。无需 npm 安装。

1. python bundle.py 读取已生成的 JSON 与 original 原版快照，重建 assets、src、清单和网页。编辑模板时修改根目录文件，生成文件下次会覆盖。
2. node test.cjs 运行路网和意图测试。可选 python geo.py 需要 NumPy，从 data 下裁剪的 ESA 和 DEM 数组、过滤过的 OpenStreetMap 数据重算三个 JSON，再执行步骤 1。data/query.txt 为采集时的 Overpass 查询。路网和地点数据按 ODbL 1.0 提供。© OpenStreetMap contributors，https://www.openstreetmap.org/copyright 。栅格授权与来源详见 WHUHome.md。
3. Android 构建需要环境变量 WHU_TOOLCHAIN 指向工具根目录，默认 ../apk。目录内需有 java/bin 下 JDK，sdk/android.jar 为 API 35，以及 tools 下 aapt2.exe、zipalign.exe 和 lib/d8.jar、lib/apksigner.jar 及配套动态库。执行 python build.py。首次本地构建会生成独立签名，请安全保留 home.p12 和 home.password，不要上传。使用新签名的 APK 无法覆盖原签名版本。
4. node qa.cjs 和 node qa.cjs --native 使用默认安装位置的 Edge，各自在上级目录新建隔离浏览器配置，截图在 release。后者模拟原生接口，不能替代设备测试。两组通过后运行 python deliver.py，生成 delivery 文件夹。需 NumPy。


完整重建验证可在 PowerShell 将 $env:WHU_REBUILD 设为 '1'，再运行 python deliver.py。额外使用本机工具链在临时目录从归档重新编译 APK，核对入口、清单、资源表和 DEX。临时签名只用于验证。

## 数据来源

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL 1.0）、[ESA WorldCover 2021](https://esa-worldcover.org/en/data-access)、[Copernicus DEM](https://registry.opendata.aws/copernicus-dem/)。详细署名与适用条款见[数据说明](WHUHome.md)。数据许可与项目代码的使用授权分别适用。

## 网页部署

GitHub Pages 发布 main 分支的 docs 目录。更新前运行 python bundle.py 和 python pages.py，提交生成的 release/WHUHome.html 和 docs/index.html。后者为在线版设置独立的本地存储键。

### 校园轮廓与周边
点「全区」查看校界与周边简图。构建直接使用 context.json。要重算轮廓或执行完整交付验证，请额外安装 numpy 和 opencv-python，再运行 python context.py、python bundle.py。data/surround.npy 是周边地表分类，data/avenues.json 仅保留道路等级与折线，查询见 data/context-query.txt。来源与许可详见 WHUHome.md。

## 从吃什么查看路线

点选餐结果或美食足迹中的地点即可查看地图。已收录的食堂打开珞境，自动填入终点，沿用珞境起点。请核对起点，可用「改起点」或「我的位置」调整。从地图点「‹ 吃什么」回到原来的餐食或足迹。地图标注对应附近路网接入点，请核实实际入口。

未收录的店名显示「高德搜索」。点击才会通过[高德地图搜索](https://lbs.amap.com/api/uri-api/guide/search/search)打开武汉范围的地点搜索，发送搜索词，不传菜品、足迹列表或设备位置。

## 珞习 · 学习计划

任务包含名称、预计分钟数和可选的北京时间截止时刻。点击任务可编辑，圆圈切换完成状态。推荐从尚未完成的任务里选择当前空档能做完且截止时间较早的一项。日程进行中不推荐任务，下一项开始前留 5 分钟。只读取 whuhome 内的珞知日程，不改动原日历。

学习计时默认 25 分钟，可在设置中修改。切换页面或重新打开后，根据本机时间恢复进度，无后台闹铃。倒计时结束计入完整时长，任务仍需手动勾选。周报按北京时间显示今天及前六天的有效专注时长和当前已完成任务。数据保存在本机，清除应用或浏览器存储会清除记录。

## 珞习 · 复习资料

首页进入「复习资料」，可在线访问 aaconad 的[高数图解](https://aaconad.github.io/calculus-atlas/)、[真题练习](https://aaconad.github.io/calculus-atlas/practice.html)和[珞珈智绘英语复习](https://aaconad.github.io/review/#/english)。点击「加入任务」设置计划和截止时间。已关联的任务可从清单、专注计时页打开资料。周报保留在珞习顶部。

网页版使用独立内嵌窗口，提供原站链接。安卓使用应用内浏览器。仅在主动打开资料时访问第三方站点，不把任务名、截止时间或学习记录作为链接参数。第三方内容、可用性与答题进度由原站管理。珞习的「上次打开」只表示最近打开的入口。


步行导航中，上滑底部行程卡或点击顶部设置按钮，可切换地图朝向、语音播报、路口自动缩放、转向字号和偏航自动重算，查看分段路线。下滑收起，点全览查看全程，点回到位置恢复跟随。设置仅在本次导航生效。
