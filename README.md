# surge-scripts

Surge 首页信息面板（`[Panel]`）、定时通知（`cron`）与脱敏配置模板仓库。公开仓库不包含任何个人隐私数据、手机号、密码、密钥、证书或真实订阅链接。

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

## 模块一览与 Raw 安装链接

| 模块目录 | 功能概述 | `.sgmodule` Raw 安装链接 |
| --- | --- | --- |
| `china-mobile-hark/` | 中国移动话费/流量/语音仪表盘、登录与 Cookie 捕获、12 小时保活、低余额/每周日通知 | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.sgmodule` |
| `sub-traffic-hark-v2/` | 最多 4 个代理订阅流量监控面板、今日已用与重置/到期倒计时、每日 20:00 简洁汇总通知 | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.sgmodule` |
| `wsgg-hark/` | 网上国网电费余额、昨日/本月/上月用电与 31 省阶梯电价面板、定时静默刷新与可选余额通知 | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.sgmodule` |
| `oil-widget/` | 全国各省市 92/95/98/0# 实时油价面板、3 天内调价提醒（去重）、每周日 20:00 简洁周报 | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.sgmodule` |
| `holiday-countdown/` | 公历节日、24 节气与传统节日倒计时面板（纯本地零流量）、每晚 19:30 节前提醒 | `https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.sgmodule` |

脱敏主配置模板：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/config/Surge-merged.conf`

---

## 两种添加方式

你可以任选其一，**不要**同时在模块和主配置文件 `.conf` 里重复添加同一个模块，否则会产生重复面板和重复推送。

### 方式一：直接安装 `.sgmodule` 模块（推荐新手）

1. **复制链接**：从上表复制需要安装的 `.sgmodule` Raw 链接。
2. **导入模块**：
   - **Surge iOS**：打开 Surge → 底部切到 **设置**（或配置页 **模块**）→ **模块** → 右上角 **安装新模块** → 粘贴 Raw 链接并确认下载。
   - **Surge Mac**：打开 Surge → **模块（Modules）** → **安装新模块（Install New Module...）** → 粘贴 Raw 链接并确认。
3. **启用并填写参数**：
   - 在 **模块** 列表中开启刚安装的模块开关。
   - 点击该模块右侧信息/编辑按钮进入 **模块参数（Arguments）** 页面，按本文下方各模块参数表填入你的手机号、密码、订阅链接或省份城市，开关类参数填 `true` 或 `false`，完成后保存。
4. **更新外部资源**：回到 **外部资源** 页面点击 **更新**，确保对应的 `.js` 脚本已成功下载到本机。
5. **查看首页 `[Panel]` 卡片**：
   - **Surge iOS**：切到首页（**概览**），往下滑即可看到新增的信息面板卡片；点击卡片即可手动触发一次刷新。
   - **Surge Mac**：在主窗口 **概览（Overview）** 或 **信息面板（Panels）** 区域查看，点击卡片右上角刷新按钮手动更新。

### 方式二：直接在主配置文件 `.conf` 中配合脚本添加

适合习惯统一维护单个 `.conf` 文件、或想自定义 `cronexp` 和进阶参数（例如低余额阈值、提醒星期几、临时测试开关 `force_notify`/`FORCE_NOTIFY`）的用户。

**填写前先看 3 条通用规则：**

1. **参数分隔符不要混用**：
   - `china-mobile-hark` **只能用 `&`** 分隔，并且脚本会对参数值做 URL 解码（不要直接把未编码的 `&` 放进值里）。
   - `sub-traffic-hark-v2` **只能用 `#@#`** 分隔（不回退 `&`），以便安全传递带 `&`、`=`、`%` 的订阅链接。
   - `wsgg-hark`、`oil-widget`、`holiday-countdown` **优先使用 `#@#`** 分隔（没有 `#@#` 时才回退 `&`）；尤其 `wsgg-hark` 传入含 `&`、`=`、`%`、`#`、`!` 的密码时**必须用 `#@#`**，且不要对密码做 URL 编码。
