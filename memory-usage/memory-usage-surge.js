// 仅读取 Surge 官方 Prometheus 指标中的引擎物理内存占用。
// API 文档：https://manual.nssurge.com/tools/http-api.html
$httpAPI('GET', '/v1/metrics', {}, function (result) {
  const text = typeof result === 'string' ? result : '';
  const match = text.match(/^surge_memory_bytes\s+([0-9]+(?:\.[0-9]+)?)(?:\s|$)/m);
  let content = '--';

  if (match) {
    const bytes = Number(match[1]);
    if (isFinite(bytes) && bytes >= 0) {
      const mebibytes = bytes / (1024 * 1024);
      content = mebibytes >= 1024
        ? (mebibytes / 1024).toFixed(2) + ' GB'
        : mebibytes.toFixed(1) + ' MB';
    }
  }

  $done({ title: '内存占用', content: content });
});
