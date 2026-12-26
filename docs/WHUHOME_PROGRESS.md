# whuhome 开发进度
## M00 · DONE
基线与能力见 [盘点](PRODUCT_SCOPE.md) 和 [架构](ARCHITECTURE.md)。本阶段仅新增这三份文档。无迁移、外部请求需求或依赖变更。
常规门禁 G 为 python bundle.py、python pages.py、node test.cjs、node domain.test.cjs、node guide.test.cjs、python scan.test.py、python build.py。UI 为 node qa.cjs 与 node qa.cjs --native（Edge 桥模拟，非真机）。本机日志 delivery/m00*.log。G 和 UI 均退出 0，基线 APK 717393 字节。回归覆盖通知、选餐、地图、指南针、竞赛及任务。无实地验证。
下一步 M01。M02–M08 TODO，M09–M11 DEFERRED，资源条件见盘点。

## M01 · DONE
home.html、app.js、home.css、split_luo.py、构建脚本、说明文档与 competition/PRODUCT.md 完成改名、快捷入口、概念材料和兼容说明。无数据迁移。G 通过，首轮 UI 的 four groups visible 在 320×700 失败，调整矮屏布局后 G + UI 全通过（delivery/m01b*.log）。release/web-lobby.png。下一步 M02。

## M02 · DONE
twin.js、garden.js、twin.test.cjs、DATA_SOURCES.md 及构建、首页、QA 接入独立模拟数据。G、node twin.test.cjs（1 组合法、10 组拒绝）和 node qa.cjs --garden 通过，日志 delivery/m02*.log。无外部数据或新增依赖。下一步 M03。

## M03 · DONE
twin.js 以相同节点 ID 做查询和 Dijkstra，garden.js 与 home.css 提供模拟地图、地点和列表。G、twin.test.cjs（手算 200 米、同点、限制、单向断路、半径和时段），qa.cjs --garden 通过。首测未展开详情读取隐藏文字失败，改为先展开再检验，见 delivery/m03b*.log。无高程，不提供无障碍保证。下一步 M04。

## M04 · DONE
core.js 提取可注入参考经纬度的原太阳位置函数。twin.js、garden.js、qa.cjs、twin.test.cjs 实现平面投影与逐段时刻搜索。仅小型固定图，枚举无等待、无环简单路径；无缓存或异步竞态。G、node twin.test.cjs、node qa.cjs --garden 通过，见 delivery/m04*.log。模拟冬至 12:24 高度角 36.58°，最快 200 米、低暴晒 250 米遮阴 64%，夏季样例两者均选 200 米。覆盖夜间、低角、缺高、时间范围、到达时刻、重复性和时间轴变化。非实地精度。下一步 M05。

## M05 · DONE
garden.js、home.css、qa.cjs 加入同源 2D 与压缩高度 2.5D、图层开关和起始时刻对比。默认二维，无瓦片、GPU 或网络依赖。G、node twin.test.cjs、node qa.cjs --garden 通过，图层切换保留时刻和路线。证据 release/web-garden.png、delivery/m05*.log。仅示范街区，下一步 M06。

## M06 · DONE
twin.js、garden.js、hub.js、home.css、qa.cjs、twin.test.cjs 增加只读空间问题、空档往返与手动打开建议。可选代理沿用既有网关，仅接受 fast/cool。无写权限、真实位置或课表读取。G、node twin.test.cjs、node qa.cjs --garden 通过，含非法输入、代理缺失和切换路线。首轮旧测试选择到新加的折叠面板，按目标列表定位后通过（delivery/m06b*.log）。真实代理未接入，下一步 M07。

## M07 · DONE
hub.js、study.js、home.css、qa.cjs 保留活动与竞赛草稿流程，补充地点 ID、证据类型、可选公开要求、重复拦截及任务筛选排序。G + UI 全通过，delivery/m07*.log。A 在模拟花园从提问到时间轴，B 以示例活动验证日历、任务、专注与收藏刷新，C 以示例比赛验证取消、确认、重复、计时恢复和历史来源。专注结束使用测试时钟。旧数据无迁移，保留单机游客边界。校园地点开放仍待核实，未知仅展示可达性参考；未验证真实代理与正式报名。下一步 M08。

## M08 · DONE
完成本地开发版验收。qa.cjs、twin.js、home.css、garden.js、deliver.py、README、竞赛材料与演示脚本更新。G + T + UI + P 均退出 0，首次视口检查发现滑块越界，修复并复测。见 [20 项验收和性能数据](ACCEPTANCE.md)、[演示脚本](DEMO_SCRIPT.md)、[运行截图](competition/PRODUCT.md)。没有生产发布，未迁移存储。完整验证命令见 README，构建物 release/WHUHome.html、release/WHUHome-2.0.0-dev.apk。

## M09 · 初始阻塞记录（后续进度见下文）
缺少真实模式逐层许可与现场金标准，无法验收。下一步按 DATA_SOURCES.md 确认使用范围，实测一段起终点和道路，核验定位撤权、精度与路线，审查赛事历史变更。M10 与 M11 DEFERRED。禁止用样例代替现场结论。

