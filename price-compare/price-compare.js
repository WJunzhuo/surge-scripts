// price-compare.js — Surge 商品比价 / 价格追踪面板脚本
// 数据源（均无需登录、无需 Cookie）：
// 1) 什么值得买 App 接口 api.smzdm.com/v1/list?keyword= —— 聚合各平台好价爆料价；面板只显示京东/淘宝/天猫/拼多多/唯品会
// 2) 京东搜索页 search.jd.com + 价格接口 p.3.cn —— 京东实时搜索价（可能被反爬拦截，失败自动跳过）
// 3) 慢慢买搜索页 manmanbuy.com —— 比价站聚合价（页面改版/反爬时自动跳过）
// 淘宝/天猫/拼多多直连搜索需要登录态与签名，Surge 脚本无法稳定获取，故由什么值得买的平台字段覆盖。
// 结果按价格升序（最低在前），过滤配件/定金/券等干扰项；本机记录历史最低，达到目标价时通知。

var UA_MOBILE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
var UA_SMZDM = "smzdm_android_V11.4.6 rv:855 (Pixel 5;Android11;zh)smzdmapp";
var UA_PC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// ---------- 参数 ----------
function parseArgs() {
var out = {};
var raw = (typeof $argument!== "undefined" && $argument)? String($argument): "";
raw.split("#@#").forEach(function (part) {
var i = part.indexOf("=");
if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
});
return out;
}
var ARGS = parseArgs();
var PRODUCT = ARGS.PRODUCT || "AirPods 5";
var TARGET = parseFloat(ARGS.TARGET_PRICE) || 0; // 目标价，0=不提醒
var MAX_RESULTS = Math.min(15, Math.max(1, parseInt(ARGS.MAX_RESULTS, 10) || 8));
var MIN_PRICE = ARGS.MIN_PRICE? (parseFloat(ARGS.MIN_PRICE) || 1): 50; // 默认50过滤山寨/配件低价，便宜商品在参数里调低
var STRICT = ARGS.STRICT_BRAND !== "0"; // 默认严格过滤山寨/资讯，填0关闭
var OFFICIAL_ONLY = ARGS.OFFICIAL_ONLY !== "0"; // 默认仅京东限自营，填0京东也显示全部商家；其他平台不限
var EXCLUDE_EXTRA = (ARGS.EXCLUDE_WORDS || "").split(/[,，]/).filter(Boolean);
// 面板固定显示的平台（顺序为无价时的排列顺序；有价的按价格升序在前）
var PLATFORMS = ["京东", "淘宝", "天猫", "拼多多", "唯品会"];
function normalizePlatform(name) {
var n = String(name || "");
// 商城名变体：天猫超市/天猫国际/淘宝网/阿里巴巴等归一到淘宝/天猫
if (/天猫|tmall/i.test(n)) return "天猫";
if (/淘宝|taobao|阿里/i.test(n)) return "淘宝";
for (var i = 0; i < PLATFORMS.length; i++) {
if (n.indexOf(PLATFORMS[i]) !== -1) return PLATFORMS[i]; // 京东商城/天猫精选/拼多多百亿补贴等归一
}
return null; // 苏宁/什么值得买/慢慢买等不在显示列表内
}
// 渠道规则：仅京东限自营（证据来自商城名+店铺名+标题）；淘宝/天猫/拼多多/唯品会不限商家，取最低价
var OFFICIAL_RULES = {
"京东": { label: "京东自营", re: /京东自营|自营旗舰店|京东官方|Apple产品京东|自营/ }
};
function officialLabel(platform, evidence, item) {
var rule = OFFICIAL_RULES[platform];
if (!rule) return platform; // 非京东平台不限商家
if (!OFFICIAL_ONLY) return platform;
var ev = String(evidence || "");
if (rule.re.test(ev)) return rule.label;
// 什么值得买京东条目常只有 mall=京东、无店铺字段（自营标记在 article_tag_arr，已并入 evidence）；
// 京东直连又常被反爬。无第三方店铺特征时放行并标注待核实，避免京东自营恒为暂无。
if (platform === "京东" && item && item.source === "值得买" &&
!/专营店|专卖店|旗舰店|第三方|商家|店铺|数码专营|通讯专营/.test(ev)) return "京东自营（待核实）";
return null;
}
function platformLabel(platform) {
return OFFICIAL_ONLY && OFFICIAL_RULES[platform] ? OFFICIAL_RULES[platform].label : platform;
}
// 价格后仅显示版本：有线版/无线版（指充电盒；“无线耳机/无线通话”不算）
function versionLabel(item) {
var t = String((item && item.title) || "") + " " + String((item && item.evidence) || "");
if (/无线充电|无线版|MagSafe|Qi\s*无线|支持无线充/i.test(t)) return "无线版";
if (/有线充电|有线版|USB-C\s*充电|Type-C\s*充电/i.test(t)) return "有线版";
return "";
}

