/*
 * 中国移动（Hark 仪表盘 Surge 原生版，单文件五模式）
 * 由 Egern 桌面/锁屏小组件版改写为：Surge 首页信息面板 + 登录/Cookie 自动抓包 + 定时保活 + 定时通知播报
 * 已移除原版远程诊断上报逻辑
 *
 * 五种运行模式（通过 module argument 的 mode 参数区分，或按 Surge 运行时全局变量自动识别）：
 *   1. mode=panel (generic / [Panel]) → Surge 首页信息面板：话费 / 通用流量 / 其他流量 / 语音 / 今日已用 / 日均可用 / 用完预测 / 近 7 天趋势
 *   2. mode=keepalive (cron)         → 定时后台保活查询（默认 12 小时一次）+ 定期主动续期 + 连续过期才通知
 *   3. mode=capture-request          → 在「中国移动」App 登录时捕获加密请求参数（params）、x-qen、Cookie 与请求头
 *   4. mode=capture-response         → 从登录/刷新响应头捕获 Set-Cookie 保鲜
 *   5. mode=notify (cron)            → 定时主动推送话费 / 流量 / 语音 / 今日已用 / 日均可用 / 预计可用天数通知
 *
 * 支持的 $argument 参数（key=value，用 & 分隔）：
 *   mode            panel | keepalive | notify | capture-request | capture-response
 *   phone           11 位移动手机号（在本地 Surge 的 argument= 中传入；留空时使用已保存号码）
 *   capture         'true'（默认）/ 'false'（关闭抓包）
 *   capture_notify  'false'（默认，仅首次或过期恢复时提醒）/ 'true'（每次捕获都提醒）
 *   show_used_flow  'false'（默认显示剩余流量）/ 'true'（显示已用流量）
 *   title           面板标题，默认 '中国移动'
 *   debug           'false'（默认）/ 'true'（面板显示调试信息）
 *
 * 数据来源：
 *   https://app.10086.cn/biz-orange/BN/realFeeQuery/getRealFee
 *   https://app.10086.cn/biz-orange/BH/newPlanRemainQry/getNewPlanRemainQry
 */

'use strict';

const DEFAULT_PHONE = '';

/* ==================== 加解密（自研 MD5 + AES-128-CBC，与 node:crypto 交叉验证） ==================== */

/* ---------- UTF-8 / hex / base64 ---------- */

function utf8Bytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const lo = str.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (lo - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return out;
}

function utf8String(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b < 0x80) { s += String.fromCharCode(b); i++; }
    else if ((b & 0xe0) === 0xc0) { s += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2; }
    else if ((b & 0xf0) === 0xe0) { s += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3; }
    else {
      const c = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      const v = c - 0x10000;
      s += String.fromCharCode(0xd800 + (v >> 10), 0xdc00 + (v & 0x3ff));
      i += 4;
    }
  }
  return s;
}

function bytesToHex(bytes) {
  return bytes.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

const B64MAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64Encode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i], b1 = i + 1 < bytes.length ? bytes[i + 1] : 0, b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    s += B64MAP[(n >> 18) & 63] + B64MAP[(n >> 12) & 63] + (i + 1 < bytes.length ? B64MAP[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64MAP[n & 63] : '=');
  }
  return s;
}

/* ---------- MD5 ---------- */

function md5Hex(str) {
  const msg = utf8Bytes(str);
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  for (let i = 0; i < 8; i++) msg.push((bitLen / Math.pow(2, i * 8)) & 0xff);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
             5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
             4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
             6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  const K = [];
  for (let i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);

  const add = (x, y) => (x + y) >>> 0;
  const rol = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;

  for (let off = 0; off < msg.length; off += 64) {
    const M = [];
    for (let i = 0; i < 16; i++) {
      M.push((msg[off + i * 4] | (msg[off + i * 4 + 1] << 8) | (msg[off + i * 4 + 2] << 16) | (msg[off + i * 4 + 3] << 24)) >>> 0);
    }
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = add(add(add(F, A), K[i]), M[g]);
      A = D; D = C; C = B;
      B = add(B, rol(F, S[i]));
    }
    a0 = add(a0, A); b0 = add(b0, B); c0 = add(c0, C); d0 = add(d0, D);
  }
  const le = (x) => [x & 0xff, (x >> 8) & 0xff, (x >> 16) & 0xff, (x >> 24) & 0xff];
  return bytesToHex([].concat(le(a0), le(b0), le(c0), le(d0)));
}

/* ---------- AES-128 ---------- */

const AES_SBOX = [
  0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
  0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
  0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
  0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
  0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
  0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
  0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
  0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
  0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
  0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
  0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
  0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
  0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
  0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
  0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
  0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16];
const AES_INV_SBOX = new Array(256);
for (let i = 0; i < 256; i++) AES_INV_SBOX[AES_SBOX[i]] = i;
const AES_RCON = [0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];

function aesKeyExpand(keyBytes) {
  const Nk = 4, Nr = 10;
  const W = new Array(4 * (Nr + 1));
  for (let i = 0; i < Nk; i++) {
    W[i] = (keyBytes[4*i] << 24) | (keyBytes[4*i+1] << 16) | (keyBytes[4*i+2] << 8) | keyBytes[4*i+3];
  }
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = W[i - 1];
    if (i % Nk === 0) {
      t = ((AES_SBOX[(t >> 16) & 0xff] << 24) | (AES_SBOX[(t >> 8) & 0xff] << 16) | (AES_SBOX[t & 0xff] << 8) | AES_SBOX[(t >> 24) & 0xff]) ^ (AES_RCON[i / Nk - 1] << 24);
    }
    W[i] = (W[i - Nk] ^ t) >>> 0;
  }
  return W;
}

function gmul(a, b) {
  let p = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) p ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x1b;
    b >>= 1;
  }
  return p;
}

function aesAddRoundKey(s, W, round) {
  for (let c = 0; c < 4; c++) {
    const w = W[round * 4 + c];
    s[c*4+0] ^= (w >>> 24) & 0xff;
    s[c*4+1] ^= (w >>> 16) & 0xff;
    s[c*4+2] ^= (w >>> 8) & 0xff;
    s[c*4+3] ^= w & 0xff;
  }
}
function aesSubBytes(s, inv) {
  const box = inv ? AES_INV_SBOX : AES_SBOX;
  for (let i = 0; i < 16; i++) s[i] = box[s[i]];
}
function aesShiftRows(s, inv) {
  const t = s.slice();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const shift = inv ? (4 - r) % 4 : r;
      s[c*4+r] = t[((c + shift) % 4)*4+r];
    }
  }
}
function aesMixColumns(s, inv) {
  for (let c = 0; c < 4; c++) {
    const a = [s[c*4], s[c*4+1], s[c*4+2], s[c*4+3]];
    let b;
    if (!inv) {
      b = [gmul(a[0],2)^gmul(a[1],3)^a[2]^a[3],
            a[0]^gmul(a[1],2)^gmul(a[2],3)^a[3],
            a[0]^a[1]^gmul(a[2],2)^gmul(a[3],3),
            gmul(a[0],3)^a[1]^a[2]^gmul(a[3],2)];
    } else {
      b = [gmul(a[0],14)^gmul(a[1],11)^gmul(a[2],13)^gmul(a[3],9),
            gmul(a[0],9)^gmul(a[1],14)^gmul(a[2],11)^gmul(a[3],13),
            gmul(a[0],13)^gmul(a[1],9)^gmul(a[2],14)^gmul(a[3],11),
            gmul(a[0],11)^gmul(a[1],13)^gmul(a[2],9)^gmul(a[3],14)];
    }
    for (let r = 0; r < 4; r++) s[c*4+r] = b[r];
  }
}

