# whuhome 交接说明

## 1.8.0 导航设置

WHUHome-1.8.0.apk，versionCode 9。步行导航中，上滑底部行程卡或点击顶部设置按钮，可切换地图朝向、语音播报、路口自动缩放、转向字号和偏航自动重算，查看分段路线。下滑收起，点全览查看全程，点回到位置恢复跟随。设置仅在本次导航生效。

## 1.7.0 路线详情

WHUHome-1.7.0.apk，versionCode 8。地图首页移除独立规划按钮。选中路线后上滑卡片查看步行偏好、预约出发、地表剖面和分段指引。详情复用原有控制项，退出地图时还原。自动化使用触摸事件测试上滑、下滑和切换方案。

## 1.6.0 手机朝向与指南针

WHUHome-1.6.0.apk，versionCode 7。Home.java 改为独立维护的源码，bundle.py 继续生成 Main.java 中的接口。实走才启动方向感应，退到后台、停止或到达时注销监听。网页仅采用绝对朝向或系统指南针数据。安卓按校园位置校正磁偏角。蓝箭头代表手机朝向，指北针反映实际地图旋转。qa.cjs 使用模拟方向事件，未完成真机磁场及横竖屏现场校验。

## 1.5.0 路线选择和自动视角

WHUHome-1.5.0.apk，versionCode 6。搜索、回车、地图点选及异步定位完成均只预览。选好路线后可模拟或开始导航，模拟结束回到同一条路线。跟随视角按路径方向和前方路口调整，拖动和缩放会暂停跟随。路线朝向不依赖设备指南针。qa.cjs 检查实际画布的旋转和缩放，仍需校园真机验证。

## 1.4.0 搜索与定位

WHUHome-1.4.0.apk，versionCode 5。进入地图自动请求单次定位并匹配路网。搜索结果支持查看路线和直接导航。定位中选导航会等待结果，可取消。手动规划和已有日程沿用原流程。测试覆盖权限拒绝、低精度、延迟定位、取消和手选起点。仍需实地验证。

## 1.3.0 步行导航

新版本为 WHUHome-1.3.0.apk，versionCode 4。导航由 app.js、guide.js 和 map.js 协作，地图下方可直接开始或模拟导航。详见 WHUHome.md。回归覆盖跟随、转向、偏航、模拟到达与退出。定位精度、语音和入口位置还需真机实地验证。

## 1.2.0 历史交接 · 2026-12-20

- 当前安卓预览包为 delivery/WHUHome-1.2.0.apk，versionCode 3。仅 docs/Luoxu-P1.apk 作为本期下载包更新。WHU_REBUILD=1 时 deliver.py 在干净重建验证后同步该路径。发布后比较 Pages 与 docs 文件哈希。
- 保留行进模式，A09 与 README 验证步骤已同步。珞竞新增公开目录更新、缓存、本机关注变更提醒、粘贴日期及可选 AI 分类复核。来源覆盖和未验证项见 P1-REPORT.md。保留真机与实地验证待办。
- 下方是 1.1.0 历史交接，旧提交号、旧校验值和功能状态仅供追溯。

## 1.1.0 历史记录

2026-12-20。写给下一位接手的 GPT：先看这一页，再按需读 README.md、P1-REPORT.md、WHUHome.md。

## 一分钟接手

| 项 | 值 |
| --- | --- |
| 仓库目录 | `C:\Users\xiaoz\Documents\ChatGPT\whuhome` |
| 远端 | https://github.com/wojiamao14/WHUHome.git |
| 分支 / HEAD | `main` 与 `origin/main` 同步，HEAD `bcb0f81`「珞境：新增行进模式，持续定位跟随并提示偏航」 |
| 在线版 | https://wojiamao14.github.io/WHUHome/ |
| 交付目录 | `delivery/`（被 .gitignore 忽略，不入库） |
| 语言 / 工具 | Python 3.9、Node 26、JDK 17；无 npm 依赖；界面测试需 Windows 上的 Edge |

项目是武汉大学校园生活工具，单文件网页 + 安卓 WebView 预览包。两个可直接运行的入口：

- `release/WHUHome.html`（网页版，浏览器直接打开）
- `delivery/WHUHome-1.1.0.apk`（安卓预览包，包名 `cn.whuhome.preview`，versionCode 2，versionName 1.1.0）

首页八个入口：珞知（通知/日历）、珞境（地图/路线）、吃什么、珞习、珞娱（空档/活动）、珞竞（赛事）、关注、我的。

## 本次会话做了什么

两个提交，都在 main 上，已推送：

