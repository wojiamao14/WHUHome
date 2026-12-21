# whuhome 数据登记
|ID / 责任与出处|范围、坐标及分辨率|时效、许可与校验|
|---|---|---|
|studio-v1 · 本项目原创 twin.js demo|示范花园 240 × 110 米。局部东、北正向，米。参考经纬度 [114,30] 只用于太阳方向，无地理配准。建筑为矩形和假定高度，时刻精确至秒。|2026-12-20 编制，无观测、无有效期限制。项目内模拟测试及演示，不用于导航。node twin.test.cjs|
|原版 network、places、context、raster · OSM、ESA、Copernicus 等|原校园范围和处理方式见 ../WHUHome.md 及 geo.py。精度、采集时刻与二次使用权限待逐层核实。|仅保留基线功能，禁止混到样例或作为实测验证。|
|recognition / signup / live · 本科生竞赛认定表与公告|2025 年历史及逐条来源，非空间资料|见 ../P1-REPORT.md，当前届次、更新和授权按条复核。|
样例的 campusId、version、evidence 由数据集统一继承，局部 ID 仅在该版本内连接。道路按端点线段测距，限制与未知通行排除。标高未知为 null。Asia/Shanghai，ISO 带 +08:00，样例时刻是场景输入，issuedAt 是样例编制时间。没有传感观测、真实预测或第三方服务。


## M09 · 珞境校园建筑
[campus-buildings.json](../campus-buildings.json) 为独立的派生数据库，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。公开分发派生库时保留署名、许可和机器可读数据。
- 2026-12-21 分三段读取 OSM API。经度 114.346–114.372，纬度分界为 30.527、30.5345、30.542、30.549。文件 sources 按南至北列出查询地址。按闭合建筑顶点均值筛入校园范围，同一 way 保留最后一次，三段分别为 210、255、232 条。多面关系、庭院及屋顶未完整处理。features 保存类型、OSM 对象类别与 ID、名称、东南向本地米制坐标、台阶路径。61 个门点、262 段台阶、15 处卫生间仅为地图标注，可能含内部设施，未用于判定通行。
- 每栋依次为 way ID、来源编号、标注高度米、层数、名称、轮廓坐标、遥感统计。697 栋中万林艺术博物馆 28 米、宋卿体育馆 15.1 米、卓尔体育馆 29.14 米、城市设计学院教学楼 19.7 米有 OSM 楼高标注。另 71 栋按每层 3.2 米估算。
- 遥感统计改编自 Wanben Wu 的 [CNBH-10m](https://zenodo.org/records/7064268)，原始内容许可 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。选用 2020 年 CNBH10m_X115Y31.tif，MD5 a4600b0cfd4b97df42285f6a260db649，WGS84 转 EPSG:32650。取中心落在轮廓内、数值为 2–200 米的 10 米像元，至少 3 个且占比不低于一半。统计字段为取整中位数、有效数、总数，不达标为 null。440 栋通过筛选，54 栋已有优先依据，实际补充 386 栋，余下 236 栋仅在用户选假设模式时按 15 米计算。
- 时间错位、相邻建筑混合和模型误差会影响结果。例如卓尔体育馆遥感中位数 14 米，OSM 标注 29.14 米。两者都没有现场复测。投影不代表实测遮阴或防晒保障。
- 常规构建使用随包 JSON。仅重建数据时需 Python、rasterio 1.4.3、numpy，运行 python campus_buildings.py，再运行 node campus.test.cjs。原图与公开 XML 缓存在 delivery 下，更新时请先备份旧快照并在空缓存下重建。OSM 持续变化，复现发布版请使用仓库内 JSON。
- [校园通](https://github.com/tonycaixr-arch/whu-campus-map) 三维为示意，[又到珞珈春](https://github.com/cmol95/WHU-Luojia-Spring) 有素材限制，[WHU-Urban3D](https://whu3d.com/download.html) 需申请，校方地图未取得分发依据，均未导入。