function aesEncryptBlock(block16, W) {
  const s = block16.slice();
  aesAddRoundKey(s, W, 0);
  for (let r = 1; r < 10; r++) {
    aesSubBytes(s, false); aesShiftRows(s, false); aesMixColumns(s, false); aesAddRoundKey(s, W, r);
  }
  aesSubBytes(s, false); aesShiftRows(s, false); aesAddRoundKey(s, W, 10);
  return s;
}

function aesDecryptBlock(block16, W) {
  const s = block16.slice();
  aesAddRoundKey(s, W, 10);
  for (let r = 9; r >= 1; r--) {
    aesShiftRows(s, true); aesSubBytes(s, true); aesAddRoundKey(s, W, r); aesMixColumns(s, true);
  }
  aesShiftRows(s, true); aesSubBytes(s, true); aesAddRoundKey(s, W, 0);
  return s;
}

function aesCbcEncrypt(plainStr, keyStr, ivStr) {
  const key = utf8Bytes(keyStr).slice(0, 16);
  const iv = utf8Bytes(ivStr).slice(0, 16);
  const data = utf8Bytes(plainStr);
  const pad = 16 - (data.length % 16);
  for (let i = 0; i < pad; i++) data.push(pad);
  const W = aesKeyExpand(key);
  let prev = iv;
  const out = [];
  for (let off = 0; off < data.length; off += 16) {
    const block = [];
    for (let i = 0; i < 16; i++) block.push(data[off + i] ^ prev[i]);
    const enc = aesEncryptBlock(block, W);
    out.push(...enc);
    prev = enc;
  }
  return out;
}

function aesCbcDecrypt(cipherBytes, keyStr, ivStr) {
  const key = utf8Bytes(keyStr).slice(0, 16);
  const iv = utf8Bytes(ivStr).slice(0, 16);
  const W = aesKeyExpand(key);
  let prev = iv;
  const out = [];
  for (let off = 0; off < cipherBytes.length; off += 16) {
    const block = cipherBytes.slice(off, off + 16);
    const dec = aesDecryptBlock(block, W);
    for (let i = 0; i < 16; i++) out.push(dec[i] ^ prev[i]);
    prev = block;
  }
  const pad = out[out.length - 1];
  if (pad < 1 || pad > 16) throw new Error('bad padding');
  for (let i = 0; i < pad; i++) {
    if (out[out.length - 1 - i] !== pad) throw new Error('bad padding');
  }
  return out.slice(0, out.length - pad);
}

function cmEncrypt(plainStr, keyStr, ivStr) {
  return base64Encode(aesCbcEncrypt(plainStr, keyStr, ivStr || '9791027341711819'));
}

function cmDecrypt(b64Str, keyStr, ivStr) {
  const raw = String(b64Str).replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes = [];
  for (let i = 0; i < raw.length; i += 4) {
    const c = [0, 1, 2, 3].map((k) => (raw[i + k] === '=' || !raw[i + k] ? 0 : B64MAP.indexOf(raw[i + k])));
    const n = (c[0] << 18) | (c[1] << 12) | (c[2] << 6) | c[3];
    bytes.push((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
  }
  const padCount = (raw.match(/=+$/) || [''])[0].length;
  const trimmed = bytes.slice(0, bytes.length - padCount);
  return utf8String(aesCbcDecrypt(trimmed, keyStr, ivStr || '9791027341711819'));
}

function cmMd5(str) { return md5Hex(str); }

/* ==================== 常量（逆向所得） ==================== */

const REQ_KEY = { '2': 'bAIgvwAuA4tbDr9d', '12': 'V0dSUFZtS1NWRnJa', '14': 'tVkdaRWRY0ZkV1Vr' };
const REQ_IV  = { '2': '9791027341711819', '12': 'UkdWMVpWTVVWaGVq', '14': 'VjFSQ1ZtVkQxRTlQ' };
const REQ1_KEY = 'foorettD7vcBawt3';
const TOK_KEY = 'bAIgvwAuA4tbDr9d';
const RESP1_KEY = 'UVic06tpXgMNiApm';
const RESP2_KEY = 'GS7VelkJl5IT1uwQ';
const RESP14_KEY = 'RYV0hCV1lV25KYVJ';
const RESP14_IV = 'VjFSQ1ZtVkQxRTlQ';
const DEFAULT_IV = '9791027341711819';

const UA_WAP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148/wkwebview leadeon/9.2.5/CMCCIT';

const STORE = {
  paramsEnc: 'cm_params_enc',
  xqen: 'cm_x_qen',
  loginUrl: 'cm_login_url',
  cookie: 'cm_cookie',
  loginTs: 'cm_login_ts',
  loginHeaders: 'cm_login_headers',
  refreshTs: 'cm_refresh_ts',
  datasource: 'cm_datasource',
  rawDebug: 'cm_raw_debug',
  planDebug: 'cm_plan_debug',
};

const C_FLOW = '#0A84FF';
const C_FEE = '#FF9F0A';
const C_WARN = '#FF453A';
const C_VOICE = '#30D158';

/* ==================== Surge 适配层 ==================== */

function safeDecode(s) {
  try {
    return decodeURIComponent(String(s).replace(/\+/g, ' '));
  } catch (e) {
    return String(s);
  }
}

function parseArguments(argStr) {
  const out = {};
  if (!argStr || typeof argStr !== 'string') return out;
  const parts = argStr.split('&');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part) continue;
    const eq = part.indexOf('=');
    if (eq === -1) {
      out[safeDecode(part)] = '';
    } else {
      const k = safeDecode(part.slice(0, eq).trim());
      const v = safeDecode(part.slice(eq + 1));
      out[k] = v;
    }
  }
  return out;
}

function buildEnv(args) {
  const pick = (a, b, fallback) => {
    if (args[a] !== undefined && String(args[a]).trim() !== '') return String(args[a]).trim();
    if (args[b] !== undefined && String(args[b]).trim() !== '') return String(args[b]).trim();
    return fallback;
  };
  return {
    CM_MODE: pick('mode', 'CM_MODE', ''),
    CM_PHONENUMBER: pick('phone', 'CM_PHONENUMBER', ''),
    CM_CAPTURE: pick('capture', 'CM_CAPTURE', 'true'),
    CM_CAPTURE_NOTIFY: pick('capture_notify', 'CM_CAPTURE_NOTIFY', 'false'),
    CM_SHOW_USED_FLOW: pick('show_used_flow', 'CM_SHOW_USED_FLOW', 'false'),
    CM_TITLE: pick('title', 'CM_TITLE', '中国移动'),
    CM_DEBUG: pick('debug', 'CM_DEBUG', 'false'),
    CM_BALANCE_NOTIFY: pick('balance_notify', 'BALANCE_NOTIFY', 'true'),
    CM_KEEPALIVE_NOTIFY: pick('keepalive_notify', 'CM_KEEPALIVE_NOTIFY', 'true'),
    CM_LOW_BALANCE_THRESHOLD: pick('low_balance_threshold', 'LOW_BALANCE_THRESHOLD', '20'),
    CM_NOTIFY_WEEKDAY: pick('notify_weekday', 'NOTIFY_WEEKDAY', '0'),
    CM_FORCE_NOTIFY: pick('force_notify', 'FORCE_NOTIFY', 'false'),
  };
}