2. **引号写法**：在 `.conf` 中把整段 `argument` 用英文双引号包起来（`argument="..."`），**单个参数值外侧不要再额外加引号**。原因：`china-mobile-hark` 与 `holiday-countdown` 不会剥离单个值外层的引号；只有 `sub-traffic-hark-v2`、`wsgg-hark` 和 `oil-widget` 会剥离外层成对引号。
3. **主配置 `[MITM]` 不要写 `%APPEND%`**：`%APPEND%` 只是 `.sgmodule` 用来向现有配置追加域名的语法；直接写进主配置文件 `.conf` 的 `[MITM] hostname = ...` 时**绝对不要带 `%APPEND%`**，否则会导致域名解析失效。如果 `[MITM]` 中已有其他域名，直接用英文逗号追加到同一行末尾即可。

各模块可直接复制粘贴到主配置 `.conf` 对应段落的脱敏示例见下方各节（已省略重复说明，请将 `<...>` 占位符替换为你的真实值）。

---

## 各模块参数与配置详解

### 1. 中国移动仪表盘与通知（`china-mobile-hark/`）

- **功能**：首页展示话费、通用/其他流量、语音、今日已用、日均可用与预测；自动抓包刷新登录态与 `Set-Cookie`；每 12 小时后台保活；每天 20:00 按余额规则推送提醒。
- **分隔符**：**仅 `&`**（脚本执行 `decodeURIComponent` 解码，不识别 `#@#`）。参数名同时支持小写（默认）与对应大写别名（见下表备注）。
- **支持的 `mode`**：
  - `panel`（默认）：首页信息面板（`generic`）。
  - `keepalive`：后台保活与会话续期（`cron`）；连续 3 次判定会话过期且距上次提醒超过 6 小时才推送重新登录提醒。
  - `notify`：定时余额通知（`cron`）。
  - `capture-request`：`http-request` 抓包，捕获登录/刷新请求参数、Cookie 与请求头。
  - `capture-response`：`http-response` 抓包，从响应头捕获 `Set-Cookie`（`requires-body=false`）。
- **默认定时与触发条件**：
  - `keepalive`：`cronexp="0 8,20 * * *"`（每天北京时间 08:00、20:00）。
  - `notify`：`cronexp="0 20 * * *"`（每天北京时间 20:00）。实际推送规则：
    - 欠费（`< 0`）或余额 `< low_balance_threshold`（默认 `20` 元）：**每天 20:00** 提醒充值（`剩余话费 ¥xx.xx，请及时充值` / `当前欠费 ¥xx.xx，请及时充值`）。
    - 余额 `>= low_balance_threshold`：仅在 `notify_weekday`（默认 `0`，即周日）20:00 推送简洁余额（`剩余话费 ¥xx.xx`）；其余日期静默跳过。
    - `force_notify=true`：忽略余额和星期限制，立即推送一次（测试完改回 `false`）。
    - 若未填手机号、未捕获登录态或查询失败，会推送相应提示。

#### 参数说明表

| 参数名（括号内为别名） | 作用 | 是否必填 | 默认值 | 示例值 / 可选值 |
| --- | --- | --- | --- | --- |
| `mode`（`CM_MODE`） | 运行模式 | `.conf` 建议填 | 自动识别（无请求/定时时为 `panel`） | `panel` / `keepalive` / `notify` / `capture-request` / `capture-response` |
| `phone`（`CM_PHONENUMBER`） | 11 位移动手机号（留空时尝试读取已备份号码） | 是（首次） | 空 | `<你的手机号>` |
| `capture`（`CM_CAPTURE`） | 是否在打开中国移动 App 时自动抓包更新登录态 | 否 | `true` | `true` / `false` |
| `capture_notify`（`CM_CAPTURE_NOTIFY`） | 每次捕获是否都发通知（`false` 时仅首次或过期恢复时通知） | 否 | `false` | `true` / `false` |
| `show_used_flow`（`CM_SHOW_USED_FLOW`） | 面板中显示已用流量还是剩余流量（仅影响面板） | 否 | `false` | `false`（显示剩余）/ `true`（显示已用） |
| `title`（`CM_TITLE`） | 面板与通知标题 | 否 | `中国移动` | `<自定义标题>` |
| `debug`（`CM_DEBUG`） | 是否在面板显示调试信息 | 否 | `false` | `true` / `false` |
| `low_balance_threshold`（`LOW_BALANCE_THRESHOLD`） | 进阶脚本参数：低余额每日提醒阈值（元） | 否 | `20` | `20`、`50`（非负数字） |
| `notify_weekday`（`NOTIFY_WEEKDAY`） | 进阶脚本参数：余额充足时的每周提醒日（`0`=周日，`1`~`6`=周一~周六） | 否 | `0` | `0`~`6` |
| `force_notify`（`FORCE_NOTIFY`） | 进阶脚本参数：强制立即推送一次测试通知 | 否 | `false` | `true` / `false` |

