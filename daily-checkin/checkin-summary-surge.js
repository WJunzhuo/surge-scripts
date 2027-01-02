// 签到汇总（极简通知版）— Surge 原生 Cron 脚本
// 说明：只读读取 $persistentStore 中的签到状态，不修改或删除任何状态/汇总/Cookie 键，兼容与上游 Paperclip 签到脚本共存。
// 核对范围：国网（sgcc_status）、值得买（smzdm_status）、拼多多（pinduoduo_status），按北京时间（UTC+8）判断今日结果。
// 参数：零参数即可工作。

(function () {
  "use strict";

  const args = (() => {
    if ($argument && typeof $argument === "object") return $argument;
    const out = {};
    String($argument || "").split("&").forEach((part) => {
      const i = part.indexOf("=");
      if (i >= 0) out[part.slice(0, i)] = part.slice(i + 1);
    });
    return out;
  })();
  if (/^(false|0|off)$/i.test(String(args.enabled == null ? "true" : args.enabled))) {
    if (typeof $done === "function") $done();
    return;
  }

  const UTC8_OFFSET_MS = 8 * 60 * 60 * 1000;
  const ITEMS = [
    { label: "国网", key: "sgcc_status" },
    { label: "值得买", key: "smzdm_status" },
    { label: "拼多多", key: "pinduoduo_status" },
  ];

  function toBeijingDateKey(ms) {
    const d = new Date(ms + UTC8_OFFSET_MS);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseRecord(raw) {
    if (typeof raw !== "string" || !raw.trim()) return null;
    try {
      const obj = JSON.parse(raw);
      return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : null;
    } catch (_) {
      return null;
    }
  }

  function parseTimestamp(value) {
    const ts =
      typeof value === "number"
        ? value
        : typeof value === "string" && value.trim() !== ""
          ? Number(value)
          : NaN;
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  }

  function readStore(key) {
    if (typeof $persistentStore === "undefined" || typeof $persistentStore.read !== "function") {
      return null;
    }
    try {
      return $persistentStore.read(key);
    } catch (_) {
      return null;
    }
  }

  const todayKey = toBeijingDateKey(Date.now());
  let okCount = 0;
  let todayCount = 0;

  const parts = ITEMS.map(({ label, key }) => {
    const rec = parseRecord(readStore(key));
    const ts = rec ? parseTimestamp(rec.t) : null;
    if (ts === null || toBeijingDateKey(ts) !== todayKey) {
      return `${label} 未签`;
    }
    todayCount += 1;
    if (rec.s === "ok") {
      okCount += 1;
      return `${label} ✓`;
    }
    if (rec.s === "cookie") {
      return `${label} 需重抓`;
    }
    return `${label} 失败`;
  });

  const title =
    okCount === ITEMS.length
      ? "签到完成"
      : todayCount === 0
        ? "签到未运行"
        : `签到 ${okCount}/${ITEMS.length}`;
  const body = parts.join(" · ");

  console.log(`[签到汇总] ${title} | ${body}`);
  if (typeof $notification !== "undefined" && typeof $notification.post === "function") {
    $notification.post(title, "", body);
  }
  if (typeof $done === "function") {
    $done();
  }
})();