function createSurgeCtx() {
  const rawArg = typeof $argument === 'string' ? $argument : '';
  const args = parseArguments(rawArg);
  const env = buildEnv(args);

  const storage = {
    get(key) {
      if (typeof $persistentStore === 'undefined' || !$persistentStore.read) return null;
      const v = $persistentStore.read(key);
      return v === null || v === undefined ? null : String(v);
    },
    set(key, val) {
      if (typeof $persistentStore === 'undefined' || !$persistentStore.write) return false;
      return $persistentStore.write(val === null || val === undefined ? null : String(val), key);
    },
    getJSON(key) {
      const raw = storage.get(key);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },
    setJSON(key, obj) {
      return storage.set(key, JSON.stringify(obj));
    },
  };

  const http = {
    post(url, opts) {
      return new Promise((resolve, reject) => {
        if (typeof $httpClient === 'undefined' || !$httpClient.post) {
          const err = new Error('surge-http-unavailable');
          err.stage = 'network';
          reject(err);
          return;
        }
        const o = opts || {};
        let timeoutSec = 15;
        if (typeof o.timeout === 'number' && Number.isFinite(o.timeout) && o.timeout > 0) {
          timeoutSec = o.timeout > 100 ? Math.max(1, Math.ceil(o.timeout / 1000)) : o.timeout;
        }
        const reqOpts = {
          url,
          headers: o.headers || {},
          body: o.body != null ? o.body : '',
          timeout: timeoutSec,
          'auto-cookie': false,
        };
        $httpClient.post(reqOpts, (error, response, data) => {
          if (error) {
            const err = new Error(String(error));
            err.stage = 'network';
            reject(err);
            return;
          }
          const bodyStr = data != null ? String(data) : '';
          resolve({
            status: response && typeof response.status === 'number' ? response.status : (response && response.statusCode) || 0,
            headers: (response && response.headers) || {},
            body: bodyStr,
            text: async () => bodyStr,
          });
        });
      });
    },
  };

  const notify = (obj) => {
    try {
      if (typeof $notification !== 'undefined' && $notification.post) {
        const title = (obj && obj.title) || '中国移动';
        const subtitle = (obj && obj.subtitle) || '';
        const body = (obj && obj.body) || '';
        const url = obj && obj.url ? String(obj.url) : '';
        if (url) {
          $notification.post(String(title), String(subtitle), String(body), { action: 'open-url', url });
        } else {
          $notification.post(String(title), String(subtitle), String(body));
        }
      }
    } catch (e) {}
  };

  return {
    env,
    storage,
    http,
    notify,
    request: typeof $request !== 'undefined' ? $request : null,
    response: typeof $response !== 'undefined' ? $response : null,
    input: typeof $input !== 'undefined' ? $input : null,
    trigger: typeof $trigger !== 'undefined' ? $trigger : null,
  };
}

/* ==================== 工具 ==================== */

function pad2(n) { return n < 10 ? `0${n}` : `${n}`; }

function fmtTime(ts) {
  const d = new Date(ts);
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function getHeader(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') {
    try {
      const v = headers.get(name);
      if (v) return v;
    } catch (e) {}
  }
  const want = String(name).toLowerCase();
  for (const k of Object.keys(headers)) {
    if (String(k).toLowerCase() === want) {
      const v = headers[k];
      return Array.isArray(v) ? v.join('; ') : (v || '');
    }
  }
  return '';
}

function extractJsessionId(cookie) {
  const m = String(cookie || '').match(/JSESSIONID=([^;\s,]+)/);
  return m ? m[1] : 'null';
}

function randomDigits(n) {
  let s = '';
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
  return s;
}

function dlog(msg) {
  if (typeof console !== 'undefined' && console.log) {
    try { console.log(`[CM] ${msg}`); } catch (e) {}
  }
}

/* ==================== 捕获 ==================== */

function isAutoLogin(url) {
  if (/10086\.online-cmcc\.cn/i.test(url)) return /(autoLogin|refreshSession|\/login)/i.test(url.replace(/\?.*$/, ''));
  return /client\.app\.coc\.10086\.cn/i.test(url) &&
    /\/biz-orange\/[A-Za-z]{2}\/.*(autoLogin|refreshSession)/i.test(url.replace(/\?.*$/, ''));
}

async function handleCapture(ctx) {
  const req = ctx.request || {};
  const url = req.url || '';
  const headers = req.headers || {};
  const xqen = String(getHeader(headers, 'x-qen') || '').trim();
  const qmark = url.indexOf('?');
  dlog(`REQ ${req.method || ''} ${(qmark > 0 ? url.slice(0, qmark) : url).slice(0, 200)} x-qen=${xqen || '-'}`);
  if (!isAutoLogin(url)) return;
  if (!REQ_KEY[xqen]) {
    dlog(`跳过：x-qen=${xqen || '(空)'} 不在 {2,12,14}`);
    return;
  }

  const cb = req.body;
  const body = typeof cb === 'string' ? cb : (cb ? JSON.stringify(cb) : '');
  dlog(`body类型=${typeof cb} 长度=${body.length} base64=${/^[A-Za-z0-9+/=\r\n]+$/.test(body)}`);
  if (!body || body.length < 16) return;

  let plain = null, usedQen = null;
  const tryOrder = [xqen, '2', '12', '14'].filter((v, i, a) => REQ_KEY[v] && a.indexOf(v) === i);
  for (const q of tryOrder) {
    try {
      const p = cmDecrypt(body, REQ_KEY[q], REQ_IV[q]);
      JSON.parse(p);
      plain = p;
      usedQen = q;
      break;
    } catch (e) {}
  }
  if (!plain) {
    dlog(`解密失败（已试 ${tryOrder.join(',')}），跳过`);
    return;
  }
  dlog(`解密OK（x-qen=${usedQen}），顶层字段: ${Object.keys(JSON.parse(plain)).join(',').slice(0, 120)}`);

  const prevEnc = ctx.storage.get(STORE.paramsEnc);
  const changed = prevEnc !== body;
  const wasExpired = (ctx.storage.get('cm_expire_notify') || '0') !== '0';
  const shouldNotify = !prevEnc || wasExpired || (ctx.env.CM_CAPTURE_NOTIFY === 'true');

  ctx.storage.set(STORE.paramsEnc, body);
  ctx.storage.set(STORE.xqen, usedQen);
  ctx.storage.set(STORE.loginUrl, url);
  const cookie = String(getHeader(headers, 'cookie') || '').trim();
  if (cookie) ctx.storage.set(STORE.cookie, cookie);

  try {
    const keep = {};
    for (const k of Object.keys(headers)) {
      if (/^(cookie|content-length|connection|accept-encoding)$/i.test(k)) continue;
      keep[k] = Array.isArray(headers[k]) ? headers[k].join(', ') : String(headers[k]);
    }
    ctx.storage.setJSON(STORE.loginHeaders, keep);
    if (!/refreshSession/i.test(url.replace(/\?.*$/, ''))) {
      ctx.storage.set('cm_al_enc', body);
      ctx.storage.set('cm_al_xqen', usedQen);
      ctx.storage.set('cm_al_url', url);
      ctx.storage.setJSON('cm_al_headers', keep);
      ctx.storage.set('cm_al_ts', String(Date.now()));
      ctx.storage.set('cm_renew_silence_until', '0');
    }
  } catch (e) {}

  if (changed) {
    ctx.storage.set(STORE.loginTs, String(Date.now()));
    ctx.storage.set('cm_expire_fails', '0');
    if (shouldNotify) {
      ctx.notify({
        title: '中国移动',
        body: wasExpired ? '登录已恢复，信息面板将自动更新' : '登录参数捕获成功，信息面板将自动更新',
      });
      if (wasExpired) ctx.storage.set('cm_expire_notify', '0');
    }
    // 轻量自检：用刚抓到的参数试一次话费查询（超时控制为 6 秒，避免阻塞 App 登录）
    try {
      const params = JSON.parse(plain);
      const q = buildQuery(ctx, params, 'fee');
      dlog('自检查询开始');
      const resp = await ctx.http.post(q.url, { headers: q.headers, body: q.body, timeout: 6 });
      dlog(`自检 HTTP=${resp ? resp.status : 'no-resp'}`);
      if (resp && resp.status === 200) {
        const text = await resp.text();
        const xpen = String(getHeader(resp.headers, 'x-pen') || '').trim();
        const data = decodeResp(text, xpen);
        const feeInfo = (data && (data.rspBody || (data.body && data.body.rspBody))) || {};
        dlog(`自检话费=${feeInfo.realBalanceFee || feeInfo.curFee || 'N/A'} ret=${(data && (data.retCode || '')) || ''}`);
      }
    } catch (e) {
      dlog(`自检失败: ${String((e && e.message) || e).slice(0, 120)}`);
    }
  }
}

