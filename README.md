# surge-scripts

Surge 首页信息面板与定时通知模块集合，包含独立 `.sgmodule` 与配套脚本。公开仓库不包含任何个人隐私数据、手机号、密码、密钥、证书或真实订阅链接。

## 目录结构

```text
.
├── README.md
├── config/
│   └── Surge-merged.conf
├── china-mobile-hark/
│   ├── china-mobile-hark-surge.sgmodule
│   └── china-mobile-hark-surge.js
├── holiday-countdown/
│   ├── holiday-countdown-surge.sgmodule
│   └── holiday-countdown-surge.js
├── oil-widget/
│   ├── oil-widget-surge.sgmodule
│   └── oil-widget-surge.js
├── sub-traffic-hark-v2/
│   ├── sub-traffic-hark-v2-surge.sgmodule
│   └── sub-traffic-hark-v2-surge.js
└── wsgg-hark/
    ├── wsgg-hark-surge.sgmodule
    ├── wsgg-hark-surge.js
    └── wsgg-provinces.json
```

---

## 模块一览与上游仓库

| 模块目录 | 功能概述 | 上游仓库 | `.sgmodule` Raw 安装链接 |
| --- | --- | --- | --- |
| `china-mobile-hark/` | 中国移动话费/流量/语音仪表盘、登录与 Cookie 捕获、12 小时保活、低余额/每周日通知 | [zhaohantao1360-hash/Hark](https://github.com/zhaohantao1360-hash/Hark)（`china-mobile-hark-dash.yaml`） | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.sgmodule` |
| `sub-traffic-hark-v2/` | 最多 4 个代理订阅流量监控面板、今日已用与重置/到期倒计时、每日 20:00 简洁汇总通知 | [zhaohantao1360-hash/Hark](https://github.com/zhaohantao1360-hash/Hark)（`sub-traffic-hark-v2.yaml`） | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.sgmodule` |
| `wsgg-hark/` | 网上国网电费余额、昨日/本月/上月用电与 31 省阶梯电价面板、定时静默刷新与可选余额通知 | [idodo777/Me](https://github.com/idodo777/Me)（`wsgg/wsgg.yaml`；协议参考 [stevenjoezhang/hass-state-grid](https://github.com/stevenjoezhang/hass-state-grid)） | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.sgmodule` |
| `oil-widget/` | 全国各省市 92/95/98/0# 实时油价面板、3 天内调价提醒（去重）、每周日 20:00 简洁周报 | [IBL3ND/module](https://github.com/IBL3ND/module)（`Oil_Widget.yaml`） | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.sgmodule` |
| `holiday-countdown/` | 公历节日、24 节气与传统节日倒计时面板（纯本地零流量）、每晚 19:30 节前提醒 | [IBL3ND/module](https://github.com/IBL3ND/module)（`Holiday_Countdown.yaml`） | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.sgmodule` |

---

## 添加模块

本仓库统一通过独立的 `.sgmodule` 模块安装。每个模块可单独启用和编辑参数；不要重复安装同一个模块，以免出现重复面板或通知。

### 方式一：直接安装 `.sgmodule` 模块

1. **复制安装链接**：在上方模块一览中找到需要的模块，复制对应的 Raw 链接。
2. **导入模块**：
   - **Surge iOS**：打开 Surge → **设置**（或配置页中的 **模块**）→ **模块** → 右上角 **安装新模块** → 粘贴 Raw 链接并确认。
   - **Surge Mac**：打开 Surge → **模块（Modules）** → **安装新模块（Install New Module...）** → 粘贴 Raw 链接并确认。
3. **开启并编辑参数**：在模块列表启用模块，点模块右侧的信息/编辑按钮进入 **模块参数（Arguments）**，按下方该模块的说明填写并保存。
4. **更新外部资源**：打开 **外部资源** 页面并点 **更新**，确保模块配套脚本已下载。
5. **查看面板**：回到 Surge 首页/概览查看新增的 `[Panel]` 卡片；点卡片可手动刷新。

## 各模块参数编辑

以下参数名称对应 Surge 模块编辑页面中显示的中文名称。只需编辑实际要用的字段；未特别说明的可选字段保持默认或留空即可。

### 1. 中国移动仪表盘与通知（`china-mobile-hark/`）

在 Surge 中打开 **中国移动** 模块的参数编辑页：

| 参数 | 填写说明 |
| --- | --- |
| 手机号 | 填写 11 位中国移动手机号，首次使用必填。 |
| 自动抓包 | `true` 时打开中国移动 App 自动更新登录信息；默认 `true`。 |
| 每次抓包通知 | `true` 时每次捕获登录信息都通知；默认 `false`，仅首次捕获或会话恢复时提示。 |
| 显示已用流量 | `true` 显示已用流量，`false` 显示剩余流量；默认 `false`。 |
| 面板标题 | 设置首页面板标题；默认「中国移动」。 |
| 调试模式 | `true` 时在面板显示调试信息；默认 `false`。 |

首次使用时，在手机上完成 Surge MITM 与证书设置，再打开中国移动 App 登录一次以捕获会话。

### 2. 多订阅流量监控（`sub-traffic-hark-v2/`）

在 Surge 中打开 **订阅流量** 模块的参数编辑页。填写订阅 1；订阅 2 至订阅 4 均为可选，可按需配置：

| 参数 | 填写说明 |
| --- | --- |
| 订阅1地址 至 订阅4地址 | 对应订阅的完整 `http://` 或 `https://` 链接；至少填写订阅1地址。 |
| 订阅1名称 至 订阅4名称 | 面板显示名称；留空时使用「订阅 1」至「订阅 4」。 |
| 订阅1重置日 至 订阅4重置日 | 填每月流量重置日期 `1`–`31`；留空则不显示重置倒计时。 |
| 订阅1总量GB 至 订阅4总量GB | 仅当订阅接口只返回剩余流量、没有总量时用于估算；一般留空即可。 |
| 面板标题 | 设置面板与汇总通知标题；默认「订阅流量」。 |
| 自定义UA | 自定义获取订阅时使用的 User-Agent；留空会自动尝试常见客户端标识。 |

### 3. 网上国网电费面板（`wsgg-hark/`）

在 Surge 中打开 **网上国网** 模块的参数编辑页：

| 参数 | 填写说明 |
| --- | --- |
| 国网手机号 | 网上国网 App 登录手机号，必填。 |
| 国网密码 | 网上国网 App 登录密码，必填；按原样填写，不要做 URL 编码。 |
| 短信验证码 | 仅首次新设备登录要求验证时填写 6 位验证码，平时留空。 |
| 户号 | 多户号时填写完整户号、户号尾号，或 `#2` 表示第 2 个户号；留空显示第 1 个户号。 |
| 省份 | 填电力账户所在省份；默认「北京」。 |
| 请求策略 | 默认 `DIRECT`，通常无需修改。 |
| 取数通道 | `auto`（默认，优先 App 通道，受限时切网页）、`app`（仅 App）或 `web`（仅网页）。 |
| 刷新间隔小时 | 设置缓存刷新间隔，默认 6 小时；可按需设为 `6`、`12` 或 `24`。 |
| 面板标题 | 设置面板与通知标题；默认「网上国网」。 |
| 异常提醒 | 定时刷新遇到短信验证或登录信息错误时是否通知；默认 `true`。 |

### 4. 全国实时油价面板与通知（`oil-widget/`）

在 Surge 中打开 **油价** 模块的参数编辑页：

| 参数 | 填写说明 |
| --- | --- |
| 城市或省份 | 填要查询的位置，例如「广东-深圳」「四川成都」「北京」或「海口」；默认「海口」。 |
| 调价提醒 | 是否开启调价提醒；仅在距调价 3 天内且预测变化达到每吨 50 元时提醒；默认 `true`。 |
| 请求策略 | 国内油价站点请求策略；默认 `DIRECT`，通常无需修改。 |
| 面板标题 | 自定义面板与周通知标题；留空时自动使用城市名。 |
| 失败提醒 | 周通知获取油价失败时是否发送提示；默认 `true`。 |

### 5. 节日倒计时（`holiday-countdown/`）

在 Surge 中打开 **节日倒计时** 模块的参数编辑页：

| 参数 | 填写说明 |
| --- | --- |
| 显示公历节日 | 是否显示并提醒元旦、劳动节、国庆节等公历节日；默认 `true`。 |
| 显示24节气 | 是否显示并提醒二十四节气；默认 `true`。 |
| 显示传统节日 | 是否显示并提醒春节、端午、中秋以及母亲节、父亲节等；默认 `true`。 |
| 面板标题 | 设置首页面板标题；默认「节日倒计时」。 |
