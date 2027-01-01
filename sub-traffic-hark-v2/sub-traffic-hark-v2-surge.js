// 订阅流量监控（Hark 仪表盘版）— Surge Panel 移植版
// 原版为 Egern 小组件（zhaohantao1360-hash/Hark），本脚本用 Surge generic/panel API 重写核心功能：
// 最多 4 个订阅的剩余流量、百分比、今日已用、到期与重置天数。
// 参数由 .sgmodule 的 #!arguments 传入，格式 KEY=value 以 #@# 分隔。

const MAX_SUBS = 4;
const DEFAULT_UAS = ['clash.meta', 'Surge/5.0', 'Quantumult%20X/1.5.0', 'Shadowrocket/2070'];
const PANEL_BUDGET_MS = 24000;
const SUB_BUDGET_MS = 12000;
const REQ_TIMEOUT_SEC = 6;
const RESET_EPSILON_BYTES = 1048576; // 1 MiB，过滤小幅统计抖动

function stripQuotes(val) {
  let s = String(val == null ? '' : val).trim();
  if (
    s.length >= 2 &&
    ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  if (/^\{\{\{[^}]+\}\}\}$/.test(s)) return '';
  return s;
}

function parseArgs() {
  const env = {};
  if (typeof $argument === 'undefined' || $argument == null) return env;
  if (typeof $argument === 'object') {
    Object.keys($argument).forEach(key => {
      env[key.trim()] = stripQuotes($argument[key]);
    });
    return env;
  }
  String($argument)
    .split('#@#')
    .forEach(part => {
      const i = part.indexOf('=');
      if (i > 0) {
        const key = part.slice(0, i).trim();
        env[key] = stripQuotes(part.slice(i + 1));
      }
    });
  return env;
}