async function handleRespCapture(ctx) {
  const req = ctx.request || {};
  const resp = ctx.response || {};
  const url = req.url || resp.url || '';
  if (!isAutoLogin(url)) return;
  const setCookie = String(getHeader(resp.headers, 'set-cookie') || '').trim();
  if (!setCookie) return;
  const curCookie = ctx.storage.get(STORE.cookie) || '';
  if ((/JSESSIONID=/i.test(setCookie) || !/JSESSIONID=/i.test(curCookie)) && curCookie !== setCookie) {
    ctx.storage.set(STORE.cookie, setCookie);
    dlog('响应头已更新 Cookie');
  }
}

/* ==================== 数据层 ==================== */

function getPhone(ctx) {
  const fromEnv = (ctx.env.CM_PHONENUMBER || '').trim();
  if (/^\d{11}$/.test(fromEnv)) {
    try { ctx.storage.set('cm_phone_backup', fromEnv); } catch (e) {}
    return fromEnv;
  }
  try {
    const bak = (ctx.storage.get('cm_phone_backup') || '').trim();
    if (/^\d{11}$/.test(bak)) return bak;
  } catch (e) {}
  if (/^\d{11}$/.test(DEFAULT_PHONE)) return DEFAULT_PHONE;
  return '';
}

function decryptParams(ctx) {
  const enc = ctx.storage.get(STORE.paramsEnc) || '';
  const xqen = (ctx.storage.get(STORE.xqen) || '').trim();
  if (!enc || !REQ_KEY[xqen]) {
    const e = new Error('no-params');
    e.stage = 'capture';
    throw e;
  }
  const plain = cmDecrypt(enc, REQ_KEY[xqen], REQ_IV[xqen]);
  return JSON.parse(plain);
}

function buildQuery(ctx, params, kind) {
  const phone = getPhone(ctx);
  if (!/^\d{11}$/.test(phone)) {
    const e = new Error('no-phone');
    e.stage = 'phone';
    throw e;
  }
  const cookie = ctx.storage.get(STORE.cookie) || '';
  const ts = Date.now();
  const nonce = randomDigits(8);
  const pathname = kind === 'fee'
    ? '/biz-orange/BN/realFeeQuery/getRealFee'
    : '/biz-orange/BH/newPlanRemainQry/getNewPlanRemainQry';

  const bodyObj = Object.assign({}, params, { reqBody: { cellNum: phone }, t: cookie });
  if (kind === 'fee') bodyObj.nt = '5';
  const encBody = cmEncrypt(JSON.stringify(bodyObj), REQ1_KEY, DEFAULT_IV);

  const xk = params.xk || '';
  const tokenEnc = cmEncrypt(`${xk}_${pathname}_${ts}_${nonce}`, REQ1_KEY, DEFAULT_IV);
  const jsid = extractJsessionId(cookie);
  const xsign = cmMd5(`${tokenEnc}_${ts}_${nonce}_${jsid}`);

  const headers = {
    'Host': 'app.10086.cn',
    'x-qen': '1',
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json',
    'x-sign': xsign,
    'x-nonce': nonce,
    'x-token': tokenEnc,
    'Sec-Fetch-Mode': 'cors',
    'Origin': 'https://h.app.coc.10086.cn',
    'User-Agent': UA_WAP,
    'x-time': String(ts),
    'Sec-Fetch-Des': 'empty',
  };
  return {
    url: `https://app.10086.cn${pathname}?` + encodeURI(cookie),
    headers,
    body: encBody,
  };
}

function absorbSetCookie(ctx, headers) {
  const sc = String(getHeader(headers, 'set-cookie') || '').trim();
  if (sc && /JSESSIONID=/i.test(sc) && ctx.storage.get(STORE.cookie) !== sc) {
    ctx.storage.set(STORE.cookie, sc);
    return true;
  }
  return false;
}

function decodeResp(text, xpen) {
  if (xpen === '1') return JSON.parse(cmDecrypt(JSON.parse(text).body, RESP1_KEY, DEFAULT_IV));
  if (xpen === '2') return JSON.parse(cmDecrypt(text, RESP2_KEY, DEFAULT_IV));
  if (xpen === '14') return JSON.parse(cmDecrypt(text, RESP14_KEY, RESP14_IV));
  return JSON.parse(text);
}

function resignHeaders(headers, url, xk, jsid) {
  const ts = Date.now();
  const nonce = randomDigits(8);
  let pathname = '';
  try { pathname = url.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, ''); } catch (e) {}
  const out = {};
  for (const k of Object.keys(headers)) {
    if (/^(x-sign|x-nonce|x-time|x-token)$/i.test(k)) continue;
    out[k] = headers[k];
  }
  const tokenEnc = cmEncrypt(`${xk}_${pathname}_${ts}_${nonce}`, TOK_KEY, DEFAULT_IV);
  out['x-token'] = tokenEnc;
  out['x-nonce'] = nonce;
  out['x-time'] = String(ts);
  out['x-sign'] = cmMd5(`${tokenEnc}_${ts}_${nonce}_${jsid}`);
  return out;
}

function renewOk(rc, got) {
  return got || rc === '0' || rc === '000000' || rc === '200';
}

