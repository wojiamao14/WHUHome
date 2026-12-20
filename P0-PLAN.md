# whuhome P0 实施计划

## M0 盘点
2026-12-19，当前目录初始为空。使用本机 wojiamao14/WHUHome 克隆，GitHub HEAD 与本机 b7e0f4c 一致。未发现另一个whuhome源码仓库，不从其他 APK 取代码。保留 whuhome 产品名称和旧仓库。在 feature/luoxu-p0 分支开发，验收后合入 main。

- 单文件网页由 bundle.py 将 HTML、CSS、JS 与 JSON 内联，pages.py 隔离网页存储前缀。安卓由 Java WebView、Reader、Updates 和本机 JDK/SDK 构建。没有 npm 框架、后端、登录或 lint/typecheck 脚本。
- app.js 的 home、proceed、goBack 与弹窗承担页面切换。whu.plans 是珞知日历，study.v1 为珞习任务和专注，均是设备本地数据。珞知内嵌页面的模型密钥只存在其会话，不能跨页读取。复用 HTTPS 聊天协议与安卓请求桥，新增入口默认本地规则，可选无客户端密钥的模型代理。
- 原有定位是单次授权。core.js 使用本地路网，地图栅格不推断道路。48 个 POI、2256 个有向组合普通图连通，1722 个排除台阶后连通。
- 基线通过 python bundle.py、node test.cjs、python build.py、node qa.cjs 及 --native。设备未连接。新工作区没有正式签名，交付使用独立预览包以免覆盖原安装。
## 分期
1. M1a 在 study.js 扩展旧字段和记录，保留历史计时格式，增加分类、优先级、休息、主动与中断结束、来源去重。新增 domain.js、单测与竞赛 Markdown 预览，未知日期不补日，绝不自动覆盖。
2. M1b 在 home.html 和 app.js 接入珞娱、珞竞，复用地图、任务和日历。校园数据独立标记来源及有效性。活动报名和比赛建议必须确认写入。地图增加 POI 搜索。共享适配层只发送经允许的最少数据，模型失败使用规则。
3. M1c 验证 A/B/C、拒绝、重载、时间、来源、重复、移动和桌面；构建网页、Pages 预览和 APK 并复验源码包。每阶段跑相关测试，交付前完整回归。
## 边界
缺少 Work Buddy 总表、官方当年认定文件、审核后的活动库和模型代理。演示使用相对日期及明确标识，不能作为报名依据。保持用户记录不自动改期。已实现前台行进跟踪与偏航提示，用户可手动重算路线。生产采集和跨设备帐号属于后续阶段。
