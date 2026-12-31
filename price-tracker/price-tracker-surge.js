// 全网商品比价与追踪 — Surge 原生 Panel + Cron 脚本
// 数据源：什么值得买移动端接口 + 慢慢买折扣搜索页（双源免登录、零 API Key）
// 隐私说明：无遥测、无广告、无上报，所有缓存与提醒去重状态仅保存在本机 $persistentStore。
// 参数由 .sgmodule 的 #!arguments 传入，格式 KEY=value 以 #@# 分隔。

'use strict';

const SMZDM_API_BASE = 'https://api.smzdm.com/v1/list';
const SMZDM_DETAIL_BASE = 'https://api.smzdm.com/v1/faxian/articles/';
const SMZDM_UA = 'smzdm_android_V10.4.25 rv:865 (MI 9;Android10;zh)smzdmapp';
const MMB_SEARCH_BASE = 'https://s.manmanbuy.com/pc/search/result';
const MMB_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MMB_TIMEOUT_SEC = 8;
const CACHE_KEY = 'price_tracker_cache_v10';
const DETAIL_CACHE_KEY = 'price_tracker_detail_v1';
const NOTIFY_KEY = 'price_tracker_notify_v1';
const MAX_KEYWORDS = 3;
const MAX_LIMIT = 8;
const DEFAULT_LIMIT = 5;
const DEFAULT_REFRESH_HOURS = 6;
const MANUAL_DEBOUNCE_MS = 15000;
const REQUEST_TIMEOUT_SEC = 10;
const DETAIL_TIMEOUT_SEC = 5;
const MAX_DETAIL_CHECKS = 20;
const MAX_DETAIL_PER_PLATFORM = 5;
const MAX_DETAIL_CACHE_ENTRIES = 120;
const MIN_VARIANT_HITS = 3;
const FETCH_LIMIT = 50;
const SLOT_VARIANTS = ['标准版', '无线版'];
const DEFAULT_CHANNEL_LABELS = { '京东': '自营', '拼多多': '百补', '唯品会': '自营', '抖音商城': '' };
const FRESH_SUPPLEMENT_MS = 7 * 24 * 3600 * 1000;

// 内置数码配件过滤词（仅当用户追踪词本身不包含对应词时才过滤）
const ACCESSORY_WORDS = [
  '保护壳', '手机壳', '保护套', '耳塞', '耳罩',
  '挂绳', '防丢绳', '支架', '底座', '收纳',
  '贴膜', '防尘贴', '清洁笔', '充电线', '数据线',
  '转接线', '转接头', '壳', '膜', '套',
];

// 若用户追踪词明显在查配件/充电外设，则不按“数码配件”类目过滤
const ACCESSORY_INTENT_HINTS = ACCESSORY_WORDS.concat([
  '充电器', '充电头', '快充头', '快充', '氮化镓', '电源',
  '插排', '扩展坞', '拓展坞', '读卡器', '移动电源', '充电宝',
  '配件', '耳机套', '耳机壳', '线',
]);

const ACCESSORY_CATEGORY_NAMES = ['数码配件', '手机配件', '电脑配件', '耳机配件', '影音配件'];

const DEFAULT_PLATFORMS = ['京东', '拼多多', '唯品会', '抖音商城'];

const MALL_ALIAS = {
  '京东商城': '京东',
  '京东自营': '京东',
  '京东国际': '京东',
  '抖音': '抖音商城',
  '抖音商城': '抖音商城',
  '抖音电商': '抖音商城',
  '抖音超值购': '抖音商城',
  '抖音百亿补贴': '抖音商城',
  '抖音自营': '抖音商城',
  '抖音商城自营': '抖音商城',
  '苏宁易购': '苏宁',
  '亚马逊中国': '亚马逊',
  '亚马逊海外购': '亚马逊',
  '海外购': '亚马逊',
  '拼多多百亿补贴': '拼多多',
};

const MALL_PREFIX_RULES = [
  ['京东', '京东'],
  ['苏宁', '苏宁'],
  ['抖音', '抖音商城'],
  ['亚马逊', '亚马逊'],
  ['拼多多', '拼多多'],
  ['唯品会', '唯品会'],
  ['得物', '得物'],
];

let doneCalled = false;
function safeDone(payload) {
  if (doneCalled) return;
  doneCalled = true;
  if (typeof $done === 'function') {
    if (payload === undefined) $done();
    else $done(payload);
  }
}

/* ==================== 参数解析与工具 ==================== */

function stripQuotes(val) {
  let s = val == null ? '' : String(val).trim();
  if (s.length >= 2) {
    const first = s[0];
    const last = s[s.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      s = s.slice(1, -1).trim();
    }
  }
  return s;
}

function parseArgs() {
  const env = {};
  if (typeof $argument === 'undefined' || $argument == null) return env;
  if (typeof $argument === 'object') {
    Object.keys($argument).forEach((k) => {
      env[String(k).trim()] = stripQuotes($argument[k]);
    });
    return env;
  }
  const raw = String($argument);
  if (!raw.trim()) return env;
  const parts = raw.indexOf('#@#') >= 0 ? raw.split('#@#') : raw.split('&');
  parts.forEach((part) => {
    const idx = part.indexOf('=');
    if (idx <= 0) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1);
    env[key] = stripQuotes(val);
  });
  return env;
}

function parseBool(val, defaultVal) {
  const s = String(val == null ? '' : val).trim().toLowerCase();
  if (!s) return Boolean(defaultVal);
  if (s === 'true' || s === '1' || s === 'yes' || s === 'on' || s === '是' || s === '开') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'off' || s === '否' || s === '关') return false;
  return Boolean(defaultVal);
}

function parseNumber(val, defaultVal) {
  const s = String(val == null ? '' : val).replace(/[,，\s¥￥元]/g, '');
  if (!s) return defaultVal;
  const n = Number(s);
  return Number.isFinite(n) ? n : defaultVal;
}