async function autoRefreshSession(ctx) {
  const tpls = [];
  const alUrl = ctx.storage.get('cm_al_url') || '', alBody = ctx.storage.get('cm_al_enc') || '';
  if (alUrl && alBody) {
    const h = ctx.storage.getJSON('cm_al_headers') || {};
    tpls.push({ t: 'al', url: alUrl, body: alBody, xqen: (ctx.storage.get('cm_al_xqen') || '2').trim(), headers: h });
  }
  const curUrl = ctx.storage.get(STORE.loginUrl) || '', curBody = ctx.storage.get(STORE.paramsEnc) || '';
  if (curUrl && curBody && curBody !== alBody) {
    const h = ctx.storage.getJSON(STORE.loginHeaders) || {};
    tpls.push({ t: /refreshSession/i.test(curUrl) ? 'rs' : 'cur', url: curUrl, body: curBody, xqen: (ctx.storage.get(STORE.xqen) || '2').trim(), headers: h });
  }
  if (!tpls.length) return false;

  // 命中风控/凭证过期码后静默一段时间，避免频繁重放触发人脸解封
  const silence = parseInt(ctx.storage.get('cm_renew_silence_until') || '0', 10);
  if (Date.now() < silence) {
    dlog(`自动续期静默中（剩约 ${Math.round((silence - Date.now()) / 60000)} 分钟，code=${ctx.storage.get('cm_renew_silence_code') || ''}）`);
    return false;
  }
  const last = parseInt(ctx.storage.get(STORE.refreshTs) || '0', 10);
  if (Date.now() - last < 5 * 60 * 1000) return false;
  ctx.storage.set(STORE.refreshTs, String(Date.now()));

  const oldCookie = ctx.storage.get(STORE.cookie) || '';
  const jsid = extractJsessionId(oldCookie);

  for (const tp of tpls) {
    const base = Object.assign({}, tp.headers);
    if (!Object.keys(base).some((k) => /^x-qen$/i.test(k))) base['x-qen'] = tp.xqen;
    if (!Object.keys(base).some((k) => /^content-type$/i.test(k))) base['Content-Type'] = 'application/json';
    if (!Object.keys(base).some((k) => /^user-agent$/i.test(k))) base['User-Agent'] = UA_WAP;
    if (oldCookie) base['Cookie'] = oldCookie;

    let params = {};
    try { if (REQ_KEY[tp.xqen]) params = JSON.parse(cmDecrypt(tp.body, REQ_KEY[tp.xqen], REQ_IV[tp.xqen])); } catch (e) {}
    const xk = params.xk || '';
    const variants = [
      { n: 'sign', b: tp.body, j: jsid },
      { n: 'nulljs', b: tp.body, j: 'null' },
    ];
    if (oldCookie && REQ_KEY[tp.xqen] && Object.keys(params).length) {
      try {
        const nb = cmEncrypt(JSON.stringify(Object.assign({}, params, { t: oldCookie })), REQ_KEY[tp.xqen], REQ_IV[tp.xqen]);
        variants.push({ n: 'rebody', b: nb, j: jsid });
      } catch (e) {}
    }

    for (const v of variants) {
      const tag = tp.t + ':' + v.n;
      try {
        const headers = resignHeaders(base, tp.url, xk, v.j);
        const resp = await ctx.http.post(tp.url, { headers, body: v.b, timeout: 10 });
        const got = !!resp && absorbSetCookie(ctx, resp.headers);
        let rc = '', rd = '';
        try {
          const text = await resp.text();
          const d = decodeResp(text, String(getHeader(resp.headers, 'x-pen') || '').trim());
          rc = String((d && (d.retCode || (d.body && d.body.retCode))) || '');
          rd = String((d && (d.retDesc || (d.body && d.body.retDesc))) || '').slice(0, 30);
        } catch (e) { rc = 'undecodable'; }
        dlog(`自动续期[${tag}] HTTP=${resp ? resp.status : 'no-resp'} 新Cookie=${got} ret=${rc}`);
        if (resp && resp.status === 200 && renewOk(rc, got)) {
          ctx.storage.set('cm_renew_ok_ts', String(Date.now()));
          ctx.storage.set('cm_renew_variant', tag);
          return true;
        }
        const SIL = { '233031': 10, '213245': 120, '214100': 120, '214103': 1440, '420000': 120 };
        if (tp.t === 'al' && SIL[rc]) {
          ctx.storage.set('cm_renew_silence_until', String(Date.now() + SIL[rc] * 60000));
          ctx.storage.set('cm_renew_silence_code', rc);
          if (rc === '214100' || rc === '214103') return false;
        }
        if (resp && resp.status === 429) break;
        if (rc && rc !== '950102' && rc !== '950202' && rc !== '-9999' && rc !== 'undecodable' && !/sign|token|解密/i.test(rd)) break;
      } catch (e) {
        dlog(`自动续期[${tag}] 异常: ${String((e && e.message) || e).slice(0, 60)}`);
      }
    }
  }
  return false;
}

// 会话有效时也定期主动续期（距上次登录或成功续期超 6 小时）
async function maybeProactiveRenew(ctx) {
  const lastOk = parseInt(ctx.storage.get('cm_renew_ok_ts') || '0', 10);
  const loginTs = parseInt(ctx.storage.get(STORE.loginTs) || '0', 10);
  const since = Date.now() - Math.max(lastOk, loginTs);
  if (since < 6 * 3600 * 1000) return;
  await autoRefreshSession(ctx);
}

async function queryKind(ctx, kind) {
  const params = decryptParams(ctx);
  const q = buildQuery(ctx, params, kind);
  const resp = await ctx.http.post(q.url, { headers: q.headers, body: q.body, timeout: 12 });
  if (!resp || resp.status !== 200) {
    const e = new Error(`HTTP ${resp ? resp.status : 'no-response'}`);
    e.stage = 'network';
    throw e;
  }
  absorbSetCookie(ctx, resp.headers);
  const text = await resp.text();
  if (ctx.env.CM_DEBUG === 'true') ctx.storage.set(STORE.rawDebug, text.slice(0, 300));

  const xpen = String(getHeader(resp.headers, 'x-pen') || '').trim();
  let data;
  try {
    data = decodeResp(text, xpen);
  } catch (e) {
    const err = new Error('decrypt-failed');
    err.stage = 'decrypt';
    throw err;
  }
  try {
    if (kind === 'plan' && ctx.env.CM_DEBUG === 'true') {
      const keys = data && typeof data === 'object' ? Object.keys(data).join(',') : typeof data;
      const inner = (data && (data.rspBody || (data.body && data.body.rspBody))) || {};
      const innerKeys = inner && typeof inner === 'object' ? Object.keys(inner).join(',') : '';
      const resObj = (inner && inner.newPlanRemainQryRes) || {};
      const resKeys = resObj && typeof resObj === 'object' ? Object.keys(resObj).join(',') : '';
      const rc = (data && (data.retCode || (data.body && data.body.retCode))) || '';
      const rd = (data && (data.retDesc || (data.body && data.body.retDesc))) || '';
      ctx.storage.set(STORE.planDebug, `top:[${String(keys).slice(0, 120)}] rspBody:[${String(innerKeys).slice(0, 150)}] res:[${String(resKeys).slice(0, 200)}] ret:${rc}/${String(rd).slice(0, 60)}`);
    }
  } catch (e) {}
  return data;
}

function toFlowUnit(remain, unit) {
  if (unit === '03') {
    return remain >= 1024
      ? { number: (remain / 1024).toFixed(2), unit: 'GB' }
      : { number: remain.toFixed(2), unit: 'MB' };
  }
  if (unit === '04') return { number: remain.toFixed(2), unit: 'GB' };
  return { number: remain.toFixed(2), unit: String(unit || '') };
}