补充验证（M08）　WHU_REBUILD=1，WHU_PUBLISH_APK=0，python deliver.py delivery/v2 返回 Clean APK rebuild passed 和 Offline reproduction passed。日志 delivery/rebuild8.log。临时签名与正式预览签名不同，仅比较包内关键文件。


## M09 · IN_PROGRESS · 珞境校园图层已接入
新增 campus_buildings.py、campus-buildings.json、campus.js、campus.test.cjs。更新 home.html、home.css、map.js、app.js、bundle.py、build.py、deliver.py、qa.cjs 和说明。无新依赖或迁移。数据许可见 DATA_SOURCES.md。聚合接口超时后改用 OSM 快照和南段 API。首次回归发现预览覆盖历史，已修复并加断言。证据见 ACCEPTANCE.md。
仍需实地核验出入口、台阶、楼高、路网与定位误差，真机撤权和偏航测试，以及公告人工审核和版本追溯。M10–M11 暂缓。
独立重建通过。WHU_REBUILD=1、WHU_PUBLISH_APK=0，python deliver.py delivery/m09 返回 Clean APK rebuild passed 与 Offline reproduction passed，日志 delivery/rebuild09.log。未上线。

## 2.0.0 · 首页与导航整理 · DONE
暂停 M09 新功能。首页原地图入口重复、未来入口和示范花园并列、助手固定跳珞知、备赛跳全部任务、活动地图返回丢上下文。home.html、home.css、app.js、hub.js、study.js 统一第一层入口与六组服务，保留上次路线、下一项日程和滚动位置。助手按意图分流，活动或竞赛关联的地图、任务可回到原详情。沿用原包名、存储与访问路径。bundle.py、build.py、deliver.py 更新版本，qa.cjs 新增模块、助手、备赛筛选、活动往返测试。G、UI 均通过，日志 delivery/v20*.log。真机和 M09 数据核验范围不变。

## 2.0.1 · 首页精简
首屏保留日程、未来预览和助手。六项服务以用途命名，右侧展开快捷操作，一次展开一组。地图导航合并原位置和路线入口。320 像素首页交互、网页跨模块专项、APK 签名及资源校验通过。常规 Edge 回归日志未覆盖到末尾，单独重跑网页跨模块用例至 AI 回退通过。未做真机验收。

## 2.1.0 · 珞知合并与返回体验

首页保留通知与竞赛、地图导航、吃什么和学习计划。我的入口移至首页右上角，保留原游客记录，增加关注赛事与地点活动收藏入口。珞知统一校园通知和学科竞赛，保留 237 项认定数据与关注、导入、提醒、备赛功能。独立发现入口已取消，地图导航可展开校园地点、活动与空档推荐。

统一标题栏、页签、弹窗优先返回顺序及跨模块来源恢复。网页和安卓入口分别由浏览器历史与 Activity 结果衔接。未迁移用户存储。原有 M09 工作仍暂停。

验收覆盖小屏、个人记录、通知搜索、赛事筛选与任务返回、地图日历、活动路线、选餐、学习、导航。网页长流程遇到浏览器断连，拆分为 node qa.cjs --core --no-shots 与 node qa.cjs --cross --no-shots。安卓使用 Edge 模拟桥接，另用 --reader 测试实际打包的珞知页面。安装包 versionCode 14，签名证书与 2.0.1 一致。未做安卓真机验收。日志位于本地 delivery/v21-*.log。

## 2.2.0 · 今日速览

首页四项服务下方新增三行摘要，使用原日历、珞知通知缓存与内置索引、关注赛事和更新源。按北京时间显示今天未结束的日程，包含跨日进行中事项。近期通知按标题关键词、日期、偏好和阅读状态排序，排除标为已办的通知，最多五条。关注提醒限认定库中有明确日期的比赛，过滤往届和失效节点，日期以赛事原文为准。原上次路线和下一项日程操作移入展开区。

验收通过 node qa.cjs --today、--native --today、--reader、--core --no-shots、--cross --no-shots 和 python build.py。覆盖小屏、跨日、过期、长标题、详情返回和空状态。安卓桥为模拟验收，未做真机测试。APK versionCode 15，沿用原证书。

## 2.3.0 · 全局搜索

首页顶部新增全局搜索入口，独立页面 search.js 在本机搜索三类内容：珞知通知（内置 384 条、本机缓存 whu.live 与首页 feed，按链接去重）、学科竞赛资料（237 条认定表加本机导入）和 48 个校园地点。输入防抖后按空格分词匹配，标题命中优先排序；四个范围页签（全部、通知、竞赛、地点）各带数量；标题和正文片段以 `<mark>` 高亮，空查询给出范围计数和「仅在本机完成」提示。

点通知写入 whu.homeNotice 后打开珞知阅读器；点竞赛打开赛事详情；点地点进入地图的找路模式并等待定位。返回时恢复原搜索词、页签和滚动位置，不再写入额外存储。验收覆盖两个安卓桥模式的入口、四页签、通知/竞赛/地点打开与返回恢复、清空、空结果、本机缓存命中、320 像素小屏宽度，node qa.cjs 与 node qa.cjs --native 均退出 0。APK versionCode 16，沿用原证书。未做真机验收。

## 2.4.0 · 我的课表