// ---------- 工具 ----------
function norm(s) {
return String(s || "").toLowerCase().replace(/[\s\-_·・（）()\[\]]/g, "");
}
function tokensOf(product) {
// "AirPods 5" -> ["airpods","5"]；中文按整词保留
var p = String(product).toLowerCase();
var toks = p.match(/[a-z]+|\d+(?:\.\d+)?|[一-龥]+/g) || [];
return toks.filter(function (t) { return t.length > 0;});
}
var ACCESSORY = ["保护套", "保护壳", "手机壳", "耳机套", "耳机壳", "贴膜", "钢化膜", "收纳包", "收纳盒",
"支架", "挂绳", "贴纸", "数据线", "充电线", "转接头", "耳塞套", "耳帽", "清洁", "防尘",
"定金", "预付", "预售", "优惠券", "红包", "运费", "补差价", "配件", "单左耳", "单右耳", "左耳", "右耳", "充电仓单",
"适用", "华强北", "高仿", "山寨", "平替", "同款", "顶配", "物理降噪", "杜比音", "艾勒丝汀", "单件", "每件", "件装", "双装", "两件", "件均", "均价", "月供", "分期", "首付", "租赁", "展示机", "模型机", "适配", "适用于", "兼容"];
function isRelevant(title, product) {
var t = norm(title), toks = tokensOf(product);
if (!toks.length) return false;
var raw = String(title || "").toLowerCase();
for (var i = 0; i < toks.length; i++) {
var tok = norm(toks[i]);
// 纯数字型号（如 AirPods 5 的 5）不能在标题任意位置命中（5折/15天等），
// 须与前一个词连写（airpods5）或作为独立数字出现
if (/^\d+(\.\d+)?$/.test(tok) && i > 0 && /^[a-z]+$/.test(norm(toks[i-1]))) {
if (t.indexOf(norm(toks[i-1]) + tok) === -1 &&
!new RegExp("(^|[^0-9])" + tok.replace(".", "\\.") + "(?![0-9折天期月年%件个台套盒包张次])").test(raw)) return false;
} else if (t.indexOf(tok) === -1) return false;
}
var kw = norm(product);
var bad = ACCESSORY.concat(EXCLUDE_EXTRA);
for (var j = 0; j < bad.length; j++) {
if (kw.indexOf(norm(bad[j])) === -1 && t.indexOf(norm(bad[j]))!== -1) return false;
}
if (STRICT) {
// 山寨命名套路：Airpods5代/代蓝牙耳机（正品多写 Apple/苹果 AirPods 5 或第五代）
if (/airpods\s*\d+\s*代/.test(raw) && !/(apple|苹果官方|官方)/.test(raw)) return false;
if (/代蓝牙|蓝牙耳机适用|适用苹果|适用安卓/.test(String(title))) return false;
}
return true;
}
function parsePrice(text) {
if (text === null || text === undefined) return null;
var s = String(text).replace(/,/g, "").trim();
if (!s || s === "-1" || s === "-1.00" || s === "0" || s === "0.00") return null; // 京东 p.3.cn 无价哨兵
// 收集所有数字候选并按上下文打分，避免把件数/折扣/立减额当价格：
// "2件装1598元"->1598，"5折499元"->499，"立减100后899"->899，"券后899元"->899
var cands = [], re = /(\d+(?:\.\d+)?)\s*(万)?/g, m;
while ((m = re.exec(s)) !== null) {
var v = parseFloat(m[1]); if (m[2]) v *= 10000;
var before = s.slice(Math.max(0, m.index - 6), m.index);
var after = s.slice(m.index + m[0].length, m.index + m[0].length + 4);
var score = 0;
if (/[¥￥]\s*$/.test(before)) score += 5;
if (/^(元|块)/.test(after)) score += 5;
if (/(券后|实付|到手|现价|售价|价格|低至|仅需|只需|约|¥|￥)\s*$/.test(before)) score += 4;
if (/^(件|个|折|天|期|月|年|%|人|台|套|盒|包|张|次)/.test(after)) score -= 10; // 件数/折扣/期限
if (/(立减|减|省|优惠|返|补贴|直降)\s*$/.test(before)) score -= 8; // 优惠金额非售价
if (/(原价|划线价|参考价)\s*$/.test(before)) score -= 6;
if (v < 5) score -= 3; // 极小数字多为件数/折扣（真便宜商品靠 MIN_PRICE/中位数过滤兜底）
cands.push({ v: v, score: score, idx: m.index });
}
cands = cands.filter(function (c) { return isFinite(c.v) && c.v >= MIN_PRICE && c.v <= 1000000 && c.score > -10; });
if (!cands.length) return null;
cands.sort(function (a, b) { return b.score - a.score || a.idx - b.idx; });
return Math.round(cands[0].v * 100) / 100;
}
function fmtPrice(v) {
var str = (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, "");
var parts = str.split(".");
parts[0] = parts[0].replace(/\B(?=(\d{3})+(?![0-9]))/g, ",");
return "¥" + parts.join(".");
}
function shortTitle(s, n) {
s = String(s || "").replace(/\s+/g, " ").trim();
return s.length > n? s.slice(0, n) + "…": s;
}
function httpGet(url, headers, cb) {
$httpClient.get({ url: url, headers: headers || {}, timeout: 12}, function (error, response, data) {
if (error ||!response || response.status!== 200 ||!data) {
cb(new Error(error || ("HTTP " + (response? response.status: "?"))));
} else cb(null, data);
});
}