function deepFindArrays(obj, keyName, out, seen) {
  if (!obj || typeof obj !== 'object') return;
  if (seen.has(obj)) return;
  seen.add(obj);
  if (Array.isArray(obj)) {
    if (obj.length && obj[0] && typeof obj[0] === 'object' && keyName in obj[0]) out.push(obj);
    for (const item of obj) deepFindArrays(item, keyName, out, seen);
  } else {
    for (const k of Object.keys(obj)) deepFindArrays(obj[k], keyName, out, seen);
  }
}

function parseMobile(feeData, planData, opts) {
  const feeInfo = (feeData && (feeData.rspBody || (feeData.body && feeData.body.rspBody))) || {};
  const planBody = (planData && (planData.rspBody || (planData.body && planData.body.rspBody))) || {};
  const planInfo = planBody.newPlanRemainQryRes || planBody;

  const rawFee = feeInfo.realBalanceFee != null && String(feeInfo.realBalanceFee).trim() !== ''
    ? feeInfo.realBalanceFee
    : (feeInfo.curFee != null && String(feeInfo.curFee).trim() !== '' ? feeInfo.curFee : null);
  const feeNum = rawFee !== null ? parseFloat(rawFee) : NaN;
  const fee = {
    title: '剩余话费',
    number: Number.isFinite(feeNum) ? feeNum.toFixed(2) : '--',
    unit: '元',
    valid: Number.isFinite(feeNum),
  };

  const flowArrDirect = Array.isArray(planInfo.planRemianFlowListRes) ? planInfo.planRemianFlowListRes
    : Array.isArray(planInfo.planRemianFlowRes) ? planInfo.planRemianFlowRes : [];
  let flowArrAll = flowArrDirect;
  let flows = flowArrDirect.filter((f) => f && f.flowtype == 0);
  if (!flows.length && planData) {
    const found = [];
    deepFindArrays(planData, 'flowRemainNum', found, new Set());
    const arr = Array.isArray(found[0]) ? found[0] : [];
    if (arr.length) flowArrAll = arr;
    flows = arr.filter((f) => f && f.flowtype == 0);
    if (!flows.length && arr.length) flows = arr.slice(0, 1);
  }

  let otherFlow = { title: '其他流量', number: '--', unit: '', percent: 0 };
  const otherItems = flowArrAll.filter((f) => f && f.flowtype != 0);
  if (otherItems.length) {
    let totalMb = 0, sumMb = 0;
    for (const f of otherItems) {
      const remain = parseFloat(f.flowRemainNum || '0');
      if (!Number.isFinite(remain)) continue;
      const k = String(f.unit || '03') === '04' ? 1024 : 1;
      totalMb += remain * k;
      const s = parseFloat(f.flowSumNum || '0');
      if (Number.isFinite(s)) sumMb += s * k;
    }
    const u = totalMb >= 1024
      ? { number: (totalMb / 1024).toFixed(2), unit: 'GB' }
      : { number: totalMb.toFixed(2), unit: 'MB' };
    otherFlow = {
      title: '其他流量',
      number: u.number,
      unit: u.unit,
      percent: sumMb > 0 ? Math.max(0, Math.min(1, totalMb / sumMb)) : 0,
    };
  }

  let flow = { title: '剩余流量', number: '--', unit: '', percent: 0 };
  if (flows.length) {
    const remain = parseFloat(flows[0].flowRemainNum || '0');
    const u = toFlowUnit(remain, String(flows[0].unit || '03'));
    const showUsed = opts && opts.showUsedFlow;
    flow = {
      title: showUsed ? '已用流量' : '剩余流量',
      number: u.number,
      unit: u.unit,
      percent: 0,
    };
    const sum = parseFloat(flows[0].flowSumNum || '0');
    if (Number.isFinite(sum) && sum > 0) flow.percent = Math.max(0, Math.min(1, remain / sum));
    flow.total = Number.isFinite(sum) && sum > 0 ? toFlowUnit(sum, String(flows[0].unit || '03')) : null;
    if (showUsed && flows[0].flowUsdNum) {
      const used = parseFloat(flows[0].flowUsdNum || '0');
      const uu = toFlowUnit(used, String(flows[0].unit || '03'));
      flow.number = uu.number;
      flow.unit = uu.unit;
    }
  }

  const voiceArr = Array.isArray(planInfo.planRemianVoiceListRes) ? planInfo.planRemianVoiceListRes : [];
  let voices = voiceArr.filter((v) => v && v.voicetype == 0);
  if (!voices.length && planData) {
    const found = [];
    deepFindArrays(planData, 'voiceRemainNum', found, new Set());
    const arr = Array.isArray(found[0]) ? found[0] : [];
    voices = arr.filter((v) => v && v.voicetype == 0);
    if (!voices.length && arr.length) voices = arr.slice(0, 1);
  }
  const voice = { title: '剩余语音', number: '--', unit: '分钟', percent: 0 };
  if (voices.length) {
    const remain = parseInt(voices[0].voiceRemainNum || '0', 10);
    voice.number = String(Number.isFinite(remain) ? remain : 0);
    const vs = parseInt(voices[0].voiceSumNum || '0', 10);
    if (Number.isFinite(vs) && vs > 0) voice.percent = Math.max(0, Math.min(1, remain / vs));
  }

  const valid = flows.length > 0 || voices.length > 0;
  return { fee, flow, otherFlow, voice, updatedAt: Date.now(), valid };
}

async function loadData(ctx) {
  const debug = ctx.env.CM_DEBUG === 'true';
  const phone = getPhone(ctx);
  const hasParams = !!ctx.storage.get(STORE.paramsEnc);
  if (!hasParams) return { configured: false, reason: 'capture', debug };
  if (!/^\d{11}$/.test(phone)) return { configured: false, reason: 'phone', debug };

  const fetchAll = async () => {
    const feeData = await queryKind(ctx, 'fee');
    const planData = await queryKind(ctx, 'plan');
    const ds = parseMobile(feeData, planData, {
      showUsedFlow: ctx.env.CM_SHOW_USED_FLOW === 'true',
    });
    return { feeData, planData, ds };
  };
  try {
    let { feeData, planData, ds } = await fetchAll();
    if (!ds.valid && await autoRefreshSession(ctx)) {
      ({ feeData, planData, ds } = await fetchAll());
    }
    if (!ds.valid) {
      const rc = (d) => (d && (d.retCode || (d.body && d.body.retCode))) || '';
      const rd = (d) => (d && (d.retDesc || (d.body && d.body.retDesc))) || '';
      const err = new Error(`empty ${rc(feeData)}/${rc(planData)} ${String(rd(planData) || rd(feeData)).slice(0, 40)}`);
      err.stage = 'session';
      throw err;
    }
    delete ds.valid;
    if (debug) ds.planDebug = ctx.storage.get(STORE.planDebug) || '';
    ctx.storage.setJSON(STORE.datasource, ds);
    return { configured: true, ds, fromCache: false, debug };
  } catch (e) {
    let cached = ctx.storage.getJSON(STORE.datasource);
    if (cached && cached.flow && cached.flow.number === '--' && cached.voice && cached.voice.number === '--') cached = null;
    if (cached) cached.stale = (e && e.stage) === 'session' ? '登录过期' : '缓存';
    const errInfo = debug ? ` [${(e && e.stage) || '?'}:${String((e && e.message) || e).slice(0, 60)}]` : '';
    if (cached) cached.planDebug = (cached.planDebug || '') + errInfo;
    return {
      configured: true,
      ds: cached || null,
      fromCache: !!cached,
      debug,
      error: String((e && e.message) || e),
      stage: (e && e.stage) || '',
    };
  }
}