1. `bb39829` 珞竞：前端接入自动赛事数据源，修复日期节点提取
   - `hub.js`：进入赛事库时拉取 `contest-feed/live.json`（网页用 `fetch`，安卓走现有 `Campus.request` 桥，id 100000 起），按 `signup.json` 的 sites/notices URL 合并节点；详情新增「自动检查节点」；近期截止排序与「报名动态」状态优先用 live 节点；失败静默回退打包快照，不写本地缓存。
   - `domain.js`：`LX.liveNodes(f, live)`、`LX.contestDates(f, live)`、`LX.validNode(n)`、`LX.LIVE_KINDS`，供 node 测试。
   - `contest_scan.py`：日期引用不再截断年份（`candidates()` 扩大左右窗口且不切前一个日期），过滤缴费/指导老师等误报（`NOISE`），分类窗口加宽。
   - 新增 `scan.test.py`（离线回归）；`domain.test.cjs`、`qa.cjs`（两种模式）加 live 断言。
2. `bcb0f81` 珞境：新增行进模式，持续定位跟随并提示偏航
   - 新增 `guide.js`（纯逻辑：`createGuide(net)` → `progress / nearest / measure / roadOf`）与 `guide.test.cjs`。
   - `app.js`：`#guideStart` 开始行进 → `navigator.geolocation.watchPosition`；状态栏显示剩余距离、左转/右转/到达；偏离超 40 米变提醒色并出现「从当前位置重新规划」（取 80 米内最近路点作新起点）；`#guideStop` 停止并 `clearWatch`；离开珞境、回首页、清除蓝点都会停止。
   - `map.js`：新增并导出 `track(point, follow)`，行进中跟随蓝点但不缩放。
   - `home.html` / `home.css`：`#guideStart`、`#guideBar`、`#guideActions`；`bundle.py` 增加 `GUIDE` 占位，script 顺序 DATA→CORE→GUIDE→DOMAIN→MAP→APP→MEAL→STUDY→HUB。
   - `README.md`、`WHUHome.md` 新增「行进模式」说明；`deliver.py` 源码包与 QA 文案更新；`qa.cjs` 两模式加 5 条行进断言。
   - 边界：只在前台运行，不做语音播报、后台定位、自动打卡；未改 Java、CSP、版本号。

另一个更早的提交 `5703318` 只新增了 `.github/workflows/contests.yml` 和 `contest_scan.py`（自动赛事数据源，未接入前端，已由 `bb39829` 补上）。

## 构建与验证

Windows PowerShell，在仓库目录执行。最常用的顺序：

```powershell
cd C:\Users\xiaoz\Documents\ChatGPT\whuhome
python bundle.py                 # 从根目录模板生成 assets/home.html 与 release/WHUHome.html
node test.cjs                    # 路网 / 意图 测试（写 report.json）
node domain.test.cjs             # 赛事数据 / live 合并
node guide.test.cjs              # 行进模式纯逻辑
python scan.test.py              # 赛事扫描离线回归
node qa.cjs                      # Edge 无界面，网页版断言 + 截图（写 release/web-*.png）
node qa.cjs --native             # 模拟安卓 Campus 桥
python pages.py                  # 生成 docs/index.html（独立 localStorage 前缀）
$env:WHU_TOOLCHAIN='C:\Users\xiaoz\Documents\Codex\2026-12-17\new-chat\work\apk'
python build.py                  # 生成 APK（需 JDK / Android SDK API 35 / aapt2 等）
$env:WHU_REBUILD='1'
python deliver.py                # 源码包、离线复现、干净重建 APK、QA 与 SHA → delivery/
```

要点：

- `WHU_TOOLCHAIN` 默认是 `../apk`，本机不在这个位置，必须显式指向上面那个目录；里面是 `java/`、`sdk/android.jar`、`tools/`（aapt2、zipalign、d8、apksigner）。
- 签名文件 `home.p12`、`home.password` 在仓库目录，被 .gitignore 忽略，**不要提交**。
- 编辑一律改根目录模板（`home.html`、`home.css`、`app.js`、`map.js`、`hub.js`、`domain.js`、`guide.js`、`bundle.py` 等），改完必须重跑 `bundle.py`；`assets/home.html`、`release/WHUHome.html`、`docs/index.html` 是生成物，会被覆盖。
- `deliver.py` 的 `items` 清单决定源码包内容，新增源码文件要加进去；离线复现命令列表在同一个文件里。
- 本次全量验证结果：`bundle.py` 通过；`test.cjs`、`domain.test.cjs`、`guide.test.cjs`、`scan.test.py` 全过；`qa.cjs` 与 `qa.cjs --native` 全部断言 true（含 live detail、guide start/progress/off/replan/stop）；`python build.py` 成功；`WHU_REBUILD=1 python deliver.py` 输出 `Clean APK rebuild passed` 与 `Offline reproduction passed`。