// ---------- 数据源 1：什么值得买（聚合各平台） ----------
function fetchSmzdm(product, done) {
// 连抓 3 页（offset 0/50/100）：值得买首页几乎全是京东/唯品会/拼多多，
// 淘宝/天猫好价极少且靠后，只抓第一页时淘宝/天猫恒为暂无
var offsets = [0, 50, 100], allRows = [], idx = 0;
function nextPage() {
if (idx >= offsets.length) return parseRows(allRows);
var url = "https://api.smzdm.com/v1/list?f=wxapp&wxapp=zdmapp&order=time&keyword=" +
encodeURIComponent(product) + "&offset=" + offsets[idx++] + "&limit=50&category_name=";
httpGet(url, { "User-Agent": UA_SMZDM, "Referer": "https://www.smzdm.com/"}, function (err, data) {
if (!err) {
try { allRows = allRows.concat((JSON.parse(data).data || {}).rows || []); } catch (e) {}
}
nextPage();
});
}
nextPage();
function parseRows(rowsIn) {
var data = null; // 占位，下方 rows 直接用 rowsIn
var rows = rowsIn;
if (!rows.length) return done(new Error("无数据"), []);
var out = [];
rows.forEach(function (r) {
var soldOut = String(r.article_is_sold_out || ""), timedOut = String(r.article_is_timeout || "");
if ((soldOut && soldOut !== "0") || (timedOut && timedOut !== "0")) return; // 实测值为 "is_timeout" 等，非 "1"
// 资讯/文章类不是商品：无商城字段、链接回值得买站内、类型含资讯/评测/晒单的直接跳过
// （曾把资讯的评论数等字段误当价格，出现 ¥4 假最低）
var mall = r.article_mall || r.mall_name || "";
var link = String(r.article_link || r.article_url || "");
var typ = String(r.article_type || r.channel || r.article_channel_name || r.article_channel_type || r.type || "");
// 注意：好价条目的 article_url 本来就是 smzdm.com/p/xxx，不能用站内链接判资讯（曾误杀全部结果）
// 资讯判据：无商城字段，或频道为资讯/评测/晒单类
if (STRICT && (!mall || /资讯|文章|评测|晒单|经验|开箱|news|article/.test(typ))) return;
if (STRICT && /别急着买|刚适配|曝光|评测|开箱|发布会|正式发布/.test(String(r.article_title || ""))) return;
if (/件装|双装|两件|\d+\s*件/.test(String(r.article_price || ""))) return; // 多件总价与单件不可比
var price = parsePrice(r.article_price);
if (price === null ||!isRelevant(r.article_title, product)) return;
// 标题明写售价（如“卖999”）却与价格字段差出数倍 -> 价格字段不可信，丢弃
var tm = String(r.article_title || "").match(/(?:卖|售价|定价|价格)\s*[¥￥]?\s*(\d{2,6})/);
if (tm && Math.abs(parseFloat(tm[1]) - price) > price * 2) return;
var tags = Array.isArray(r.article_tag_arr) ? r.article_tag_arr.join(" ") : String(r.article_tag_arr || r.article_tag || "");
var shop = [mall, tags, r.article_subtitle, r.article_shop_name, r.shop_name, r.store_name, r.seller_name, r.article_brand, r.brand_name].filter(Boolean).join(" ");
out.push({
price: price,
platform: mall || "什么值得买",
evidence: shop + " " + (r.article_title || ""),
title: r.article_title || "",
date: (r.article_date || "").slice(0, 10),
url: r.article_link || r.article_url || "",
source: "值得买"
});
});
done(null, out);
}
}