在今日速览标题旁增加课表入口。classes.js 将课程写入现有 whu.plans 日历，保留课程系列、时间、教室和地图地点。同步今日速览、学习空档、课间往返和选餐时间预算。支持手动添加、表格粘贴、网页 UTF-8 CSV / TSV 文件、每周或隔周重复。无自动登录教务系统。单节编辑和删除支持保留后续课次，系列移除需要二次选择。教学楼关联后进入路线预览，返回恢复浏览日期。

安卓使用原系统提醒接口串行登记，需通知权限。网页通过我的日历导出 ICS。数据仅在当前设备内保存，网页与 APK 各自独立。Android versionCode 17 继续使用原签名。

验收命令为 node qa.cjs --classes、node qa.cjs --native --classes、node qa.cjs --today、node qa.cjs --core --no-shots、node qa.cjs --cross --no-shots 和 python build.py。定位测试在刷新页面后重新注入模拟位置接口，分别验证等待和拒绝授权。未进行真机和实地验收。

## 2.5.0 · 智慧珞珈课表同步试用 · 待真实账号与设备验证

课表入口新增校方页面识别。安卓通过非导出的 School 窗口加载校方 HTTPS 页面，不向校方窗口添加 Campus 接口。网页依靠用户安装的本地扩展，发起后仅在限定标签和 10 分钟时段内尝试读取课表。识别范围限 zhlj、jwgl、bkjw 三个 whu.edu.cn 子域的可见课程表格。只处理本次打开页面显示的内容，不自动登录、不读取账号密码、不获取会话凭据。不是校方授权 API，真实课表页面结构、跳转和设备兼容性未验证。

收集器覆盖日期式列表、按星期排列的表格。按首次确认的周一和节次展开单双周，核对时间、教室、冲突，保留原日历。已匹配课程的无冲突变更可选自动保存，未出现的课程不会自动删除。调课时间变化需核对旧记录。无插件的浏览器仍可使用文件导入。

测试通过 node sync.test.cjs、node qa.cjs --sync、node qa.cjs --native --sync、node qa.cjs --classes、node qa.cjs --core --no-shots、node qa.cjs --cross --no-shots、python build.py。使用模拟表格和桥接验证，扩展消息范围、过期和取消由本地测试覆盖。尚需真实校园账号、安卓设备和安装扩展后的端到端验证。APK versionCode 18，原签名。

## 下阶段 · M09 尚未完成

1. 先以真实课表核对节次、单双周、调课和重复同步，覆盖取消、会话失效和页面更新。验证材料仅保留脱敏后的课表结构与匿名样例。
2. 工程优先做公告与竞赛的原文、变更历史、复核状态和过期去重，作为统一消息中心的数据来源。
3. 选择一小段校园路线，逐点记录出入口、台阶、高程、通行条件与误差。真机复测定位拒绝、低精度、偏航、撤权和断网回退。逐层核验公开数据授权、覆盖和更新时间。
4. M09 验收完成并有独立训练与验证数据后，再启动 M10 的 GeoAI 基线比较。M11 端云协同保持暂缓。

## 2.6.0 · 统一消息中心

首页只增加铃铛和未读计数。速览保留当日日程、重要通知和最近截止事项。消息中心按日期汇总近七天有效通知、关注赛事变更、已到提醒时间且未结束的日程。未设置提醒的日程和单纯临近截止的赛事不产生新消息。竞赛变更以原文为准。

通知按地址和规范化标题合并，复用阅读记录。竞赛复用关注提醒记录。日程按标识、开始时间和提前量记录已读。已读仅存本机，不影响系统闹钟，不增加后台推送。

已通过 Edge 网页与安卓桥接模拟测试（node qa.cjs --messages 和 node qa.cjs --native --messages），覆盖去重、提醒时间、分类已读、详情返回、教室显示、320 像素布局。另通过 --today、--cross --no-shots、--core --no-shots 及构建检查。APK 使用原签名。安卓真机与真实课表待验收。

后续继续完善公告与赛事的来源、变更历史和复核状态。M09 实测及 M10、M11 前置条件保持不变。

## 2.6.1 · M09 公告与竞赛变更追溯（本地构建）

新增 history.js。首页、消息中心与搜索按同一顺序读取在线通知、本机缓存和内置数据。同一地址保留优先版本。公告按原文地址比对标题、发布日期、发布方、截止和活动日期，最多缓存 600 项基准。赛事比较相邻有效扫描的资料、节点和来源，缺页和过期扫描不单独构成撤销。消息中心与赛事详情可查看变化和原文链接，保留最近 160 条本机变更。个人核对状态可撤销，与阅读状态分开。清除本机数据会清除历史。

构建与签名检查通过。Edge 回归 --messages、--native --messages、--today --no-shots、--cross --no-shots、--core --no-shots 通过。新增公告重复、日期回改、个人核对与撤销、竞赛改期、来源失效与恢复用例。安卓桥使用模拟，未在真机验收。日志 delivery/m09b-*.log。

M09 仍在进行。此版不追溯首次获取以前的完整历史，不比对公告正文，不替代发布前人工审核。后续需补全发布端版本档案、审核流程和实地数据验收。

## 2.6.2 · M09 校园遥感估高与时段对比

