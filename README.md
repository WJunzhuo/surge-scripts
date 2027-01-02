# surge-scripts

Surge 首页面板与通知模块合集，提供独立 `.sgmodule` 模块及其中文参数说明。

## 模块与脚本目录

```text
.
├── README.md
├── checkin-summary/
│   └── checkin-summary-surge.js (旧版独立脚本)
├── china-mobile-hark/
│   ├── china-mobile-hark-surge.sgmodule
│   └── china-mobile-hark-surge.js
├── daily-checkin/
│   ├── daily-checkin-surge.sgmodule
│   ├── pinduoduo-surge.js
│   ├── sgcc-surge.js
│   ├── smzdm-surge.js
│   └── checkin-summary-surge.js
├── holiday-countdown/
│   ├── holiday-countdown-surge.sgmodule
│   └── holiday-countdown-surge.js
├── memory-usage/
│   ├── memory-usage-surge.sgmodule
│   └── memory-usage-surge.js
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

## 导入仓库中的主配置

如需在 Surge 中导入仓库现有主配置，可点击[在 Surge 中导入主配置](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fconfig%2FSurge-merged.conf)。

## 模块一览

| 模块目录 | 功能概述 | 安装 |
| --- | --- | --- |
| `china-mobile-hark/` | 中国移动话费、流量与语音面板，自动抓包和 12 小时保活；欠费或余额低于自设上限时每日提醒，点击提醒直接唤起支付宝充值小程序；达到上限后每周日通知（默认上限 20 元） | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fchina-mobile-hark%2Fchina-mobile-hark-surge.sgmodule) |
| `sub-traffic-hark-v2/` | 最多 4 个代理订阅的剩余流量、已用流量和重置/到期倒计时面板，每日汇总通知 | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fsub-traffic-hark-v2%2Fsub-traffic-hark-v2-surge.sgmodule) |
| `wsgg-hark/` | 网上国网电费余额、用电量与阶梯电价面板；余额偏低提醒可点击直接唤起支付宝网上国网小程序，默认上限 20 元 | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fwsgg-hark%2Fwsgg-hark-surge.sgmodule) |
| `oil-widget/` | 全国各省市 92/95/98 号汽油与 0 号柴油价格面板、调价提醒和每周简报 | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Foil-widget%2Foil-widget-surge.sgmodule) |
| `holiday-countdown/` | 公历节日、24 节气与传统节日倒计时面板，以及节前提醒 | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fholiday-countdown%2Fholiday-countdown-surge.sgmodule) |
| `memory-usage/` | 仅显示 Surge 引擎当前物理内存占用（需 Surge iOS 5.22.0 或以上） | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fmemory-usage%2Fmemory-usage-surge.sgmodule) |
| `daily-checkin/` | 一个模块管理拼多多、网上国网、什么值得买签到；默认依次 07:00、07:01、07:02，07:03 推送一条合并通知 | [点击跳转安装](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fdaily-checkin%2Fdaily-checkin-surge.sgmodule) |

---

## 添加模块

本仓库统一通过独立的 `.sgmodule` 模块安装。每个模块可单独启用和编辑参数；不要重复安装同一个模块，以免出现重复面板或通知。

### 方式一：点击跳转安装 `.sgmodule` 模块

1. 在上方模块一览中找到需要的模块，点击对应的 **点击跳转安装**。
2. 在 Surge 中确认安装模块。
3. 在模块列表启用模块，点击模块右侧的信息/编辑按钮进入 **模块参数（Arguments）**，按下方该模块的说明填写并保存。
4. 打开 **外部资源** 页面并点击 **更新**，确保模块配套脚本已下载。
5. 回到 Surge 首页/概览查看新增的 `[Panel]` 卡片；点击卡片可手动刷新。

## 各模块参数编辑

以下参数在 Surge 模块编辑页中按字段 ID 配置。新增的通知、计划和刷新字段现使用简洁中文 ID；既有字段 ID、所有默认值和参数含义均保持不变。只需编辑实际要用的字段；未特别说明的可选字段保持默认或留空即可。

通知计划参数使用 Surge 五段 Cron 表达式，字段顺序为“分 时 日 月 星期”。例如 `0 20 * * *` 表示每天 20:00，`0 20 * * 0` 表示每周日 20:00；每个模块的默认值保留原通知时刻。Cron 按 Surge/设备实际调度时区执行，模块本身没有单独设置时区；需要北京时间时，请确认设备时区为北京时间。

### 1. 中国移动仪表盘与通知（`china-mobile-hark/`）

在 Surge 中打开 **中国移动** 模块的参数编辑页。余额通知默认开启：每天 20:00，欠费或余额低于「余额提醒上限」时提醒充值，点击欠费或余额偏低通知会直接唤起支付宝充值小程序；达到或超过上限时仅在每周日 20:00 推送简洁余额（不带跳转）。余额通知计划可编辑，低余额每日提醒与每周余额概况共用同一时间参数。保活默认每天 08:00、20:00，可分别编辑两次计划；会话过期提醒可单独关闭。默认上限为 20 元。

| 参数 | 填写说明 |
| --- | --- |
| 手机号 | 填写 11 位中国移动手机号，首次使用必填。 |
| 自动抓包 | `true` 时打开中国移动 App 自动更新登录信息；默认 `true`。 |
| 每次抓包通知 | `true` 时每次捕获登录信息都通知；默认 `false`，仅首次捕获或会话恢复时提示。 |
| 显示已用流量 | `true` 显示已用流量，`false` 显示剩余流量；默认 `false`。 |
| 面板标题 | 设置首页面板标题；默认「中国移动」。 |
| 调试模式 | `true` 时在面板显示调试信息；默认 `false`。 |
| 余额通知开关 | 是否启用话费余额通知；`true` 开启，`false` 关闭；默认 `true`。 |
| 余额提醒上限 | 填写金额（元）。低于此金额每天提醒，达到或高于此金额每周日通知；默认 `20`。 |
| 保活过期提醒开关 | 是否通知连续 3 次检测到会话过期；关闭后保活查询仍照常运行；默认 `true`。 |
| 早间保活时间 | 早间保活及过期状态检查的五段 Cron 表达式；默认 `0 8 * * *`（每天 08:00）。 |
| 晚间保活时间 | 晚间保活及过期状态检查的五段 Cron 表达式；默认 `0 20 * * *`（每天 20:00）。 |
| 余额通知时间 | 欠费、低余额及每周余额概况的五段 Cron 表达式；默认 `0 20 * * *`（每天 20:00）。 |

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
| 每日汇总通知开关 | 是否启用每日订阅汇总通知；关闭后不抓取订阅、不发送通知；默认 `true`。 |
| 每日汇总通知时间 | 汇总通知的五段 Cron 表达式；默认 `0 20 * * *`（每天 20:00）。 |

### 3. 网上国网电费面板与余额通知（`wsgg-hark/`）

在 Surge 中打开 **网上国网** 模块的参数编辑页。余额通知默认开启：每天 20:00，欠费或余额低于「余额提醒上限」时提醒充值，点击欠费或余额偏低通知会直接唤起支付宝网上国网小程序；达到或超过上限时仅在每周日 20:00 推送简洁余额（不带跳转）。默认上限为 20 元。默认只显示主户号；填写第二户号并开启「显示第二户号」后，面板会追加显示第二户号的余额、用电量和电价信息。

| 参数 | 填写说明 |
| --- | --- |
| 国网手机号 | 网上国网 App 登录手机号，必填。 |
| 国网密码 | 网上国网 App 登录密码，必填；按原样填写，不要做 URL 编码。 |
| 短信验证码 | 仅首次新设备登录要求验证时填写 6 位验证码，平时留空。 |
| 户号 | 多户号时填写完整户号、户号尾号，或 `#2` 表示第 2 个户号；留空显示第 1 个户号。 |
| 第二户号 | 可选填写另一个完整户号、尾号，或 `#2` 表示第 2 个户号；留空时不指定第二户号。 |
| 显示第二户号 | `true` 时在面板追加显示第二户号；默认 `false`，需同时填写「第二户号」。 |
| 省份 | 填电力账户所在省份；默认「北京」。 |
| 请求策略 | 默认 `DIRECT`，通常无需修改。 |
| 取数通道 | `auto`（默认，优先 App 通道，受限时切网页）、`app`（仅 App）或 `web`（仅网页）。 |
| 刷新间隔小时 | 设置缓存刷新间隔，默认 6 小时；可按需设为 `6`、`12` 或 `24`。 |
| 面板标题 | 设置面板与通知标题；默认「网上国网」。 |
| 异常提醒 | 定时刷新遇到短信验证或登录信息错误时是否通知；默认 `true`。 |
| 余额通知开关 | 是否启用电费余额通知；`true` 开启，`false` 关闭；默认 `true`。 |
| 余额提醒上限 | 填写金额（元）。低于此金额每天提醒，点击欠费或余额偏低通知直接唤起支付宝网上国网小程序；达到或高于此金额每周日通知；默认 `20`。 |
| 异常刷新计划 | 定时刷新与相关异常提醒的五段 Cron 表达式；默认 `17 */6 * * *`（每 6 小时的第 17 分钟）。 |
| 余额通知计划 | 欠费、低余额及每周余额通知共用的五段 Cron 表达式；默认 `0 20 * * *`（每天 20:00，正常余额分支仍只在周日发送）。 |

