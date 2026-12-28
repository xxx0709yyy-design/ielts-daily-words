// 每日雅思词汇 · 冬季雪景 3:4 竖版卡片渲染器（云端 Linux 适配版）
// 视觉模板与原 ielts_card/render.js 完全一致，仅调整浏览器与中文字体以适配 GitHub Actions Ubuntu
// 用法：node cloud-render.js [words.json路径] [输出png路径]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const dataPath = process.argv[2] || path.join(DIR, 'words.json');
const outPath = process.argv[3] || path.join(DIR, 'card.png');
const bgPath = path.join(DIR, 'bg.png');
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

const palettes = [
  { main: '#FF6B6B', soft: '#FFF3F3', tag: '#FFE0E0', dark: '#C94646' },
  { main: '#22B8AD', soft: '#EAFBF9', tag: '#D2F4F0', dark: '#168B83' },
  { main: '#FFA532', soft: '#FFF8EC', tag: '#FFE8C8', dark: '#C27512' },
  { main: '#6A76F0', soft: '#F0F2FF', tag: '#DCE0FF', dark: '#4751CE' },
  { main: '#52B458', soft: '#EFF9F0', tag: '#D7F0D9', dark: '#34803A' },
];

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const cardsHtml = data.words.map((w, i) => {
  const p = palettes[i % palettes.length];
  return `
  <div class="card" style="--main:${p.main};--soft:${p.soft};--tag:${p.tag};--dark:${p.dark}">
    <div class="card-top">
      <div class="num">${i + 1}</div>
      <span class="emoji">${esc(w.emoji || '📘')}</span>
      <span class="word">${esc(w.word)}</span>
      <span class="phonetic">${esc(w.phonetic)}</span>
      <span class="pos">${esc(w.pos)}</span>
      <span class="meaning">${esc(w.meaning)}</span>
    </div>
    <div class="meta">
      <span class="chip">搭配</span><span class="meta-txt">${esc(w.collocations)}</span>
    </div>
    <div class="example">
      <span class="ex-en">${esc(w.example)}</span>
      <span class="ex-cn">${esc(w.exampleCn)}</span>
    </div>
    <div class="tip"><span>💡</span><span>${esc(w.ielts)}</span></div>
  </div>`;
}).join('\n');

const w = data.writing || {};
const writingHtml = w.en ? `
  <div class="writing">
    <div class="writing-head">
      <span class="pen">✍️</span>
      <span class="writing-title">每日一句 · 雅思写作</span>
      <span class="topic-tag">${esc(w.topic || '写作')}</span>
    </div>
    <div class="w-en">“${esc(w.en)}”</div>
    <div class="w-cn">${esc(w.cn)}</div>
    <div class="w-hl"><span>⭐</span><span>${esc(w.highlight)}</span></div>
  </div>` : '';

