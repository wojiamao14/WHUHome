# WHUHome 交接说明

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

1. **`docs/Luoxu-P1.apk` 是旧的**：它还是 2026-12-19 21:42 的构建（SHA `1a4080d0…`），不含 live 数据源和行进模式；而 `README.md` 顶部的「下载珞序预览 APK」指向它。要么把新的 `delivery/WHUHome-1.1.0.apk` 复制过去并更新 README 链接（或改名为 `Luoxu-P2.apk` 并加进 README），要么撤掉这个下载链接。`docs/lobby.png`、`docs/solar.png`、`docs/large.png` 也还是 12-19 的旧截图（可选更新）。
2. **真机与实地验证**：没有连接安卓设备。真机冷启动、物理返回键、系统通知、进程回收、第三方登录与各厂商 WebView 都未验证；行进模式只用模拟 `watchPosition` 测过，未经实地 GPS 行走测试；路网入口、封路、台阶、坡度和光照均为估算。
3. **文档口径**：`P0-REPORT.md` 第 20 行 A09 仍写「持续跟踪与偏航重算留待 P1」，`P0-PLAN.md` 第 15 行把持续定位列在后续阶段——现在已实现（行进模式），可在下次改文档时更新这两处，避免前后矛盾。
4. **P0-PLAN 尚余的后继项**：生产采集、跨设备账号、已审核活动库、当年认定表。这些是产品方向，不是 bug。
5. `README.md` 第 12 行的验证命令顺序没列 `node guide.test.cjs`（`deliver.py` 的离线命令已列）；下次顺手补上。
6. 赛事 feed 的质量：启发式提取仍可能误分类或漏掉节点（已过滤缴费/指导老师类误报，`scan.test.py` 有用例），依赖真实网页结构变化；改动 `contest_scan.py` 后应重跑 `scan.test.py` 并用真实 `delivery/live-check.json` 复核。

## 注意事项

- 不提交 `home.p12` / `home.password` / `*.apk` / `delivery/`（都在 .gitignore 里）。
- `original/` 是原版快照，不要改。
- `docs/index.html` 是 Pages 入口，改完模板要 `bundle.py` 再 `pages.py`，然后一起提交 `release/WHUHome.html` 和 `docs/index.html`。
- 提交身份：本机 git 没配 user，要用 `git -c user.name=... -c user.email=... commit`；之前提交用的是 `whuhome <whuhome@local>` 或 `wojiamao14`。
- 推送前先 `git status` 确认工作树干净；推送后可用 https://wojiamao14.github.io/WHUHome/ 访问，Pages 更新要等几十秒。

## 给下一位的开场提示

> 项目在 `C:\Users\xiaoz\Documents\ChatGPT\whuhome`，先读 `HANDOVER.md`。main 最新是 `bcb0f81`（行进模式），已推送；`delivery/` 是 10:05 的完整构建。建议先处理 `docs/Luoxu-P1.apk` 仍是旧构建这件事，再按 HANDOVER 的待办往后做。