### 4. 全国实时油价面板与通知（`oil-widget/`）

在 Surge 中打开 **油价** 模块的参数编辑页：

| 参数 | 填写说明 |
| --- | --- |
| 城市或省份 | 填要查询的位置，例如「广东-深圳」「四川成都」「北京」或「海口」；默认「海口」。 |
| 调价提醒 | 是否开启调价提醒；仅在距调价 3 天内且预测变化达到每吨 50 元时提醒；默认 `true`。 |
| 调价提醒时间 | 每日调价检查的五段 Cron 表达式；默认 `30 9 * * *`（每天 09:30）。 |
| 请求策略 | 国内油价站点请求策略；默认 `DIRECT`，通常无需修改。 |
| 面板标题 | 自定义面板与周通知标题；留空时自动使用城市名。 |
| 失败提醒 | 已启用的油价任务取数失败时是否发送提示；默认 `true`。 |
| 每周油价通知开关 | 是否发送周度 92/95 号油价通知；默认 `true`。 |
| 每周油价通知时间 | 每周油价通知的五段 Cron 表达式；默认 `0 20 * * 0`（每周日 20:00）。 |
| 面板自动刷新间隔秒 | 面板自动刷新并检查调价提醒的间隔秒数；默认 `21600`（6 小时）。 |