// ---------- 数据源 2：京东搜索 + 价格接口 ----------
function fetchJd(product, done) {
var url = "https://search.jd.com/Search?keyword=" + encodeURIComponent(product) +
"&enc=utf-8&wq=" + encodeURIComponent(product) + "&psort=2"; // psort=2 价格升序
httpGet(url, { "User-Agent": UA_PC, "Referer": "https://www.jd.com/"}, function (err, html) {
if (err) return done(err, []);
var items = [], seen = {};
// 按商品块切分，块内含“自营”标记/店铺名才算京东自营（避免串到相邻商品）
var chunks = html.split(/<li[^>]+class="[^"]*gl-item/);
for (var ci = 1; ci < chunks.length && items.length < 30; ci++) {
var chunk = chunks[ci].slice(0, 6000);
var skuM = chunk.match(/data-sku="(\d+)"/);
var titleM = chunk.match(/<em>([\s\S]*?)<\/em>/);
if (!skuM || !titleM || seen[skuM[1]]) continue;
seen[skuM[1]] = 1;
var title = titleM[1].replace(/<[^>]+>/g, "").trim();
var shopM = chunk.match(/class="[^"]*curr-shop[^"]*"[^>]*title="([^"]*)"/) || chunk.match(/data-shop_name="([^"]*)"/);
var evidence = title + " " + (shopM ? shopM[1] : "") + (/京东自营|自营/.test(chunk) ? " 京东自营" : "");
if (title && isRelevant(title, product)) items.push({ sku: skuM[1], title: title, evidence: evidence});
}
// 兜底：页面结构变化时退回旧解析（无自营证据，官方模式下会被过滤）
if (!items.length) {
var re = /data-sku="(\d+)"[\s\S]{0,3000}?<em>([\s\S]*?)<\/em>/g, m;
while ((m = re.exec(html))!== null && items.length < 30) {
if (seen[m[1]]) continue;
seen[m[1]] = 1;
var t2 = m[2].replace(/<[^>]+>/g, "").trim();
if (t2 && isRelevant(t2, product)) items.push({ sku: m[1], title: t2, evidence: t2});
}
}
if (!items.length) return done(new Error("无结果/被反爬"), []);
var ids = items.map(function (i) { return "skuIds=J_" + i.sku;}).join("&");
httpGet("https://p.3.cn/prices/mgets?" + ids,
{ "User-Agent": UA_PC, "Referer": "https://search.jd.com/"}, function (err2, data) {
if (err2) return done(err2, []);
var prices = {};
try {
JSON.parse(data).forEach(function (p) { var v = parseFloat(p.p); if (v > 0) prices[String(p.id).replace("J_", "")] = parsePrice(p.p);});
} catch (e) { return done(new Error("价格解析失败"), []);}
var out = [];
items.forEach(function (i) {
if (prices[i.sku]) out.push({
price: prices[i.sku], platform: "京东", evidence: i.evidence || i.title, title: i.title, date: "",
url: "https://item.jd.com/" + i.sku + ".html", source: "京东"
});
});
done(null, out);
});
});
}