#### 主配置文件 `.conf` 完整示例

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

> 首次使用：开启 Surge 的 MITM 并安装、信任 Surge CA 证书 → 填入 11 位手机号 → 打开「中国移动」App 用短信验证码登录一次即可自动捕获会话。若想调整 `low_balance_threshold`、`notify_weekday` 或临时测试 `force_notify=true`，直接用 `&` 追加到 `中国移动通知-Hark` 的 `argument="..."` 末尾即可。

---

### 2. 多订阅流量监控（`sub-traffic-hark-v2/`）

- **功能**：最多同时监控 4 个订阅的剩余流量、百分比、已用流量、今日已用、到期天数与每月重置倒计时；`MODE=notify` 时发送简洁的剩余流量汇总。
- **分隔符**：**仅 `#@#`**（不回退 `&`），可安全包含订阅 URL 中的 `?`、`&`、`=`、`%` 等字符。参数名区分大小写。
- **支持的 `MODE`**：
  - `panel`（默认）：首页信息面板（`generic`，默认 `update-interval=7200` 即每 2 小时自动刷新；任一订阅剩余 `<= 10%` 或已到期时面板状态转为提醒橙色）。
  - `notify`：主动推送汇总通知，每行格式为 `<订阅名>：剩余 <容量>`（不限量订阅显示 `不限量`）。
- **默认定时与触发条件**：
  - `SubTrafficNotify`：`cronexp="0 20 * * *"`（每天北京时间 20:00 无条件推送一次汇总）。

#### 参数说明表

| 参数名 | 作用 | 是否必填 | 默认值 | 示例值 / 可选值 |
| --- | --- | --- | --- | --- |
| `SUB1_URL` | 第 1 个订阅链接（需 `http://` 或 `https://` 开头） | 是 | 空 | `<订阅链接>`（如 `https://example.com/sub?token=<Token>`） |
| `SUB1_NAME` | 第 1 个订阅显示名称 | 否 | `订阅 1` | `主力订阅` |
| `SUB1_RESET_DAY` | 每月流量重置日（`1`~`31`，留空不显示重置倒计时） | 否 | 空 | `1`、`15` |
| `SUB1_TOTAL_GB` | 当订阅响应未返回总流量、只返回剩余流量时用于估算百分比的总容量（GB） | 否 | `100`（仅兜底估算时生效） | `200`、`500` |
| `SUB2_URL` ~ `SUB4_URL` | 第 2~4 个订阅链接（不需要的留空或直接不写） | 否 | 空 | `<订阅链接>` |
| `SUB2_NAME` ~ `SUB4_NAME` | 第 2~4 个订阅显示名称 | 否 | `订阅 2` ~ `订阅 4` | `备用订阅` |
| `SUB2_RESET_DAY` ~ `SUB4_RESET_DAY` | 第 2~4 个订阅每月重置日 | 否 | 空 | `1`~`31` |
| `SUB2_TOTAL_GB` ~ `SUB4_TOTAL_GB` | 第 2~4 个订阅兜底总容量（GB） | 否 | `100`（仅兜底估算时生效） | `100`、`300` |
| `WIDGET_TITLE` | 面板与通知标题（注：`.sgmodule` 默认面板占位标题写为「订阅流量」，刷新后按此参数覆盖） | 否 | `订阅流量` | `<自定义标题>` |
| `SUBSCRIPTION_USER_AGENT` | 自定义拉取订阅时的 `User-Agent`；留空依次尝试 `clash.meta`、`Surge/5.0`、`Quantumult%20X/1.5.0`、`Shadowrocket/2070` | 否 | 自动回退列表 | `clash.meta`、`Surge/5.0` |
| `MODE` | 运行模式 | 否 | `panel` | `panel` / `notify` |