const bgUrl = 'file:///' + bgPath.replace(/\\/g, '/');
const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1242px; height: 1656px; overflow: hidden; }
  body {
    position: relative;
    font-family: "Noto Sans CJK SC", "Microsoft YaHei", "Segoe UI", sans-serif;
    color: #2B2F42;
    background: url("${bgUrl}") no-repeat center / 1242px 1656px;
  }
  .deco { position: absolute; pointer-events: none; }
  .snow { opacity: .85; }
  .title {
    position: absolute; left: 245px; top: 62px; width: 772px; text-align: center;
    font-size: 90px; font-weight: 900; letter-spacing: 3px; color: #fff;
    -webkit-text-stroke: 9px #1678E5; paint-order: stroke fill;
    text-shadow: 0 5px 0 #1678E5, 0 10px 18px rgba(12,90,190,.32);
  }
  .subtitle {
    position: absolute; left: 245px; top: 184px; width: 772px; text-align: center;
    font-size: 33px; font-weight: 800; letter-spacing: 2px; color: #0E63C8;
    text-shadow: 0 2px 0 #fff;
  }
  .capsule {
    position: absolute; left: 378px; top: 282px; width: 520px; height: 96px;
    display: flex; align-items: center; justify-content: center; gap: 10px;
    font-size: 42px; font-weight: 900; color: #5B3A09; letter-spacing: 1px;
    white-space: nowrap;
  }
  .capsule .dayno { color: #D9463E; }
  .content {
    position: absolute; left: 96px; top: 448px; width: 1050px; height: 1124px;
    display: flex; flex-direction: column; gap: 8px;
  }
  .card {
    flex: 1; min-height: 0; background: #fff; border-radius: 20px; overflow: hidden;
    border: 2.5px solid var(--tag);
    box-shadow: 0 4px 13px rgba(30,90,180,.08);
    padding: 9px 20px 8px; display: flex; flex-direction: column; justify-content: space-between;
    position: relative;
  }
  .card::before {
    content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 7px;
    background: var(--main); border-radius: 20px 0 0 20px;
  }
  .card-top { display: flex; align-items: baseline; gap: 11px; padding-left: 6px; }
  .num {
    width: 40px; height: 40px; align-self: center; flex: none; border-radius: 12px;
    background: var(--main); color: #fff; font-size: 23px; font-weight: 900;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 3px 7px rgba(0,0,0,.14), inset 0 2px 0 rgba(255,255,255,.35);
  }
  .emoji { font-size: 28px; align-self: center; }
  .word { font-size: 36px; font-weight: 900; color: var(--dark);
    font-family: "Segoe UI", "Noto Sans CJK SC", sans-serif; }
  .phonetic { font-size: 19px; color: #8A91A6; font-family: "Segoe UI", sans-serif; }
  .pos { background: var(--main); color: #fff; font-size: 15px; font-weight: 800;
    padding: 2px 10px; border-radius: 8px; font-family: "Segoe UI", sans-serif; align-self: center; }
  .meaning { margin-left: auto; font-size: 26px; font-weight: 800; color: var(--dark); white-space: nowrap; }
  .meta { display: flex; align-items: baseline; gap: 9px; padding-left: 6px; }
  .chip { flex: none; font-size: 15px; font-weight: 800; color: var(--dark);
    background: var(--tag); border-radius: 7px; padding: 2px 9px; }
  .meta-txt { font-size: 17px; color: #4A5068; font-weight: 500; }
  .example {
    background: var(--soft); border-left: 4px solid var(--main); border-radius: 0 10px 10px 0;
    padding: 5px 12px; margin-left: 6px; display: flex; flex-direction: column; gap: 0;
  }
  .ex-en { font-size: 18px; font-weight: 600; color: #2B2F42;
    font-family: "Segoe UI", "Noto Sans CJK SC", sans-serif; }
  .ex-cn { font-size: 16px; color: #656C84; }
  .tip { display: flex; gap: 7px; align-items: baseline; font-size: 16px;
    color: #7A5B12; background: #FFFBE8; border: 1px solid #FFE9A8;
    border-radius: 9px; padding: 4px 10px; margin-left: 6px; line-height: 1.28; }
  .writing {
    flex: none; height: 186px; background: linear-gradient(135deg, #FFF9E6 0%, #FFF2F6 100%);
    border: 3px solid #FFD36E; border-radius: 22px; padding: 14px 24px;
    box-shadow: 0 6px 18px rgba(255,180,60,.18);
    display: flex; flex-direction: column; justify-content: space-between; position: relative;
  }
  .writing-head { display: flex; align-items: center; gap: 10px; }
  .pen { font-size: 30px; }
  .writing-title { font-size: 26px; font-weight: 900; color: #C96A1E; letter-spacing: 1px; }
  .topic-tag { margin-left: auto; background: #FFD36E; color: #6E4306; font-size: 17px;
    font-weight: 800; padding: 3px 15px; border-radius: 20px; }
  .w-en { font-size: 22px; font-weight: 800; color: #2B3556; line-height: 1.35;
    font-family: "Segoe UI", "Noto Sans CJK SC", sans-serif; }
  .w-cn { font-size: 18px; color: #5A6076; }
  .w-hl { display: flex; gap: 7px; align-items: baseline; font-size: 16px; color: #9A6A12;
    background: rgba(255,255,255,.75); border-radius: 9px; padding: 5px 11px; line-height: 1.3; }
</style></head>
<body>
  <svg class="deco snow" style="left:196px;top:26px" width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/><path d="M9 5l3 3 3-3M9 19l3-3 3 3M5 9l3 3-3 3M19 9l-3 3 3 3"/></svg>
  <svg class="deco snow" style="left:1020px;top:34px" width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/><path d="M9 5l3 3 3-3M9 19l3-3 3 3M5 9l3 3-3 3M19 9l-3 3 3 3"/></svg>
  <svg class="deco snow" style="left:272px;top:238px" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>
  <svg class="deco snow" style="left:948px;top:236px" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>
  <span class="deco" style="left:340px;top:296px;font-size:34px">✨</span>
  <span class="deco" style="left:880px;top:296px;font-size:34px">✨</span>

  <svg class="deco" style="left:8px;top:1498px" width="86" height="120" viewBox="0 0 86 120">
    <circle cx="43" cy="96" r="26" fill="#fff" stroke="#CFE4FF" stroke-width="2"/>
    <circle cx="43" cy="56" r="20" fill="#fff" stroke="#CFE4FF" stroke-width="2"/>
    <path d="M25 40 Q43 20 61 40 Z" fill="#2196F3"/>
    <rect x="24" y="38" width="38" height="6" rx="3" fill="#1976D2"/>
    <circle cx="43" cy="22" r="6" fill="#fff" stroke="#CFE4FF" stroke-width="2"/>
    <circle cx="36" cy="54" r="2.4" fill="#333"/><circle cx="50" cy="54" r="2.4" fill="#333"/>
    <path d="M43 56 L53 59 L43 62 Z" fill="#FF8F00"/>
    <path d="M26 74 Q43 82 60 74 L60 82 Q43 90 26 82 Z" fill="#FF5252"/>
    <circle cx="43" cy="92" r="2.5" fill="#2196F3"/><circle cx="43" cy="103" r="2.5" fill="#2196F3"/>
    <path d="M20 88 L8 78 M66 88 L78 78" stroke="#8D6E63" stroke-width="3" stroke-linecap="round"/>
    <circle cx="43" cy="96" r="26" fill="none" stroke="#CFE4FF" stroke-width="2"/>
  </svg>
  <span class="deco" style="left:1156px;top:1518px;font-size:60px">🎁</span>
  <span class="deco" style="left:1152px;top:1470px;font-size:26px">❄️</span>

  <div class="title">${esc(data.title)}</div>
  <div class="subtitle">${esc(data.slogan)}</div>
  <div class="capsule">DAY <span class="dayno">${esc(data.day)}</span> · ${esc(data.date)}</div>
  <div class="content">${cardsHtml}${writingHtml}</div>
</body></html>`;

(async () => {
  const htmlPath = path.join(DIR, 'card.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  const launchOpts = { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] };
  // 若本机存在 Chrome 则优先使用，否则用 Playwright 自带 Chromium（GitHub Actions）
  const winChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  if (fs.existsSync(winChrome)) launchOpts.executablePath = winChrome;
  const browser = await chromium.launch(launchOpts);
  const page = await browser.newPage({ viewport: { width: 1242, height: 1656 }, deviceScaleFactor: 1 });
  await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.screenshot({ path: outPath, fullPage: false });
  await browser.close();
  console.log('RENDERED:', outPath);
})();