function splitList(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/[,，;；]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseConfig(env) {
  const mode = (String(env.MODE || 'panel').trim().toLowerCase() === 'notify') ? 'notify' : 'panel';
  const rawKeywords = splitList(env.KEYWORDS || 'AirPods 5');
  const seenKw = new Set();
  const keywords = [];
  rawKeywords.forEach((kw) => {
    const norm = normalizeCompact(kw);
    if (!norm || seenKw.has(norm)) return;
    seenKw.add(norm);
    if (keywords.length < MAX_KEYWORDS) keywords.push(kw);
  });

  const rawTargets = splitList(env.TARGET_PRICES || '0');
  const targets = keywords.map((_, i) => {
    const t = i < rawTargets.length ? parseNumber(rawTargets[i], 0) : 0;
    return t > 0 ? t : 0;
  });

  const excludeWords = splitList(env.EXCLUDE_WORDS || '').map((w) => w.toLowerCase());
  const minPrice = Math.max(0, parseNumber(env.MIN_PRICE, 0));
  const limitRaw = Math.round(parseNumber(env.LIMIT, DEFAULT_LIMIT));
  const limit = Math.max(1, Math.min(MAX_LIMIT, limitRaw || DEFAULT_LIMIT));
  const refreshRaw = parseNumber(env.REFRESH_HOURS, DEFAULT_REFRESH_HOURS);
  const refreshHours = Math.max(0, Math.min(168, Number.isFinite(refreshRaw) ? refreshRaw : DEFAULT_REFRESH_HOURS));
  const title = String(env.TITLE || '全网比价').trim() || '全网比价';
  const notifyEnabled = parseBool(env.NOTIFY_ENABLED, true);
  const perPlatform = parseBool(env.PER_PLATFORM, true);
  const officialOnly = parseBool(env.OFFICIAL_ONLY, true);
  const rawPlatforms = String(env.PLATFORMS == null ? '' : env.PLATFORMS).trim();
  const platforms = [];
  if (rawPlatforms && rawPlatforms.toUpperCase() !== 'ALL') {
    const seenPlat = new Set();
    splitList(rawPlatforms).forEach((pl) => {
      const norm = formatMallName(pl);
      if (norm && !seenPlat.has(norm)) {
        seenPlat.add(norm);
        platforms.push(norm);
      }
    });
  } else if (!rawPlatforms) {
    DEFAULT_PLATFORMS.forEach((pl) => platforms.push(pl));
  }
  const policy = String(env.POLICY || 'DIRECT').trim();

  return {
    mode,
    keywords,
    targets,
    excludeWords,
    minPrice,
    limit,
    refreshHours,
    title,
    notifyEnabled,
    perPlatform,
    officialOnly,
    platforms,
    policy,
  };
}

function buildCacheFingerprint(cfg) {
  return JSON.stringify({
    v: 10,
    k: cfg.keywords.map(normalizeCompact),
    e: cfg.excludeWords.slice().sort(),
    m: cfg.minPrice,
    p: cfg.perPlatform,
    o: cfg.officialOnly,
    pl: cfg.platforms,
  });
}

function isManualButtonTrigger() {
  try {
    if (typeof $trigger !== 'undefined' && $trigger === 'button') return true;
    if (typeof $input !== 'undefined' && $input && $input.$trigger === 'button') return true;
  } catch (_) {}
  return false;
}

/* ==================== 存储与时间 ==================== */

function readStoreJSON(key, fallback) {
  try {
    if (typeof $persistentStore === 'undefined') return fallback;
    const raw = $persistentStore.read(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeStoreJSON(key, obj) {
  try {
    if (typeof $persistentStore === 'undefined') return false;
    return $persistentStore.write(JSON.stringify(obj), key);
  } catch (_) {
    return false;
  }
}

function bjParts(tsMs) {
  const d = new Date(tsMs + 8 * 3600 * 1000);
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return {
    year: d.getUTCFullYear(),
    month: pad(d.getUTCMonth() + 1),
    day: pad(d.getUTCDate()),
    hour: pad(d.getUTCHours()),
    minute: pad(d.getUTCMinutes()),
    dateStr: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    mmdd: `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    hhmm: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}

function formatItemDate(row, nowMs) {
  const pub = Number(row && row.publish_date_lt);
  if (Number.isFinite(pub) && pub > 1000000000) {
    return bjParts(pub * 1000).mmdd;
  }
  const ad = String((row && row.article_date) || '').trim();
  if (/^\d{1,2}-\d{1,2}$/.test(ad)) return ad;
  if (/^\d{1,2}:\d{2}$/.test(ad)) return bjParts(nowMs).mmdd;
  return '';
}

function parseMmbTimeToUnixSec(timeStr, nowMs) {
  const s = String(timeStr || '').trim();
  if (!s) return 0;
  const nowBj = bjParts(nowMs);
  let m = s.match(/^(\d+)\s*分钟前$/);
  if (m) return Math.floor((nowMs - Number(m[1]) * 60000) / 1000);
  m = s.match(/^(\d+)\s*小时前$/);
  if (m) return Math.floor((nowMs - Number(m[1]) * 3600000) / 1000);
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (m) {
    const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T${(m[4] || '00').padStart(2, '0')}:${m[5] || '00'}:00+08:00`;
    const ts = Date.parse(iso);
    return Number.isFinite(ts) ? Math.floor(ts / 1000) : 0;
  }
  m = s.match(/^(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (m) {
    let year = nowBj.year;
    const mon = Number(m[1]);
    const day = Number(m[2]);
    let ts = Date.parse(`${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}T${(m[3] || '00').padStart(2, '0')}:${m[4] || '00'}:00+08:00`);
    if (Number.isFinite(ts) && ts > nowMs + 86400000) {
      year -= 1;
      ts = Date.parse(`${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}T${(m[3] || '00').padStart(2, '0')}:${m[4] || '00'}:00+08:00`);
    }
    return Number.isFinite(ts) ? Math.floor(ts / 1000) : 0;
  }
  m = s.match(/^昨天\s*(\d{1,2}):(\d{2})$/);
  if (m) {
    const yBj = bjParts(nowMs - 86400000);
    const ts = Date.parse(`${yBj.dateStr}T${m[1].padStart(2, '0')}:${m[2]}:00+08:00`);
    return Number.isFinite(ts) ? Math.floor(ts / 1000) : 0;
  }
  m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    const ts = Date.parse(`${nowBj.dateStr}T${m[1].padStart(2, '0')}:${m[2]}:00+08:00`);
    return Number.isFinite(ts) ? Math.floor(ts / 1000) : 0;
  }
  return 0;
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtmlTags(str) {
  return decodeHtmlEntities(String(str || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function normalizeMmbPriceText(priceRaw) {
  const s = String(priceRaw || '').trim();
  if (!s) return '';
  return s.replace(/^(?:领[券卷]到手|券后价?|实付低?至?|到手价?|活动价)\s*/i, '').trim();
}

function parseMmbDiscountHtml(html, nowMs) {
  const text = String(html || '');
  if (!text) return [];
  if (/alival\.manmanbuy\.com\/verify\.html|人机验证/i.test(text) && text.indexOf('DiscountItemPC_box__') < 0) {
    throw new Error('慢慢买触发人机验证');
  }
  const parts = text.split(/<div class="DiscountItemPC_box__[^"]*"[^>]*>/);
  const rows = [];
  for (let i = 1; i < parts.length; i++) {
    const chunk = parts[i].slice(0, 3800);
    const urlM = chunk.match(/href="(https:\/\/cu\.manmanbuy\.com\/discuxiao_(\d+)\.aspx)"/i);
    if (!urlM) continue;
    const cxid = urlM[2];
    const itemUrl = urlM[1];
    const titleM = chunk.match(/DiscountItemPC_itemTitle__[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
    const subM = chunk.match(/DiscountItemPC_itemSubTitle__[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
    const tagBoxM = chunk.match(/DiscountItemPC_itemTagBox__[^>]*>([\s\S]*?)<\/div>/i);
    const mallM = chunk.match(/DiscountItemPC_itemMall__[^>]*>([\s\S]*?)<\/(?:span|a|div)>/i);
    const timeM = chunk.match(/DiscountItemPC_itemTime__[^>]*>([\s\S]*?)<\/(?:span|div)>/i);
    const coverBadgeM = chunk.match(/DiscountItemPC_itemCover__[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>/i);
    const title = stripHtmlTags(titleM ? titleM[1] : '');
    const priceTextRaw = stripHtmlTags(subM ? subM[1] : '');
    const mall = stripHtmlTags(mallM ? mallM[1] : '');
    const timeStr = stripHtmlTags(timeM ? timeM[1] : '');
    const tagsText = tagBoxM ? stripHtmlTags(tagBoxM[1]) : '';
    const badgeText = coverBadgeM ? stripHtmlTags(coverBadgeM[1]) : '';
    const expired = /^(?:已结束|已过期|已售罄|已失效)/.test(title) || /discountExpired|itemExpired/i.test(chunk.slice(0, 400));
    const pubTs = parseMmbTimeToUnixSec(timeStr, nowMs);
    const tagArr = [];
    if (tagsText) tagsText.split(/\s+/).forEach((t) => { if (t) tagArr.push(t); });
    if (badgeText && tagArr.indexOf(badgeText) < 0) tagArr.push(badgeText);
    rows.push({
      source: 'mmb',
      article_id: 'mmb_' + cxid,
      article_channel_id: '1',
      article_mall: mall,
      article_title: title,
      article_price: normalizeMmbPriceText(priceTextRaw),
      article_subtitle: priceTextRaw,
      article_tag_arr: tagArr,
      article_url: itemUrl,
      publish_date_lt: pubTs > 0 ? String(pubTs) : '0',
      article_date: timeStr.slice(0, 5),
      stock_status: expired ? '1' : '0',
    });
  }
  return rows;
}

function formatPrice(n) {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n - Math.round(n)) < 0.001) return String(Math.round(n));
  return n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

/* ==================== 标准化、匹配与过滤 ==================== */

function normalizeCompact(str) {
  return String(str || '').toLowerCase().replace(/\s+/g, '');
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getQueryVariants(keyword) {
  const primary = String(keyword || '').trim();
  const variants = [];
  if (!primary) return variants;
  variants.push(primary);

  const spaced = primary
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  if (spaced && spaced.toLowerCase() !== primary.toLowerCase()) {
    variants.push(spaced);
  }

  const compact = primary
    .replace(/([a-zA-Z])\s+(\d)/g, '$1$2')
    .replace(/(\d)\s+([a-zA-Z])/g, '$1$2')
    .trim();
  if (compact && compact.toLowerCase() !== primary.toLowerCase() && variants.indexOf(compact) === -1) {
    variants.push(compact);
  }
  return variants;
}

function tokenizeKeyword(keyword) {
  const rawPieces = String(keyword || '')
    .toLowerCase()
    .split(/[\s_\-\/\\]+/)
    .filter(Boolean);
  const tokens = [];
  rawPieces.forEach((piece) => {
    const parts = piece.match(/[a-z]+|\d+|[^\x00-\x7f]+/g);
    if (parts) {
      parts.forEach((p) => {
        if (p) tokens.push(p);
      });
    }
  });
  return tokens;
}

function matchTokenWithBoundary(lowerTitle, token) {
  if (/^\d+$/.test(token)) {
    const re = new RegExp('(^|[^0-9])' + escapeRegex(token) + '([^0-9]|$)');
    return re.test(lowerTitle);
  }
  if (/^[a-z]+$/.test(token)) {
    const re = new RegExp('(^|[^a-z])' + escapeRegex(token) + '([^a-z]|$)');
    return re.test(lowerTitle);
  }
  return lowerTitle.indexOf(token) >= 0;
}

function matchesKeywordModel(title, keyword) {
  const rawTitle = String(title || '').trim();
  if (!rawTitle) return false;
  const lowerTitle = rawTitle.toLowerCase();
  const tokens = tokenizeKeyword(keyword);
  if (!tokens.length) return false;

  for (let i = 0; i < tokens.length; i++) {
    if (!matchTokenWithBoundary(lowerTitle, tokens[i])) return false;
  }

  // 对“英文词 + 数字”的型号对（如 AirPods + 5、iPhone + 17、XM + 6）要求相邻，
  // 防止把 AirPods Pro 3 / AirPods 4 混进 AirPods 3 / AirPods 5。
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (/^[a-z]+$/.test(a) && /^\d+$/.test(b)) {
      const pairRe = new RegExp('(^|[^a-z])' + escapeRegex(a) + '[\\s_\\-]*' + escapeRegex(b) + '([^0-9]|$)');
      if (!pairRe.test(lowerTitle)) return false;
    }
  }
  return true;
}

function isAccessoryRow(row, keyword) {
  const title = String((row && row.article_title) || '');
  const lowerTitle = title.toLowerCase();
  const lowerKw = normalizeCompact(keyword);

  // 如果用户本身就在搜配件/充电器，直接放行
  const kwWantsAccessory = ACCESSORY_INTENT_HINTS.some((w) => lowerKw.indexOf(normalizeCompact(w)) >= 0);

  // 1) 类目判断：如 电脑数码>数码配件>保护壳/数据线/充电器
  if (!kwWantsAccessory && Array.isArray(row && row.article_category)) {
    const catTitles = row.article_category
      .map((c) => (c && (c.title || c.name)) || '')
      .filter(Boolean);
    if (catTitles.some((t) => ACCESSORY_CATEGORY_NAMES.indexOf(t) >= 0)) {
      return true;
    }
  }

  // 2) 标题配件词判断：先把“含收纳套/送挂绳/赠保护壳”等主机赠品短语抹掉后再检查，避免误杀正品套装
  const bundlePattern = /(?:含|送|赠|附赠|附送|加赠|搭配|配)\s*(?:透明|硅胶|防摔|便携|原装|皮质|软|硬|磁吸|全包){0,3}(?:保护壳|手机壳|保护套|耳机套|耳机壳|收纳套|收纳袋|收纳包|收纳盒|挂绳|防丢绳|耳塞|耳罩|贴膜|防尘贴|清洁笔|充电线|数据线|支架|底座|壳|膜|套)/gi;
  const cleanedTitle = lowerTitle.replace(bundlePattern, '');

  for (let i = 0; i < ACCESSORY_WORDS.length; i++) {
    const word = ACCESSORY_WORDS[i];
    if (lowerKw.indexOf(word) >= 0) continue;
    if (cleanedTitle.indexOf(word) >= 0) return true;
  }
  return false;
}

function isExpiredOrSoldOut(row) {
  if (!row || typeof row !== 'object') return true;
  if (String(row.article_is_timeout || '').trim() !== '') return true;
  if (String(row.article_is_sold_out || '').trim() !== '') return true;
  const stockStatus = String(row.stock_status == null ? '0' : row.stock_status).trim();
  if (stockStatus !== '' && stockStatus !== '0') return true;

  const statusText = [
    row.article_status_name || '',
    row.stock_status_name || '',
  ].join('|');
  if (/(过期|售罄|已售罄|无货|已失效|下架)/.test(statusText)) return true;

  const priceText = String(row.article_price || '');
  if (/(过期|售罄|已售罄|无货|已失效|下架)\s*\|/.test(priceText)) return true;
  return false;
}

function isValidDealChannel(row) {
  const ch = String((row && row.article_channel_id) || '').trim();
  if (ch !== '1' && ch !== '2') return false;
  const url = String((row && row.article_url) || '').toLowerCase();
  if (url.indexOf('post.smzdm.com') >= 0) return false;
  if (String((row && row.article_tag) || '').trim() === '原创') return false;
  return true;
}

function parsePrice(priceRaw) {
  if (priceRaw == null) return null;
  const raw = String(priceRaw).trim();
  if (!raw) return null;
  if (raw[0] === '#') return null;
  if (/(过期|售罄|已售罄|无货|已失效|下架)\s*\|/.test(raw)) return null;

  // 只解析主价格段（去掉括号内的券/淘金币说明）
  const mainPart = raw.split(/[（(]/)[0].trim();
  if (!mainPart) return null;
  if (/^(?:满|直降|立减|降|减|返|赠|最高|至高|每满)/.test(mainPart)) return null;
  if (/[折%]/.test(mainPart) && !/(?:¥|￥|元)/.test(mainPart)) return null;

  const m = mainPart.match(/^(?:¥|￥|RMB\s*)?(\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:元|块)?(?:\s*起|\s*包邮|\s*到手|\s*好价)?$/i);
  if (!m) return null;
  const num = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function matchesUserExclude(row, excludeWords) {
  if (!excludeWords || !excludeWords.length) return false;
  const hay = (String((row && row.article_title) || '') + ' ' + String((row && row.article_mall) || '')).toLowerCase();
  for (let i = 0; i < excludeWords.length; i++) {
    if (excludeWords[i] && hay.indexOf(excludeWords[i]) >= 0) return true;
  }
  return false;
}

function formatMallName(mall) {
  const m = String(mall || '').trim();
  if (!m) return '未知平台';
  if (/^(天猫|淘宝|手淘|聚划算)/.test(m)) return '';
  if (MALL_ALIAS[m]) return MALL_ALIAS[m];
  for (let i = 0; i < MALL_PREFIX_RULES.length; i++) {
    if (m.indexOf(MALL_PREFIX_RULES[i][0]) === 0) return MALL_PREFIX_RULES[i][1];
  }
  if (m.indexOf('海外购') >= 0) return '亚马逊';
  return m;
}

function collectRowChannelText(row, extraText) {
  const parts = [];
  if (row) {
    if (row.article_mall) parts.push(String(row.article_mall));
    if (row.article_title) parts.push(String(row.article_title));
    if (Array.isArray(row.article_tag_arr)) {
      row.article_tag_arr.forEach((t) => { if (t) parts.push(String(t)); });
    }
    if (row.article_tag) parts.push(String(row.article_tag));
    if (row.article_first_tag) parts.push(String(row.article_first_tag));
    if (Array.isArray(row.article_second_tag)) {
      row.article_second_tag.forEach((t) => { if (t) parts.push(String(t)); });
    }
    if (row.article_subtitle) parts.push(String(row.article_subtitle));
    if (row.article_type_name) parts.push(String(row.article_type_name));
  }
  if (extraText) parts.push(String(extraText));
  return parts.join(' ');
}

function stripSpecFalsePositives(text) {
  return String(text || '')
    .replace(/官方标配|官方正品|官方售后|官方保修|官方同款|官方质保|官方参数|官方价格|官方定价|官方渠道说明/g, ' ');
}

function classifyOfficialChannel(row, mall, extraText) {
  const rawText = collectRowChannelText(row, extraText);
  const text = stripSpecFalsePositives(rawText);
  const hasThirdParty = /(第三方|个人店铺|个人卖家|个人闲置|个人转让)/.test(text);

  if (mall === '京东') {
    if (hasThirdParty || /京喜自营/.test(text)) return { official: false, label: '', rejected: true };
    if (/京东国际自营|京东自营|自营旗舰店|自营/.test(text)) return { official: true, label: '自营', rejected: false };
    return { official: false, label: '', rejected: false };
  }
  if (mall === '拼多多') {
    if (hasThirdParty) return { official: false, label: '', rejected: true };
    if (/百亿补贴/.test(text)) return { official: true, label: '百补', rejected: false };
    if (/百亿会员券/.test(text)) return { official: true, label: '百亿', rejected: false };
    if (/拼多多精选爆款|拼多多值选好价/.test(text)) return { official: true, label: '精选', rejected: false };
    return { official: false, label: '', rejected: false };
  }
  if (mall === '唯品会') {
    if (/(第三方|个人店铺|个人卖家|个人)/.test(text)) return { official: false, label: '', rejected: true };
    return { official: true, label: '自营', rejected: false };
  }
  if (mall === '抖音商城') {
    if (/百亿补贴/.test(text)) return { official: true, label: '百补', rejected: false };
    if (/超值购/.test(text)) return { official: true, label: '超值购', rejected: false };
    if (/抖音商城自营|抖音自营|【自营】|官方自营|自营/.test(text)) return { official: true, label: '自营', rejected: false };
    return { official: true, label: '', rejected: false };
  }
  if (hasThirdParty) return { official: false, label: '', rejected: true };
  if (/自营/.test(text)) return { official: true, label: '自营', rejected: false };
  if (/百亿补贴/.test(text)) return { official: true, label: '百补', rejected: false };
  if (/官方旗舰|旗舰店/.test(text)) return { official: true, label: '旗舰', rejected: false };
  if (/官方直营|品牌直营/.test(text)) return { official: true, label: '官方', rejected: false };
  return { official: false, label: '', rejected: false };
}

function formatMallDisplay(it) {
  return it && it.channelLabel ? `${it.mall}(${it.channelLabel})` : (it && it.mall ? it.mall : '未知平台');
}

function stripWirelessHeadphoneNoise(text) {
  return String(text || '')
    .replace(/真无线|无线蓝牙|无线耳机|无线通话|无线降噪|无线连接|无线音频|无线立体声|无线耳麦|无线音乐/gi, ' ');
}

function parseKeywordTarget(rawKeyword) {
  const s = String(rawKeyword || '').trim();
  const m = s.match(/^(.*?)[\s（(]*(标准版|无线版)[）)]*$/);
  if (m) {
    const baseKw = m[1].trim();
    if (normalizeCompact(baseKw).length >= 2) {
      return { displayKw: s, baseKw, targetVariant: m[2] };
    }
  }
  return { displayKw: s, baseKw: s, targetVariant: '' };
}

function matchChargingVariantInText(rawText) {
  const cleaned = stripWirelessHeadphoneNoise(rawText);
  if (!cleaned.trim()) return '';

  const dualChoiceRe = /(?:配\s*usb(?:\s*[\-]?\s*c)?\s*[\/|或、]\s*配?\s*无线|配\s*无线\s*[\/|或、]\s*配?\s*usb(?:\s*[\-]?\s*c)?|有线\s*[\/|或、]\s*无线|无线\s*[\/|或、]\s*有线|标准(?:版|款)?\s*[\/|或、]\s*无线(?:版|款)?|无线(?:版|款)?\s*[\/|或、]\s*标准(?:版|款)?|基础(?:版|款)?\s*[\/|或、]\s*无线(?:版|款)?|无线(?:版|款)?\s*[\/|或、]\s*基础(?:版|款)?|普通(?:版|款)?\s*[\/|或、]\s*无线(?:版|款)?|无线(?:版|款)?\s*[\/|或、]\s*普通(?:版|款)?)(?:充电盒|充盒|盒|版|款|版本)?/i;
  if (dualChoiceRe.test(cleaned)) return '';

  const cleanedForWireless = cleaned.replace(/不支持无线充(?:电)?/gi, ' ');
  const wirelessRe = /支持无线充(?:电)?|配\s*无线(?:充电盒|充盒|充电|盒|版本|版|款)?|无线充电盒|无线充盒|无线盒|无线版本|无线版|无线款|magsafe\s*充电盒|magsafe|qi2/i;
  const standardRe = /不支持无线充(?:电)?|配\s*usb(?:\s*[\-]?\s*c)?(?:\s*充电盒|充盒|盒|版本|版|款)?|有线充电盒|有线充电|有线充盒|有线盒|有线版本|有线版|有线款|usb[\s\-]?c\s*充电盒|type[\s\-]?c\s*充电盒|标准版|基础版|普通版|普通款/i;

  const wMatch = cleanedForWireless.match(wirelessRe);
  const sMatch = cleaned.match(standardRe);

  if (wMatch && sMatch) {
    return wMatch.index < sMatch.index ? '无线版' : '标准版';
  }
  if (wMatch) return '无线版';
  if (sMatch) return '标准版';
  return '';
}

function detectChargingVariant(title, extraText) {
  const fromTitle = matchChargingVariantInText(title);
  if (fromTitle) return fromTitle;
  if (extraText) return matchChargingVariantInText(extraText);
  return '';
}

function charDisplayWidth(ch) {
  return ch.codePointAt(0) <= 0x7f ? 1 : 2;
}

function measureDisplayWidth(str) {
  const chars = Array.from(String(str || ''));
  let w = 0;
  for (let i = 0; i < chars.length; i++) w += charDisplayWidth(chars[i]);
  return w;
}

function truncateDisplayWidth(str, maxWidth) {
  const chars = Array.from(String(str || '').trim());
  let width = 0;
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const cw = charDisplayWidth(chars[i]);
    if (width + cw > maxWidth) {
      while (out.length > 0 && width > maxWidth - 1) {
        const arr = Array.from(out);
        const popped = arr.pop();
        out = arr.join('');
        width -= charDisplayWidth(popped);
      }
      return out.replace(/[\s·\-/,，]+$/, '') + '…';
    }
    out += chars[i];
    width += cw;
  }
  return out;
}

function compactTitle(title, keyword) {
  let s = String(title || '').trim();
  // 去掉移动端前缀
  s = s.replace(/^移动端[：:]\s*/, '');
  // 去掉关键词本身（允许空格）
  const tokens = tokenizeKeyword(keyword);
  if (tokens.length >= 2) {
    const kwPattern = tokens.map(escapeRegex).join('[\\s_\\-]*') + '(?:\\s*代)?';
    const stripped = s.replace(new RegExp(kwPattern, 'ig'), ' ');
    if (stripped.replace(/\s+/g, '').length >= 2) s = stripped;
  } else if (keyword) {
    const stripped = s.replace(new RegExp(escapeRegex(keyword) + '(?:\\s*代)?', 'ig'), ' ');
    if (stripped.replace(/\s+/g, '').length >= 2) s = stripped;
  }
  // 精简常见冗余词
  s = s
    .replace(/Apple\s*\/\s*苹果|苹果|Apple/gi, '')
    .replace(/适用(?:苹果|安卓|iPhone|iPad|Mac|手机|平板|\s|\d)+/gi, ' ')
    .replace(/适用于|适用/g, ' ')
    .replace(/无线充电盒版本|无线充电盒/g, '无线盒')
    .replace(/有线充电盒/g, '有线盒')
    .replace(/USB-C\s*充电盒/gi, 'C口盒')
    .replace(/MagSafe\s*充电盒/gi, '磁吸盒')
    .replace(/支持主动降噪/g, '降噪')
    .replace(/主动降噪/g, '降噪')
    .replace(/无线蓝牙耳机|蓝牙无线耳机|真无线蓝牙耳机|头戴式蓝牙耳机|蓝牙耳机|无线耳机|头戴式|半入耳式|入耳式|超长续航/g, ' ')
    .replace(/官方标配|白色|搭配|版本/g, ' ')
    .replace(/配(?=(?:无线|有线|USB|MagSafe))/gi, '')
    .replace(/[（）()【】\[\]·・]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 若同时包含充电盒/版本等具体规格词与泛词“降噪”，优先保留规格词避免单行过长
  const tokensClean = s.split(/\s+/).filter(Boolean);
  if (tokensClean.length > 1) {
    const specific = tokensClean.filter((t) => t !== '降噪' && t !== '降噪版' && t !== '降噪款');
    if (specific.length > 0 && tokensClean.some((t) => /无线盒|有线盒|C口盒|磁吸盒|充盒|USB-C盒|MagSafe盒|标准版|\d{4}款/.test(t))) {
      s = specific.join(' ');
    }
  }

  if (!s) s = String(title || '').trim();
  // 按显示宽度控制在约 6~8 单位内（ASCII=1，中文=2），搭配渠道标签后仍适配 iPhone 单行不换行
  const maxWidth = 8;
  const segs = s.split(/\s+/).filter(Boolean);
  if (segs.length > 1 && measureDisplayWidth(s) > maxWidth) {
    const first = segs[0];
    if (measureDisplayWidth(first) >= 4 && measureDisplayWidth(first) <= maxWidth) {
      return first;
    }
  }
  return truncateDisplayWidth(s, maxWidth);
}

function filterAndRankWithMeta(rows, keyword, cfg, nowMs, detailMap, targetVariant) {
  const seenKey = new Set();
  const matched = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isValidDealChannel(row)) continue;
    if (isExpiredOrSoldOut(row)) continue;

    const title = String(row.article_title || '').trim();
    if (!title) continue;
    if (!matchesKeywordModel(title, keyword)) continue;
    if (isAccessoryRow(row, keyword)) continue;
    if (matchesUserExclude(row, cfg.excludeWords)) continue;

    const price = parsePrice(row.article_price);
    if (price == null || price < cfg.minPrice) continue;

    const mall = formatMallName(row.article_mall);
    if (!mall) continue;
    if (cfg.platforms && cfg.platforms.length > 0 && cfg.platforms.indexOf(mall) < 0) continue;
    const articleId = String(row.article_id || '').trim();
    const extraText = detailMap && articleId && detailMap[articleId] ? detailMap[articleId] : '';
    const chInfo = classifyOfficialChannel(row, mall, extraText);
    if (cfg.officialOnly && !chInfo.official) continue;
    const pubTs = Number(row.publish_date_lt) || 0;
    const url = normalizeSafeUrl(
      row.article_url || (row.redirect_data && row.redirect_data.link) || '',
      articleId
    );
    const variant = detectChargingVariant(title, extraText);
    if (targetVariant && variant !== targetVariant) continue;
    const shortDesc = variant === '标准版'
      ? '标准版'
      : (variant === '无线版' ? '无线版' : compactTitle(title, keyword));

    matched.push({
      id: String(articleId || url || (mall + '_' + price + '_' + title)),
      source: row.source === 'mmb' ? 'mmb' : 'smzdm',
      mall,
      channelLabel: chInfo.label,
      official: chInfo.official,
      variant,
      price,
      priceRaw: String(row.article_price || '').trim(),
      title,
      shortDesc,
      url,
      pubTs,
      dateLabel: formatItemDate(row, nowMs),
    });
  }

  // 先按更新时间倒序，同平台同价同简化标题去重时保留最新一条
  matched.sort((a, b) => {
    if (b.pubTs !== a.pubTs) return b.pubTs - a.pubTs;
    const la = a.channelLabel ? 1 : 0;
    const lb = b.channelLabel ? 1 : 0;
    return lb - la;
  });
  const deduped = [];
  for (let i = 0; i < matched.length; i++) {
    const it = matched[i];
    const canon = it.shortDesc.toLowerCase().split(/\s+/).filter(Boolean).sort().join('');
    const k = it.mall + '|' + formatPrice(it.price) + '|' + canon;
    if (seenKey.has(k)) continue;
    seenKey.add(k);
    deduped.push(it);
  }

  // 严格按价格升序（最低价在前），同价按发布时间倒序
  deduped.sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    return b.pubTs - a.pubTs;
  });

  const totalDeals = deduped.length;
  const platformSet = new Set();
  const byMall = {};
  for (let i = 0; i < deduped.length; i++) {
    const it = deduped[i];
    platformSet.add(it.mall);
    if (!byMall[it.mall]) byMall[it.mall] = [];
    byMall[it.mall].push(it);
  }
  const perPlatformItems = [];
  Object.keys(byMall).forEach((mall) => {
    const list = byMall[mall]; // 已按价格升序、同价最新排序
    const standard = list.find((x) => x.variant === '标准版');
    const wireless = list.find((x) => x.variant === '无线版');
    if (standard || wireless) {
      if (standard) perPlatformItems.push(standard);
      if (wireless) perPlatformItems.push(wireless);
    } else if (list.length > 0) {
      perPlatformItems.push(list[0]);
    }
  });
  perPlatformItems.sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    return b.pubTs - a.pubTs;
  });
  const platformCount = platformSet.size;
  const items = cfg.perPlatform ? perPlatformItems : deduped;

  return { items, totalDeals, platformCount };
}

function filterAndRankRows(rows, keyword, cfg, nowMs) {
  return filterAndRankWithMeta(rows, keyword, cfg, nowMs).items;
}

/* ==================== 网络请求 ==================== */

function httpGetText(url, headers, policy, timeoutSec) {
  const tSec = Number.isFinite(timeoutSec) && timeoutSec > 0 ? timeoutSec : REQUEST_TIMEOUT_SEC;
  const req = {
    url,
    timeout: tSec,
    headers: headers || {},
  };
  if (policy) req.policy = policy;

  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('请求超时'));
    }, (tSec + 2) * 1000);

    try {
      $httpClient.get(req, (err, resp, body) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) {
          reject(new Error(String(err)));
          return;
        }
        const status = Number((resp && resp.status) || 0);
        if (status < 200 || status >= 300) {
          reject(new Error('HTTP ' + (status || 'ERR')));
          return;
        }
        resolve(String(body == null ? '' : body));
      });
    } catch (e) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(e);
    }
  });
}

async function httpGetJson(url, policy, timeoutSec) {
  const text = await httpGetText(url, {
    'User-Agent': SMZDM_UA,
    Accept: 'application/json',
  }, policy, timeoutSec);
  try {
    return JSON.parse(text);
  } catch (_) {
    throw new Error('返回数据非有效 JSON');
  }
}

async function fetchMmbRows(query, policy, nowMs) {
  const url = `${MMB_SEARCH_BASE}?c=discount&keyword=${encodeURIComponent(query)}&orderby=new&infoType=0&pageId=1`;
  const html = await httpGetText(url, {
    'User-Agent': MMB_UA,
    Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    Referer: 'https://www.manmanbuy.com/',
  }, policy, MMB_TIMEOUT_SEC);
  return parseMmbDiscountHtml(html, nowMs);
}

async function fetchKeywordRows(query, policy, offset) {
  const off = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  const url = `${SMZDM_API_BASE}?keyword=${encodeURIComponent(query)}&order=time&limit=${FETCH_LIMIT}&offset=${off}`;
  const json = await httpGetJson(url, policy);
  const rows = json && json.data && Array.isArray(json.data.rows) ? json.data.rows : null;
  if (!rows) {
    throw new Error('接口结构异常');
  }
  return rows;
}

function extractDetailChannelText(detailJson) {
  const dd = detailJson && detailJson.data && typeof detailJson.data === 'object' ? detailJson.data : null;
  if (!dd) return '';
  const parts = [];
  if (Array.isArray(dd.article_tag_list)) {
    dd.article_tag_list.forEach((t) => {
      const n = t && (t.name || t.display);
      if (n) parts.push(String(n));
    });
  }
  if (dd.article_filter_content) {
    parts.push(String(dd.article_filter_content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  return parts.join(' ').slice(0, 600);
}

function pruneDetailCache(cacheObj) {
  const keys = Object.keys(cacheObj || {});
  if (keys.length <= MAX_DETAIL_CACHE_ENTRIES) return cacheObj;
  keys.sort((a, b) => (Number((cacheObj[b] && cacheObj[b].t) || 0) - Number((cacheObj[a] && cacheObj[a].t) || 0)));
  const next = {};
  for (let i = 0; i < MAX_DETAIL_CACHE_ENTRIES; i++) next[keys[i]] = cacheObj[keys[i]];
  return next;
}

async function enrichDetailMap(rows, keyword, cfg, nowMs, priorityBuckets) {
  const detailMap = {};
  if (!cfg.officialOnly || !Array.isArray(rows) || !rows.length) return detailMap;

  const storedCache = readStoreJSON(DETAIL_CACHE_KEY, {});
  const byBucketOfficialPrice = {};
  const byBucketPending = {};
  const prioSet = priorityBuckets instanceof Set ? priorityBuckets : new Set();
  const prioMalls = new Set();
  prioSet.forEach((k) => { const idx = k.indexOf('|'); if (idx > 0) prioMalls.add(k.slice(0, idx)); });

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isValidDealChannel(row)) continue;
    if (isExpiredOrSoldOut(row)) continue;
    const title = String(row.article_title || '').trim();
    if (!title || !matchesKeywordModel(title, keyword)) continue;
    if (isAccessoryRow(row, keyword)) continue;
    if (matchesUserExclude(row, cfg.excludeWords)) continue;
    const price = parsePrice(row.article_price);
    if (price == null || price < cfg.minPrice) continue;
    const mall = formatMallName(row.article_mall);
    if (!mall) continue;
    if (cfg.platforms && cfg.platforms.length > 0 && cfg.platforms.indexOf(mall) < 0) continue;
    if (mall === '唯品会') continue;

    const id = String(row.article_id || '').trim();
    if (!/^\d+$/.test(id)) continue;
    const cachedEntry = storedCache[id];
    const cachedText = cachedEntry && typeof cachedEntry.x === 'string' ? cachedEntry.x : null;
    if (cachedText !== null) detailMap[id] = cachedText;

    const ch = classifyOfficialChannel(row, mall, cachedText || '');
    const variant = detectChargingVariant(title, cachedText || '');
    const bucketKey = mall + '|' + (variant || '_');
    if (ch.official) {
      if (byBucketOfficialPrice[bucketKey] == null || price < byBucketOfficialPrice[bucketKey]) {
        byBucketOfficialPrice[bucketKey] = price;
      }
      if (variant === '' && prioMalls.has(mall) && cachedText === null) {
        if (!byBucketPending[bucketKey]) byBucketPending[bucketKey] = [];
        byBucketPending[bucketKey].push({ id, price, forceVariantCheck: true });
      }
    } else if (!ch.rejected && cachedText === null) {
      if (!byBucketPending[bucketKey]) byBucketPending[bucketKey] = [];
      byBucketPending[bucketKey].push({ id, price });
    }
  }

  const toFetch = [];
  const seenIds = new Set();
  const bucketOrder = Object.keys(byBucketPending).sort((a, b) => {
    const pa = prioSet.has(a) ? 0 : (a.endsWith('|_') ? 1 : 2);
    const pb = prioSet.has(b) ? 0 : (b.endsWith('|_') ? 1 : 2);
    return pa - pb;
  });
  for (let mi = 0; mi < bucketOrder.length; mi++) {
    const bucketKey = bucketOrder[mi];
    const list = byBucketPending[bucketKey].sort((a, b) => {
      if (Boolean(a.forceVariantCheck) !== Boolean(b.forceVariantCheck)) {
        return a.forceVariantCheck ? -1 : 1;
      }
      return a.price - b.price;
    });
    const bestOfficial = byBucketOfficialPrice[bucketKey];
    let count = 0;
    for (let j = 0; j < list.length && count < MAX_DETAIL_PER_PLATFORM; j++) {
      const cand = list[j];
      if (!cand.forceVariantCheck && bestOfficial != null && cand.price > bestOfficial) break;
      if (seenIds.has(cand.id)) continue;
      seenIds.add(cand.id);
      toFetch.push(cand.id);
      count++;
      if (toFetch.length >= MAX_DETAIL_CHECKS) break;
    }
    if (toFetch.length >= MAX_DETAIL_CHECKS) break;
  }

  if (!toFetch.length) return detailMap;

  let cacheDirty = false;
  await Promise.all(toFetch.map(async (id) => {
    try {
      const json = await httpGetJson(SMZDM_DETAIL_BASE + encodeURIComponent(id), cfg.policy, DETAIL_TIMEOUT_SEC);
      const txt = extractDetailChannelText(json);
      detailMap[id] = txt;
      storedCache[id] = { t: nowMs, x: txt };
      cacheDirty = true;
    } catch (_) {
      // 单条详情查询失败不影响列表已有结果
    }
  }));

  if (cacheDirty) writeStoreJSON(DETAIL_CACHE_KEY, pruneDetailCache(storedCache));
  return detailMap;
}

function mergeRawRows(existing, incoming) {
  const seen = new Set();
  const out = [];
  const push = (row) => {
    if (!row || typeof row !== 'object') return;
    const key = String(row.article_id || row.article_url || '');
    if (key && seen.has(key)) return;
    if (key) seen.add(key);
    out.push(row);
  };
  existing.forEach(push);
  incoming.forEach(push);
  return out;
}

function getMissingSlotSet(items, cfg, slotVariants) {
  const missing = new Set();
  if (!cfg.perPlatform || !cfg.platforms || !cfg.platforms.length) return missing;
  const activeSlots = Array.isArray(slotVariants) && slotVariants.length ? slotVariants : SLOT_VARIANTS;
  const hit = new Set();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (activeSlots.indexOf(it.variant) >= 0) {
      hit.add(it.mall + '|' + it.variant);
    }
  }
  for (let pi = 0; pi < cfg.platforms.length; pi++) {
    for (let vi = 0; vi < activeSlots.length; vi++) {
      const key = cfg.platforms[pi] + '|' + activeSlots[vi];
      if (!hit.has(key)) missing.add(key);
    }
  }
  return missing;
}

async function searchDealsForKeyword(keyword, cfg, nowMs) {
  const parsedKw = parseKeywordTarget(keyword);
  const baseKw = parsedKw.baseKw;
  const targetVariant = parsedKw.targetVariant;
  const activeSlots = targetVariant ? [targetVariant] : SLOT_VARIANTS;
  const variants = getQueryVariants(baseKw);
  if (!variants.length) return { items: [], totalDeals: 0, platformCount: 0, sources: { smzdm: false, mmb: false } };

  const [smzdmRes, mmbRes] = await Promise.allSettled([
    fetchKeywordRows(variants[0], cfg.policy),
    fetchMmbRows(variants[0], cfg.policy, nowMs),
  ]);
  const smzdmOk = smzdmRes.status === 'fulfilled';
  const mmbOk = mmbRes.status === 'fulfilled';
  if (!smzdmOk && !mmbOk) {
    const errMsg = String((smzdmRes.reason && smzdmRes.reason.message) || (mmbRes.reason && mmbRes.reason.message) || '双源均拉取失败');
    throw new Error(errMsg);
  }
  let mergedRows = [];
  if (smzdmOk) mergedRows = mergeRawRows(mergedRows, smzdmRes.value);
  if (mmbOk) mergedRows = mergeRawRows(mergedRows, mmbRes.value);

  let detailMap = await enrichDetailMap(mergedRows, baseKw, cfg, nowMs);
  let result = filterAndRankWithMeta(mergedRows, baseKw, cfg, nowMs, detailMap, targetVariant);

  // 先试原词，若有效命中 <3 条则自动补查空格/紧凑变体并合并去重
  if (result.items.length < MIN_VARIANT_HITS && variants.length > 1) {
    for (let i = 1; i < variants.length; i++) {
      const [sExtra, mExtra] = await Promise.allSettled([
        fetchKeywordRows(variants[i], cfg.policy),
        mmbOk ? fetchMmbRows(variants[i], cfg.policy, nowMs) : Promise.resolve([]),
      ]);
      let gotNew = false;
      if (sExtra.status === 'fulfilled' && sExtra.value.length) {
        mergedRows = mergeRawRows(mergedRows, sExtra.value);
        gotNew = true;
      }
      if (mExtra.status === 'fulfilled' && mExtra.value.length) {
        mergedRows = mergeRawRows(mergedRows, mExtra.value);
        gotNew = true;
      }
      if (!gotNew) continue;
      const extraDetail = await enrichDetailMap(mergedRows, baseKw, cfg, nowMs);
      detailMap = Object.assign({}, detailMap, extraDetail);
      result = filterAndRankWithMeta(mergedRows, baseKw, cfg, nowMs, detailMap, targetVariant);
      if (result.items.length >= MIN_VARIANT_HITS) break;
    }
  }

  // 若检测到标准版/无线版（或关键词已指定版本）且槽位尚有缺失，仅做定向补搜填补缺失槽位（不覆盖首页新鲜好价）
  const hasVariantProduct = cfg.perPlatform && cfg.platforms && cfg.platforms.length > 0
    && (Boolean(targetVariant) || result.items.some((x) => x.variant === '标准版' || x.variant === '无线版'));
  if (hasVariantProduct && smzdmOk) {
    const missingSlots = getMissingSlotSet(result.items, cfg, activeSlots);
    if (missingSlots.size > 0) {
      const primaryIds = new Set(mergedRows.map((r) => String((r && (r.article_id || r.article_url)) || '')));
      const suppPlans = [{ query: variants[0], offset: FETCH_LIMIT }];
      const needStd = [...missingSlots].some((k) => k.endsWith('|标准版'));
      const needWireless = [...missingSlots].some((k) => k.endsWith('|无线版'));
      const needJdOrPddStd = missingSlots.has('京东|标准版') || missingSlots.has('拼多多|标准版');
      const needJdStd = missingSlots.has('京东|标准版');
      const needJdWireless = missingSlots.has('京东|无线版');
      const needPdd = missingSlots.has('拼多多|标准版') || missingSlots.has('拼多多|无线版');
      const needDy = missingSlots.has('抖音商城|标准版') || missingSlots.has('抖音商城|无线版');
      if (needStd) suppPlans.push({ query: `${variants[0]} 有线`, offset: 0 });
      if (needStd && targetVariant === '标准版') suppPlans.push({ query: `${variants[0]} 标准版`, offset: 0 });
      if (needJdStd) suppPlans.push({ query: `${variants[0]} 配USB`, offset: 0 });
      else if (needJdOrPddStd) suppPlans.push({ query: `${variants[0]} USB-C`, offset: 0 });
      if (needJdWireless) suppPlans.push({ query: `${variants[0]} 配无线`, offset: 0 });
      if (needWireless && targetVariant === '无线版') suppPlans.push({ query: `${variants[0]} 无线`, offset: 0 });
      if (needPdd) suppPlans.push({ query: `${variants[0]} 拼多多`, offset: 0 });
      if (needDy) suppPlans.push({ query: `${variants[0]} 抖音`, offset: 0 });

      let suppRows = [];
      await Promise.all(suppPlans.map(async (plan) => {
        try {
          const extra = await fetchKeywordRows(plan.query, cfg.policy, plan.offset);
          suppRows = mergeRawRows(suppRows, extra);
        } catch (_) {
          // 单路补搜失败不影响主结果
        }
      }));

      const onlyNewSuppRows = suppRows.filter((r) => {
        const key = String((r && (r.article_id || r.article_url)) || '');
        return key && !primaryIds.has(key);
      });
      if (onlyNewSuppRows.length > 0) {
        const suppDetailMap = await enrichDetailMap(onlyNewSuppRows, baseKw, cfg, nowMs, missingSlots);
        const suppResult = filterAndRankWithMeta(onlyNewSuppRows, baseKw, cfg, nowMs, suppDetailMap, targetVariant);
        const filled = result.items.slice();
        const filledKeys = new Set(filled.filter((x) => activeSlots.indexOf(x.variant) >= 0).map((x) => x.mall + '|' + x.variant));
        for (let i = 0; i < suppResult.items.length; i++) {
          const cand = suppResult.items[i];
          if (activeSlots.indexOf(cand.variant) < 0) continue;
          const slotKey = cand.mall + '|' + cand.variant;
          if (missingSlots.has(slotKey) && !filledKeys.has(slotKey)) {
            filled.push(Object.assign({}, cand, { fromSupplement: true }));
            filledKeys.add(slotKey);
          }
        }
        filled.sort((a, b) => {
          if (a.price !== b.price) return a.price - b.price;
          return b.pubTs - a.pubTs;
        });
        result = {
          items: filled,
          totalDeals: result.totalDeals + suppResult.totalDeals,
          platformCount: new Set(filled.map((x) => x.mall)).size,
        };
      }
    }
  }
  result.sources = { smzdm: smzdmOk, mmb: mmbOk };
  return result;
}

/* ==================== 面板与通知渲染 ==================== */

function formatSourcesTag(sources) {
  if (!sources || typeof sources !== 'object') return '';
  const s = Boolean(sources.smzdm);
  const m = Boolean(sources.mmb);
  if (s && m) return '双源';
  if (s) return '值得买';
  if (m) return '慢慢买';
  return '';
}

function buildPanelOutput(cfg, itemsByKw, meta) {
  const kws = cfg.keywords;
  const nowParts = bjParts(meta.updatedAt || Date.now());
  const single = kws.length === 1;
  const lines = [];
  let hasAnyHit = false;
  let anyTargetHit = false;

  if (single) {
    const kw = kws[0];
    const parsedKw = parseKeywordTarget(kw);
    const activeSlots = parsedKw.targetVariant ? [parsedKw.targetVariant] : SLOT_VARIANTS;
    const items = (itemsByKw && itemsByKw[kw]) || [];
    const st = (meta.statsByKw && meta.statsByKw[kw]) || null;
    const totalDeals = st && Number.isFinite(st.totalDeals) ? st.totalDeals : items.length;
    const platformCount = st && Number.isFinite(st.platformCount) ? st.platformCount : new Set(items.map((x) => x.mall)).size;
    const target = cfg.targets[0] || 0;
    const hasWhitelist = cfg.platforms && cfg.platforms.length > 0;
    const hasVariantMode = cfg.perPlatform && hasWhitelist
      && (Boolean(parsedKw.targetVariant) || items.some((x) => x.variant === '标准版' || x.variant === '无线版'));

    let showItems = [];
    let totalSlots = 0;
    let matchedSlots = 0;
    if (hasVariantMode) {
      const slotMap = {};
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (activeSlots.indexOf(it.variant) < 0) continue;
        const sk = it.mall + '|' + it.variant;
        if (!slotMap[sk]) slotMap[sk] = it;
      }
      const matchedList = Object.keys(slotMap).map((k) => slotMap[k]).sort((a, b) => {
        if (a.price !== b.price) return a.price - b.price;
        return b.pubTs - a.pubTs;
      });
      const missingList = [];
      for (let pi = 0; pi < cfg.platforms.length; pi++) {
        const mall = cfg.platforms[pi];
        for (let vi = 0; vi < activeSlots.length; vi++) {
          const variant = activeSlots[vi];
          if (!slotMap[mall + '|' + variant]) {
            missingList.push({ mall, variant });
          }
        }
      }
      showItems = matchedList;
      matchedSlots = matchedList.length;
      totalSlots = cfg.platforms.length * activeSlots.length;
      if (matchedList.length > 0) {
        hasAnyHit = true;
        const lowest = matchedList[0];
        if (target > 0 && lowest.price <= target) anyTargetHit = true;
      }
      let rowNo = 1;
      matchedList.forEach((it) => {
        const isOldSupp = it.fromSupplement && it.pubTs > 0 && ((meta.updatedAt || Date.now()) - it.pubTs * 1000) > FRESH_SUPPLEMENT_MS && it.dateLabel;
        const varLabel = isOldSupp ? `${it.variant}·${it.dateLabel}` : (it.shortDesc || it.variant);
        lines.push(`${rowNo}. ${formatMallDisplay(it)} · ¥${formatPrice(it.price)} · ${varLabel}`);
        rowNo++;
      });
      missingList.forEach((ms) => {
        const chLabel = cfg.officialOnly ? (DEFAULT_CHANNEL_LABELS[ms.mall] || '') : '';
        const mallStr = chLabel ? `${ms.mall}(${chLabel})` : ms.mall;
        lines.push(`${rowNo}. ${mallStr} · ${ms.variant} · 暂无`);
        rowNo++;
      });
    } else {
      showItems = items.slice(0, cfg.limit);
      if (showItems.length > 0) {
        hasAnyHit = true;
        const lowest = showItems[0];
        if (target > 0 && lowest.price <= target) anyTargetHit = true;
        showItems.forEach((it, idx) => {
          const parts = [`${idx + 1}. ${formatMallDisplay(it)}`, `¥${formatPrice(it.price)}`];
          if (it.shortDesc) parts.push(it.shortDesc);
          if (!it.channelLabel && it.dateLabel) parts.push(it.dateLabel);
          lines.push(parts.join(' · '));
        });
      } else {
        lines.push(`未找到符合条件的「${kw}」在售好价`);
        if (cfg.minPrice > 0 || cfg.excludeWords.length) {
          lines.push(`当前过滤：最低价≥¥${formatPrice(cfg.minPrice)}${cfg.excludeWords.length ? ' · 排除 ' + cfg.excludeWords.join('/') : ''}`);
        }
      }
    }

    const panelTitle = hasAnyHit
      ? `${cfg.title} · ${kw} 最低 ¥${formatPrice(showItems[0].price)}`
      : `${cfg.title} · ${kw}`;

    if (hasWhitelist && !hasVariantMode) {
      const hitSet = new Set(items.map((x) => x.mall));
      const missingPlats = cfg.platforms.filter((pl) => !hitSet.has(pl));
      if (missingPlats.length > 0 && missingPlats.length < cfg.platforms.length) {
        lines.push(`暂无：${missingPlats.join('、')}`);
      }
    }

    let footer = `更新 ${nowParts.hhmm}`;
    const srcTag = formatSourcesTag(st && st.sources);
    if (srcTag) footer += ` · ${srcTag}`;
    if (target > 0) footer += ` · 目标 ¥${formatPrice(target)}`;
    if (meta.staleError) {
      const errParts = bjParts(meta.errorAt || Date.now());
      footer = `拉取失败(${errParts.hhmm}) · 旧缓存(${nowParts.mmdd} ${nowParts.hhmm})`;
    } else if (meta.debounced) {
      footer += ' · 刚刷新请15秒后再试';
    } else if (hasVariantMode) {
      footer += ` · ${cfg.officialOnly ? '自营/百补 · ' : ''}${matchedSlots}/${totalSlots}款`;
    } else if (meta.fromCache) {
      footer += hasWhitelist ? ` · ${cfg.officialOnly ? '自营/百补 · ' : ''}${platformCount}/${cfg.platforms.length}平台` : ` · 缓存${cfg.refreshHours}h`;
    } else if (hasWhitelist) {
      footer += ` · ${cfg.officialOnly ? '自营/百补 · ' : ''}${platformCount}/${cfg.platforms.length}平台`;
    } else if (cfg.perPlatform) {
      footer += totalDeals > platformCount ? ` · 共${totalDeals}条/${platformCount}平台` : ` · 共${platformCount}平台`;
    } else {
      footer += ` · 共${items.length}条`;
    }
    lines.push(footer);

    return {
      title: panelTitle,
      content: lines.join('\n'),
      icon: meta.staleError ? 'exclamationmark.triangle.fill' : (anyTargetHit ? 'bell.badge.fill' : 'tag.fill'),
      'icon-color': meta.staleError ? '#FF9F0A' : (anyTargetHit ? '#34C759' : (hasAnyHit ? '#007AFF' : '#FF9F0A')),
    };
  }

  // 多商品分组显示
  const perKw = Math.max(2, Math.min(cfg.limit, Math.ceil(cfg.limit / kws.length)));
  let totalMatches = 0;
  let totalRawDeals = 0;
  let totalPlatforms = 0;
  kws.forEach((kw, ki) => {
    const items = (itemsByKw && itemsByKw[kw]) || [];
    const st = (meta.statsByKw && meta.statsByKw[kw]) || null;
    totalRawDeals += st && Number.isFinite(st.totalDeals) ? st.totalDeals : items.length;
    totalPlatforms += st && Number.isFinite(st.platformCount) ? st.platformCount : new Set(items.map((x) => x.mall)).size;
    const target = cfg.targets[ki] || 0;
    const showItems = items.slice(0, perKw);
    totalMatches += items.length;

    if (showItems.length > 0) {
      hasAnyHit = true;
      const lowest = showItems[0];
      const hitTarget = target > 0 && lowest.price <= target;
      if (hitTarget) anyTargetHit = true;
      let head = `[${kw}] 最低 ¥${formatPrice(lowest.price)}`;
      if (target > 0) head += hitTarget ? ` (低于目标¥${formatPrice(target)})` : ` (目标¥${formatPrice(target)})`;
      lines.push(head);
      showItems.forEach((it, idx) => {
        const parts = [`${idx + 1}. ${formatMallDisplay(it)}`, `¥${formatPrice(it.price)}`];
        if (it.shortDesc) parts.push(it.shortDesc);
        if (!it.channelLabel && it.dateLabel) parts.push(it.dateLabel);
        lines.push(parts.join(' · '));
      });
    } else {
      lines.push(`[${kw}] 暂无符合条件在售好价`);
    }
  });

  let footer = `更新 ${nowParts.hhmm}`;
  let anySmzdm = false;
  let anyMmb = false;
  kws.forEach((kw) => {
    const sr = meta.statsByKw && meta.statsByKw[kw] && meta.statsByKw[kw].sources;
    if (sr && sr.smzdm) anySmzdm = true;
    if (sr && sr.mmb) anyMmb = true;
  });
  const multiSrcTag = formatSourcesTag({ smzdm: anySmzdm, mmb: anyMmb });
  if (multiSrcTag) footer += ` · ${multiSrcTag}`;
  if (meta.staleError) {
    const errParts = bjParts(meta.errorAt || Date.now());
    footer = `拉取失败(${errParts.hhmm}) · 旧缓存(${nowParts.mmdd} ${nowParts.hhmm})`;
  } else if (meta.debounced) {
    footer += ' · 刚刷新请15秒后再试';
  } else if (meta.fromCache) {
    footer += ` · 缓存${cfg.refreshHours}h`;
  } else if (cfg.perPlatform) {
    footer += totalRawDeals > totalPlatforms ? ` · 共${totalRawDeals}条/${totalPlatforms}平台` : ` · 共${totalPlatforms}平台`;
  } else {
    footer += ` · 共${totalMatches}条`;
  }
  lines.push(footer);

  return {
    title: `${cfg.title} · ${kws.length}项追踪`,
    content: lines.join('\n'),
    icon: meta.staleError ? 'exclamationmark.triangle.fill' : (anyTargetHit ? 'bell.badge.fill' : 'tag.fill'),
    'icon-color': meta.staleError ? '#FF9F0A' : (anyTargetHit ? '#34C759' : (hasAnyHit ? '#007AFF' : '#FF9F0A')),
  };
}

