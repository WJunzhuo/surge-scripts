// 读取 Surge 官方 Prometheus 指标中的引擎物理内存占用。
// API 文档：https://manual.nssurge.com/tools/http-api.html
function readArguments(raw) {
  const values = {};
  String(raw || '').split('#@#').forEach(function (item) {
    const index = item.indexOf('=');
    if (index > 0) values[item.slice(0, index)] = item.slice(index + 1);
  });
  return values;
}

function memoryContent(text) {
  const match = String(text || '').match(/^surge_memory_bytes\s+([0-9]+(?:\.[0-9]+)?)(?:\s|$)/m);
  if (!match) return '--';

  const bytes = Number(match[1]);
  if (!isFinite(bytes) || bytes < 0) return '--';

  const mebibytes = bytes / (1024 * 1024);
  return mebibytes >= 1024
    ? (mebibytes / 1024).toFixed(2) + ' GB'
    : mebibytes.toFixed(1) + ' MB';
}

function finish(content) {
  $done({ title: '内存占用', content: content });
}

const args = readArguments($argument);
const baseURL = String(args.API_ADDRESS || 'http://127.0.0.1:6171').replace(/\/+$/, '');
const apiKey = String(args.API_KEY || '');

if (!apiKey) {
  finish('--');
} else {
  $httpClient.get({
    url: baseURL + '/v1/metrics',
    headers: { 'X-Key': apiKey, 'Accept': 'text/plain' },
    timeout: 5,
    policy: 'DIRECT'
  }, function (error, response, data) {
    if (error || !response || response.status !== 200) {
      finish('--');
      return;
    }
    finish(memoryContent(data));
  });
}