/* ==================== 用量洞察与文本可视化 ==================== */

function toMB(d) {
  const n = parseFloat(d && d.number);
  if (!Number.isFinite(n)) return null;
  return d.unit === 'GB' ? n * 1024 : n;
}

function fmtMB(mb) {
  if (mb == null || !Number.isFinite(mb)) return '--';
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(0)} MB`;
}

function insights(ctx, ds) {
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = dim - now.getDate() + 1;
  const _g = toMB(ds.flow), _o = toMB(ds.otherFlow);
  const flowMB = ctx.env.CM_SHOW_USED_FLOW === 'true' ? null
    : (_g == null && _o == null ? null : (_g || 0) + (_o || 0));

  let todayMB = null;
  if (flowMB != null) {
    let snap = ctx.storage.getJSON('cm_day_snap');
    if (!snap || snap.date !== dayKey || flowMB > snap.start + 1) {
      snap = { date: dayKey, start: flowMB };
      try { ctx.storage.setJSON('cm_day_snap', snap); } catch (e) {}
    }
    todayMB = Math.max(0, snap.start - flowMB);
  }

  const hist = [];
  if (todayMB != null) {
    const h = ctx.storage.getJSON('cm_hist') || {};
    h[dayKey] = todayMB;
    const keep = {};
    for (let i = 7; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const k = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      if (h[k] != null) keep[k] = h[k];
      if (i <= 6) hist.push(h[k] == null ? null : h[k]);
    }
    try { ctx.storage.setJSON('cm_hist', keep); } catch (e) {}
  }

  let forecastText = '用量统计中…';
  if (flowMB != null) {
    const past = hist.slice(0, 6).filter((v) => v != null && v > 0);
    const vals = past.length ? past : (todayMB > 0 ? [todayMB] : []);
    if (vals.length) {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const days = Math.floor(flowMB / avg);
      forecastText = days >= daysLeft
        ? (days > 999 ? '按近期速度充足' : `预计够用 ${days} 天`)
        : `约 ${days} 天用完（早于月底）`;
    }
  }

  const feeNum = parseFloat((ds.fee && ds.fee.number) || 'NaN');
  return {
    hist,
    forecastText,
    daysLeft,
    todayMB,
    dailyMB: flowMB != null ? flowMB / daysLeft : null,
    lowFee: Number.isFinite(feeNum) && feeNum < 10,
  };
}

function sparkText(hist) {
  if (!Array.isArray(hist)) return '';
  const validCount = hist.filter((v) => v != null).length;
  if (validCount < 2) return '';
  const blocks = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
  const max = Math.max(1, ...hist.map((v) => (v || 0)));
  return hist.map((v) => {
    if (v == null) return '·';
    if (v <= 0) return blocks[0];
    const idx = Math.min(blocks.length - 1, Math.max(0, Math.round((v / max) * (blocks.length - 1))));
    return blocks[idx];
  }).join('');
}

function fmtPct(d) {
  return d && d.percent > 0 ? `（${Math.round(d.percent * 100)}%）` : '';
}

/* ==================== 面板模式（generic / [Panel]） ==================== */

async function handlePanel(ctx) {
  const title = (ctx.env.CM_TITLE || '中国移动').trim() || '中国移动';
  const r = await loadData(ctx);

  if (!r.configured) {
    if (r.reason === 'phone') {
      return {
        title,
        content: '请在模块参数 phone 中填写 11 位移动手机号。',
        icon: 'exclamationmark.triangle.fill',
        'icon-color': C_FEE,
      };
    }
    return {
      title,
      content: '尚未捕获登录参数\n请开启 MITM 并信任 Surge CA 证书\n打开「中国移动」App 用短信验证码登录一次即可自动捕获',
      icon: 'antenna.radiowaves.left.and.right',
      'icon-color': C_FEE,
    };
  }

  if (!r.ds) {
    const hint = r.stage === 'decrypt'
      ? '解密失败：可能 App 升级了加密算法，请重新打开 App 捕获一次'
      : r.stage === 'network'
        ? '网络请求失败，请检查当前网络或代理策略'
        : r.stage === 'session'
          ? '登录已过期：请打开「中国移动」App 停留 10 秒刷新会话后再点更新'
          : '查询失败：请打开「中国移动」App 停留 10 秒刷新 Cookie 后再试';
    const content = r.debug && r.error ? `${hint}\n调试: ${r.error}` : hint;
    return {
      title,
      content,
      icon: 'exclamationmark.triangle.fill',
      'icon-color': C_WARN,
    };
  }

  const ds = r.ds;
  const ins = insights(ctx, ds);
  const phone = getPhone(ctx);
  const masked = /^\d{11}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(7)}` : '--';

  const lines = [];
  const feeLabel = ins.lowFee ? '话费不足' : '剩余话费';
  lines.push(`${feeLabel}：¥${ds.fee.number} ｜ 本月剩 ${ins.daysLeft} 天`);
  lines.push(`${ds.flow.title || '剩余流量'}：${ds.flow.number}${ds.flow.unit ? ' ' + ds.flow.unit : ''}${fmtPct(ds.flow)}`);
  if (ds.otherFlow && ds.otherFlow.number && ds.otherFlow.number !== '--') {
    lines.push(`其他流量：${ds.otherFlow.number}${ds.otherFlow.unit ? ' ' + ds.otherFlow.unit : ''}${fmtPct(ds.otherFlow)}`);
  }
  lines.push(`剩余语音：${ds.voice.number} ${ds.voice.unit || '分钟'}${fmtPct(ds.voice)}`);

  if (ins.todayMB != null || ins.dailyMB != null) {
    lines.push(`今日已用：${fmtMB(ins.todayMB)} ｜ 日均可用：${fmtMB(ins.dailyMB)}`);
    lines.push(`预测：${ins.forecastText}`);
  }
  const sp = sparkText(ins.hist);
  if (sp) lines.push(`近 7 天：${sp}`);

  const statusTag = r.fromCache ? `${ds.stale || '缓存'} · ` : '';
  const updated = ds.updatedAt ? fmtTime(ds.updatedAt) : '--';
  lines.push(`${masked} ｜ ${statusTag}更新 ${updated}`);

  if (r.debug && ds.planDebug) {
    lines.push(`调试：${ds.planDebug}`);
  }

  let icon = 'antenna.radiowaves.left.and.right';
  let iconColor = C_FLOW;
  if (ins.lowFee) {
    icon = 'exclamationmark.triangle.fill';
    iconColor = C_WARN;
  } else if (r.fromCache && ds.stale === '登录过期') {
    icon = 'exclamationmark.circle.fill';
    iconColor = C_FEE;
  } else if (!r.fromCache && ds.flow.percent >= 0.3) {
    iconColor = C_VOICE;
  }

  return {
    title: ins.lowFee ? `${title}（话费不足）` : title,
    content: lines.join('\n'),
    icon,
    'icon-color': iconColor,
  };
}

/* ==================== 保活模式（cron） ==================== */