function normalizeSafeUrl(rawUrl, articleId) {
  let u = String(rawUrl || '').trim();
  if (/^http:\/\/www\.smzdm\.com\//i.test(u)) {
    u = 'https://' + u.slice(7);
  }
  if (/^https?:\/\/\S+$/i.test(u)) return u;
  const id = String(articleId || '').trim();
  if (/^\d+$/.test(id)) return `https://www.smzdm.com/p/${id}/`;
  return '';
}

function sendNotification(title, subtitle, body, url) {
  if (typeof $notification === 'undefined' || typeof $notification.post !== 'function') return;
  const safeUrl = normalizeSafeUrl(url, '');
  if (safeUrl) {
    $notification.post(title, subtitle, body, { action: 'open-url', url: safeUrl });
  } else {
    $notification.post(title, subtitle, body);
  }
}

/* ==================== 主流程 ==================== */

async function runPanel(cfg, nowMs) {
  const isManual = isManualButtonTrigger();
  const fp = buildCacheFingerprint(cfg);
  const cached = readStoreJSON(CACHE_KEY, null);
  const hasValidCache = Boolean(cached && cached.key === fp && cached.itemsByKw && cached.updatedAt > 0);
  const cacheAgeMs = hasValidCache ? (nowMs - Number(cached.updatedAt)) : Infinity;
  const ttlMs = cfg.refreshHours * 3600 * 1000;

  // 手动点击刷新按钮时穿透缓存，但加 15 秒最小防抖
  if (isManual && hasValidCache) {
    const lastAttempt = Number(cached.lastFetchAttemptAt || cached.updatedAt || 0);
    if (nowMs - lastAttempt < MANUAL_DEBOUNCE_MS) {
      safeDone(buildPanelOutput(cfg, cached.itemsByKw, {
        updatedAt: cached.updatedAt,
        statsByKw: cached.statsByKw,
        fromCache: true,
        debounced: true,
      }));
      return;
    }
  } else if (!isManual && hasValidCache && ttlMs > 0 && cacheAgeMs < ttlMs) {
    // 自动加载命中缓存秒开
    safeDone(buildPanelOutput(cfg, cached.itemsByKw, {
      updatedAt: cached.updatedAt,
      statsByKw: cached.statsByKw,
      fromCache: true,
    }));
    return;
  }

  // 发起联网查询
  const itemsByKw = {};
  const statsByKw = {};
  let successCount = 0;
  let lastErrMsg = '';
  const fetchAttemptAt = nowMs;

  for (let i = 0; i < cfg.keywords.length; i++) {
    const kw = cfg.keywords[i];
    try {
      const res = await searchDealsForKeyword(kw, cfg, nowMs);
      itemsByKw[kw] = res.items;
      statsByKw[kw] = { totalDeals: res.totalDeals, platformCount: res.platformCount, sources: res.sources };
      successCount++;
    } catch (err) {
      lastErrMsg = String((err && err.message) || err || '网络异常');
      if (hasValidCache && Array.isArray(cached.itemsByKw[kw])) {
        itemsByKw[kw] = cached.itemsByKw[kw];
        if (cached.statsByKw && cached.statsByKw[kw]) statsByKw[kw] = cached.statsByKw[kw];
      } else {
        itemsByKw[kw] = [];
        statsByKw[kw] = { totalDeals: 0, platformCount: 0 };
      }
    }
  }

  if (successCount === 0) {
    if (hasValidCache) {
      writeStoreJSON(CACHE_KEY, Object.assign({}, cached, { lastFetchAttemptAt: fetchAttemptAt }));
      safeDone(buildPanelOutput(cfg, cached.itemsByKw, {
        updatedAt: cached.updatedAt,
        statsByKw: cached.statsByKw,
        staleError: true,
        errorAt: nowMs,
      }));
      return;
    }
    safeDone({
      title: cfg.title,
      content: `查询失败：${lastErrMsg.slice(0, 80)}\n请稍后点击刷新重试`,
      icon: 'exclamationmark.triangle.fill',
      'icon-color': '#FF453A',
    });
    return;
  }

  const partialError = successCount < cfg.keywords.length;
  writeStoreJSON(CACHE_KEY, {
    key: fp,
    updatedAt: nowMs,
    lastFetchAttemptAt: fetchAttemptAt,
    itemsByKw,
    statsByKw,
  });

  safeDone(buildPanelOutput(cfg, itemsByKw, {
    updatedAt: nowMs,
    statsByKw,
    fromCache: false,
    staleError: partialError,
    errorAt: partialError ? nowMs : 0,
  }));
}

