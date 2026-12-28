// 钉钉自定义机器人加签推送模块（Webhook 方式，markdown 内嵌公网图片）
const crypto = require('crypto');
const https = require('https');

function signUrl(webhook, secret) {
  if (!secret) return webhook;
  const timestamp = Date.now();
  const stringToSign = timestamp + '\n' + secret;
  const sign = encodeURIComponent(
    crypto.createHmac('sha256', secret).update(stringToSign).digest('base64')
  );
  const sep = webhook.includes('?') ? '&' : '?';
  return `${webhook}${sep}timestamp=${timestamp}&sign=${sign}`;
}

function postJson(url, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const u = new URL(url);
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(data),
        },
      },
      (res) => {
        let buf = '';
        res.on('data', (c) => (buf += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, json: JSON.parse(buf) });
          } catch (e) {
            reject(new Error('Invalid response: ' + buf));
          }
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

// 发送 markdown 图片消息到单个群
async function sendGroupImage({ webhook, secret, title, imageUrl }) {
  const url = signUrl(webhook, secret);
  const body = {
    msgtype: 'markdown',
    markdown: {
      title: title,
      text: `![${title}](${imageUrl})`,
    },
  };
  const res = await postJson(url, body);
  const ok = res.status === 200 && res.json && res.json.errcode === 0;
  return {
    ok,
    status: res.status,
    errcode: res.json && res.json.errcode,
    errmsg: res.json && res.json.errmsg,
  };
}

// 探测公网图片 URL 是否可访问（jsDelivr 首次回源可能有延迟）
async function waitForImage(url, { timeoutMs = 180000, intervalMs = 5000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = '';
  while (Date.now() < deadline) {
    try {
      const ok = await new Promise((resolve, reject) => {
        const u = new URL(url);
        const req = https.request(
          { hostname: u.hostname, path: u.pathname + u.search, method: 'GET', timeout: 15000 },
          (res) => {
            const ct = res.headers['content-type'] || '';
            res.resume();
            resolve(res.statusCode === 200 && ct.includes('image'));
          }
        );
        req.on('error', reject);
        req.on('timeout', () => req.destroy(new Error('timeout')));
        req.end();
      });
      if (ok) return true;
      lastErr = 'non-image or non-200 response';
    } catch (e) {
      lastErr = e.message;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Image URL not reachable within ${timeoutMs}ms: ${url} (${lastErr})`);
}

module.exports = { signUrl, postJson, sendGroupImage, waitForImage };