async function handleKeepAlive(ctx) {
  const r = await loadData(ctx);
  const expired = r.configured && (r.stage === 'session' || !r.ds || r.fromCache);
  dlog(`保活 ${expired ? '失败:' + (r.error || '') : '成功'}`);
  if (!expired) {
    try { await maybeProactiveRenew(ctx); } catch (e) {}
  }
  if (expired && r.stage === 'session') {
    // 连续 3 次都判过期才提醒，避免接口偶发空壳误报
    const fails = parseInt(ctx.storage.get('cm_expire_fails') || '0', 10) + 1;
    ctx.storage.set('cm_expire_fails', String(fails));
    const last = parseInt(ctx.storage.get('cm_expire_notify') || '0', 10);
    if (fails >= 3 && Date.now() - last > 6 * 3600 * 1000) {
      const notifySwitch = String(ctx.env.CM_KEEPALIVE_NOTIFY == null ? 'true' : ctx.env.CM_KEEPALIVE_NOTIFY).trim().toLowerCase();
      if (['false', '0', 'no', 'off'].includes(notifySwitch)) {
        dlog('会话过期提醒已关闭');
      } else {
        ctx.storage.set('cm_expire_notify', String(Date.now()));
        ctx.notify({ title: '中国移动', body: '登录已过期，打开「中国移动」App 停留几秒即可恢复' });
      }
    }
  } else if (!expired) {
    ctx.storage.set('cm_expire_notify', '0');
    ctx.storage.set('cm_expire_fails', '0');
  }
}

/* ==================== 通知模式（cron） ==================== */

async function handleNotify(ctx) {
  const notifySwitch = String(ctx.env.CM_BALANCE_NOTIFY || 'true').trim().toLowerCase();
  if (['false', '0', 'no', 'off'].includes(notifySwitch)) {
    dlog('余额通知已关闭');
    return;
  }
  const title = (ctx.env.CM_TITLE || '中国移动').trim() || '中国移动';
  const r = await loadData(ctx);

  if (!r.configured) {
    if (r.reason === 'phone') {
      dlog('通知跳过：未配置手机号');
      ctx.notify({ title, subtitle: '缺少手机号', body: '请在模块参数 phone 中填写 11 位移动手机号。' });
      return;
    }
    dlog('通知：尚未捕获登录参数');
    ctx.notify({
      title,
      subtitle: '尚未捕获登录参数',
      body: '请开启 MITM 并信任 Surge CA 证书，打开「中国移动」App 用短信验证码登录一次即可自动捕获。',
    });
    return;
  }

  if (!r.ds) {
    const isSession = r.stage === 'session';
    const subtitle = isSession
      ? '登录已过期'
      : r.stage === 'decrypt'
        ? '解密失败'
        : r.stage === 'network'
          ? '网络请求失败'
          : '查询失败';
    const body = isSession
      ? '打开「中国移动」App 停留 10 秒刷新会话即可恢复。'
      : r.stage === 'decrypt'
        ? '可能 App 升级了加密算法，请重新打开 App 捕获一次。'
        : r.stage === 'network'
          ? '请检查当前网络或代理策略后重试。'
          : '请打开「中国移动」App 停留 10 秒刷新 Cookie 后再试。';
    dlog(`通知失败：${subtitle} (${r.stage || 'unknown'})`);
    ctx.notify({ title, subtitle, body });
    return;
  }

  const ds = r.ds;

  if (!r.fromCache && r.stage !== 'session') {
    ctx.storage.set('cm_expire_notify', '0');
    ctx.storage.set('cm_expire_fails', '0');
  }

  const feeVal = ds.fee && ds.fee.valid !== false ? parseFloat(ds.fee.number) : NaN;
  if (!Number.isFinite(feeVal)) {
    dlog('通知跳过：未获取到有效话费余额');
    return;
  }

  const rawLow = String(ctx.env.CM_LOW_BALANCE_THRESHOLD || '').trim();
  const lowThreshold = rawLow !== '' && Number.isFinite(Number(rawLow)) && Number(rawLow) >= 0 ? Number(rawLow) : 20;
  const rawWd = String(ctx.env.CM_NOTIFY_WEEKDAY || '').trim();
  const notifyWeekday = rawWd !== '' && Number.isInteger(Number(rawWd)) && Number(rawWd) >= 0 && Number(rawWd) <= 6 ? Number(rawWd) : 0;
  const forceNotify = /^(1|true|yes|on)$/i.test(String(ctx.env.CM_FORCE_NOTIFY || '').trim());

  const isOwe = feeVal < 0;
  const isLow = !isOwe && feeVal < lowThreshold;
  const isWeeklyDay = new Date(Date.now() + 8 * 3600000).getUTCDay() === notifyWeekday;
  if (!isOwe && !isLow && !isWeeklyDay && !forceNotify) {
    dlog(`通知跳过：余额 ¥${feeVal.toFixed(2)} >= ${lowThreshold}，非每周提醒日`);
    return;
  }

  const amt = Math.abs(feeVal).toFixed(2);
  const nTitle = isOwe ? `${title} · 欠费` : (isLow ? `${title} · 余额偏低` : title);
  const body = isOwe
    ? `当前欠费 ¥${amt}，请及时充值`
    : (isLow ? `剩余话费 ¥${amt}，请及时充值` : `剩余话费 ¥${amt}`);
  dlog(`通知已推送：${nTitle} / ${body}`);
  const nPayload = {
    title: nTitle,
    subtitle: '',
    body,
  };
  if (isOwe || isLow) nPayload.url = 'alipays://platformapi/startapp?appId=2021001107610820&page=pages%2Ftop-up%2Fhome%2Findex';
  ctx.notify(nPayload);
}

/* ==================== 入口：Surge 单文件五模式 ==================== */

function detectMode(ctx) {
  const m = ctx.env.CM_MODE;
  if (m === 'capture-request' || m === 'capture-response' || m === 'keepalive' || m === 'notify' || m === 'panel') {
    return m;
  }
  if (ctx.request && ctx.request.url) {
    if (ctx.response && (ctx.response.status || ctx.response.headers)) return 'capture-response';
    return 'capture-request';
  }
  if (typeof $cronexp !== 'undefined') return 'keepalive';
  return 'panel';
}

(async function main() {
  let doneCalled = false;
  const finish = (val) => {
    if (doneCalled) return;
    doneCalled = true;
    if (typeof $done === 'function') {
      if (val === undefined) $done();
      else $done(val);
    }
  };

  let mode = 'panel';
  try {
    const ctx = createSurgeCtx();
    mode = detectMode(ctx);

    if (mode === 'capture-request') {
      if (ctx.env.CM_CAPTURE !== 'false' && ctx.request && ctx.request.url) {
        await handleCapture(ctx);
      }
      finish({});
      return;
    }

    if (mode === 'capture-response') {
      if (ctx.env.CM_CAPTURE !== 'false' && ctx.request && ctx.response) {
        await handleRespCapture(ctx);
      }
      finish({});
      return;
    }

    if (mode === 'keepalive') {
      await handleKeepAlive(ctx);
      finish();
      return;
    }

    if (mode === 'notify') {
      await handleNotify(ctx);
      finish();
      return;
    }

    const panel = await handlePanel(ctx);
    finish(panel);
  } catch (e) {
    dlog(`未捕获异常 [${mode}]: ${String((e && e.message) || e)}`);
    if (mode === 'capture-request' || mode === 'capture-response') {
      finish({});
    } else if (mode === 'keepalive' || mode === 'notify') {
      finish();
    } else {
      finish({
        title: '中国移动',
        content: `脚本异常：${String((e && e.message) || e).slice(0, 120)}`,
        icon: 'exclamationmark.triangle.fill',
        'icon-color': C_WARN,
      });
    }
  }
})();
