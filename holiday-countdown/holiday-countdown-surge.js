// 节日倒计时小组件 — Surge 原生移植版
// 原版来源：https://egern.pages.dev/modules/IBL3ND/module/Holiday_Countdown.yaml
//           https://raw.githubusercontent.com/IBL3ND/module/main/Holiday_Countdown.js
// 说明：100% 本地纯算法计算（无网络请求、无遥测、无上报、无隐私数据读取），统一使用北京时间（UTC+8）。
// 参数由 .sgmodule 的 #!arguments 传入，格式 KEY=value 以 #@# 分隔。

const HOLIDAYS = {
  '01-01': '元旦',
  '02-14': '情人节',
  '03-08': '妇女节',
  '04-01': '愚人节',
  '05-01': '劳动节',
  '05-04': '青年节',
  '06-01': '儿童节',
  '07-01': '建党节',
  '08-01': '建军节',
  '09-10': '教师节',
  '10-01': '国庆节',
  '11-11': '光棍节',
  '12-25': '圣诞节',
  '12-31': '跨年夜',
};

const LUNAR_HOLIDAYS = {
  '1-1': '春节',
  '1-15': '元宵节',
  '2-2': '龙抬头',
  '5-5': '端午节',
  '7-7': '七夕节',
  '7-15': '中元节',
  '8-15': '中秋节',
  '9-9': '重阳节',
  '12-8': '腊八节',
  // 除夕由腊月最后一天（廿九或三十）动态判断，避免小月漏报
};

const SOLAR_TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

const SOLAR_TERM_OFFSETS_MIN = [
  0, 21208, 42467, 63836, 85337, 107014, 128867, 150921,
  173149, 195551, 218072, 240693, 263343, 285989, 308563, 331033,
  353350, 375494, 397447, 419210, 440795, 462224, 483532, 504758,
];

const LUNAR_INFO = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14aa6, 0x02b60, 0x09570, 0x04976, 0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54,
  0x02b60, 0x09570, 0x052f2, 0x04970, 0x06566, 0x0d4a0, 0x0ea50, 0x16ea5, 0x05ad0, 0x02b60,
  0x186e3, 0x092e0, 0x1c8d7, 0x0c950, 0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0,
  0x092d0, 0x0d2b2, 0x0a950, 0x0b557, 0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5d0, 0x145ad,
  0x052b0, 0x0a9a8, 0x0e950, 0x06aa0, 0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260,
  0x0f263, 0x0d950, 0x05b57, 0x056a0, 0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250,
];

const LUNAR_MIN_YEAR = 1900;
const LUNAR_MAX_YEAR = 2100;
const DAY_MS = 86400000;
const BJ_OFFSET_MS = 8 * 3600000;
const TROPICAL_YEAR_MS = 365.24219878 * DAY_MS;
const SOLAR_TERM_BASE = Date.UTC(1900, 0, 6, 2, 5, 0);
const PANEL_MAX_ITEMS = 6;
const TYPE_ORDER = { holiday: 0, lunar: 1, floating: 2, term: 3 };

/* ===================== 参数解析 ===================== */
function parseArgs(rawArg) {
  const result = {};
  if (!rawArg) return result;
  if (typeof rawArg === 'object') {
    Object.keys(rawArg).forEach((k) => {
      const val = String(rawArg[k] == null ? '' : rawArg[k]).trim();
      result[k.trim().toUpperCase()] = /^\{\{\{.*\}\}\}$/.test(val) ? '' : val;
    });
    return result;
  }
  const str = String(rawArg).trim();
  if (!str) return result;
  const sep = str.indexOf('#@#') !== -1 ? '#@#' : '&';
  str.split(sep).forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const key = pair.slice(0, idx).trim().toUpperCase();
    let val = pair.slice(idx + 1).trim();
    if (/^\{\{\{.*\}\}\}$/.test(val)) val = '';
    if (key) result[key] = val;
  });
  return result;
}

function parseBool(val, fallback) {
  if (val == null || val === '') return fallback;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  return fallback;
}