刷新三段 OSM 轮廓与设施，新增 CNBH 遥感图幅校验、投影转换和像元筛选。默认投影覆盖从 75/697 提高至 461/697。真实标注、楼层换算、遥感估高、假设模拟按优先级分开，可切回原楼高和层数模式。支持六时段对比、相对时间推进、设施开关及地图点选。保留原路网与合成示范。数据与误差详见 DATA_SOURCES.md。

本地测试覆盖遥感阈值、优先级、无数据降级、设施唯一性、时段切换、夜间、路径联动和历史保护。Edge 网页与安卓桥接模拟覆盖 320、375、430、768、1366 像素。构建与回归日志保存在 delivery/m09c---*.log 和 delivery/v262-build.log。

M09 仍在进行。需补查 236 栋缺高建筑和高差异常样本，建立实地基准，核验台阶、入口与通行，完成安卓真机定位撤权、偏航、断网和公告发布审核。

## 2.7.0 · M09 逐小时气象与地形日照

使用固定校园坐标接入 Open-Meteo 七天逐小时预报。首页与未来预览共用查询，预览按步行时段展示降水、体感、云量和获取时间，缓存可用时同步给出发提醒。路线按累计爬升、建筑投影及地表追加遮挡比较，逐小时估算未遮挡路段水平直射量。对比六个白天候选时段，夜间和超范围不推荐。假设和局限见 DATA_SOURCES.md。

验收通过 python build.py、python pages.py、node forecast.test.cjs、node qa.cjs --weather-live（真实接口，Edge 打开预览并切换次日中午）、--future、--native --future、--today --no-shots、--cross --no-shots、--core --no-shots。覆盖小时边界、地形与楼影重叠、上坡下坡、接口失败、过期降级、五档屏宽、首页及导航。日志 delivery/v270-*.log。安装包 v2/v3 签名和内置资源比对通过。原生桥接为模拟测试。

M09 仍需现场核验坡度、遮挡时刻、校园通行与定位偏航，核对不同时段的预报误差，完成公告人工复核流程。暂不启动 M10。

## 2.7.1 · M09 遮阴路线

原先以树木覆盖率作为道路权重，阴影仅在展示阶段参与。这会把树木多但路面暴晒的路径排在前面。改为让逐段遮挡直接影响路径生成与候选排序。地图规划、导航选路、未来预览和自然语言查询共用相同偏好。保留旧的树荫查询词和已保存的模式编号。

今后对新的选路目标，在测试中同时断言路径、目标数值、绕行上限与时间变化，不能只检查标签和卡片数量。campus.test.cjs 固定冬至梅园食堂至万林艺术博物馆，验证中午和下午路径不同、下午遮阴增益、夜间回退、无重复节点及避台阶。qa.cjs 检查时段切换后仍选择遮阴路线、预览不改历史，以及动态路径上的镜头缩放。

M09 仍待校园实测。未把局部建筑高度估计或树木分类当成现场遮阴测量。

## 2.8.0 · M09 树冠遮阴、沿线分段与课前建议

使用 Meta/WRI CHM 真实遥感估高数据，计算覆盖并加入路线搜索、逐段阴影和时段比较。树冠、楼影、地表、日晒与未知路段分色，夜间保留普通路线。课表中已关联地点的未来课程可打开课前建议，支持预览推荐时刻、天气缺失回退、课间冲突提示和返回课表。

验证包括 campus.test.cjs（实际图幅、树影方向、分段总长、夜间）、forecast.test.cjs（降雨、日照、提前量、冲突及缺报），网页与安卓桥模拟 --future 和 --departure，另有 --classes、--core --no-shots、--cross --no-shots。日志 delivery/v28*.log。APK 签名证书和网页、APK 内置栅格已核对。示例为冬至 15 时梅园食堂至万林艺术博物馆，最短约 320 米、预计遮阴 55%，遮阴候选约 353 米、预计遮阴 81%。均为模型输出。

M09 尚待真实设备与校园现场核验，优先记录落叶与常绿树段、楼影边界、进楼时间和定位偏航。下一阶段不得将估算值当成实测。

## 2026-12-26 夜间 M09 第一批 · 本地验收，待统一发布

- 路线抽屉和未来预览共用步行偏好。遮阴绕行上限支持 0%、10%、20%、30%（默认）、50%，显示预计距离上限。缓行支持少绕路、均衡和尽量平缓。保留避开台阶、夜间回退和原有选路模式。
- 未来预览打开门点、台阶或卫生间图层后点标记，可在本机登记现场情况、查看时间、逐条删除。沿用既有地图点，没有新增官方开放时间或现场实测。记录不自动改变路线。
- campus.test.cjs 验证五档上限、遮阴比例与缓行权重。网页和安卓桥模拟 --future 验证取消、应用、恢复默认、现场记录保存删除及多宽度布局。日志 delivery/prefs-unit.log、delivery/night--future.log、delivery/night--native--future.log。核心回归 --core --no-shots 通过，日志 delivery/night--core--no-shots.log。
- 后续核查校内通行数据来源、验证路线与实地情况差异，继续定位与断网回退、课前建议联动等。当前仍以 2.8.0 为线上版，稳定后统一构建网页和签名 APK，核对线上文件。

## 2026-12-26 夜间 M09 第二批 · 沿途设施与通行，本地验收