### 5. 节日倒计时（`holiday-countdown/`）

在 Surge 中打开 **节日倒计时** 模块的参数编辑页：

| 参数 | 填写说明 |
| --- | --- |
| 显示公历节日 | 是否显示并提醒元旦、劳动节、国庆节等公历节日；默认 `true`。 |
| 显示24节气 | 是否显示并提醒二十四节气；默认 `true`。 |
| 显示传统节日 | 是否显示并提醒春节、端午、中秋以及母亲节、父亲节等；默认 `true`。 |
| 面板标题 | 设置首页面板标题；默认「节日倒计时」。 |
| 节日前夕提醒开关 | 是否启用节日前夕通知；关闭后面板仍正常显示；默认 `true`。 |
| 节日前夕提醒时间 | 节日前夕检查的五段 Cron 表达式；默认 `30 19 * * *`（每天 19:30）。 |

### 6. Surge 内存占用（`memory-usage/`）

在 Surge 中打开 **Surge 内存占用** 模块的参数编辑页。面板仅显示内存占用；需 Surge iOS 5.22.0 或以上，并通过 Surge 本机 HTTP API 读取指标。

| 参数 | 填写说明 |
| --- | --- |
| 接口地址 | Surge 本机 HTTP API 地址，默认 `http://127.0.0.1:6171`；若 HTTP API 只监听其他地址或端口，填写 Surge 中配置的本机 API 地址。 |
| 接口密钥 | Surge HTTP API 密钥，必填；仅用于向上方填写的本机 API 地址读取内存指标。 |



### 7. 每日签到合并模块（`daily-checkin/`）

一个 `.sgmodule` 同时管理拼多多、网上国网、什么值得买和签到汇总。默认按北京时间依次在 07:00、07:01、07:02 运行三项签到，07:03 推送一条简洁汇总。请将设备时区设为北京时间；如果旧版单独签到脚本仍处于启用状态，请关闭它们，避免重复执行。

| 参数 | 填写说明 |
| --- | --- |
| `pdd_enabled` / `pdd_schedule` | 拼多多签到开关及五段 Cron 时间；默认 `true`、`0 7 * * *`。开关关闭时也停止该 App 的 Cookie 捕获。 |
| `sgcc_enabled` / `sgcc_schedule` | 网上国网签到开关及五段 Cron 时间；默认 `true`、`1 7 * * *`。 |
| `smzdm_enabled` / `smzdm_schedule` | 什么值得买签到开关及五段 Cron 时间；默认 `true`、`2 7 * * *`。开关关闭时也停止该 App 的 Cookie 捕获。 |
| `summary_enabled` / `summary_schedule` | 合并通知开关及五段 Cron 时间；默认 `true`、`3 7 * * *`。建议保持在三项签到之后。 |
| `phone` / `password` | 网上国网登录手机号与密码，只在本机模块参数中填写。 |
| `sms` | 网上国网首次新设备登录要求的短信验证码；平时留空。 |
| `sgcc_client_priv` / `sgcc_check_key` | 网上国网上游脚本的协议常量。为避免将密钥放入公开仓库，默认留空；首次使用时在上游 SGCC 脚本中找到同名常量，只填入本机模块参数。 |
| `smzdm_sign_key` | 什么值得买上游脚本的签名常量。默认留空；首次使用时在上游 SMZDM 脚本中找到 `SIGN_KEY`，只填入本机模块参数。 |
| `sgcc_debug` | 网上国网调试模式；默认 `false`。 |

上游脚本来源：拼多多（https://raw.githubusercontent.com/MaYIHEI/paperclip/refs/heads/main/app/pinduoduo/pinduoduo.js）、网上国网（https://raw.githubusercontent.com/MaYIHEI/paperclip/refs/heads/main/app/sgcc/sgcc.js）、什么值得买（https://raw.githubusercontent.com/MaYIHEI/paperclip/refs/heads/main/app/smzdm/smzdm.js）。账号、密码、Cookie 和协议常量均不写入仓库。
