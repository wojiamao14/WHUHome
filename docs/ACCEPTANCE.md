# whuhome 2.0-dev · M08 本地验收
测试范围为离线模拟和原功能回归。UI 指 node qa.cjs 与 node qa.cjs --native，后者模拟 Java 接口。T 为 node twin.test.cjs，P 为 node qa.cjs --bench。G 见 WHUHOME_PROGRESS.md。真实定位现场、付费服务、已部署服务器、真实模型专项均未通过本次测试认定。
|ID|结果|证据与边界|
|---|---|---|
|A01|PASS|P 四档品牌，AndroidManifest 标签，保留历史包名和文件名|
|A02|PASS|UI 原入口、导航跟随、回到地图、计时与存储恢复|
|A03|PASS 样例|T 来源与过期拒绝，DATA_SOURCES.md|
|A04|PASS|UI garden map choice、garden empty、原地图导航|
|A05|PASS 样例|T 26 米内为南门和竹园，时段过滤，UI linked POI|
|A06|PASS 样例|T 200 米、同点、单向断路、受限；原路网 test.cjs 枚举 2256 对|
|A07|PASS 样例|P rapid latest、cross midnight，UI timeline changes|
|A08|PASS 样例|T 冬至高度角、方向、点遮阴、夜间、缺高和截断|
|A09|PASS 样例|T 对比冬夏及逐段到达时刻|
|A10|PASS 样例|UI 切换 +120 分钟与初始值|
|A11|PASS 样例|UI garden 2.5D state、garden flat fallback，仅 SVG 局部体块|
|A12|PASS 本地|T 非法意图和越权文本，UI assistant offline、apply suggestion。未实测外部模型|
|A13|PASS 本地|UI 2025 provenance、watch change、C calendar、C task，活动为示例|
|A14|PASS 本地|UI A duplicate、A paused reload、A log reload、event persisted，模拟时钟|
|A15|PASS|UI A import、A import confirm，月精度无虚构日期|
|A16|PASS 游客|UI denied、sensor cleanup、guide stop。单机浏览器配置内共享，不提供多用户鉴权。不要将个人资料填入代理问题|
|A17|PASS|P 375×812、430×932、768×1024、1366×900。初验滑块宽出 2px，修复外边距后复测|
|A18|PASS 本地|UI 代理失败与模拟桥离线。远端课程仍需网络|
|A19|PASS|G、T、P、UI，未配置独立类型和格式工具。编译有现有 Java 过期 API 提示|
|A20|PASS 素材|competition/PRODUCT.md 概念图、运行截图、DEMO_SCRIPT.md。待正式赛制核对|

## 性能与复现
Windows 10.0.26300，i5-13500H，Edge 159.0.4402.72，无头、禁用 GPU，本地文件，另两组 UI 测试并行。示范图 6 节点、7 边、2 建筑。按最近秩取分位数。
|项目|样本|P50 ms|P95 ms|
|---|---|---:|---:|
|首屏 FCP|8 次重载，240、116、104、168、168、60、108、92 ms|108|240|
|双偏好路线计算|40 批，每批 100 次的单次均值|0.111|0.215|
|时间轴更新至双帧回调|40 次|27.3|44.1|
|2D / 2.5D 切换至双帧回调|40 次|33.4|60.7|
结束时 JS 堆 8,538,638 字节（非进程峰值）。HTML 2,561,237 字节，签名 APK 725,585 字节。日志 delivery/bench3.log、m08b*.log。数据只代表此测试条件，不代表手机或全校规模。

## M09 进入条件
真实模式 BLOCKED。需要逐层许可与分发范围、现场 POI/道路通行和台阶高程核验样本、真机定位撤权与偏航实测、公告审核责任人和历史版本。现有地图为原有参考功能。M10 需合法训练与留出数据，M11 需终端与授权边界。



## M09 · 本地验收
G、node campus.test.cjs、node qa.cjs --future、node qa.cjs 和 node qa.cjs --native 均退出 0。日志 delivery/m09c*.log 与 delivery/future9c.log。320、375、430、768、1366 像素宽预览均通过。覆盖投影方向、时间变化、夜间、路线入口、历史保护、过期位置和撤权释放。安卓使用模拟桥，未验证实地精度。

### M09 夜间增量 · 沿途设施

1. 未来预览选择梅园食堂到万林艺术博物馆，在遮阴路线下打开「沿途设施与通行」。检查里程递增，区分沿路线已走距离及设施到路线的直线距离。
2. 进入详情，返回列表，再点「在地图上看」。对应图层应开启，选路保持不变。附近台阶不能作为路线必经台阶统计。
3. 查凌波门的历史行人通知、弘毅门的访客规则和文澜门的未知提示。断网时仍显示摘要。不得按访客或车辆政策自动限制师生步行。
4. 现场待验项目包括同名入口、闸机、坡道和卫生间是否对外开放。模拟测试不计作现场验证。

### M09 夜间增量 · 现场核验遮阴

- 日间晴天在未来预览选择路线，点「现场核验遮阴」。点地图上的取消或系统返回应退出选点，不能改写起终点。远离路线时应提示重新选择。
- 放大到所在路段，点选后核对北京时间与距起点里程，确认实际情况无默认选项。预览日期可以与今天不同。阴天、无法判断、选错位置或不在现场时直接关闭。
- 提交有效观察后查看遮挡是否一致，核查本机只存时间和两项分类。删除后重开应为空。超过两分钟需重新选点，夜间不可登记。
- 真机待验选点触控误差、设备时钟及实际楼影边界和落叶树段。测试中模拟的时刻与观察仅用于验证流程。