// ---------- 数据源 3：慢慢买搜索 ----------
function fetchManmanbuy(product, done) {
var url = "https://www.manmanbuy.com/search.aspx?key=" + encodeURIComponent(product);
httpGet(url, { "User-Agent": UA_MOBILE, "Referer": "https://www.manmanbuy.com/"}, function (err, html) {
if (err) return done(err, []);
var out = [];
// 通用兜底解析：标题链接 + 紧随其后的 ¥价格
var re = /<a[^>]+title="([^"]{4,120})"[^>]*>[\s\S]{0,800}?[¥￥]\s*([\d,]+(?:\.\d+)?)/g, m;
while ((m = re.exec(html))!== null && out.length < 30) {
var price = parsePrice(m[2]);
if (price!== null && isRelevant(m[1], product)) {
var plat = normalizePlatform(m[0]);
if (plat) out.push({ price: price, platform: plat, evidence: m[0].replace(/<[^>]+>/g, " "), title: m[1], date: "", url: url, source: "慢慢买"});
}
}
if (!out.length) return done(new Error("无结果/页面改版"), []);
done(null, out);
});
}

// ---------- 历史最低（本机记录） ----------
function historyKey() { return "price_compare_v2_" + norm(PRODUCT); } // v2: 旧版误报污染的历史最低作废
function loadHistory() {
try { return JSON.parse($persistentStore.read(historyKey()) || "{}");} catch (e) { return {};}
}
function saveHistory(h) { $persistentStore.write(JSON.stringify(h), historyKey());}