- 在未来预览按所选路线列出附近门点、台阶、卫生间和本机记录，可查看详情、回列表、定位到地图。沿用已有 OSM 图层。近邻提示不修改导航或无障碍判断。
- 查阅武大综合事务服务中心原文，凌波门标注历史行人时段，珞珈门和弘毅门区分访客规定，其余门点明确时段未知。日期和原文入口随详情展示，尚无实时开放数据。依据见 DATA_SOURCES.md。
- python bundle.py、node campus.test.cjs、网页与安卓桥模拟 --future、--core --no-shots 退出 0。日志 delivery/along-unit.log、delivery/along--future.log、delivery/along--native--future.log、delivery/along--core--no-shots.log。覆盖近邻阈值、线段相交、历史来源与未知门点、返回列表与地图联动。尚无现场或真机验收。
- 下一批建议继续路线实地核验，支持记录遮阴预测与现场差异，避免上传位置或替用户填写观测。未单独发布，留待统一执行完整发布门禁。

## 2026-12-26 夜间 M09 第三批 · 遮阴现场核验工具，本地验收

- 未来预览新增现场核验与遮阴记录。手动点选所选路线，按当前时刻重算该点遮挡，与用户实际观察对照。避免沿用预览日期或假设模型。夜间、建筑内部、离路线过远、超时和取消均不登记。
- 只在本机记录时间与两项分类，不存点位或行程，支持删除。未采集实地样本，未做真机验收，不推断准确率。详细口径与手测步骤见 DATA_SOURCES.md 和 ACCEPTANCE.md。
- python bundle.py、campus.test.cjs、guide.test.cjs、forecast.test.cjs、domain.test.cjs、test.cjs，网页与安卓桥模拟 --future、网页 --core --no-shots 均退出 0，日志 delivery/verify-*.log。包括模拟时间与观察、取消、超时、隐私字段和删除回归。
- 后续继续定位与断网回退。当前三批暂存本机，完整发布门禁、网页与签名 APK 更新及线上校验待统一执行。

## 2026-12-26 夜间 M09 第四批 · 定位及断网回退，本地验收

- 重新定位失败保留手选起点。对最近 15 分钟的定位路点只提供显式手动确认，超时或切换会话失效。补充导航异常坐标、重复及乱序回调防护。
- 天气查询增加超时释放、缓存提示、前台重连重试和迟到回调隔离。网页需要已经加载，未增加网站离线冷启动支持。
- python bundle.py、node forecast.test.cjs、node guide.test.cjs，网页和安卓桥模拟 --future 与 --core --no-shots 均退出 0，日志 delivery/offline-*.log。模拟了断网、过期、重连、回调延迟、重定位失败和信号恢复。未验证真机网络切换和 GPS。
- 下一批继续课前建议与地图联动。待统一构建、签名与发布。

## 2026-12-26 夜间 M09 第五批 · 课前建议与地图联动，本地验收

- 建议卡可直接修改步速和提前量，标明上节课地点需核对，区分课间冲突与错过最晚出发时间。新增从我的位置选路，保留路线偏好和课程目的地，按当前时刻重新规划，仍由用户选择路线并开始导航。当天课程显示到楼余量和迟到提示。
- python bundle.py、node forecast.test.cjs、网页和安卓桥模拟 --departure 与 --classes、网页 --future 和 --core --no-shots 均退出 0。日志 delivery/course-*.log，截图 release/web-class-departure.png。检查了拒绝定位、手选起点、课程返回和临近上课的到楼余量。未验证真机定位及实地进楼耗时。
- 下一批继续通知和赛事追溯。完整发布门禁和网页、签名 APK 更新待统一执行。

## 2026-12-26 夜间第六批 · 通知与赛事追溯，本地验收

- 修复部分发布方短时缺席导致比对基准丢失、同日同类参考节点遮住有效报名日期、赛道仅改时刻未入变更记录的问题。新增待核对筛选和前后提取片段原文入口。未改写个人日程。
- python bundle.py、node domain.test.cjs、网页和安卓桥模拟 --messages、网页 --cross --no-shots 通过，日志 delivery/trace-*.log。使用测试样例验证，未据此宣称赛事信息已全部核实。
- 下一批继续移动端性能和回归。待统一运行发布门禁、更新签名 APK 和网页并核对线上文件。

## 2026-12-26 夜间第七批 · 时间轴与移动端计算，本地验收

- 未来预览时间轴先更新标签，释放或停顿后再计算。单次选路中合并重复的整条路线遮阴评分。对同一条路线复用最多 20 个时段摘要，天气变化后重新计算。
- 首轮 --future 测试中的天气样例只发送拖动输入就读取结果，调整为模拟完整释放，并单独验证暂停提交。python bundle.py、campus.test.cjs、网页和安卓桥模拟 --future、网页 --departure、--core --no-shots 通过，日志 delivery/fast-*.log。模拟连续 36 次输入并释放只发起 1 次选路，含重复刷新和预报更新测试。未做真机帧率测试。
- 下一轮建议整理发布流程和网页、APK 版本一致性自动检查，执行全量回归，排查残留问题后统一发布一次。当前线上 2.8.0，本机七批改动待发布。