async function runNotify(cfg, nowMs) {
  if (!cfg.notifyEnabled) {
    safeDone();
    return;
  }
  // 仅检查填写了目标提醒价 > 0 的商品
  const watchIndices = [];
  for (let i = 0; i < cfg.keywords.length; i++) {
    if ((cfg.targets[i] || 0) > 0) watchIndices.push(i);
  }
  if (!watchIndices.length) {
    safeDone();
    return;
  }

  const today = bjParts(nowMs).dateStr;
  const notifyState = readStoreJSON(NOTIFY_KEY, {});
  const fp = buildCacheFingerprint(cfg);
  const cached = readStoreJSON(CACHE_KEY, null);
  const nextItemsByKw = (cached && cached.key === fp && cached.itemsByKw) ? Object.assign({}, cached.itemsByKw) : {};
  const nextStatsByKw = (cached && cached.key === fp && cached.statsByKw) ? Object.assign({}, cached.statsByKw) : {};
  let updatedAnyCache = false;
  let stateChanged = false;

  for (let j = 0; j < watchIndices.length; j++) {
    const idx = watchIndices[j];
    const kw = cfg.keywords[idx];
    const target = cfg.targets[idx];
    let items;
    try {
      const res = await searchDealsForKeyword(kw, cfg, nowMs);
      items = res.items;
      nextItemsByKw[kw] = items;
      nextStatsByKw[kw] = { totalDeals: res.totalDeals, platformCount: res.platformCount, sources: res.sources };
      updatedAnyCache = true;
    } catch (_) {
      continue;
    }
    if (!items.length) continue;

    const validItems = items.filter((it) => it && Number.isFinite(it.price) && it.price > 0 && it.mall);
    if (!validItems.length) continue;

    const lowest = validItems[0];
    if (lowest.price > target) continue;

    const stateKey = normalizeCompact(kw);
    const prev = notifyState[stateKey];
    const isNewDay = !prev || prev.date !== today;
    const isLowerPrice = Boolean(prev && Number.isFinite(prev.minPrice) && lowest.price < prev.minPrice - 0.01);

    if (isNewDay || isLowerPrice) {
      const relation = lowest.price < target ? '低于' : '等于';
      const title = `${kw} 好价 · ¥${formatPrice(lowest.price)}`;
      const subtitle = `${formatMallDisplay(lowest)} | ${relation}目标价 ¥${formatPrice(target)}`;
      const variantText = lowest.variant ? lowest.variant : (lowest.shortDesc || lowest.title);
      const body = `${variantText}${lowest.dateLabel ? ' · ' + lowest.dateLabel : ''}`;
      sendNotification(title, subtitle, body, lowest.url);

      notifyState[stateKey] = {
        date: today,
        minPrice: lowest.price,
        alertedAt: nowMs,
      };
      stateChanged = true;
    }
  }

  if (stateChanged) writeStoreJSON(NOTIFY_KEY, notifyState);
  if (updatedAnyCache) {
    writeStoreJSON(CACHE_KEY, {
      key: fp,
      updatedAt: nowMs,
      lastFetchAttemptAt: nowMs,
      itemsByKw: nextItemsByKw,
      statsByKw: nextStatsByKw,
    });
  }
  safeDone();
}

async function main() {
  const cfg = parseConfig(parseArgs());
  if (!cfg.keywords.length) {
    if (cfg.mode === 'panel') {
      safeDone({
        title: cfg.title,
        content: '请先在模块参数中填写「商品关键词」',
        icon: 'exclamationmark.triangle.fill',
        'icon-color': '#FF9F0A',
      });
    } else {
      safeDone();
    }
    return;
  }

  const nowMs = Date.now();
  if (cfg.mode === 'notify') {
    await runNotify(cfg, nowMs);
  } else {
    await runPanel(cfg, nowMs);
  }
}

main().catch((err) => {
  const msg = String((err && err.message) || err || '脚本异常');
  let mode = 'panel';
  try {
    mode = (String(parseArgs().MODE || 'panel').trim().toLowerCase() === 'notify') ? 'notify' : 'panel';
  } catch (_) {}
  if (mode === 'panel') {
    safeDone({
      title: '全网比价',
      content: '运行出错：' + msg.slice(0, 100),
      icon: 'exclamationmark.triangle.fill',
      'icon-color': '#FF453A',
    });
  } else {
    safeDone();
  }
});