## 数据与外部接口

- **赛事库**：`signup.json` 是随包快照——2025 年认定表 237 条，含页码、行号、原名、来源标题、链接与检索日期，28 条可确定截止日，1 条有分赛道日期（蓝桥杯）。构建时由 `bundle.py` 嵌入 `DATA.signup`。
- **自动赛事数据源**：`.github/workflows/contests.yml` 每 10 小时（cron `17 0,10 * * *`）或 `signup.json` / `contest_scan.py` / workflow 有 push 时运行 `contest_scan.py`，把 `live.json` 推送到独立分支 `contest-feed`，不污染 main。前端统一读：
  `https://raw.githubusercontent.com/wojiamao14/WHUHome/contest-feed/live.json`
  结构：`{version, at, checked, total, rows:{ "<url>": {checked, ids, nodes:[{day,kind,method,quote,url}], stale?} }}`；`kind` 取值 `报名开始 | 报名截止 | 校内截止 | 作品提交 | 延期截止`。
- **上次看到的 feed**（2026-12-20 00:11:33 +08:00）：checked 120、rows 130、total 212。分支只在远端，本地没有 `origin/contest-feed` 引用；要看内容：`git fetch origin contest-feed:contest-feed` 或直接请求上面的 URL。
- 节点是「模型辅助」启发式提取，quote 来自原网页，UI 已标注「请对照原文」。扫描器跳过 scope 含“转载”“其他高校”的链接，带 robots.txt 遵循、SSRF 防护、失败保留上一次（stale）。
- **AI 设置**：珞竞/珞娱右上角可填 HTTPS 聊天补全代理；未配置时用本地规则。测试只 mock，未连真实模型；代理地址不持久化。

## 交付物（2026-12-20 10:05 生成，与 HEAD `bcb0f81` 一致）

| 文件 | SHA-256 |
| --- | --- |
| `delivery/WHUHome-1.1.0.apk` | `b33f6f8c5176d4a00c982dc285452993d11a0c164fcf51e9341258251624503b` |
| `delivery/WHUHome.html` | `7e463273e34f60066ff2e8d44b02ed136025ebd5fa0e361997962593e75ee94a` |
| `delivery/WHUHome-Source.zip` | `0c9d142c00a0f471e2c550c49cc83a615e3c8684973c8981f6061ceb2a0dd70d` |

`delivery/` 另有 `WHUHome-QA.md`（验收与 SHA）、各页面截图、`live-check.json`（一次 feed 快照，未入 git）。`delivery/` 整个目录不入 git，需要时用 `python deliver.py` 重建。

在线 `docs/index.html` 已是本次构建（含 `contest-feed` 与 `guideStart`），2026-12-20 10:05 生成；线上已确认一致。

## 知道的问题 / 待办（按优先级）

2. **真机与实地验证**：没有连接安卓设备。真机冷启动、物理返回键、系统通知、进程回收、第三方登录与各厂商 WebView 都未验证；行进模式只用模拟 `watchPosition` 测过，未经实地 GPS 行走测试；路网入口、封路、台阶、坡度和光照均为估算。
4. **P0-PLAN 尚余的后继项**：生产采集、跨设备账号、已审核活动库、当年认定表。这些是产品方向，不是 bug。
6. 赛事 feed 的质量：启发式提取仍可能误分类或漏掉节点（已过滤缴费/指导老师类误报，`scan.test.py` 有用例），依赖真实网页结构变化；改动 `contest_scan.py` 后应重跑 `scan.test.py` 并用真实 `delivery/live-check.json` 复核。

## 注意事项

- 不提交 `home.p12` / `home.password` / `*.apk` / `delivery/`（都在 .gitignore 里）。
- `original/` 是原版快照，不要改。
- `docs/index.html` 是 Pages 入口，改完模板要 `bundle.py` 再 `pages.py`，然后一起提交 `release/WHUHome.html` 和 `docs/index.html`。
- 提交身份：本机 git 没配 user，要用 `git -c user.name=... -c user.email=... commit`；之前提交用的是 `whuhome <whuhome@local>` 或 `wojiamao14`。
- 推送前先 `git status` 确认工作树干净；推送后可用 https://wojiamao14.github.io/WHUHome/ 访问，Pages 更新要等几十秒。


2.0-dev 开发请先读 [里程碑进度](docs/WHUHOME_PROGRESS.md) 与 [验收](docs/ACCEPTANCE.md)。