## 2026-12-26 夜间第八批 · 2.9.0 候选版本（25），本地发布验收

- 合并版本配置，新增 python bundle.py --check 和 python verify_release.py。先用旧下载文件确认检查能阻断，再运行 python verify_release.py --stage 同步网页和 APK，复查通过。签名证书与 2.8.0 一致。工具目录 WHU_TOOLCHAIN 为 C:/Users/xiaoz/Documents/Codex/2026-12-17/new-chat/work/apk。
- python build.py、python scan.test.py、网页及安卓桥模拟全量测试通过。长会话曾断开，现分独立浏览器依次验收核心与跨模块，两组均通过。WHU_REBUILD=1 的 python deliver.py delivery/v29-offline 在临时目录重建验证通过。日志 delivery/v29-build.log、v29-scan.log、v29-stage.log、v29-gate*.log、v29-deliver.log。
- 当前仅本地待发布。接下来检查实际 Pages 产物、移动端布局与时间边界，并在稳定后统一推送一次，复查线上网页和 APK 哈希。若再改业务源码需重新构建与验收。当前没有现场或安卓真机测试。

## 2026-12-26 夜间第九批 · 发布目录与跨日验收

- 新增 python verify_release.py --ui，在独立 Edge 配置中直接测试 docs/index.html 与签名包对应的安卓入口。对照截图确认窄屏与横屏布局，验证存储隔离、偏好重载、跨日课前建议与四个地图弹窗。
- python verify_release.py --ui 及 node forecast.test.cjs 均退出 0。证据 delivery/v29-ui-check.log、delivery/v29-boundary.log、release/web-release-320.png、release/native-release-740.png。网页和 APK 哈希与第八批保持一致。未新增业务代码或改动签名文件。
- 下一批可复查在线天气与离线回退、面向发布的外部数据可用性，并做好线上一致性校验。尚未推送。保留 M10/M11 门禁，避免重复发版。

## 2026-12-26 夜间第十批 · 2.9.0 发布验收

- 对接实际在线索引时，发现精简记录遮住了同版离线正文，且未提供活动日期会被误判为撤回。已修正比对和检索。真实公开索引加载 180 条，其中 107 条可补用同版正文。竞赛目录 237 条，该次扫描 219 页中的 133 页可读取，不能把目录覆盖当作报名日期均已核实。联网浏览器的固定校园预报及明日时段测试通过。
- 已重建网页与签名 APK，执行构建测试、扫描器、消息、完整网页及安卓桥模拟、发布物 UI 与临时目录离线重建。证据 delivery/v29-index*.log、v29-final*.log、v29-feeds.log、v29-net-browser.log。候选文件 SHA-256 为网页 c0a0ff062661d6b87537ee0ae0ea55c004eb970b732b4d8a29432521a3ebe119，APK 8c29f621696bbd98da6081244813228dc67b01a4153a5642f4f0434abcdb2bc2。
- 本批为统一发布提交。推送后以 python verify_release.py --online 在线核对记录为准，日志 delivery/v29-online.log。若线上文件已经一致，不重复发布。M09 仍待真机和校内实测，M10、M11 暂缓。

## 2026-12-27 00:03 · M09 课间顺路安排 · 第一阶段本地验收

重新通读 12 月 19 日 LUOXU_HANDOFF 的流程 B 和 12 月 20 日 WHUHOME_CODEX_HANDOFF 全文。M06 的异地返回原本只在示范花园跑通。真实地图与探索页把去程乘二，课表只显示两课间隔。之前按页面与组件验收，掩盖了学生仍需自己对照下一课、减时间和第二次搜索的缺口。

今后的功能验收写清学生提出的问题、真实输入、帮他做出的决定、可直接执行的下一步和失败时的选择。至少保留一条会推翻旧答案的反例。仅改样式、名词或补重复指标不计作业务里程碑。实测缺口单列。

- 已做。gap.js、gap-ui.js、gap.css、hub.js、app.js、classes.js、home.html 共用本地课表和现有校园步行图。点课表两节课之间的「看顺路安排」，或从「珞智助手 → 课间去哪儿」进入。能选一周内连续空档，已有安排会拆分时段，填两端地点和活动类型。比较两段真实图路径，展示最晚离开、可停多久、调整停留或直达。可分别看两段路线，返回保留所选时段。沿用本地规则和可选排序，不会自动写入日程或请求定位。
- 反例。总图 → 梅园食堂 → 教五在当前 OSM 图上按 72 米/分分别需 4、7 分钟。停留 15 分、预留 5 分、空档 28 分，结果应为差 3 分。旧法会错误地算成刚好够。另有 75 分课间被一次活动切开，最长连续时间只有 45 分。
- bundle.py、build.py、deliver.py 加入新文件与 gap.test.cjs。python build.py、python pages.py、python scan.test.py 通过，含 306 组两段路网与逐段规划对照。node qa.cjs --gap、--classes、--core --no-shots、--cross --no-shots 分别在 Web 和加 --native 的 Edge 桥模拟通过，覆盖 320/375/430/768/1280 宽度、断路、分段日程、跨日、回退与历史不被覆盖。证据 delivery/night2-b0.log、delivery/night2--gap.log、release/web-gap-trip.png。当前为本地中间构建，未发布。真实开门、排队、入楼、手机与校园实测未知，M09 IN_PROGRESS。M10/M11 未开工。