#### 主配置文件 `.conf` 完整示例

> 在 `.conf` 中只需填写你实际使用的订阅编号（例如只用 2 个订阅时，省略 `SUB3_*` 和 `SUB4_*` 即可）。

```ini
[Panel]
SubTrafficHark = title="订阅流量",content="点刷新读取订阅流量",style=info,script-name=SubTrafficHark,update-interval=7200

[Script]
SubTrafficHark = type=generic,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.js,argument="SUB1_URL=<订阅链接1>#@#SUB1_NAME=订阅A#@#SUB1_RESET_DAY=1#@#SUB1_TOTAL_GB=#@#SUB2_URL=<订阅链接2>#@#SUB2_NAME=订阅B#@#SUB2_RESET_DAY=15#@#SUB2_TOTAL_GB=#@#WIDGET_TITLE=订阅流量#@#SUBSCRIPTION_USER_AGENT=#@#MODE=panel"
SubTrafficNotify = type=cron,cronexp="0 20 * * *",wake-system=true,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.js,argument="SUB1_URL=<订阅链接1>#@#SUB1_NAME=订阅A#@#SUB1_RESET_DAY=1#@#SUB1_TOTAL_GB=#@#SUB2_URL=<订阅链接2>#@#SUB2_NAME=订阅B#@#SUB2_RESET_DAY=15#@#SUB2_TOTAL_GB=#@#WIDGET_TITLE=订阅流量#@#SUBSCRIPTION_USER_AGENT=#@#MODE=notify"
```

---

### 3. 网上国网电费面板与通知（`wsgg-hark/`）

- **功能**：展示电费余额、昨日/本月/上月用电、通道来源与 31 省阶梯电价进度（读取同目录 `wsgg-provinces.json`，数据更新日期 `2026-11-11`，本机缓存 7 天）。默认直连网上国网 App 接口，触发限流（`S1009`）时自动冷却 12 小时并切至 95598 网页通道。
- **分隔符**：**推荐使用 `#@#`**（仅当字符串中不含 `#@#` 时才回退 `&`）。`SGCC_PASSWORD` 不会做 URL 解码且保留内部空格，含 `&`、`=`、`%`、`#`、`!` 等特殊字符时**请原样填入**，切勿 URL 编码。
- **支持的 `MODE`**：
  - `panel`（默认）：首页信息面板（优先读缓存秒开；超过 `SGCC_REFRESH` 小时才重新请求；请求加 24 秒软超时兜底）。
  - `refresh`：后台静默刷新缓存（`cron`）。遵循 `SGCC_REFRESH`，若北京时间 `09:00` 后昨日用电仍缺失，允许每 2 小时补查一次；遇 `4006` 需短信验证码、账密错误或 `RK008` 时，24 小时内去重提醒一次。
  - `notify`：余额通知（`cron`，在 `.sgmodule` 中默认被注释为可选，取消注释或写入 `.conf` 即可启用）。
