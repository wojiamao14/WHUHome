# whuhome 数据登记
|ID / 责任与出处|范围、坐标及分辨率|时效、许可与校验|
|---|---|---|
|studio-v1 · 本项目原创 twin.js demo|示范花园 240 × 110 米。局部东、北正向，米。参考经纬度 [114,30] 只用于太阳方向，无地理配准。建筑为矩形和假定高度，时刻精确至秒。|2026-12-20 编制，无观测、无有效期限制。项目内模拟测试及演示，不用于导航。node twin.test.cjs|
|原版 network、places、context、raster · OSM、ESA、Copernicus 等|原校园范围和处理方式见 ../WHUHome.md 及 geo.py。精度、采集时刻与二次使用权限待逐层核实。|仅保留基线功能，禁止混到样例或作为实测验证。|
|recognition / signup / live · 本科生竞赛认定表与公告|2025 年历史及逐条来源，非空间资料|见 ../P1-REPORT.md，当前届次、更新和授权按条复核。|
样例的 campusId、version、evidence 由数据集统一继承，局部 ID 仅在该版本内连接。道路按端点线段测距，限制与未知通行排除。标高未知为 null。Asia/Shanghai，ISO 带 +08:00，样例时刻是场景输入，issuedAt 是样例编制时间。没有传感观测、真实预测或第三方服务。


## M09 · 珞境校园建筑
[campus-buildings.json](../campus-buildings.json) 为独立的派生数据库，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。公开分发派生库时保留署名、许可和机器可读数据。
- 来源 0 为 [luojia-campus 的 north.osm](https://github.com/lucyio02-dev/luojia-campus/blob/5bcfb7bcede8da78500fe74457fbac65eb47f38d/research/gis/north.osm)，仅使用带 ODbL 声明的 XML，114.346–114.3746 E、30.534–30.5515 N，2026-12-15 文件提交，筛选后 473 条。
- 来源 1 为 [OSM API 南段](https://api.openstreetmap.org/api/0.6/map?bbox=114.346,30.527,114.372,30.5345)，单次范围查询，114.346–114.372 E、30.527–30.5345 N，2026-12-20 整理，筛选后 224 条。
- 每行依次为 way ID、来源编号、楼高米、层数、名称、顶点数组。缺失高度或层数为 null。转换到 geo.py 的本地东、南向米制坐标，按闭合建筑顶点均值是否在校园边界内筛选，同 ID 优先南段。多面关系、庭院及屋顶未完整处理。志愿者标注时间和精度未知。
- 697 条中万林艺术博物馆 28 米、宋卿体育馆 15.1 米、卓尔体育馆 29.14 米、城市设计学院教学楼 19.7 米为 OSM 高度标注。71 条仅有层数，默认每层按 3.2 米折算。622 条未知默认不投影，假设模式按 15 米。均未现场复核。
- 离线使用随包 JSON，无密钥和运行时请求。备份快照后可运行 python campus_buildings.py 按需更新，遵循上游限额，复核差异后执行 node campus.test.cjs。南段为动态来源。
- [校园通](https://github.com/tonycaixr-arch/whu-campus-map) 三维为示意，[又到珞珈春](https://github.com/cmol95/WHU-Luojia-Spring) 有素材限制，[WHU-Urban3D](https://whu3d.com/download.html) 需申请，校方地图未取得分发依据，均未导入。
