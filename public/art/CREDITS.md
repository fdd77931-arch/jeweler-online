# 美术资源来源

本项目的图像美术分为三类来源：

- **项目专用 AI 素材**：15 张发展卡插画，以及宝石、卡背、背景和界面装饰图标。它们不来自任何官方 Splendor 产品、规则书或第三方美术库。
- **贵族肖像**：10 张来自 **The Metropolitan Museum of Art（纽约大都会艺术博物馆）Open Access** 的公有领域肖像。
- **品牌与界面**：Maison Jade 标识、卡框、表格、提示与动效由项目代码（SVG / CSS）绘制。

所有图像都经过裁切、缩放与转码（JPEG / WebP），以适配游戏内的竖版发展卡、方形贵族牌面和不同尺寸的界面图标。

## 发展卡

> 这些是为本项目单独生成的原创画面，不是博物馆藏品，也不是官方 Splendor 的卡牌插画。牌面只保留绘画本身，不包含生成工具的文字、Logo 或水印。

| 游戏内文件 | 场景标题 | 来源 |
| --- | --- | --- |
| `white-1.jpg` | A Quiet Atelier | AI 生成原创插画，本项目专用 |
| `white-2.jpg` | The Goldsmith's Table | AI 生成原创插画，本项目专用 |
| `white-3.jpg` | The Ivory Salon | AI 生成原创插画，本项目专用 |
| `blue-1.jpg` | A Storm-lit Harbor | AI 生成原创插画，本项目专用 |
| `blue-2.jpg` | The Blue Map Room | AI 生成原创插画，本项目专用 |
| `blue-3.jpg` | The Sapphire Ballroom | AI 生成原创插画，本项目专用 |
| `green-1.jpg` | The Forest Path | AI 生成原创插画，本项目专用 |
| `green-2.jpg` | The Harvest Field | AI 生成原创插画，本项目专用 |
| `green-3.jpg` | The Orangery | AI 生成原创插画，本项目专用 |
| `red-1.jpg` | The Candlelit Banquet | AI 生成原创插画，本项目专用 |
| `red-2.jpg` | The Ruby Kitchen | AI 生成原创插画，本项目专用 |
| `red-3.jpg` | The Ruby Feast | AI 生成原创插画，本项目专用 |
| `black-1.jpg` | The Forge | AI 生成原创插画，本项目专用 |
| `black-2.jpg` | The Onyx Laboratory | AI 生成原创插画，本项目专用 |
| `black-3.jpg` | The Night Music Room | AI 生成原创插画，本项目专用 |

## 贵族肖像

贵族牌面继续使用 The Met Open Access 的公有领域馆藏。授权说明：<https://www.metmuseum.org/about-the-met/policies-and-documents/open-access>

| 游戏内文件 | 作品 | 艺术家 | 年代 | 馆藏页面 |
| --- | --- | --- | --- | --- |
| `n01.jpg` | Portrait of a Man | German (Nuremberg) Painter | 1491 | [The Met 436480](https://www.metmuseum.org/art/collection/search/436480) |
| `n02.jpg` | Portrait of a Man | Anthony van Dyck | ca. 1618 | [The Met 436254](https://www.metmuseum.org/art/collection/search/436254) |
| `n03.jpg` | Portrait of a Man | Johannes Verspronck | 1645 | [The Met 437893](https://www.metmuseum.org/art/collection/search/437893) |
| `n04.jpg` | Portrait of a Man | Spanish (Andalusian) Painter |  | [The Met 437728](https://www.metmuseum.org/art/collection/search/437728) |
| `n05.jpg` | Portrait of a Woman | Adriaen Hanneman | ca. 1653 | [The Met 436630](https://www.metmuseum.org/art/collection/search/436630) |
| `n06.jpg` | Portrait of a Young Woman | Lorenzo di Credi (Lorenzo d'Andrea d'Oderigo) | ca. 1490–1500 | [The Met 436910](https://www.metmuseum.org/art/collection/search/436910) |
| `n07.jpg` | Portrait of a Woman | Cornelis de Vos |  | [The Met 437917](https://www.metmuseum.org/art/collection/search/437917) |
| `n08.jpg` | Study of a Young Woman | Johannes Vermeer | ca. 1665–67 | [The Met 437879](https://www.metmuseum.org/art/collection/search/437879) |
| `n09.jpg` | Portrait of a Woman | Master of the Castello Nativity | probably 1450s | [The Met 437000](https://www.metmuseum.org/art/collection/search/437000) |
| `n10.jpg` | Portrait of a Woman | Quinten Massys | ca. 1520 | [The Met 436986](https://www.metmuseum.org/art/collection/search/436986) |

## 宝石、卡背、背景与装饰图标

> 以下素材为本项目专用，由项目作者借助 AI 图像工具另行生成，不是官方 Splendor 的美术，也不是博物馆藏品。`RoundDiamonds` 压缩包与 `MerchantArt` 中的 `round/` 内容一致，二者指同一组圆形宝石。

| 目录 | 文件 | 用途 | 尺寸与格式 |
| --- | --- | --- | --- |
| `gems/round/` | `white` `blue` `green` `red` `black` `gold` | 宝石银行、玩家宝石栏、发展卡费用圆币、贵族需求、支付明细 | 256 × 256 透明 WebP |
| `gems/facet/` | `white` `blue` `green` `red` `black` `gold` | 发展卡右上角的永久奖励圆徽 | 256 × 256 透明 WebP |
| `backs/` | `compass` `sphere` `sun` | 一级、二级、三级牌堆的卡背与秘密预留弹窗 | 480 × 722 WebP |
| `backgrounds/` | `table` | 原牌桌背景（当前游戏内改用纯色底；同时作为网页封面的合成底图） | 1599 × 900 WebP |
| `backgrounds/` | `cover` | 入口页主视觉；由本项目三张发展卡（`green-3`、`white-2`、`blue-3`）、宝石与 `table` 背景排版制作 | 1600 × 1000 WebP |
| `backgrounds/` | `hero` | 海港露台主视觉（当前首页未使用，文件保留） | 1599 × 900 WebP |
| `ui/` | `scroll` | 牌桌右上角的玩法规则按钮图标 | 256 × 256 透明 WebP |
| `ui/` | `crown` `hourglass` `pouch` | 当前界面未使用，文件保留备用 | 256 × 256 透明 WebP |

原始 PNG 为 512 × 512（宝石）、627 × 627（界面图标）及 1672 × 941（背景）。转码时对透明图标按可见区域裁边、保留约 3% 透明留白，再等比缩小；卡背与背景保留完整构图，不做内容改动。
