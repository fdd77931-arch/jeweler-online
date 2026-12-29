# 宝石商人 · Maison Jade

> 一间只属于你们的私人牌室。收集宝石、延揽贵族、读懂对手，在灯光与丝绒之间成为今晚最耀眼的宝石商人。

[![Live Demo](https://img.shields.io/badge/demo-online-d4ad6d)](https://jeweler-online.fdd77931-drug-safety.workers.dev)
[![License: MIT](https://img.shields.io/badge/license-MIT-2cba86.svg)](LICENSE)

一个从界面到实时服务完整重写的 **2–4 人在线宝石商人**。经典 90 张发展卡与 10 位贵族、服务端权威规则、邀请码与公开大厅、断线续局、聊天、回合计时、电脑对手，以及以原创 AI 插画、写实宝石与装饰素材和博物馆公版贵族肖像重做的竖版发展卡、方形贵族和适配手机的奢华牌桌界面，开箱即可部署到 Cloudflare。

**在线体验：** <https://jeweler-online.fdd77931-drug-safety.workers.dev>

![宝石商人 Maison Jade 首页](docs/screenshots/landing.png)

## 目录

- [游戏截图](#游戏截图)
- [已实现的功能](#已实现的功能)
- [规则实现](#规则实现)
- [技术架构](#技术架构)
- [本地运行](#本地运行)
- [测试](#测试)
- [部署到 Cloudflare](#部署到-cloudflare)
- [目录结构](#目录结构)
- [与参考项目的关系](#与参考项目的关系)
- [致谢与许可](#致谢与许可)

## 游戏截图

| 私人牌室 · 入席之前 | 牌桌 · 画作牌面与四人对局 |
| --- | --- |
| ![等待入席](docs/screenshots/waiting.png) | ![牌桌](docs/screenshots/game.png) |

| 卡牌详情与奖励拆解 | 手机牌桌 |
| --- | --- |
| ![支付方案](docs/screenshots/card-modal.png) | ![手机视图](docs/screenshots/mobile.png) |

<details>
<summary>更多截图：公开牌桌大厅、邀请码入席、牌堆卡背、桌边闲谈</summary>

![公开牌桌大厅](docs/screenshots/lobby.png)

![邀请码入席](docs/screenshots/join.png)

![秘密预留与牌堆卡背](docs/screenshots/deck-modal.png)

![桌边闲谈](docs/screenshots/chat.png)

</details>

## 已实现的功能

### 完整的 2–4 人在线对局

- **真人实时联机**：每个房间由独立的 Cloudflare Durable Object 维护权威状态，所有玩家通过 WebSocket 收到同一份牌桌快照。
- **三种入席方式**：公开牌桌会出现在大厅；私人牌桌只凭邀请链接可见；输入 5 位房间码也可直接查找。
- **房间管理**：2 / 3 / 4 人房、45 / 60 / 90 秒回合时限、公开或私人；等待时可添加电脑对手；房主可移出宾客，离开时房主身份自动移交。
- **掉线续连**：座位凭证按房间保存在浏览器中。刷新页面、暂时关掉标签页或网络波动后，凭邀请链接或「继续牌局」回到原座位；对手会实时看到离线 / 重新入场。
- **重复窗口保护**：同一座位在新窗口打开时，旧窗口会暂停并询问是否继续；不会出现两个窗口互相抢操作。
- **回合计时与自动推进**：服务端 Durable Object alarm 触发超时跳过；拿牌后超过 10 枚手牌时进入归还决策，超时会自动归还；贵族选择超时也会自动处理。
- **实时动态与聊天**：牌局日志、快捷短语、自由输入、未读提示；聊天限流并保留最近 100 条。
- **原班人马再来一局**：对局结束后由房主在结算页重开，保留座位、清空上一局状态。

### 经典规则与对局体验

- 经典 **90 张发展卡**（40 / 30 / 20 分三级牌堆）与 **10 位贵族**，每局按席位随机抽出 3–5 位，洗牌使用 Fisher–Yates。
- 完整实现：三色拿取、同色对子、库存不足时的少拿规则、黄金作为万能宝石、明牌预留与牌堆顶盲留、每回合最多 3 张留牌、永久奖励、贵族来访、10 枚宝石手牌上限、15 分终局轮、同分时按发展卡数量判定。
- **服务端校验**：买不起、轮次不对、牌已被别人拿走、留牌位已满、拿取组合不合法等情况都由规则引擎拒绝，并给出中文提示。
- **不会卡死的余额**：购买时支付的宝石和黄金会回到银行；每笔拿取、归还、预留、购买都保持银行与玩家手牌的总量守恒（有测试覆盖）。
- **电脑对手**：可随时添加补位，采用“优先购买可负担卡牌、围绕单张目标收集、必要时用预留换黄金”的贪心策略，完整对局可自动走到结算。

### 界面与可访问性

- 原创品牌视觉：墨绿丝绒、香槟金、衬线标题与写实宝石切面；首页油画式主视觉、牌桌丝绒桌布、牌堆卡背与界面装饰图标风格统一。
- **Atelier 画作牌面**：发展卡采用约 63.5 × 88 mm 的竖版比例，贵族采用方形版式；15 张发展卡使用项目专用 AI 原创插画，10 位贵族使用 The Met Open Access 的公版肖像。左上角是声望点数，右上角是永久奖励宝石，左下角是竖排圆形费用筹码，双金线细框与右下角的三枚菱形标记区分等级。
- **三款竖版卡背**：一级、二级、三级牌堆分别使用墨绿罗盘、深蓝浑天仪与酒红太阳金线卡背，牌堆数量与「秘密预留」提示随卡牌姿态重新排版。
- **清晰的牌桌信息层级**：牌桌上常驻显示「率先达到 15 声望」的获胜条件；费用数字、奖励宝石、贵族条件、银行数量与左侧宾客宝石均已放大，玩家分数与宝石分行排布，避免挤压和重叠。
- **一眼可读的宝石栏**：每位玩家按颜色直接显示「永久奖励 + 手牌」的可用宝石合计，黄金也单独显示，无需打开玩家详情；悬停可查看「永久奖励 + 手牌 = 可用总数」的拆分。
- **高区分度宝石配色**：六种宝石采用写实圆形切面图，钻石为明亮白色，缟玛瑙为深黑切面，二者在明度上直接分开；蓝、绿、红、金保持各自独立色相，便于在银行、费用区和玩家栏快速辨认。发展卡奖励圆徽使用同色切面宝石，与费用圆币区分。
- **整体字号调整**：牌桌各区块说明、宝石数量、玩家状态、牌堆、聊天栏与弹窗正文统一提高字号与对比度，桌面 1440 × 1000 下无需缩放即可阅读，手机端同样支持横向滑动与底部抽屉。
- 卡牌详情会实时拆解费用：哪些用奖励抵扣、哪些用彩色宝石支付、哪些用黄金补足；宝石不足时会明确说明差多少，并标注牌面画作的标题与来源。
- 桌面端三栏牌桌采用「宽宾客栏、主牌桌、窄动态栏」：宾客栏扩大到 392–408px，头像、宝石与分数更大；动态 / 闲谈栏收窄至 190–204px。宝石银行固定在宾客栏底部，页面无需向下滚动即可直接看到银行余量。
- 平板与手机端自动切换为横向宾客栏、可横向滑动的贵族和卡牌行、侧滑面板；桌面端的固定银行恢复为牌桌底部区域。
- 美术资源随站点打包：发展卡、宝石、卡背、首页主视觉、牌桌背景与装饰图标均为项目专用 AI 生成素材，贵族肖像为 The Met Open Access 公版作品；品牌标识、卡框与界面样式由 SVG / CSS 绘制。完整来源记录见 [`public/art/CREDITS.md`](public/art/CREDITS.md)。
- 音效由 Web Audio 合成，无外链资源；可在设置中关闭，动效偏好同样会保存。
- 完整中文规则说明、清晰的倒计时与紧急状态提示、键盘焦点样式、`prefers-reduced-motion` 与减少动效选项。
- 响应头包含 CSP、`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy` 等基础安全设置。

## 规则实现

| 项目 | 本实现 |
| --- | --- |
| 人数 | 2–4 人；至少 2 位玩家才能开始 |
| 宝石银行 | 2 / 3 / 4 人时每种彩色宝石 4 / 5 / 7 枚，黄金固定 5 枚 |
| 拿取 | 3 枚不同颜色；或该颜色库存至少 4 枚时拿 2 枚同色；银行只剩不足 3 种颜色时按规则少拿 |
| 黄金 | 只能通过预留卡牌获得；可替代任意颜色的费用，不能直接拿取 |
| 预留 | 同时最多 3 张；可从市场明牌或牌堆顶盲留；盲留牌面对对手保密 |
| 购买 | 先抵扣永久奖励，再支付彩色宝石，不足部分自动使用黄金 |
| 贵族 | 购买后满足条件即来访，+3 分；同时满足多位时由玩家选择 |
| 手牌上限 | 回合结束时最多 10 枚（含黄金）；超出需归还，超时自动归还 |
| 终局 | 有玩家达到 15 分后完成当前轮；最高分获胜；同分时发展卡更少者胜；仍相同则共享胜利 |
| 超时 | 默认 60 秒；超时跳过该回合。待归还 / 待选贵族的决策时限为 30 秒 |

> 与参考仓库 README 中“抵达 15 分立即获胜”的描述不同，本项目采用经典宝石商人的**终局轮**规则，让其他玩家保留最后一轮回应机会。这是有意为之的规则选择，规则弹窗与界面提示均保持一致。

## 技术架构

```mermaid
flowchart LR
  B[浏览器 / Vue 3 单页应用] -->|邀请码、聊天、行动 / WebSocket| W[Cloudflare Worker]
  B -->|静态资源| W
  W --> A[Workers Assets]
  W --> L[Lobby Durable Object<br/>公开牌桌索引]
  W --> R["GameRoom Durable Object × N<br/>权威房间状态、会话、计时、alarm"]
  R -->|公共房间摘要| L
  E[shared/engine.ts<br/>纯 TypeScript 规则引擎] -.被前端、Worker 与测试共用.-> B
  E -.-> R
```

- **前端**：Vue 3、Vue Router、Vite、TypeScript，手写 CSS 设计系统，无 UI 框架依赖；`lucide-vue-next` 仅用于小图标。
- **规则引擎**：`shared/engine.ts` 以纯函数方式实现全部房间与对局规则，输入旧房间状态与动作，返回新房间状态，不依赖网络或浏览器；因此可以在单元测试、Worker 和未来的其他运行时中复用。
- **服务端**：一个 Cloudflare Worker，带静态资源绑定、REST API 和 WebSocket 入口；`GameRoom` 与 `Lobby` 是两类 Durable Object：
  - `GameRoom` 用 Durable Object 存储房间、玩家凭证、聊天和日志；用 `WebSocket Hibernation` 管理实时连接；用 `alarm()` 统一驱动回合计时与电脑对手。
  - `Lobby` 使用 Durable Object 自带的 SQLite 表维护公开等待房间目录，公开牌桌开局或关闭时自动移除。
- **持久化**：房间与对局状态保存在各自的 Durable Object 中；完成的牌局保留 6 小时，等待房间无人 30 分钟后清理；Cloudflare 重启或重新部署不会丢失进行中的状态。
- **身份**：无需账号。创建或加入房间时由服务端生成随机的玩家 ID 与高熵座位令牌，按房间保存在浏览器 `localStorage`；令牌只通过 WebSocket 首帧认证，不出现在 URL 中。

## 本地运行

需要 **Node.js 22.12 或更高版本**（推荐 22 LTS / 24）。

```bash
npm install
npm run dev:all
```

打开 <http://localhost:5173>。`dev:all` 会先构建，再同时启动：

- Vite 前端开发服务器（`:5173`，支持 HMR），并把 `/api` 和 WebSocket 代理到本地 Worker；
- `wrangler dev` 本地 Worker（`:8787`），提供 REST、WebSocket 和 Durable Object 模拟。

如果只想按生产形态预览完整全栈：

```bash
npm run build
npm run preview
```

打开 <http://localhost:8787>。本地预览与线上使用同一份 Worker 代码和静态资源。

## 测试

```bash
npm test          # 48 项规则 / 房间 / 端局 / 电脑对局测试
npm run typecheck # Vue 类型检查 + Worker 类型检查
npm run build     # 类型检查并生成 dist/
```

端到端联机测试需要先生成 `dist/` 并启动一个本地预览服务，然后另开终端执行：

```bash
npm run preview   # 终端 A，http://localhost:8787
npm run e2e       # 终端 B，使用系统 Chrome
```

`e2e` 会用两个真实浏览器上下文完成：

`开设牌桌 → 邀请链接入席 → 开始对局 → 按规则拿宝石 → 购买一张牌 → 预留并领取黄金 → 实时聊天 → 刷新后自动续局`

默认查找 macOS 上的 Google Chrome。Linux / Windows 或自定义 Chrome 路径可设置 `CHROME_PATH`；测试目标地址可通过 `BASE_URL` 覆盖（也可以直接对线上地址运行）。

回合计时的集成验收会真实等待 30 秒让服务端 alarm 触发：

```bash
npm run test:timer
```

它需要 `BASE_URL` 指向一个运行中的服务（默认 <http://127.0.0.1:8787>）。

## 部署到 Cloudflare

项目使用 Cloudflare Workers + Static Assets + Durable Objects（SQLite 后端）。不需要数据库、KV、第三方 WebSocket 服务或环境变量。

```bash
npx wrangler login
npm run deploy
```

`wrangler.jsonc` 已包含两个 Durable Object 绑定：

- `GAME_ROOM` → `GameRoom`
- `LOBBY` → `Lobby`

首次部署会创建所需的 `v1` 迁移。部署完成后 Wrangler 会输出 `*.workers.dev` 地址；也可以在 Cloudflare 控制台绑定自定义域名。

> 需要支持 Durable Objects 的 Cloudflare 账号，且账号已启用 `workers.dev` 子域（或在控制台使用自定义域）。部署使用你本机的 Wrangler 登录态；仓库中不包含任何 Cloudflare 密钥。

## 目录结构

```text
jeweler-online/
├─ src/
│  ├─ views/
│  │  ├─ LandingView.vue        # 首页、公开大厅、开桌 / 入席弹窗
│  │  └─ TableView.vue          # 等待房间、牌桌、结算、侧栏与全局交互
│  ├─ components/               # 卡牌、贵族、玩家、弹窗、计时、聊天等组件
│  ├─ lib/                      # API、本地会话、WebSocket 连接、音效、提示、画作映射
│  └─ styles/base.css           # 全局设计变量与基础样式
├─ public/art/
│  ├─ cards/                    # 15 张项目专用 AI 发展卡画作（按颜色与等级排列）
│  ├─ nobles/                   # 10 张 The Met 公版贵族肖像
│  ├─ gems/round/               # 6 种圆形宝石图标（银行、费用、玩家栏）
│  ├─ gems/facet/               # 6 种切面宝石图标（发展卡奖励徽章）
│  ├─ backs/                    # 三款竖版卡背（罗盘 / 浑天仪 / 太阳）
│  ├─ backgrounds/              # 首页主视觉与牌桌背景
│  ├─ ui/                       # 皇冠、沙漏、留牌袋与卷轴图标
│  └─ CREDITS.md                # AI 素材说明与 The Met 贵族肖像来源
├─ shared/
│  ├─ engine.ts                 # 纯规则引擎
│  ├─ bot.ts                    # 电脑对手策略
│  ├─ cards.ts                  # 经典卡牌与贵族数据
│  └─ types.ts                  # 共享类型
├─ worker/index.ts              # Worker、Lobby 与 GameRoom Durable Object
├─ tests/                       # Vitest 规则、房间、终局与电脑对局测试
├─ scripts/
│  ├─ e2e.mjs                   # 双浏览器端到端验收
│  ├─ timer-check.mjs           # 服务端 alarm 计时验收
│  └─ dev.mjs                   # dev:all 启动器
├─ docs/screenshots/            # README 使用的真实界面截图
├─ wrangler.jsonc
└─ package.json
```

## 与参考项目的关系

- 玩法灵感来自 [LiusCraft/JewelerGame](https://github.com/LiusCraft/JewelerGame) 及其所实现的经典宝石商人桌游；也参考了 [BGG 上的 Splendor 规则](https://boardgamegeek.com/boardgame/148228/splendor)。
- 本项目**没有复制参考仓库的代码或素材**：原项目是 Vue 前端 + 外部 Java/Netty 后端；本仓库是独立的 Vue 3 + TypeScript 全栈实现，包含自己的界面设计、服务端规则引擎、房间服务、电脑对手和部署配置。
- 经典卡牌与贵族数值来自公开数据集 [TheGoldenChicken/splendor](https://github.com/TheGoldenChicken/splendor)，经由 [CalvinNeo/OpenBoardGame](https://github.com/CalvinNeo/OpenBoardGame) 的 `game/splendor_data.py` 可验证，完整数据保存在 [`shared/cards.ts`](shared/cards.ts)。
- 品牌名「Maison Jade / 宝石商人」、界面构图与文案均为本项目原创。官方 Splendor 参考图只用于确认竖卡、方形贵族和四角信息层级，没有把官方插画、Logo 或牌面直接用于游戏。
- 发展卡的 15 幅画作为本项目专用 AI 生成原创插画，不来自官方 Splendor 产品、规则书或第三方美术库；它们经过裁切、缩放与界面压缩，记录见 [`public/art/CREDITS.md`](public/art/CREDITS.md)。
- 宝石、卡背、首页主视觉、牌桌背景与界面装饰图标同样为本项目专用 AI 生成素材，由项目作者另行生成；不来自官方 Splendor 产品或第三方美术库，记录见 [`public/art/CREDITS.md`](public/art/CREDITS.md)。
- 贵族的 10 幅肖像来自 [The Metropolitan Museum of Art Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access)，为公版作品；在本项目中经过裁切、缩放与界面调色，完整署名与馆藏链接见 [`public/art/CREDITS.md`](public/art/CREDITS.md)。

## 致谢与许可

感谢 LiusCraft 的原始项目把这款桌游带到了线上，也感谢所有公开分享卡牌数据与规则说明的桌游社区成员。

代码以 [MIT License](LICENSE) 发布。经典桌游本身的名称与美术权利归其各自权利人所有；本项目为非官方、非商业的爱好者重制。贵族肖像的公有领域状态与使用条件见上述馆藏说明；发展卡插画为本项目专用 AI 生成素材。
