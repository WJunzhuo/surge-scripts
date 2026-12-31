# surge-scripts

Surge 配置文件模板、模块与脚本仓库（公开仓库，不含任何个人隐私数据、手机号、密码、密钥或订阅链接）。

## 目录结构

```text
.
├── README.md
├── config/
│   └── Surge-merged.conf
├── china-mobile-hark/
│   ├── china-mobile-hark-surge.sgmodule
│   └── china-mobile-hark-surge.js
├── sub-traffic-hark-v2/
│   ├── sub-traffic-hark-v2-surge.sgmodule
│   └── sub-traffic-hark-v2-surge.js
└── wsgg-hark/
    ├── wsgg-hark-surge.sgmodule
    ├── wsgg-hark-surge.js
    └── wsgg-provinces.json
```

> 约定：新增模块时，先创建独立文件夹，将该模块的 `.sgmodule` 与配套脚本/数据文件统一放入同一文件夹内，配置文件统一放在 `config/`。

## 模块 Raw 安装链接

- **中国移动仪表盘与通知**：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/china-mobile-hark/china-mobile-hark-surge.sgmodule`
- **订阅流量面板与通知**：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/sub-traffic-hark-v2/sub-traffic-hark-v2-surge.sgmodule`
- **网上国网电费面板与通知**：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/wsgg-hark/wsgg-hark-surge.sgmodule`
- **脱敏配置模板**：`https://raw.githubusercontent.com/WJunzhuo/surge-scripts/main/config/Surge-merged.conf`