/* ===================== 北京时间日期工具 ===================== */
function pad2(n) {
  return String(n).padStart(2, '0');
}

function getBeijingYMD(nowMs) {
  const d = new Date(nowMs + BJ_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function parseYMD(str) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function ymdToEpochDay(ymd) {
  return Math.floor(Date.UTC(ymd.year, ymd.month - 1, ymd.day) / DAY_MS);
}

function addDaysYMD(ymd, delta) {
  const d = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + delta));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function getNthWeekdayYMD(year, month, weekday, n) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const diff = (weekday - first.getUTCDay() + 7) % 7;
  return { year, month, day: 1 + diff + (n - 1) * 7 };
}

function daysBetween(fromYMD, toYMD) {
  return ymdToEpochDay(toYMD) - ymdToEpochDay(fromYMD);
}

/* ===================== 农历核心算法 ===================== */
function lunarLeapMonth(y) {
  return LUNAR_INFO[y - LUNAR_MIN_YEAR] & 0xf;
}

function lunarLeapDays(y) {
  return lunarLeapMonth(y) ? ((LUNAR_INFO[y - LUNAR_MIN_YEAR] & 0x10000) ? 30 : 29) : 0;
}

function lunarMonthDays(y, m) {
  return (LUNAR_INFO[y - LUNAR_MIN_YEAR] & (0x10000 >> m)) ? 30 : 29;
}

function lunarYearDays(y) {
  let sum = 348;
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    sum += (LUNAR_INFO[y - LUNAR_MIN_YEAR] & i) ? 1 : 0;
  }
  return sum + lunarLeapDays(y);
}

function solarToLunar(yy, mm, dd) {
  const baseMs = Date.UTC(1900, 0, 31);
  const targetMs = Date.UTC(yy, mm - 1, dd);
  let offset = Math.round((targetMs - baseMs) / DAY_MS);

  let i = LUNAR_MIN_YEAR;
  let temp = 0;
  for (; i < LUNAR_MAX_YEAR && offset > 0; i++) {
    temp = lunarYearDays(i);
    offset -= temp;
  }
  if (offset < 0) {
    offset += temp;
    i--;
  }
  const year = i;

  const leap = lunarLeapMonth(year);
  let isLeap = false;
  for (i = 1; i < 13 && offset > 0; i++) {
    if (leap > 0 && i === leap + 1 && !isLeap) {
      --i;
      isLeap = true;
      temp = lunarLeapDays(year);
    } else {
      temp = lunarMonthDays(year, i);
    }
    if (isLeap && i === leap + 1) isLeap = false;
    offset -= temp;
  }
  if (offset === 0 && leap > 0 && i === leap + 1) {
    if (isLeap) {
      isLeap = false;
    } else {
      isLeap = true;
      --i;
    }
  }
  if (offset < 0) {
    offset += temp;
    i--;
  }

  return { year, month: i, day: offset + 1, isLeap };
}

function findSolarDateByLunar(targetLunarMonth, targetLunarDay, year) {
  const startDay = ymdToEpochDay({ year, month: 1, day: 1 });
  const endDay = ymdToEpochDay({ year: year + 1, month: 3, day: 10 });
  for (let ed = startDay; ed <= endDay; ed++) {
    const d = new Date(ed * DAY_MS);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    const lunar = solarToLunar(y, m, day);
    if (!lunar.isLeap && lunar.month === targetLunarMonth && lunar.day === targetLunarDay) {
      return { year: y, month: m, day };
    }
  }
  return null;
}