### 今夜交接顺序（截至北京时间 12 月 27 日 09:00）

1. 课间出行落地。统一地图「用下一项日程」入口与顺路安排，保留原路往返工具。解决已有起点、课表缺教学楼、从地图返回。通过明确确认保存一项可取消、可恢复的两段行程，最好能从今日速览或日历直接接着走下一段，晚了能明确改走直达。校验变更、过时和重复，拒绝不得写入。
2. 让时空推演改变实际建议。对两段路分别按真实预计经过时刻比较直晒与遮阴，约束总时间、绕行、台阶和返回，防止因选荫凉而迟到。用天气、可达时间或任务时长解释取舍，严禁把树木数量当遮阴。优先让候选地点、可行与否或出发时刻发生有依据的变化。
3. 把课间和已有学习目标打通。用一段确定能用的时间找出可做完的珞习任务，支持在原有专注页继续，处理暂停、返回、临近上课及空结果。对竞赛备赛联动，优先处理已有任务和截止日期，避免空泛话术。
4. 重点补 M09 真实校园活动缺口。核查公开公告及已有通知快照，做来源可追溯的活动提取、复核与可达性判断。严格分离个人草稿、模拟事件、历史证据和已核实活动。有时间可继续做「这场讲座来得及吗」联动前后课程与冲突，未许可或无明确信息不发布假活动。尽量优先完成端到端场景，勿堆入口。
5. 最晚 08:15 进入统一回归与发布，按 README 与 verify_release.py 核验新版本、签名、Pages、移动端与公开下载一致性。当前已发布 2.9.0（25），计划 2.10.0（26）。每个阶段更新这里，记录新证据与下一优先项。

## 2026-12-27 00:11 · M09 第二阶段本地验收 · 行程中断后能继续

- 课间页确认保存一项两段行程。通过今日速览或课间页的已存记录恢复。预计到达中途地点后突出下一段，时间不够时另给直达入口。按时间提示，不根据位置判断是否已到。新冲突、重复、取消、课程改期或更换楼栋均有处理。允许单独移除，不动课表。旧日历同时间编辑保留关联。
- 修改 gap.js、gap-ui.js、gap.css、hub.js、app.js、today.js、split_luo.py、gap.test.cjs、qa.cjs、README 与演示/架构文档。新增的可选字段、时间编辑降级见 ARCHITECTURE.md。无新增依赖，无默认提醒。
- python build.py、python pages.py、python scan.test.py 退出 0。node qa.cjs --gap、--today、--messages 和 --no-shots 全套均在 Web 与 --native 桥模拟通过。验证确认前冲突、拒绝无写入、保存刷新、今日速览接下一段、改期拦截和移除后旧日程还在。证据 delivery/night2-b1.log、delivery/night2--gap.log、delivery/night2--native--no-shots.log、release/web-gap-late.png。时间推进为受控测试，未宣称手机和校内实测。
- 下一步继续上方顺序第 1 项的地图入口，随后做第 2 项时变遮阴取舍，不重复已做的保存和课表入口。可复用 CampusGap.plan、mountGap、showGapTrip 与 mapUI.shadePlan，明确真实和模拟来源，注意地图原本还能手动选点，勿把定位写入行程。原 app.js 中 useNext 仍按原路往返。工作树里的 assets/home.html、assets/index.html、release/WHUHome.html、docs/index.html 是以上构建生成，先留至最终 2.10.0（26）一次性提交并发布。当前公开网页与 APK 仍为 2.9.0。构建工具目录沿用 C:/Users/xiaoz/Documents/Codex/2026-12-17/new-chat/work/apk。M09 继续，保留 M10/M11 真实数据门禁。

## 2026-12-27 00:22 · M09 第三阶段本地验收 · 地图与课间共用真实路网

- 上方交接顺序第 1 项完成。地图「课间往返 → 用下一项日程」和含两端地点的课间问句接入两段预算，支持换终点、修改步速、缩短停留和直接前往。地图与详情同步绘制实线去程、虚线下一段和停靠点，停靠方案不能被当成一条单程误存或直接开始导航。沿用已有定位权限，不保存临时路点行程。保留原路返回工具。更新 app.js、core.js、gap.js、gap-ui.js、gap.css、home.html、hub.js、map.js 和相关测试与文档。
- 验收首次发现返回第二候选时底图恢复成第一候选，修复为按节点 ID 恢复。原往返工具还会把梅园教工食堂作为学生候选，两套查询已共用限制过滤并补回归。python build.py、python pages.py、python scan.test.py 和 node qa.cjs --map-gap、--gap、--core --no-shots 的 Web 与 --native 均通过。过滤修正前另已通过 --future 和 --no-shots 双端全回归。见 delivery/night2-b2a.log、delivery/night2--map-gap.log、release/web-map-gap-legs.png。安卓为 Edge 桥模拟，仍待真机、校园实测。
- 下一步第 2 项。先复用 engine.alternatives 和 campusFuture 计算第一段快/荫，再以各自实际到达加停留后的时刻重新求第二段，只有符合总时间和偏好的组合才可选。用整段遮阴、暴晒米数和耗时解释差异，地图、保存恢复、晚出发重估都需一致。已在 delivery/night2-shade-fixture.cjs/.log 做可复现实验（临时，不提交），2027-06-21 10:00 总图 → 梅园食堂 → 教五，停留 12 分、提前 5 分，72 米/分，30% 绕行上限。现有物理模型估算，两段最短走 11 分约 46% 遮阴，两段都选遮阴走 13 分约 66%，只多 1 分钟时应考虑第二段优先。适合作为 28/29/30 分钟的反例。未验证实地准确率。工作区四个生成 HTML 仍待最终统一发布，线上仍为 2.9.0。

