# surge-scripts

Surge 面板与通知模块合集，模块和脚本均为上游仓库转换而来！

## 模块一览与上游仓库

| 模块目录 | 功能概述 | 上游仓库 | `.sgmodule` 安装链接 |
| --- | --- | --- | --- |
| `china-mobile-hark/` | 中国移动话费/流量/语音面板、保活、低余额提醒 | [zhaohantao1360-hash/Hark](https://github.com/zhaohantao1360-hash/Hark)（`china-mobile-hark-dash.yaml`） | [点击安装到 Surge](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fchina-mobile-hark%2Fchina-mobile-hark-surge.sgmodule) · [Raw](https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.sgmodule) |
| `sub-traffic-hark-v2/` | 最多 4 个订阅流量监控、每日汇总通知 | [zhaohantao1360-hash/Hark](https://github.com/zhaohantao1360-hash/Hark)（`sub-traffic-hark-v2.yaml`） | [点击安装到 Surge](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fsub-traffic-hark-v2%2Fsub-traffic-hark-v2-surge.sgmodule) · [Raw](https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.sgmodule) |
| `wsgg-hark/` | 网上国网电费余额、用电量、阶梯电价面板 | [idodo777/Me](https://github.com/idodo777/Me)（`wsgg/wsgg.yaml`；协议参考 [stevenjoezhang/hass-state-grid](https://github.com/stevenjoezhang/hass-state-grid)） | [点击安装到 Surge](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fwsgg-hark%2Fwsgg-hark-surge.sgmodule) · [Raw](https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.sgmodule) |
| `oil-widget/` | 各省市 92/95/98/0# 油价、调价提醒 | [IBL3ND/module](https://github.com/IBL3ND/module)（`Oil_Widget.yaml`） | [点击安装到 Surge](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Foil-widget%2Foil-widget-surge.sgmodule) · [Raw](https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.sgmodule) |
| `holiday-countdown/` | 节日/节气倒计时（纯本地）、节前提醒 | [IBL3ND/module](https://github.com/IBL3ND/module)（`Holiday_Countdown.yaml`） | [点击安装到 Surge](https://WJunzhuo.github.io/surge-scripts/install.html?url=https%3A%2F%2Fraw.githubusercontent.com%2FWJunzhuo%2Fsurge-scripts%2Fmain%2Fholiday-countdown%2Fholiday-countdown-surge.sgmodule) · [Raw](https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.sgmodule) |

脱敏主配置模板：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/config/Surge-merged.conf`

## 两种添加方式

你可以任选其一，**不要**同时在模块和主配置文件 `.conf` 里重复添加同一个模块，否则会产生重复面板和重复推送。

### 方式一：直接安装 `.sgmodule` 模块（推荐新手）

在上表点击「点击安装到 Surge」，经跳转页打开 Surge 安装（若未跳转，复制 Raw 链接到 Surge → 模块 → 安装新模块 粘贴） → 开启模块 → 填参数（手机号/订阅链接/省份等，开关填 `true`/`false`）→ 外部资源点更新 → 首页看面板，点击卡片可手动刷新。

### 方式二：直接在主配置文件 `.conf` 中配合脚本添加

适合统一维护 `.conf` 或自定义定时/策略的用户。填写前先看 3 条通用规则：

1. **参数分隔符不要混用**：
   - `china-mobile-hark` **只能用 `&`** 分隔，并且脚本会对参数值做 URL 解码。
   - `sub-traffic-hark-v2` **只能用 `#@#`** 分隔，以便安全传递带 `&`、`=`、`%` 的订阅链接。
   - `wsgg-hark`、`oil-widget`、`holiday-countdown` **优先使用 `#@#`** 分隔（没有 `#@#` 时才回退 `&`）；传入含特殊字符的密码时**必须用 `#@#`**，且不要对密码做 URL 编码。
2. **引号写法**：在 `.conf` 中把整段 `argument` 用英文双引号包起来（`argument="..."`），**单个参数值外侧不要再额外加引号**。
3. **主配置 `[MITM]` 不要写 `%APPEND%`**：`%APPEND%` 只是 `.sgmodule` 用来向现有配置追加域名的语法；直接写进主配置文件 `.conf` 的 `[MITM] hostname = ...` 时**绝对不要带 `%APPEND%`**，否则会导致域名解析失效。如果已有其他域名，直接用英文逗号追加到同一行末尾即可。

## 各模块配合使用与 `.conf` 示例

请将示例中的 `<...>` 占位符替换为你的真实值。各模块具体参数说明见对应 `.sgmodule` 文件内的 `#!arguments-desc`。

### 1. 中国移动仪表盘与通知（`china-mobile-hark/`）

- **上游仓库**：[zhaohantao1360-hash/Hark](https://github.com/zhaohantao1360-hash/Hark)（`china-mobile-hark-dash.yaml` / `china-mobile-hark-dash.js`，已移除原版远程诊断上报）
- **分隔符**：仅 `&`
- **默认定时**：保活 `0 8,20 * * *`；通知 `0 20 * * *`（欠费或 `<20` 元每天提醒充值，`>=20` 元每周日推送简洁余额）

```ini
[Panel]
中国移动仪表盘 = title=中国移动,content=等待首次刷新（点击手动更新）,script-name=中国移动面板-Hark,update-interval=86400

[Script]
中国移动面板-Hark = type=generic,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.js,timeout=20,argument="mode=panel&phone=<你的手机号>&show_used_flow=false&title=中国移动&debug=false"
中国移动保活-Hark = type=cron,cronexp="0 8,20 * * *",wake-system=true,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.js,timeout=30,argument="mode=keepalive&phone=<你的手机号>&show_used_flow=false&debug=false"
中国移动通知-Hark = type=cron,cronexp="0 20 * * *",wake-system=true,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.js,timeout=30,argument="mode=notify&phone=<你的手机号>&show_used_flow=false&title=中国移动&debug=false"
中国移动登录捕获-Hark = type=http-request,pattern=(?i)^https?:\/\/(client\.app\.coc\.10086\.cn(:\d+)?\/biz-orange\/[a-z]{2}\/[^?]*(autoLogin|refreshSession)|10086\.online-cmcc\.cn(:\d+)?[^?]*(autoLogin|refreshSession|\/login)),script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.js,requires-body=true,max-size=1048576,timeout=15,argument="mode=capture-request&capture=true&capture_notify=false&phone=<你的手机号>&debug=false"
中国移动Cookie捕获-Hark = type=http-response,pattern=(?i)^https?:\/\/(client\.app\.coc\.10086\.cn(:\d+)?\/biz-orange\/[a-z]{2}\/[^?]*(autoLogin|refreshSession)|10086\.online-cmcc\.cn(:\d+)?[^?]*(autoLogin|refreshSession|\/login)),script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.js,requires-body=false,timeout=10,argument="mode=capture-response&capture=true&capture_notify=false&debug=false"

[MITM]
# 重要：主配置文件中不要写 %APPEND%！若已有其他域名，用英文逗号接在后面
hostname = client.app.coc.10086.cn, 10086.online-cmcc.cn
```

> 首次使用：开启 Surge 的 MITM 并安装、信任 Surge CA 证书 → 填入 11 位手机号 → 打开「中国移动」App 用短信验证码登录一次即可自动捕获会话。

### 2. 多订阅流量监控（`sub-traffic-hark-v2/`）

- **上游仓库**：[zhaohantao1360-hash/Hark](https://github.com/zhaohantao1360-hash/Hark)（`sub-traffic-hark-v2.yaml` / `sub-traffic-hark-v2.js`）
- **分隔符**：仅 `#@#`
- **默认定时**：面板每 2 小时刷新；通知每天 `20:00`（`0 20 * * *`）推送简洁剩余流量汇总

```ini
[Panel]
SubTrafficHark = title="订阅流量",content="点刷新读取订阅流量",style=info,script-name=SubTrafficHark,update-interval=7200

[Script]
SubTrafficHark = type=generic,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.js,argument="SUB1_URL=<订阅链接1>#@#SUB1_NAME=订阅A#@#SUB1_RESET_DAY=1#@#SUB1_TOTAL_GB=#@#SUB2_URL=<订阅链接2>#@#SUB2_NAME=订阅B#@#SUB2_RESET_DAY=15#@#SUB2_TOTAL_GB=#@#WIDGET_TITLE=订阅流量#@#SUBSCRIPTION_USER_AGENT=#@#MODE=panel"
SubTrafficNotify = type=cron,cronexp="0 20 * * *",wake-system=true,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.js,argument="SUB1_URL=<订阅链接1>#@#SUB1_NAME=订阅A#@#SUB1_RESET_DAY=1#@#SUB1_TOTAL_GB=#@#SUB2_URL=<订阅链接2>#@#SUB2_NAME=订阅B#@#SUB2_RESET_DAY=15#@#SUB2_TOTAL_GB=#@#WIDGET_TITLE=订阅流量#@#SUBSCRIPTION_USER_AGENT=#@#MODE=notify"
```

### 3. 网上国网电费面板与通知（`wsgg-hark/`）

- **上游仓库**：[idodo777/Me](https://github.com/idodo777/Me)（`wsgg/wsgg.yaml` / `wsgg/wsgg.js` / `wsgg/provinces.json`，已移除原版远程诊断上报）；底层协议与设备令牌算法参考 [stevenjoezhang/hass-state-grid](https://github.com/stevenjoezhang/hass-state-grid)
- **分隔符**：推荐 `#@#`（密码原样填入，勿做 URL 编码）
- **默认定时**：后台刷新 `17 */6 * * *`；通知 `0 20 * * *`（欠费或 `<20` 元每天提醒充值，`>=20` 元每周日推送简洁电费余额）

```ini
[Panel]
WsggHark = title="网上国网",content="等待首次刷新（点击手动更新）",style=info,script-name=WsggHarkPanel,update-interval=21600

[Script]
WsggHarkPanel = type=generic,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.js,argument="SGCC_USERNAME=<你的手机号>#@#SGCC_PASSWORD=<你的密码>#@#SGCC_SMS=#@#SGCC_ACCOUNT=<户号或尾号>#@#SGCC_REGION=<省份>#@#SGCC_POLICY=DIRECT#@#SGCC_CHANNEL=auto#@#SGCC_REFRESH=24#@#WIDGET_TITLE=网上国网#@#NOTIFY_ON_ERROR=true#@#MODE=panel"
WsggHarkRefresh = type=cron,cronexp="17 */6 * * *",wake-system=false,timeout=90,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.js,argument="SGCC_USERNAME=<你的手机号>#@#SGCC_PASSWORD=<你的密码>#@#SGCC_SMS=#@#SGCC_ACCOUNT=<户号或尾号>#@#SGCC_REGION=<省份>#@#SGCC_POLICY=DIRECT#@#SGCC_CHANNEL=auto#@#SGCC_REFRESH=24#@#WIDGET_TITLE=网上国网#@#NOTIFY_ON_ERROR=true#@#MODE=refresh"
WsggHarkNotify = type=cron,cronexp="0 20 * * *",wake-system=true,timeout=60,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.js,argument="SGCC_USERNAME=<你的手机号>#@#SGCC_PASSWORD=<你的密码>#@#SGCC_SMS=#@#SGCC_ACCOUNT=<户号或尾号>#@#SGCC_REGION=<省份>#@#SGCC_POLICY=DIRECT#@#SGCC_CHANNEL=auto#@#SGCC_REFRESH=24#@#WIDGET_TITLE=网上国网#@#NOTIFY_ON_ERROR=true#@#MODE=notify"
```

### 4. 全国实时油价面板与通知（`oil-widget/`）

- **上游仓库**：[IBL3ND/module](https://github.com/IBL3ND/module)（`Oil_Widget.yaml` / `Oil_Widget.JS`）
- **分隔符**：推荐 `#@#`
- **默认定时**：面板每 6 小时刷新；调价检查每天 `09:30`（`30 9 * * *`，仅距调价 3 天内且达 50 元/吨门槛时推送）；周报每周日 `20:00`（`0 20 * * 0`）推送简洁 `92#` / `95#` 油价

```ini
[Panel]
OilPrice = title="油价",content="点击刷新获取油价",style=info,script-name=OilPricePanel,update-interval=21600

[Script]
OilPricePanel = type=generic,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.js,argument="OIL_REGION=<省份城市>#@#OIL_NOTIFY=true#@#OIL_POLICY=DIRECT#@#OIL_TITLE=#@#NOTIFY_ON_ERROR=true#@#MODE=panel"
OilAdjustNotify = type=cron,cronexp="30 9 * * *",wake-system=true,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.js,argument="OIL_REGION=<省份城市>#@#OIL_NOTIFY=true#@#OIL_POLICY=DIRECT#@#OIL_TITLE=#@#NOTIFY_ON_ERROR=true#@#MODE=adjust"
OilWeeklyNotify = type=cron,cronexp="0 20 * * 0",wake-system=true,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.js,argument="OIL_REGION=<省份城市>#@#OIL_NOTIFY=true#@#OIL_POLICY=DIRECT#@#OIL_TITLE=#@#NOTIFY_ON_ERROR=true#@#MODE=weekly"
```

### 5. 节日倒计时小组件（`holiday-countdown/`）

- **上游仓库**：[IBL3ND/module](https://github.com/IBL3ND/module)（`Holiday_Countdown.yaml` / `Holiday_Countdown.js`）
- **分隔符**：推荐 `#@#`
- **默认定时**：面板每小时刷新（纯本地算法，零流量）；通知每天 `19:30`（`30 19 * * *`），仅次日命中已开启类别的节日或节气时推送 `明天是“<节日名>”不要错过`

```ini
[Panel]
HolidayCountdown = title="节日倒计时",content="点击刷新查看节日倒计时",style=info,script-name=HolidayCountdownPanel,update-interval=3600

[Script]
HolidayCountdownPanel = type=generic,timeout=10,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.js,argument="SHOW_HOLIDAYS=true#@#SHOW_TERMS=true#@#SHOW_TRADITIONAL=true#@#TITLE=节日倒计时#@#MODE=panel"
HolidayCountdownNotify = type=cron,cronexp="30 19 * * *",wake-system=true,timeout=10,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.js,argument="SHOW_HOLIDAYS=true#@#SHOW_TERMS=true#@#SHOW_TRADITIONAL=true#@#TITLE=节日倒计时#@#MODE=notify"
```

## 常见注意事项与排错

1. **刚添加或更新后提示「未就绪」/ 脚本空跑**：添加模块或修改远程 `script-path` 后，请先到 Surge **外部资源 → 更新**，让 Surge 把最新 `.js` 缓存到本地后再点击首页 `[Panel]` 卡片刷新。
2. **GitHub Raw CDN 缓存延迟（约 5 分钟）**：`raw.githubusercontent.com` 存在约 5 分钟边缘缓存；需要马上生效时，可将 `main` 临时替换为对应的固定 commit URL。
3. **主配置 `.conf` 里不要写 `%APPEND%`**：`%APPEND%` 仅在 `.sgmodule` 中生效；把中国移动的 `[MITM] hostname` 直接粘贴到主配置 `.conf` 时，必须写成 `hostname = client.app.coc.10086.cn, 10086.online-cmcc.cn`。
4. **隐私与安全**：手机号、密码、短信验证码、真实订阅链接、CA 证书、API 密钥等敏感信息**只保存在本地设备**，切勿提交到公开仓库。
5. **请求级直连策略**：网上国网与国内油价查询站点容易对代理 IP 限流或拒绝连接，两个脚本默认在请求级别使用 `DIRECT` 直连（不影响其他分流规则），一般无需改动。
6. **高频报错速查**：
   - **中国移动提示未捕获或登录已过期**：确认 MITM 已开启、CA 证书已信任且 `hostname` 未漏配，打开「中国移动」App 用短信验证码登录一次即可。
   - **网上国网提示 `4006` / `S1009` / `RK001` / `RK008`**：`4006` 需在 `SGCC_SMS` 填入 6 位短信验证码刷新一次；`S1009` 会自动冷却 12 小时并改走网页通道；`RK001` 为网页当日登录额度用完，次日恢复；`RK008` 需先在官方 App 登录一次。
   - **多订阅读取失败或百分比不准**：确认 URL 以 `http://` 或 `https://` 开头且用 `#@#` 分隔；必要时填 `SUBSCRIPTION_USER_AGENT`（如 `clash.meta`）或 `SUB1_TOTAL_GB`。
   - **油价提示无法识别城市**：检查 `OIL_REGION` 写法（如 `广东-深圳`、`四川成都`、`北京`、`海口`）。