/* ===================== 24 节气 ===================== */
function getSolarTermDate(year, termIndex) {
  const ms =
    SOLAR_TERM_BASE +
    TROPICAL_YEAR_MS * (year - 1900) +
    SOLAR_TERM_OFFSETS_MIN[termIndex] * 60000;
  const d = new Date(ms);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/* ===================== 节日汇总与单日查询 ===================== */
const FLOATING_HOLIDAYS = [
  { name: '母亲节', calc: (y) => getNthWeekdayYMD(y, 5, 0, 2) },
  { name: '父亲节', calc: (y) => getNthWeekdayYMD(y, 6, 0, 3) },
];

function getHolidaysOnDate(ymd, opts) {
  const names = [];
  const pushUnique = (name) => {
    if (name && names.indexOf(name) === -1) names.push(name);
  };

  if (opts.showHolidays) {
    const key = `${pad2(ymd.month)}-${pad2(ymd.day)}`;
    if (HOLIDAYS[key]) pushUnique(HOLIDAYS[key]);
  }

  if (opts.showTraditional) {
    if (ymd.year >= LUNAR_MIN_YEAR && ymd.year < LUNAR_MAX_YEAR) {
      const lunar = solarToLunar(ymd.year, ymd.month, ymd.day);
      if (!lunar.isLeap) {
        if (lunar.month === 12 && lunar.day === lunarMonthDays(lunar.year, 12)) {
          pushUnique('除夕');
        } else {
          const lKey = `${lunar.month}-${lunar.day}`;
          if (LUNAR_HOLIDAYS[lKey]) pushUnique(LUNAR_HOLIDAYS[lKey]);
        }
      }
    }
    FLOATING_HOLIDAYS.forEach((item) => {
      const target = item.calc(ymd.year);
      if (target.month === ymd.month && target.day === ymd.day) {
        pushUnique(item.name);
      }
    });
  }

  if (opts.showTerms) {
    for (let i = 0; i < 24; i++) {
      const term = getSolarTermDate(ymd.year, i);
      if (term.year === ymd.year && term.month === ymd.month && term.day === ymd.day) {
        pushUnique(SOLAR_TERM_NAMES[i]);
      }
    }
  }

  return names;
}

function getCountdowns(todayYMD, opts) {
  const year = todayYMD.year;
  const results = [];

  if (opts.showHolidays) {
    Object.keys(HOLIDAYS).forEach((k) => {
      const parts = k.split('-').map(Number);
      let target = { year, month: parts[0], day: parts[1] };
      if (daysBetween(todayYMD, target) < 0) {
        target = { year: year + 1, month: parts[0], day: parts[1] };
      }
      results.push({ name: HOLIDAYS[k], days: daysBetween(todayYMD, target), type: 'holiday' });
    });
  }

  if (opts.showTraditional) {
    FLOATING_HOLIDAYS.forEach((item) => {
      let target = item.calc(year);
      if (daysBetween(todayYMD, target) < 0) {
        target = item.calc(year + 1);
      }
      results.push({ name: item.name, days: daysBetween(todayYMD, target), type: 'floating' });
    });

    if (year >= LUNAR_MIN_YEAR && year < LUNAR_MAX_YEAR - 1) {
      Object.keys(LUNAR_HOLIDAYS).forEach((k) => {
        const parts = k.split('-').map(Number);
        let target = findSolarDateByLunar(parts[0], parts[1], year);
        if (!target || daysBetween(todayYMD, target) < 0) {
          target = findSolarDateByLunar(parts[0], parts[1], year + 1);
        }
        if (target) {
          results.push({ name: LUNAR_HOLIDAYS[k], days: daysBetween(todayYMD, target), type: 'lunar' });
        }
      });

      // 除夕（按该农历年腊月实际天数 29/30 精确计算）
      const findChuxi = (y) => {
        const lastDay = lunarMonthDays(y, 12);
        return findSolarDateByLunar(12, lastDay, y);
      };
      let chuxi = findChuxi(year - 1);
      if (!chuxi || daysBetween(todayYMD, chuxi) < 0) {
        chuxi = findChuxi(year);
      }
      if (!chuxi || daysBetween(todayYMD, chuxi) < 0) {
        chuxi = findChuxi(year + 1);
      }
      if (chuxi) {
        results.push({ name: '除夕', days: daysBetween(todayYMD, chuxi), type: 'lunar' });
      }
    }
  }

  if (opts.showTerms) {
    for (let i = 0; i < 24; i++) {
      let target = getSolarTermDate(year, i);
      if (daysBetween(todayYMD, target) < 0) {
        target = getSolarTermDate(year + 1, i);
      }
      results.push({ name: SOLAR_TERM_NAMES[i], days: daysBetween(todayYMD, target), type: 'term' });
    }
  }

  results.sort((a, b) => {
    if (a.days !== b.days) return a.days - b.days;
    return (TYPE_ORDER[a.type] || 9) - (TYPE_ORDER[b.type] || 9);
  });

  const seen = {};
  return results.filter((item) => {
    if (seen[item.name]) return false;
    seen[item.name] = true;
    return true;
  });
}

function formatCountdown(days) {
  if (days === 0) return '今天';
  if (days === 1) return '明天';
  return `${days}天`;
}

function formatYMD(ymd) {
  return `${ymd.year}-${pad2(ymd.month)}-${pad2(ymd.day)}`;
}

/* ===================== 主入口 ===================== */
(function main() {
  const args = parseArgs(typeof $argument !== 'undefined' ? $argument : '');
  const mode = (args.MODE || 'panel').toLowerCase();
  const title = args.TITLE || '节日倒计时';
  const opts = {
    showHolidays: parseBool(args.SHOW_HOLIDAYS, true),
    showTerms: parseBool(args.SHOW_TERMS, true),
    showTraditional: parseBool(args.SHOW_TRADITIONAL, true),
  };
  const notifyEnabled = parseBool(args.NOTIFY_ENABLED, true);

  try {
    const todayYMD = args.TEST_DATE ? parseYMD(args.TEST_DATE) : getBeijingYMD(Date.now());
    if (!todayYMD) {
      throw new Error(`无效日期参数: ${args.TEST_DATE}`);
    }

    if (mode === 'notify') {
      if (!notifyEnabled) {
        console.log('[holiday-countdown] notification disabled');
        $done();
        return;
      }
      const tomorrowYMD = addDaysYMD(todayYMD, 1);
      const names = getHolidaysOnDate(tomorrowYMD, opts);
      if (names.length > 0) {
        const body = `明天是“${names.join('、')}”不要错过`;
        $notification.post('节日提醒', '', body);
        console.log(
          `[holiday-countdown] notify sent today=${formatYMD(todayYMD)} tomorrow=${formatYMD(tomorrowYMD)} body=${body}`
        );
      } else {
        console.log(
          `[holiday-countdown] notify skipped today=${formatYMD(todayYMD)} tomorrow=${formatYMD(tomorrowYMD)} (no match)`
        );
      }
      $done();
      return;
    }

    // panel 模式
    const items = getCountdowns(todayYMD, opts);
    if (!items.length) {
      $done({
        title,
        content: '未开启任何节日类别',
        icon: 'calendar',
        'icon-color': '#8E8E93',
      });
      return;
    }

    const lines = items.slice(0, PANEL_MAX_ITEMS).map((item) => {
      return `${item.name}：${formatCountdown(item.days)}`;
    });
    const nearest = items[0].days;
    let iconColor = '#30D158';
    if (nearest <= 3) iconColor = '#FF3B30';
    else if (nearest <= 7) iconColor = '#FF9F0A';

    console.log(
      `[holiday-countdown] panel today=${formatYMD(todayYMD)} flags=${opts.showHolidays}/${opts.showTerms}/${opts.showTraditional} top=${items[0].name}:${nearest}`
    );
    $done({
      title,
      content: lines.join('\n'),
      icon: 'calendar',
      'icon-color': iconColor,
    });
  } catch (e) {
    const errMsg = e && e.message ? e.message : String(e);
    console.log(`[holiday-countdown] error: ${errMsg}`);
    if (mode === 'panel') {
      $done({
        title,
        content: `运行异常：${errMsg}`,
        icon: 'exclamationmark.triangle.fill',
        'icon-color': '#FF3B30',
      });
    } else {
      $done();
    }
  }
})();