- **默认定时与触发条件**：
  - `WsggHarkRefresh`：`cronexp="17 */6 * * *"`（每 6 小时检查一次是否到达 `SGCC_REFRESH` 间隔）。
  - `WsggHarkNotify`：`.sgmodule` 注释模板示例为 `"0 9 * * *"`；若希望晚间提醒，建议设为 `"0 20 * * *"`。实际推送规则：
    - 欠费或余额 `< LOW_BALANCE_THRESHOLD`（默认 `20` 元）：**每次运行都提醒充值**（`剩余电费 ¥xx.xx，请及时充值` / `当前欠费 ¥xx.xx，请及时充值`）。
    - 余额 `>= LOW_BALANCE_THRESHOLD`：仅在 `NOTIFY_WEEKDAY`（默认 `0`，即周日）推送简洁余额（`剩余电费 ¥xx.xx`）；其余日期静默跳过。
    - `FORCE_NOTIFY=true`：忽略余额和星期限制，立即推送一次测试通知。

#### 参数说明表

| 参数名 | 作用 | 是否必填 | 默认值 | 示例值 / 可选值 |
| --- | --- | --- | --- | --- |
| `SGCC_USERNAME` | 网上国网 App 登录手机号 | 是 | 空 | `<你的手机号>` |
| `SGCC_PASSWORD` | 网上国网 App 登录密码（原样传入，勿编码） | 是 | 空 | `<你的密码>` |
| `SGCC_SMS` | 首次新设备登录提示 `4006` 时填入 6 位短信验证码，刷新成功后再清空 | 按需 | 空 | `<6位短信验证码>` |
| `SGCC_ACCOUNT` | 多户号筛选：支持完整户号、户号后几位尾号、`#2`（第 2 个户号），多值用逗号分隔取首个匹配 | 否 | 空（显示第 1 个） | `<户号或尾号>` / `#2` |
| `SGCC_REGION` | 所在省份（匹配 `wsgg-provinces.json` 31 省阶梯电价与分界） | 否 | `北京` | `北京`、`上海`、`浙江`、`广东` |
| `SGCC_POLICY` | 国网请求策略（建议保持直连） | 否 | `DIRECT` | `DIRECT` |
| `SGCC_CHANNEL` | 取数通道 | 否 | `auto` | `auto`（先 App 限流切网页）/ `app`（仅 App）/ `web`（仅网页） |
| `SGCC_REFRESH` | 刷新间隔（小时，最小 `1`） | 否 | `6` | `6` / `12` / `24` |
| `WIDGET_TITLE` | 面板与通知标题 | 否 | `网上国网` | `<自定义标题>` |
| `NOTIFY_ON_ERROR` | 定时刷新遇到需短信验证码、账密错误或 `RK008` 时是否推送一次提醒 | 否 | `true` | `true` / `false` |
| `MODE` | 运行模式 | 否 | `panel` | `panel` / `refresh` / `notify` |
| `LOW_BALANCE_THRESHOLD` | 进阶脚本参数：`MODE=notify` 低余额每日提醒阈值（元） | 否 | `20` | `20`、`50`（非负数字） |
| `NOTIFY_WEEKDAY` | 进阶脚本参数：余额充足时的每周提醒日（`0`=周日，`1`~`6`=周一~周六） | 否 | `0` | `0`~`6` |
| `FORCE_NOTIFY` | 进阶脚本参数：强制立即推送一次 `notify` 测试通知 | 否 | `false` | `true` / `false` |
| `FORCE` | 进阶脚本参数：忽略缓存 TTL 强制重新拉取数据 | 否 | `false` | `true` / `false` |

#### 主配置文件 `.conf` 完整示例