// ---------- 主流程 ----------
function run() {
var sources = [
{ name: "值得买", fn: fetchSmzdm},
{ name: "京东", fn: fetchJd},
{ name: "慢慢买", fn: fetchManmanbuy}
];
var all = [], status = [], pending = sources.length, finished = false;

// 兜底超时，避免面板一直转圈
setTimeout(function () { if (!finished) finish();}, 25000);

sources.forEach(function (s) {
try {
s.fn(PRODUCT, function (err, items) {
if (finished) return;
if (err) status.push(s.name + "✗");
else { status.push(s.name + items.length); all = all.concat(items);}
if (--pending === 0) finish();
});
} catch (e) {
status.push(s.name + "✗");
if (--pending === 0) finish();
}
});

function finish() {
if (finished) return;
finished = true;

// 去重（平台+价格+标题前 20 字）后按价格升序
var seen = {}, list = [];
all.forEach(function (i) {
var k = i.platform + "|" + i.price + "|" + norm(i.title).slice(0, 20);
if (!seen[k]) { seen[k] = 1; list.push(i);}
});
// 只保留固定 5 个平台，并把商城名归一（京东商城->京东 等）
list = list.filter(function (i) {
var np = normalizePlatform(i.platform);
if (!np) return false;
i.platform = np;
// 渠道过滤：仅京东限自营，其他平台不限
var label = officialLabel(np, (i.evidence || "") + " " + i.title + " " + i.platform, i);
if (!label) return false;
i.label = label; return true;
});
list.sort(function (a, b) { return a.price - b.price;});
// 价格合理性过滤：远低于中位数的多为单件价/定金/配件/解析错误，远高于的为整箱/套装误报
if (STRICT && list.length >= 3) {
// 双峰分布（山寨低价簇 + 正品价簇）：相邻价差超6倍且高价簇至少2条，丢低价簇
// 旧版用中位数上下限，山寨占多数时反而把正品价过滤掉
for (var gi = 0; gi < list.length - 1; gi++) {
if (list[gi + 1].price > list[gi].price * 6 && list.length - gi - 1 >= 2) { list = list.slice(gi + 1); break; }
}
}
if (list.length >= 4) {
var med = list[Math.floor(list.length / 2)].price;
var sane = list.filter(function (i) { return i.price >= med * 0.45; });
if (sane.length >= 2) list = sane;
}
// 每个平台只显示一个最低价（list 已按价格升序，保留每平台首次出现）
var platSeen = {};
list = list.filter(function (i) {
if (platSeen[i.platform]) return false; platSeen[i.platform] = 1; return true;
});

var isCron = (typeof $script!== "undefined" && $script.type === "cron");
var now = new Date();
var stamp = (now.getMonth() + 1) + "/" + now.getDate() + " " +
("0" + now.getHours()).slice(-2) + ":" + ("0" + now.getMinutes()).slice(-2);

if (!list.length) {
var emptyLines = PLATFORMS.map(function (pl) { return "—  " + platformLabel(pl) + "  暂无"; });
var empty = emptyLines.join("\n") + "\n数据源：" + status.join(" · ") +
"\n换个更具体的商品名，或稍后再刷新（平台反爬会间歇拦截）";
if (isCron) return $done();
return $done({ title: "比价 · " + PRODUCT, content: empty, style: "alert"});
}

var lowest = list[0];
var hist = loadHistory();
if (hist.lowest && hist.lowest < lowest.price * 0.35) hist = {}; // 旧版误报低价污染，重置
var isNewLow =!hist.lowest || lowest.price < hist.lowest;
if (isNewLow) { hist.lowest = lowest.price; hist.lowestDate = stamp; hist.platform = lowest.platform;}
hist.last = lowest.price; hist.lastDate = stamp;
saveHistory(hist);

// 达到目标价 / 新低时通知（cron 定时检查与手动刷新都会触发，同一价格只提醒一次）
var shouldNotify = (TARGET > 0 && lowest.price <= TARGET) || (isNewLow && hist.notifiedPrice!== lowest.price);
if (shouldNotify && hist.notifiedPrice!== lowest.price) {
hist.notifiedPrice = lowest.price; saveHistory(hist);
$notification.post("💰 " + PRODUCT + " " + fmtPrice(lowest.price),
(lowest.label || lowest.platform) + (TARGET > 0 && lowest.price <= TARGET? " · 已达目标价 " + fmtPrice(TARGET): " · 本机记录新低"),
versionLabel(lowest) || PRODUCT, lowest.url || undefined);
}
if (isCron) return $done();

// 排版：名次徽章 + 平台左对齐补空格 + 价格，版本跟在价格后；无价平台置灰感排最后
var medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣"];
function padLabel(label) {
var w = 0;
for (var ci = 0; ci < label.length; ci++) w += label.charCodeAt(ci) > 255 ? 2 : 1;
while (w < 12) { label += " "; w++; }
return label;
}
var lines = list.map(function (i, idx) {
var v = versionLabel(i);
return medals[idx] + " " + padLabel(i.label || i.platform) + fmtPrice(i.price) + (v ? "  " + v : "");
});
PLATFORMS.forEach(function (pl) {
if (!platSeen[pl]) lines.push("—  " + padLabel(platformLabel(pl)) + "暂无");
});
var foot = "——————————\n历史最低 " + fmtPrice(hist.lowest) + "（" + (hist.lowestDate || "") + "）" +
(TARGET > 0? " · 目标 " + fmtPrice(TARGET): "") +
"\n" + stamp + " 更新 · 爆料价下单前请核实";
$done({
title: "比价 · " + PRODUCT + " 最低 " + fmtPrice(lowest.price),
content: lines.join("\n") + "\n" + foot,
style: (TARGET > 0 && lowest.price <= TARGET)? "good": "info"
});
}
}

run();