## 2026-12-27 03:03 · M09 第四阶段本地验收 · 可用时间决定走哪一段阴凉路

- 第 2 项完成。app.js、map.js 共用投影索引，core.js、gap.js 和 gap-ui.js 按预计经过时刻、步速和绕行上限比较两段，自动剔除耽误下一项安排的组合。支持看两段最短与多遮阴、在不影响提前量的条件下试算缩短停留再撤销。hub.js 恢复原选择，打开单段时按晚出发重算。调整 gap.css、qa.cjs、gap.test.cjs、README、架构与演示步骤。无新外部数据或依赖。
- 28/29/30 分钟的固定反例实测为两段最短、仅第二段遮阴、两段遮阴，估算遮阴比例约 46%、58%、66%。第三个方案比两段都走最短路多 2 分钟，少约 105 米可能日晒。只属模型结果。额外 node gap.test.cjs --matrix 在本机 Windows x64 i5-13500H、Node v26.10.0 上跑 96 组地点/时间/步速/台阶组合，12 组无可停留候选，逐组最多取前两处，共 164 次两段比较，115 次遮阴比例提高，41 次为夜间。1 次比例提高但日晒米数也增加，页面同时给出米数增减。单地点比较 P50 28.2 ms、P95 68.4 ms，含并行测试负载，非手机性能。见 delivery/night2-visit-matrix.log。
- python build.py、python pages.py、python scan.test.py 通过。node qa.cjs 分别以 --gap-shade、--map-gap、--gap、--future、--no-shots 在 Web 和 --native 桥模拟验证通过。证据 delivery/night2-b3.log、night2--gap-shade.log、release/web-visit-shade.png。00:31 后本次会话到 03:03 才恢复，不能认为期间一直在执行开发。
- 继续第 3 项。study.js 的 gap(now) 把已存课间行程的全部时间算成忙碌，需允许只在中途停留范围内做任务并保护最晚离开。结合备赛任务、原定时间与返程，复用已有计时器，避免双重存储。之后做第 4 项活动。公开网页和 APK 尚未更新，四份生成 HTML 留待最终一次发布，时间不足时优先保证 08:15 前开始回归发布。

## 2026-12-27 03:12 · M09 第五阶段本地验收 · 课间接入珞习专注和备赛

- 交接第 3 项完成。已保存行程的停留时间可选珞习任务，按截止、优先级和预计用时排序。预计抵达后需本人点「已到」再开始，实时重验日程冲突、任务和时间。只在计划停留内计时，原有下一段路程、提前量和备用时间全部保留。暂停、刷新或晚唤醒不多记时间。保留原有任务完成方式和未关联专注。今日速览、珞习、课间均可接回路线。按设备时钟估算，不能判断是否已到，也没有系统闹钟。未新增外部服务。
- 修改 gap.js、gap-ui.js、gap.css、study.js、domain.js 和相关测试，更新 README、架构及演示步骤。python build.py、python pages.py、python scan.test.py、node domain.test.cjs、node gap.test.cjs 通过。Web 和 --native 桥模拟通过 node qa.cjs --gap-study、--gap-shade，含 360 宽到达确认、过期、冲突、备赛、暂停重载、10:05 至 10:16 扣暂停只记 360 秒及回到第二段。最后补暂停按钮文案和已有冲突提示前另通过 --gap 和 --no-shots 双端全回归。证据 delivery/night2-b4a.log、delivery/night2--gap-study.log、release/web-visit-task.png、release/web-visit-focus.png。尚无真机与实地数据。
- 接下来交接第 4 项已有确切线索。当前 original/browser.html 的 const items 快照共 384 条，20 条有 event 字段，35 条标题含讲座、论坛、学术报告、讲坛或沙龙，其中有报道，避免直接当预告。bundle.py 的 DATA.notices 已含 body 和 event。hub.js 的 events 目前全为演示。03:11 查阅[武大通知列表](https://www.whu.edu.cn/tzgg.htm)与[珞珈讲坛第557讲原文](https://www.whu.edu.cn/info/5231/281154.htm)，科学技术发展研究院 12 月 26 日发布，2026 年 12 月 28 日 14:30，樱顶老图书馆（places.json 唯一老图书馆 ID 4464），吴宏伟讲生态岩土工程。无明确结束时间，不能冒充官方设定时长或开放资格。建议用有来源的结构化数据独立复核，保留时间未知语义，个人试算待多久再看前后课程和路线。历史条目不得伪装近期，演示路径必须保留。未接入线上。四份生成 HTML 仍留待 2.10.0 合并发布，注意最终回归和真机门禁。