```ini
[Panel]
WsggHark = title="网上国网",content="等待首次刷新（点击手动更新）",style=info,script-name=WsggHarkPanel,update-interval=21600

[Script]
WsggHarkPanel = type=generic,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.js,argument="SGCC_USERNAME=<你的手机号>#@#SGCC_PASSWORD=<你的密码>#@#SGCC_SMS=#@#SGCC_ACCOUNT=<户号或尾号>#@#SGCC_REGION=<省份>#@#SGCC_POLICY=DIRECT#@#SGCC_CHANNEL=auto#@#SGCC_REFRESH=24#@#WIDGET_TITLE=网上国网#@#NOTIFY_ON_ERROR=true#@#MODE=panel"
WsggHarkRefresh = type=cron,cronexp="17 */6 * * *",wake-system=false,timeout=90,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.js,argument="SGCC_USERNAME=<你的手机号>#@#SGCC_PASSWORD=<你的密码>#@#SGCC_SMS=#@#SGCC_ACCOUNT=<户号或尾号>#@#SGCC_REGION=<省份>#@#SGCC_POLICY=DIRECT#@#SGCC_CHANNEL=auto#@#SGCC_REFRESH=24#@#WIDGET_TITLE=网上国网#@#NOTIFY_ON_ERROR=true#@#MODE=refresh"
# 余额通知：下例为每天北京时间 20:00（余额 <20 每天提醒，>=20 仅周日提醒）
WsggHarkNotify = type=cron,cronexp="0 20 * * *",wake-system=true,timeout=60,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.js,argument="SGCC_USERNAME=<你的手机号>#@#SGCC_PASSWORD=<你的密码>#@#SGCC_SMS=#@#SGCC_ACCOUNT=<户号或尾号>#@#SGCC_REGION=<省份>#@#SGCC_POLICY=DIRECT#@#SGCC_CHANNEL=auto#@#SGCC_REFRESH=24#@#WIDGET_TITLE=网上国网#@#NOTIFY_ON_ERROR=true#@#MODE=notify"
```

---

### 4. 全国实时油价面板与通知（`oil-widget/`）

- **功能**：查询全国各省市 `92#` / `95#` / `98#` 汽油与 `0#` 柴油实时价格、下轮调价窗口与预测幅度（主源失败且无缓存时自动回退东方财富省份基准价，不冒充调价预测）。
- **分隔符**：**推荐使用 `#@#`**（不含 `#@#` 时回退 `&`）。
- **支持的 `MODE`**：
  - `panel`（默认）：首页信息面板（`generic`，默认 `update-interval=21600` 即每 6 小时刷新，并同步执行去重后的调价提醒检查）。
  - `adjust`：仅执行调价提醒检查（`cron`）。
  - `weekly`：仅拉取 `92#` 和 `95#` 并推送简洁周报（格式：`92# ¥x.xx · 95# ¥x.xx`，跳过测算页以加快速度）。
- **默认定时与触发条件**：
  - `OilAdjustNotify`：`cronexp="30 9 * * *"`（每天北京时间 09:30 检查）。仅当 `OIL_NOTIFY=true`、**距下轮调价 3 天内**、且预测幅度达调价阈值（`>= 50` 元/吨，非搁浅/不变）时推送；同一轮调价日期 + 同一预测签名只发一次。
  - `OilWeeklyNotify`：`cronexp="0 20 * * 0"`（每周日北京时间 20:00 推送 `92#` 与 `95#` 简洁油价）。

#### 参数说明表

| 参数名 | 作用 | 是否必填 | 默认值 | 示例值 / 可选值 |
| --- | --- | --- | --- | --- |
| `OIL_REGION`（别名 `region`） | 查询的城市或省份（支持「省份-城市」、省市连写、单填城市/省份、或拼音路径） | 否 | `海口`（`hainan/haikou`） | `<省份城市>`（如 `广东-深圳`、`四川成都`、`北京`、`上海`） |
| `OIL_NOTIFY` | 是否开启距调价 3 天内提醒（≥50 元/吨且去重） | 否 | `true` | `true` / `false`（也支持 `1`/`0`/`yes`/`no`/`on`/`off`） |
| `OIL_POLICY` | 请求策略（建议保持直连；设为 `AUTO` 时不指定 `policy`） | 否 | `DIRECT` | `DIRECT` |
| `OIL_TITLE` | 自定义面板与周通知标题；留空自动使用城市名 | 否 | 自动使用城市名 | `<自定义标题>` |
| `NOTIFY_ON_ERROR` | 配置错误或 `weekly` 周通知拉取失败时是否推送提示 | 否 | `true` | `true` / `false` |
| `MODE` | 运行模式 | 否 | `panel` | `panel` / `adjust` / `weekly` |
| `FORCE_NOTIFY` | 进阶脚本参数：忽略 3 天窗口、搁浅和去重限制，强制推送一次调价通知 | 否 | `false` | `true` / `false` |