function fmtBytes(n) {
  if (n === Infinity) return '不限量';
  if (!Number.isFinite(n)) return '--';
  if (n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  let val = n;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(2).replace(/\.?0+$/, '')} ${units[i]}`;
}

function parseNumberStrict(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return NaN;
  const num = Number(s);
  return Number.isFinite(num) ? num : NaN;
}

function parseUserInfo(raw) {
  const text = Array.isArray(raw) ? raw[0] : raw;
  const v = {};
  String(text || '')
    .split(';')
    .forEach(part => {
      const i = part.indexOf('=');
      if (i < 1) return;
      const num = parseNumberStrict(part.slice(i + 1));
      if (Number.isFinite(num)) v[part.slice(0, i).trim().toLowerCase()] = num;
    });
  if (!Number.isFinite(v.total) || v.total < 0) return null;
  const hasUpload = Number.isFinite(v.upload) && v.upload >= 0;
  const hasDownload = Number.isFinite(v.download) && v.download >= 0;
  if (!hasUpload && !hasDownload) return null;
  const upload = hasUpload ? v.upload : 0;
  const download = hasDownload ? v.download : 0;
  const used = upload + download;
  const unlimited = v.total === 0;
  const expireAt =
    Number.isFinite(v.expire) && v.expire > 0
      ? v.expire > 1e12
        ? v.expire
        : v.expire * 1000
      : 0;
  return {
    upload,
    download,
    total: v.total,
    used,
    remaining: unlimited ? Infinity : Math.max(0, v.total - used),
    unlimited,
    expireAt,
  };
}

function parseLocalEndOfDay(dateStr) {
  const m = String(dateStr || '').match(/^([12]\d{3})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (!m) return 0;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(year, month - 1, day, 23, 59, 59);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return 0;
  return d.getTime();
}

function parseBodyInfo(body) {
  const s = String(body || '');
  const rem = s.match(/剩余(?:流量)?[：:\s]*([0-9]+(?:\.[0-9]+)?)\s*(PB|TB|GB|MB|KB|B)/i);
  if (!rem) return null;
  const pow = { B: 0, KB: 1, MB: 2, GB: 3, TB: 4, PB: 5 };
  const remaining = Number(rem[1]) * 1024 ** pow[rem[2].toUpperCase()];
  if (!Number.isFinite(remaining)) return null;
  const tot = s.match(/(?:总(?:流量|量)|套餐流量)[：:\s]*([0-9]+(?:\.[0-9]+)?)\s*(PB|TB|GB|MB|KB|B)/i);
  const parsedTotal = tot ? Number(tot[1]) * 1024 ** pow[tot[2].toUpperCase()] : null;
  const total = Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : null;
  const exp = s.match(/(?:有效期|到期(?:时间)?|过期(?:时间)?)[：:\s]*([12]\d{3}[-/.]\d{1,2}[-/.]\d{1,2})/i);
  const expireAt = exp ? parseLocalEndOfDay(exp[1]) : 0;
  return {
    upload: null,
    download: null,
    total,
    used: total != null ? Math.max(0, total - remaining) : null,
    remaining,
    unlimited: false,
    expireAt,
  };
}

function httpGet(url, ua, timeoutSec) {
  const sec = Math.max(1, Math.min(REQ_TIMEOUT_SEC, Math.floor(timeoutSec || REQ_TIMEOUT_SEC)));
  return new Promise(resolve => {
    let settled = false;
    const done = result => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      done({ error: 'timeout', response: null, data: '' });
    }, (sec + 1) * 1000);
    try {
      $httpClient.get(
        {
          url,
          timeout: sec,
          'auto-redirect': true,
          headers: { 'User-Agent': ua },
        },
        (error, response, data) => {
          if (error) {
            done({ error: String(error), response: response || null, data: data || '' });
          } else {
            done({ error: null, response: response || {}, data: data || '' });
          }
        }
      );
    } catch (e) {
      done({ error: String(e), response: null, data: '' });
    }
  });
}

function getHeaderCaseInsensitive(headers, targetLower) {
  if (!headers || typeof headers !== 'object') return undefined;
  const key = Object.keys(headers).find(k => k.toLowerCase() === targetLower);
  return key ? headers[key] : undefined;
}

async function fetchSub(url, customUA, deadlineMs) {
  const uas = [...new Set([customUA].concat(DEFAULT_UAS).filter(Boolean))];
  const subDeadline = Math.min(deadlineMs, Date.now() + SUB_BUDGET_MS);
  let bodyTraffic = null;
  let lastError = '';
  let lastStatus = 0;

  for (const ua of uas) {
    const remainSec = Math.floor((subDeadline - Date.now()) / 1000);
    if (remainSec < 1) {
      if (!lastError && !lastStatus) lastError = 'timeout';
      break;
    }
    const r = await httpGet(url, ua, remainSec);
    if (!r || r.error) {
      lastError = (r && r.error) || 'network';
      if (/timeout|timed?\s*out/i.test(lastError)) break;
      continue;
    }
    const statusRaw = r.response.status != null ? r.response.status : r.response.statusCode;
    const status = Number(statusRaw || 0);
    const headerVal = getHeaderCaseInsensitive(r.response.headers, 'subscription-userinfo');
    const headerData = parseUserInfo(headerVal);
    if (headerData) return { traffic: headerData, error: null, status };

    if (status >= 400) {
      lastStatus = status;
      if (status >= 500) break;
      continue;
    }
    if (!bodyTraffic) {
      bodyTraffic = parseBodyInfo(r.data);
    }
  }

  if (bodyTraffic) return { traffic: bodyTraffic, error: null, status: lastStatus || 200 };
  return { traffic: null, error: lastError || null, status: lastStatus };
}

function hashString(value) {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) hash = ((hash << 5) + hash) ^ value.charCodeAt(i);
  return (hash >>> 0).toString(36);
}

function localDateKey(date) {
  const d = date instanceof Date ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function todayUsed(url, traffic, nowDate) {
  if (!traffic || traffic.unlimited || !Number.isFinite(traffic.remaining)) return null;
  if (typeof $persistentStore === 'undefined' || !$persistentStore) return null;
  const key = `sub-traffic-hark.${hashString(url)}.day`;
  const today = localDateKey(nowDate);
  let snap = null;
  try {
    snap = JSON.parse($persistentStore.read(key) || 'null');
  } catch (e) {
    snap = null;
  }
  const hasCurUsed = Number.isFinite(traffic.used);
  const resetByRemaining =
    !snap ||
    typeof snap !== 'object' ||
    snap.date !== today ||
    !Number.isFinite(snap.start) ||
    traffic.remaining > snap.start + RESET_EPSILON_BYTES;
  const resetByUsed =
    hasCurUsed &&
    snap &&
    Number.isFinite(snap.startUsed) &&
    traffic.used + RESET_EPSILON_BYTES < snap.startUsed;

  if (resetByRemaining || resetByUsed) {
    const next = { date: today, start: traffic.remaining };
    if (hasCurUsed) next.startUsed = traffic.used;
    try {
      $persistentStore.write(JSON.stringify(next), key);
    } catch (e) {}
    return 0;
  }
  return Math.max(0, snap.start - traffic.remaining);
}

function daysUntil(ts, nowMs) {
  if (!Number.isFinite(ts) || ts <= 0) return null;
  const diff = ts - (Number.isFinite(nowMs) ? nowMs : Date.now());
  if (diff < 0) return Math.floor(diff / 86400000);
  return Math.ceil(diff / 86400000);
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function resetDays(dayStr, nowDate) {
  const raw = String(dayStr == null ? '' : dayStr).trim();
  if (!raw) return null;
  const day = Number(raw);
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  const now = nowDate instanceof Date ? nowDate : new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const thisMonthDay = Math.min(day, daysInMonth(y, m));
  let targetYear = y;
  let targetMonth = m;
  let targetDay = thisMonthDay;
  if (targetDay < d) {
    targetYear = m === 11 ? y + 1 : y;
    targetMonth = (m + 1) % 12;
    targetDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  }
  const todayUtc = Date.UTC(y, m, d);
  const targetUtc = Date.UTC(targetYear, targetMonth, targetDay);
  return Math.round((targetUtc - todayUtc) / 86400000);
}

function formatFailure(name, result) {
  if (result && result.status >= 400) return `${name}：读取失败 (HTTP ${result.status})`;
  if (result && result.error && /timeout|timed?\s*out/i.test(result.error)) return `${name}：读取超时，稍后刷新`;
  return `${name}：读取失败，检查链接或网络`;
}

let finished = false;
function finish(payload) {
  if (finished) return;
  finished = true;
  $done(payload);
}

function postNotify(title, subtitle, body) {
  try {
    if (typeof $notification !== 'undefined' && $notification && typeof $notification.post === 'function') {
      $notification.post(title, subtitle, body);
    }
  } catch (e) {}
}

function finishWithMode(mode, payload, notifySubtitle) {
  if (finished) return;
  if (mode === 'notify') {
    finished = true;
    postNotify(payload.title, notifySubtitle || '', payload.content);
    $done();
    return;
  }
  finish(payload);
}

let panelTitle = '订阅流量';
let runMode = 'panel';

(async () => {
  const env = parseArgs();
  panelTitle = env.WIDGET_TITLE || '订阅流量';
  runMode = String(env.MODE || 'panel').trim().toLowerCase() === 'notify' ? 'notify' : 'panel';
  const customUA = env.SUBSCRIPTION_USER_AGENT || '';
  const notifySwitch = String(env.NOTIFY_ENABLED == null || String(env.NOTIFY_ENABLED).trim() === '' ? 'true' : env.NOTIFY_ENABLED).trim().toLowerCase();
  if (runMode === 'notify' && ['false', '0', 'no', 'off'].includes(notifySwitch)) {
    finished = true;
    $done();
    return;
  }

  const subs = [];
  for (let i = 1; i <= MAX_SUBS; i += 1) {
    const url = env[`SUB${i}_URL`] || '';
    if (!url) continue;
    subs.push({
      url,
      name: env[`SUB${i}_NAME`] || `订阅 ${i}`,
      totalGB: env[`SUB${i}_TOTAL_GB`] || '',
      resetDay: env[`SUB${i}_RESET_DAY`] || '',
    });
  }

  if (!subs.length) {
    finishWithMode(runMode, {
      title: panelTitle,
      content: '未填写订阅链接：编辑模块参数 SUB1_URL 后刷新',
      style: 'info',
      icon: 'link.badge.plus',
      'icon-color': '#FF9500',
    }, '未配置订阅链接');
    return;
  }

  const now = new Date();
  const nowMs = now.getTime();
  const deadlineMs = nowMs + PANEL_BUDGET_MS;

  const results = await Promise.all(
    subs.map(async sub => {
      if (!/^https?:\/\//i.test(sub.url)) {
        return { sub, invalidUrl: true, traffic: null, error: 'invalid-url', status: 0 };
      }
      try {
        const res = await fetchSub(sub.url, customUA, deadlineMs);
        return { sub, invalidUrl: false, traffic: res.traffic, error: res.error, status: res.status };
      } catch (e) {
        return { sub, invalidUrl: false, traffic: null, error: String(e), status: 0 };
      }
    })
  );

  const blocks = [];
  const notifyLines = [];
  let worst = 'good';
  let failCount = 0;

  for (const item of results) {
    const { sub, invalidUrl, traffic } = item;
    if (invalidUrl) {
      failCount += 1;
      worst = 'alert';
      blocks.push([`【${sub.name}】链接格式无效（需以 http/https 开头）`]);
      notifyLines.push(`${sub.name}：链接无效`);
      continue;
    }
    if (!traffic) {
      failCount += 1;
      worst = 'alert';
      blocks.push([`【${formatFailure(sub.name, item)}】`]);
      notifyLines.push(`${sub.name}：读取失败`);
      continue;
    }
    if (!traffic.unlimited && !Number.isFinite(traffic.total) && Number.isFinite(traffic.remaining)) {
      const parsedGB = Number(sub.totalGB);
      const planGB = Number.isFinite(parsedGB) && parsedGB > 0 ? parsedGB : 100;
      traffic.total = planGB * 1024 ** 3;
      traffic.used = Math.max(0, traffic.total - traffic.remaining);
    }
    const pct =
      !traffic.unlimited &&
      Number.isFinite(traffic.total) &&
      traffic.total > 0 &&
      Number.isFinite(traffic.remaining)
        ? Math.max(0, Math.min(100, Math.round((traffic.remaining / traffic.total) * 100)))
        : null;
    if (pct != null && pct <= 10) worst = 'alert';
    const remaining = traffic.unlimited
      ? '不限量'
      : `剩余 ${fmtBytes(traffic.remaining)}${pct != null ? `（${pct}%）` : ''}`;
    const block = [`【${sub.name}】${remaining}`];
    notifyLines.push(
      traffic.unlimited ? `${sub.name}：不限量` : `${sub.name}：剩余 ${fmtBytes(traffic.remaining)}`
    );
    if (Number.isFinite(traffic.used)) block.push(`已用：${fmtBytes(traffic.used)}`);
    const today = todayUsed(sub.url, traffic, now);
    if (today != null) block.push(`今日：${fmtBytes(today)}`);
    const exp = daysUntil(traffic.expireAt, nowMs);
    if (exp != null) {
      if (exp < 0) {
        worst = 'alert';
        block.push('到期：已到期');
      } else {
        block.push(exp === 0 ? '到期：今日' : `到期：${exp} 天`);
      }
    }
    const reset = resetDays(sub.resetDay, now);
    if (reset != null) block.push(reset === 0 ? '重置：今日' : `重置：${reset} 天`);
    blocks.push(block);
  }

  const lines = [];
  blocks.forEach((block, index) => {
    if (index) lines.push('');
    lines.push(...block);
  });
  if (failCount === subs.length) worst = 'error';
  const finishNow = new Date();
  const fhh = String(finishNow.getHours()).padStart(2, '0');
  const fmm = String(finishNow.getMinutes()).padStart(2, '0');
  if (lines.length) lines.push('');
  lines.push(`更新 ${finishNow.getMonth() + 1}-${finishNow.getDate()} ${fhh}:${fmm}`);

  const iconColor = worst === 'error' ? '#FF3B30' : worst === 'alert' ? '#FF9500' : '#0A84FF';
  const notifySubtitle =
    failCount === subs.length
      ? '全部读取失败'
      : failCount > 0
        ? `成功 ${subs.length - failCount} · 失败 ${failCount}`
        : '';
  finishWithMode(runMode, {
    title: panelTitle,
    content: runMode === 'notify' ? notifyLines.join('\n') : lines.join('\n'),
    style: worst,
    icon: worst === 'error' ? 'exclamationmark.triangle.fill' : 'chart.pie.fill',
    'icon-color': iconColor,
  }, notifySubtitle);
})().catch(() => {
  finishWithMode(runMode, {
    title: panelTitle,
    content: '脚本运行出错，稍后刷新重试',
    style: 'error',
    icon: 'exclamationmark.triangle.fill',
    'icon-color': '#FF3B30',
  }, '脚本运行出错');
});
