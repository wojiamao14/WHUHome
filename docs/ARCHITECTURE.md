# whuhome · 架构与恢复
home.html + home.css + app.js 是单页壳，core.js / map.js / guide.js 分离路网、画布和导航。domain.js / hub.js 维护探索、竞赛与可选代理，study.js / meal.js 负责学习和选餐。search.js 在独立搜索页内对通知、竞赛和地点做本机过滤，复用 app.js 的返回与 hub.js 的竞赛数据。split_luo.py 从 original 生成珞知。bundle.py 校验竞赛对应关系并内嵌脚本与 JSON，生成 release/WHUHome.html 及 assets，pages.py 单独生成 docs/index.html。build.py 生成 Android WebView 包，src/Home.java 提供传感器接口。无前端安装步骤。竞赛增量来自 contests.yml 和 contest-feed 分支。
保留 GitHub Pages /WHUHome/、Luoxu-P1.apk、whuhome-preview://reminder、cn.whuhome.preview、签名、原有桥、localStorage 的 whu. 与 Pages 的 whuhome.web. 前缀。替换域名、签名或键会使历史记录不可见。无用户数据迁移。回滚可在独立目录检出 05b4b88 后重新构建，避免覆盖当前改动。不得把签名文件或代理凭据加入源码包。
地图权限按现有前台定位流程处理。新实验不请求定位，不把样例传入真实导航。既有 OSM、ESA、Copernicus 等资料的出处见 WHUHome.md，新增使用或分发前另审授权。

## 2.0-dev 增量
twin.js 以固定样例为输入并验证来源，graph 返回筛选和静态最短路。slice 调用 core.js 的太阳位置函数，平地阴影由矩形沿反太阳方向扫掠得到，反向线段求交供路段采样。compare 穷举小图无环路径，逐段推进时刻，返回用时及遮阴比例。禁止直接扩到全校园。garden.js 复用现有 dialog 和 SVG，状态仅本次弹窗有效。ask 只读，代理是可选偏好分类器。hub.js 和 study.js 共用本机任务来源，新增字段为可选，无跨设备账户。开发版本 deliver.py 默认不改公开 APK，发布另行操作。


## M09 校园图层
bundle.py 封装 DATA.campus。campus.js 以 60 米网格索引 120 米范围候选建筑。map.js 图层 4 复用原画布、Twin.sun、步行路网和路线选择。在平面沿背光方向投影，2.5D 压缩高度仅作示意。地图取出发时刻，路线按速度推进至每段开始时刻，每约 4 米反向检测建筑投影。夜间与建筑内部不累计。独立于地表光照图层 3、日程和历史。


## 2.1.0 · 珞知与个人入口

- 首页四项服务由 home.html 定义。section.css 同时打包到主页面和珞知。split_luo.py 在构建时调整两份原始快照，保留原通知、游客数据和日程读写方式。
- 珞知使用统一的通知、竞赛切换栏。通知和我的复用原阅读器，竞赛列表、关注提醒、导入和任务仍由 hub.js 负责。地图导航的快捷操作保留地点、活动、空档推荐。
- 网页由 app.js 的 goBack 处理返回，保留一个应用内历史记录。阅读器通过 readerAction 返回固定动作。安卓沿用独立 Main Activity，对动作进行白名单检查，用 Activity 结果回传给 Home。修改 Main 时需同步 bundle.py 生成逻辑。
- 页面内优先关闭弹窗和路线详情。跨功能路径记录进入前的页面、滚动位置或原按钮。日历从地图打开时回地图，从首页打开时回首页。

## 课间顺路安排

gap.js 在本机把课表和其他日程合并成忙碌区间，按上海日期识别两课之间可连续利用的时段。下一站只信稳定地点 ID 或没有 ID 时的完整地点名。时间向上取整出发、向下取整截止。对当前无向步行图分别从起点和最后一站求最短路树，后者反向用于第二段，若路网改成有向，需要改用反图。每段按米与步速单独向上取整，再扣停留和提前量。gap-ui.js 仅突出满足两段预算的节点，不把跨水面直线作为可步行区域。地图上的两段均由原有路由器接手，浏览预览不改用户最近路线。课表和地图返回沿用 app.js 的页面与弹窗栈。无新增端点、外部地图请求、位置授权或存储迁移。