#### 主配置文件 `.conf` 完整示例

```ini
[Panel]
OilPrice = title="油价",content="点击刷新获取油价",style=info,script-name=OilPricePanel,update-interval=21600

[Script]
OilPricePanel = type=generic,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.js,argument="OIL_REGION=<省份城市>#@#OIL_NOTIFY=true#@#OIL_POLICY=DIRECT#@#OIL_TITLE=#@#NOTIFY_ON_ERROR=true#@#MODE=panel"
OilAdjustNotify = type=cron,cronexp="30 9 * * *",wake-system=true,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.js,argument="OIL_REGION=<省份城市>#@#OIL_NOTIFY=true#@#OIL_POLICY=DIRECT#@#OIL_TITLE=#@#NOTIFY_ON_ERROR=true#@#MODE=adjust"
OilWeeklyNotify = type=cron,cronexp="0 20 * * 0",wake-system=true,timeout=30,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/oil-widget/oil-widget-surge.js,argument="OIL_REGION=<省份城市>#@#OIL_NOTIFY=true#@#OIL_POLICY=DIRECT#@#OIL_TITLE=#@#NOTIFY_ON_ERROR=true#@#MODE=weekly"
```

---

### 5. 节日倒计时小组件（`holiday-countdown/`）

- **功能**：纯本地农历/节气算法计算（**零网络请求**、统一北京时间 UTC+8），首页最多展示最近 6 个节日/节气倒计时（≤3 天红色、≤7 天橙色、>7 天绿色）。
- **分隔符**：**推荐使用 `#@#`**（不含 `#@#` 时回退 `&`），参数名会自动转为大写。
- **支持类别**：
  - `SHOW_HOLIDAYS`（公历节日）：元旦、情人节、妇女节、愚人节、劳动节、青年节、儿童节、建党节、建军节、教师节、国庆节、光棍节、圣诞节、跨年夜。
  - `SHOW_TERMS`（24 节气）：小寒至冬至全部 24 个节气。
  - `SHOW_TRADITIONAL`（传统与浮动节日）：除夕（按当年腊月 29/30 动态判断）、春节、元宵节、龙抬头、端午节、七夕节、中元节、中秋节、重阳节、腊八节，以及母亲节、父亲节。
- **支持的 `MODE`**：
  - `panel`（默认）：首页信息面板（`generic`，默认 `update-interval=3600` 即每小时刷新一次）。
  - `notify`：节日前夕提醒（`cron`）。
- **默认定时与触发条件**：
  - `HolidayCountdownNotify`：`cronexp="30 19 * * *"`（每天北京时间 19:30）。仅检查**次日**是否命中已开启类别的节日或节气；命中则推送标题「节日提醒」、正文 `明天是“<节日名>”不要错过`，未命中则静默退出。

#### 参数说明表

| 参数名 | 作用 | 是否必填 | 默认值 | 示例值 / 可选值 |
| --- | --- | --- | --- | --- |
| `SHOW_HOLIDAYS` | 是否显示并提醒公历节日 | 否 | `true` | `true` / `false`（也支持 `1`/`0`/`yes`/`no`/`on`/`off`） |
| `SHOW_TERMS` | 是否显示并提醒 24 节气 | 否 | `true` | `true` / `false` |
| `SHOW_TRADITIONAL` | 是否显示并提醒传统农历节日及母亲节、父亲节 | 否 | `true` | `true` / `false` |
| `TITLE` | 面板标题（注：`.sgmodule` 默认面板占位标题写为「节日倒计时」，刷新后按此参数覆盖） | 否 | `节日倒计时` | `<自定义标题>` |
| `MODE` | 运行模式 | 否 | `panel` | `panel` / `notify` |
| `TEST_DATE` | 进阶调试参数：模拟指定北京时间“今天”测试倒计时或次日提醒 | 否 | 空（取当前日期） | `YYYY-MM-DD`（如 `2026-12-31`） |

#### 主配置文件 `.conf` 完整示例

