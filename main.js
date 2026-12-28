// 每日雅思词汇 · 云端主控流程（GitHub Actions）
// 流程：读台账定 Day → 从词库取当日 5 词 + 1 金句 → 渲染 → 提交图片到仓库 → 生成公网 URL → 加签推送双群 → 更新台账
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { sendGroupImage, waitForImage } = require('./send');

const DIR = __dirname;
const LEDGER = path.join(DIR, 'ledger.md');
const BANK = path.join(DIR, 'bank.json');
const WORDS = path.join(DIR, 'words.json');
const CARD = path.join(DIR, 'card.png');

function sh(cmd, args = []) {
  return execFileSync(cmd, args, { cwd: DIR, encoding: 'utf8' }).trim();
}

// 北京时间 M/D 与 ISO 日期
function beijingDate() {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    month: 'numeric',
    day: 'numeric',
  });
  const parts = fmt.formatToParts(new Date());
  const m = parts.find((p) => p.type === 'month').value;
  const d = parts.find((p) => p.type === 'day').value;
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return { display: `${m}/${d}`, iso };
}

// 从台账解析最大 Day 编号
function currentDay() {
  const txt = fs.readFileSync(LEDGER, 'utf8');
  const matches = [...txt.matchAll(/###\s*Day\s+(\d+)/g)].map((m) => parseInt(m[1], 10));
  return matches.length ? Math.max(...matches) : 0;
}

function appendLedger(day, iso, words) {
  const block = `\n### Day ${day}（${iso}）\n${words.map((w, i) => `${i + 1}. ${w}`).join('\n')}\n`;
  fs.appendFileSync(LEDGER, block, 'utf8');
}

(async () => {
  const env = process.env;
  const required = ['DING_WEBHOOK_1', 'DING_WEBHOOK_2', 'GITHUB_REPOSITORY'];
  const missing = required.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error('缺少必需环境变量: ' + missing.join(', '));
  }
  const [owner, repo] = env.GITHUB_REPOSITORY.split('/');
  const branch = env.GITHUB_REF_NAME || 'main';

  const day = currentDay() + 1;
  const { display, iso } = beijingDate();
  const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
  const entry = bank.find((e) => e.day === day);
  if (!entry) {
    throw new Error(`词库 bank.json 中缺少 Day ${day} 的数据，请先补充词库后重跑。`);
  }

  // 生成当日 words.json
  const payload = {
    day,
    date: display,
    title: '每日雅思词汇',
    slogan: entry.slogan || '每天 5 个词，稳稳上岸 ✨',
    summary: entry.summary || '',
    writing: entry.writing,
    words: entry.words,
  };
  fs.writeFileSync(WORDS, JSON.stringify(payload, null, 2), 'utf8');

  // 渲染卡片
  sh('node', [path.join(DIR, 'cloud-render.js')]);
  if (!fs.existsSync(CARD) || fs.statSync(CARD).size < 10000) {
    throw new Error('card.png 渲染失败或文件为空');
  }

  // 复制到 cards/dayN.png（确保目录存在）
  const cardFile = `cards/day${day}.png`;
  fs.mkdirSync(path.join(DIR, 'cards'), { recursive: true });
  fs.copyFileSync(CARD, path.join(DIR, cardFile));

  // 提交并推送图片 + 词数据（拿到图片公网 URL 所需 commit）
  sh('git', ['config', 'user.name', 'github-actions[bot]']);
  sh('git', ['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  sh('git', ['add', cardFile, 'words.json']);
  const status = sh('git', ['status', '--porcelain']);
  let sha = sh('git', ['rev-parse', 'HEAD']);
  if (status) {
    sh('git', ['commit', '-m', `每日雅思词汇 Day ${day} (${iso})`]);
    sh('git', ['push', 'origin', `HEAD:${branch}`]);
    sha = sh('git', ['rev-parse', 'HEAD']);
  }

  // 公网图片 URL：优先 commit 锁定的 jsDelivr（避免分支缓存延迟），可经 IMG_CDN 覆盖
  const imageUrl = (env.IMG_CDN || 'https://cdn.jsdelivr.net/gh/{owner}/{repo}@{sha}/{file}')
    .replace('{owner}', owner)
    .replace('{repo}', repo)
    .replace('{sha}', sha)
    .replace('{branch}', branch)
    .replace('{file}', cardFile);
  console.log('Image URL:', imageUrl);

  await waitForImage(imageUrl, { timeoutMs: 240000, intervalMs: 5000 });

  const groups = [
    { name: '春3答疑群', webhook: env.DING_WEBHOOK_1, secret: env.DING_SECRET_1 },
    { name: '🍔私域运营', webhook: env.DING_WEBHOOK_2, secret: env.DING_SECRET_2 },
  ];
  let failed = 0;
  for (const g of groups) {
    const res = await sendGroupImage({
      webhook: g.webhook,
      secret: g.secret,
      title: `每日雅思词汇 Day ${day}`,
      imageUrl,
    });
    console.log(`[${g.name}]`, JSON.stringify(res));
    if (!res.ok) failed++;
  }
  if (failed > 0) {
    throw new Error(`${failed} 个群推送失败，请检查 Webhook / 加签 / 关键词设置；台账未更新，修复后可重跑同一天。`);
  }
  // 双群均成功后才更新台账，避免推送失败导致台账错误前进
  appendLedger(day, iso, entry.words.map((w) => w.word));
  sh('git', ['add', 'ledger.md']);
  if (sh('git', ['status', '--porcelain'])) {
    sh('git', ['commit', '-m', `更新台账 Day ${day}`]);
    sh('git', ['push', 'origin', `HEAD:${branch}`]);
  }
  console.log(`DONE: Day ${day} (${iso}) 已推送至两个群，台账已更新。`);
})().catch((e) => {
  console.error('ERROR:', e.message);
  process.exit(1);
});