```ini
[Panel]
HolidayCountdown = title="节日倒计时",content="点击刷新查看节日倒计时",style=info,script-name=HolidayCountdownPanel,update-interval=3600

[Script]
HolidayCountdownPanel = type=generic,timeout=10,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.js,argument="SHOW_HOLIDAYS=true#@#SHOW_TERMS=true#@#SHOW_TRADITIONAL=true#@#TITLE=节日倒计时#@#MODE=panel"
HolidayCountdownNotify = type=cron,cronexp="30 19 * * *",wake-system=true,timeout=10,script-path=https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/holiday-countdown/holiday-countdown-surge.js,argument="SHOW_HOLIDAYS=true#@#SHOW_TERMS=true#@#SHOW_TRADITIONAL=true#@#TITLE=节日倒计时#@#MODE=notify"
```

---

## 常见注意事项与排错

1. **刚添加或更新后提示「未就绪」/ 脚本空跑**：
   添加模块或修改远程 `script-path` 后，请先到 Surge **外部资源 → 更新**（Mac 菜单栏对应「外部资源 → 全部更新」），让 Surge 把最新 `.js` 文件缓存到本地，再点击首页 `[Panel]` 卡片刷新。
2. **GitHub Raw CDN 缓存延迟（约 5 分钟）**：
   `raw.githubusercontent.com` 存在约 5 分钟的边缘缓存。如果仓库刚更新，Surge 立刻拉取可能仍拿到旧版本；需要马上生效时，可将 `main` 临时替换为对应的固定 commit URL（格式：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/<commit-sha>/<模块目录>/<文件名>`）。
3. **主配置 `.conf` 里不要写 `%APPEND%`**：
   `%APPEND%` 仅在 `.sgmodule` 中生效；把中国移动的 `[MITM] hostname` 直接粘贴到主配置 `.conf` 时，必须写成 `hostname = client.app.coc.10086.cn, 10086.online-cmcc.cn`（如有其他域名，用英文逗号并列）。
4. **隐私与安全**：
   手机号、密码、短信验证码、真实订阅链接、CA 证书、API 密钥等敏感信息**只保存在你自己的手机或电脑本地**。如果你 Fork 或公开备份配置文件，请先做脱敏替换，切勿提交到公开仓库。
5. **请求级直连策略（`SGCC_POLICY` / `OIL_POLICY`）**：
   网上国网与国内油价查询站点容易对代理 IP 限流或拒绝连接。两个模块默认都在脚本请求参数里指定 `policy = DIRECT`（即只让该脚本请求直连，不影响你设备其他分流规则），一般无需改动；若你确实需要改走特定策略组，填入对应的 Surge 策略组名称即可（`oil-widget` 设为 `AUTO` 时不显式传 `policy`）。
6. **高频报错速查**：
   - **中国移动提示未捕获或登录已过期**：确认 MITM 开关已开启、Surge CA 证书已信任且 `hostname` 未漏配，然后打开「中国移动」App 用短信验证码登录或停留约 10 秒刷新会话。
   - **网上国网提示 `4006` / `S1009` / `RK001` / `RK008`**：`4006` 需在 `SGCC_SMS` 填入 6 位短信验证码刷新一次；`S1009` 为 App 通道限流，脚本会自动冷却 12 小时并改走网页通道；`RK001` 为网页当日登录额度用完，次日自动恢复；`RK008` 需先在官方网上国网 App 登录一次，稍后再刷新。
   - **多订阅显示读取失败或百分比不准**：确认订阅 URL 以 `http://` 或 `https://` 开头、参数间用 `#@#` 分隔；若机场不接受默认 UA，填入 `SUBSCRIPTION_USER_AGENT`（如 `clash.meta`）；若订阅只返回剩余流量而不返回总量，填入 `SUB1_TOTAL_GB` 即可修正百分比。
   - **油价提示无法识别城市**：检查 `OIL_REGION` 写法（如 `广东-深圳`、`四川成都`、`北京`、`海口`），不要夹带无关说明文字。
